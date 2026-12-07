/**
 * STAR ARTIST STUDIO — Customer Portal Camera QR Scanner & UPI Pre-Fill Utility
 *
 * Security & Safety Guarantees:
 *  - Only accepts strict `upi://pay` QR payloads and blocks arbitrary web/script URLs.
 *  - Verifies scanned payee address (`pa`) matches the mandated official Studio UPI ID (9812890081@ybl).
 *  - Sanitizes and bounds extracted amount (`am`), payee name (`pn`), note (`tn`), and ref (`tr`).
 *  - Always releases camera MediaStreamTracks immediately on detection, modal close, or sign-out.
 *  - Never auto-verifies payments; Admin still manually verifies submitted UTR numbers.
 */

import {
  DEFAULT_PAYMENT_CONFIG,
  OFFICIAL_STUDIO_UPI_ID,
  calculateAdvanceAndBalance,
  decodeQrFromImageData,
  formatInrAmount,
  isValidUpiId,
  loadQrDecoderRuntime,
  verifyQrCode
} from "./payment-system.js";

const MAX_UPI_SCAN_AMOUNT_INR = 100000000;
export const CAMERA_PERMISSION_ACK_STORAGE_KEY = "star_artist_qr_camera_rationale_ack_v1";
const ACTIVE_PAYABLE_STATUSES = new Set([
  "Payment Pending",
  "Payment Rejected",
  "Partially Paid"
]);

/**
 * Checks whether the user has already seen and acknowledged the camera permission
 * rationale notice before scanning a studio payment QR code.
 */
export function hasAcknowledgedQrCameraPermission(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  try {
    return Boolean(storage && storage.getItem(CAMERA_PERMISSION_ACK_STORAGE_KEY) === "1");
  } catch {
    return false;
  }
}

/**
 * Records that the user acknowledged the single-purpose camera usage notice.
 */
export function markQrCameraPermissionAcknowledged(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  try {
    if (storage && typeof storage.setItem === "function") {
      storage.setItem(CAMERA_PERMISSION_ACK_STORAGE_KEY, "1");
      return true;
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
  return false;
}

/**
 * Renders the descriptive first-time camera permission request UI component explaining
 * that camera access is used exclusively to scan STAR ARTIST STUDIO payment QR codes.
 */
export function renderCameraPermissionNoticeHtml({
  t = (k) => k,
  escapeHtml = defaultEscapeHtml
} = {}) {
  return `
    <div class="portal-qr-permission-card" data-qr-permission-notice="true">
      <div class="portal-qr-permission-icon" aria-hidden="true">📷</div>
      <h4 id="portalQrPermissionHeading" class="portal-qr-permission-title">
        ${escapeHtml(t("portalScanQrPermTitle"))}
      </h4>
      <p class="portal-qr-permission-desc">
        ${escapeHtml(t("portalScanQrPermDesc"))}
      </p>
      <ul class="portal-qr-permission-points">
        <li>
          <span class="portal-qr-perm-check" aria-hidden="true">✓</span>
          <span>${escapeHtml(t("portalScanQrPermPoint1"))}</span>
        </li>
        <li>
          <span class="portal-qr-perm-check" aria-hidden="true">✓</span>
          <span>${escapeHtml(t("portalScanQrPermPoint2"))}</span>
        </li>
        <li>
          <span class="portal-qr-perm-check" aria-hidden="true">✓</span>
          <span>${escapeHtml(t("portalScanQrPermPoint3"))}</span>
        </li>
      </ul>
      <div class="portal-qr-permission-actions">
        <button
          id="portalQrConfirmCameraBtn"
          type="button"
          class="btn-gold portal-qr-perm-allow-btn"
          data-confirm-qr-camera="true"
        >
          ${escapeHtml(t("portalScanQrPermAllowBtn"))}
        </button>
        <div class="portal-qr-permission-secondary">
          <label class="btn-outline btn-sm portal-qr-upload-label" for="portalQrFallbackFile">
            <span aria-hidden="true">🖼</span>
            <span>${escapeHtml(t("portalScanQrUploadFallbackBtn"))}</span>
          </label>
          <button
            type="button"
            class="btn-outline btn-sm"
            data-cancel-qr-camera="true"
          >
            ${escapeHtml(t("portalScanQrPermCancelBtn"))}
          </button>
        </div>
      </div>
    </div>
  `;
}

function defaultEscapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getCaseInsensitiveParam(params, keyName) {
  const exact = params.get(keyName);
  if (exact !== null) return exact;
  const target = keyName.toLowerCase();
  for (const [k, v] of params.entries()) {
    if (String(k || "").trim().toLowerCase() === target) {
      return v;
    }
  }
  return null;
}

/**
 * Parses a scanned UPI payment QR payload (`upi://pay?...`), extracts amount (`am`) and
 * payment metadata, and enforces the official Studio UPI ID (`9812890081@ybl`).
 */
export function parseUpiPaymentQrDetails(
  rawText = "",
  { expectedUpiId = OFFICIAL_STUDIO_UPI_ID, requireOfficialUpi = true } = {}
) {
  const rawPayload = String(rawText || "").trim();
  const expectedClean = String(expectedUpiId || OFFICIAL_STUDIO_UPI_ID).trim().toLowerCase();

  const fail = (error, extra = {}) => ({
    valid: false,
    upiId: "",
    payeeName: "",
    amount: 0,
    hasExplicitAmount: false,
    currency: "INR",
    note: "",
    transactionRef: "",
    rawPayload,
    isOfficialStudioUpi: false,
    ...extra,
    error
  });

  if (!rawPayload) {
    return fail("No QR code data was detected. Point the camera clearly at a UPI payment QR code.");
  }

  if (!/^upi:\/\/pay(?:\?|$)/i.test(rawPayload)) {
    return fail("Scanned QR code is not a valid UPI payment link (expected upi://pay).");
  }

  const qIdx = rawPayload.indexOf("?");
  const queryPart = qIdx >= 0 ? rawPayload.slice(qIdx + 1) : "";
  const params = new URLSearchParams(queryPart);

  const upiId = String(getCaseInsensitiveParam(params, "pa") || "").trim().toLowerCase();
  if (!upiId || !isValidUpiId(upiId)) {
    return fail("Scanned UPI QR code does not contain a valid payee UPI ID.");
  }

  const isOfficialStudioUpi = upiId === expectedClean;
  if (requireOfficialUpi && !isOfficialStudioUpi) {
    return fail(
      `Security alert: Scanned QR points to "${upiId}", not the official STAR ARTIST STUDIO UPI ID (${expectedClean}). Payment was blocked.`,
      { upiId, isOfficialStudioUpi: false }
    );
  }

  const payeeName = String(getCaseInsensitiveParam(params, "pn") || "STAR ARTIST STUDIO")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, 120) || "STAR ARTIST STUDIO";

  const rawCurrency = String(getCaseInsensitiveParam(params, "cu") || "INR").trim().toUpperCase();
  if (rawCurrency && rawCurrency !== "INR") {
    return fail(`Unsupported UPI currency "${rawCurrency}". Only INR payments are accepted.`);
  }

  const rawAmountStr = String(getCaseInsensitiveParam(params, "am") ?? "").trim();
  let amount = 0;
  let hasExplicitAmount = false;
  if (rawAmountStr !== "") {
    if (!/^\d+(?:\.\d{1,2})?$/.test(rawAmountStr)) {
      return fail("Scanned QR code contains an invalid payment amount.");
    }
    const parsedAmt = Number(rawAmountStr);
    if (!Number.isFinite(parsedAmt) || parsedAmt < 0 || parsedAmt > MAX_UPI_SCAN_AMOUNT_INR) {
      return fail("Scanned QR code payment amount is out of allowed bounds.");
    }
    amount = Math.round(parsedAmt * 100) / 100;
    hasExplicitAmount = amount > 0;
  }

  const note = String(getCaseInsensitiveParam(params, "tn") || "")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, 120);

  const transactionRef = String(getCaseInsensitiveParam(params, "tr") || "")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, 80);

  return {
    valid: true,
    upiId,
    payeeName,
    amount,
    hasExplicitAmount,
    currency: "INR",
    note,
    transactionRef,
    rawPayload,
    isOfficialStudioUpi
  };
}

/**
 * Builds a strictly sanitized `upi://pay` deep link for opening installed UPI apps.
 */
export function buildSafeUpiPayLink({
  upiId = OFFICIAL_STUDIO_UPI_ID,
  payeeName = "STAR ARTIST STUDIO",
  amount = 0,
  note = "",
  transactionRef = ""
} = {}) {
  const cleanUpi = String(upiId || "").trim().toLowerCase();
  if (!isValidUpiId(cleanUpi)) return "";

  const params = new URLSearchParams();
  params.set("pa", cleanUpi);
  params.set("pn", String(payeeName || "STAR ARTIST STUDIO").trim().slice(0, 120) || "STAR ARTIST STUDIO");
  const numAmount = Number(amount);
  if (Number.isFinite(numAmount) && numAmount > 0 && numAmount <= MAX_UPI_SCAN_AMOUNT_INR) {
    const rounded = Math.round(numAmount * 100) / 100;
    params.set("am", Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2));
  }
  params.set("cu", "INR");
  const cleanNote = String(note || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, 120);
  if (cleanNote) params.set("tn", cleanNote);
  const cleanTr = String(transactionRef || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, 80);
  if (cleanTr) params.set("tr", cleanTr);

  return `upi://pay?${params.toString()}`;
}

/**
 * Finds the best matching active payable booking payment record for the customer
 * and builds the complete pre-filled UPI payment details object.
 */
export function buildPrefilledUpiPaymentDetails(
  parsedQr,
  { customerPayments = [], fallbackConfig = DEFAULT_PAYMENT_CONFIG } = {}
) {
  if (!parsedQr?.valid) return null;

  const activePayable = (Array.isArray(customerPayments) ? customerPayments : []).filter(
    (p) =>
      p &&
      p.priceSetByAdmin === true &&
      Number(p.totalPrice || 0) > 0 &&
      ACTIVE_PAYABLE_STATUSES.has(String(p.paymentStatus || ""))
  );

  let matchedPayment = null;
  if (parsedQr.hasExplicitAmount && activePayable.length > 0) {
    matchedPayment =
      activePayable.find((p) => {
        const calc = calculateAdvanceAndBalance({
          totalPrice: p.totalPrice,
          mode: p.chargeMode || "percentage",
          value: p.chargeValue || 0,
          paidAmount: p.paidAmount
        });
        const targets = [
          Math.round(Number(p.requiredAdvance || 0)),
          Math.round(Number(p.remainingBalance || 0)),
          Math.round(Number(calc.payableNow || 0))
        ];
        return targets.includes(Math.round(parsedQr.amount));
      }) || null;
  }
  if (!matchedPayment && activePayable.length === 1) {
    matchedPayment = activePayable[0];
  }

  let effectiveAmount = parsedQr.hasExplicitAmount ? parsedQr.amount : 0;
  let amountSource = parsedQr.hasExplicitAmount ? "qr" : "manual";

  if (!parsedQr.hasExplicitAmount && matchedPayment) {
    const calc = calculateAdvanceAndBalance({
      totalPrice: matchedPayment.totalPrice,
      mode: matchedPayment.chargeMode || "percentage",
      value: matchedPayment.chargeValue || 0,
      paidAmount: matchedPayment.paidAmount
    });
    const fallbackAmt = calc.payableNow > 0 ? calc.payableNow : Number(matchedPayment.requiredAdvance || matchedPayment.remainingBalance || 0);
    if (fallbackAmt > 0) {
      effectiveAmount = Math.round(fallbackAmt);
      amountSource = "booking";
    }
  }

  const matchedLabel = matchedPayment
    ? matchedPayment.paymentCategory === "wedding_booking"
      ? `${matchedPayment.eventType || matchedPayment.serviceType || "Wedding Booking"} (${matchedPayment.shootDate || "—"})`
      : `${matchedPayment.modelName || "Model"} — ${matchedPayment.serviceType || "Booking"} (${matchedPayment.shootDate || "—"})`
    : "";

  const upiId = parsedQr.upiId || String(fallbackConfig?.upiId || OFFICIAL_STUDIO_UPI_ID).trim().toLowerCase();
  const payeeName = parsedQr.payeeName || String(fallbackConfig?.payeeName || "STAR ARTIST STUDIO").trim();
  const note =
    parsedQr.note ||
    (matchedLabel ? `Star Artist Studio - ${matchedLabel}`.slice(0, 120) : "Star Artist Studio UPI Payment");
  const transactionRef = parsedQr.transactionRef || "";

  return {
    upiId,
    payeeName,
    amount: effectiveAmount,
    amountSource,
    currency: "INR",
    note,
    transactionRef,
    isOfficialStudioUpi: Boolean(parsedQr.isOfficialStudioUpi),
    matchedPaymentId: matchedPayment?.id ? String(matchedPayment.id) : "",
    matchedPaymentLabel: matchedLabel,
    upiDeepLink: buildSafeUpiPayLink({
      upiId,
      payeeName,
      amount: effectiveAmount,
      note,
      transactionRef
    }),
    scannedAtIso: new Date().toISOString()
  };
}

/**
 * Decodes an uploaded/captured QR image file fallback into verified UPI payment details.
 */
export async function decodeQrImageFileForPayment(file, options = {}) {
  const verifyRes = await verifyQrCode(file, options);
  if (!verifyRes.valid) {
    return {
      valid: false,
      error: verifyRes.error || "Could not decode a valid official Studio UPI QR code."
    };
  }
  return parseUpiPaymentQrDetails(verifyRes.rawPayload, {
    expectedUpiId: options.expectedUpiId || OFFICIAL_STUDIO_UPI_ID,
    requireOfficialUpi: options.requireOfficialUpi !== false
  });
}

/**
 * Renders the pre-filled UPI Payment Details card inside My Portal after a QR code is scanned.
 */
export function renderScannedUpiPrefillPanelHtml(
  prefill,
  { t = (k) => k, escapeHtml = defaultEscapeHtml } = {}
) {
  if (!prefill || !prefill.upiId) return "";

  const amountVal = Number(prefill.amount || 0);
  const amountDisplay = amountVal > 0 ? formatInrAmount(amountVal) : t("portalScanQrEnterAmountHint");
  const amountSourceBadge =
    prefill.amountSource === "qr"
      ? t("portalScanQrAmountFromQr")
      : prefill.amountSource === "booking"
      ? t("portalScanQrAmountFromBooking")
      : t("portalScanQrAmountManual");
  const safeDeepLink = buildSafeUpiPayLink({
    upiId: prefill.upiId,
    payeeName: prefill.payeeName,
    amount: amountVal,
    note: prefill.note,
    transactionRef: prefill.transactionRef
  });

  return `
    <section
      id="portalScannedUpiCard"
      class="studio-card portal-scanned-upi-card"
      data-scanned-upi-prefill="true"
      aria-labelledby="portalScannedUpiHeading"
    >
      <div class="portal-scanned-upi-head">
        <div>
          <span class="portal-scanned-verified-pill">✓ ${escapeHtml(t("portalScanQrVerifiedBadge"))}</span>
          <h4 id="portalScannedUpiHeading" style="margin:6px 0 2px;color:var(--gold-light);">${escapeHtml(t("portalScanQrPrefillTitle"))}</h4>
          <p style="margin:0;font-size:0.84rem;color:var(--text-secondary);">${escapeHtml(t("portalScanQrPrefillSub"))}</p>
        </div>
        <button type="button" class="icon-btn" data-clear-scanned-upi="true" aria-label="${escapeHtml(t("portalScanQrClearBtn"))}" title="${escapeHtml(t("portalScanQrClearBtn"))}">✕</button>
      </div>

      <div class="portal-scanned-upi-grid">
        <div class="portal-scanned-field">
          <label for="portalScannedUpiId">${escapeHtml(t("portalScanQrPayeeUpiLabel"))}</label>
          <div class="portal-scanned-upi-copy-row">
            <input id="portalScannedUpiId" type="text" class="input" readonly value="${escapeHtml(prefill.upiId)}" />
            <button type="button" class="btn-outline btn-sm" data-copy-upi="${escapeHtml(prefill.upiId)}">${escapeHtml(t("payCopyUpiBtn"))}</button>
          </div>
        </div>
        <div class="portal-scanned-field">
          <label for="portalScannedPayeeName">${escapeHtml(t("portalScanQrPayeeNameLabel"))}</label>
          <input id="portalScannedPayeeName" type="text" class="input" readonly value="${escapeHtml(prefill.payeeName)}" />
        </div>
        <div class="portal-scanned-field">
          <label for="portalScannedPayAmount">
            ${escapeHtml(t("portalScanQrAmountLabel"))}
            <span class="portal-scanned-source-tag">${escapeHtml(amountSourceBadge)}</span>
          </label>
          <input
            id="portalScannedPayAmount"
            type="number"
            class="input"
            min="1"
            max="${MAX_UPI_SCAN_AMOUNT_INR}"
            step="0.01"
            placeholder="0"
            value="${amountVal > 0 ? escapeHtml(amountVal) : ""}"
          />
        </div>
        <div class="portal-scanned-field">
          <label for="portalScannedPayNote">${escapeHtml(t("portalScanQrNoteLabel"))}</label>
          <input
            id="portalScannedPayNote"
            type="text"
            class="input"
            maxlength="120"
            value="${escapeHtml(prefill.note || "")}"
            placeholder="${escapeHtml(t("portalScanQrNotePlaceholder"))}"
          />
        </div>
      </div>

      ${
        prefill.matchedPaymentLabel
          ? `<div class="portal-scanned-booking-match">
              <span>📌 ${escapeHtml(t("portalScanQrMatchedBooking"))}: <strong>${escapeHtml(prefill.matchedPaymentLabel)}</strong></span>
              <button type="button" class="btn-outline btn-sm" data-jump-utr-payment-id="${escapeHtml(prefill.matchedPaymentId)}">${escapeHtml(t("portalScanQrJumpUtrBtn"))}</button>
            </div>`
          : ""
      }

      <div class="portal-scanned-upi-actions">
        <a
          id="portalScannedUpiPayLink"
          href="${escapeHtml(safeDeepLink)}"
          class="btn-gold portal-scanned-pay-cta"
          data-upi-pay-deep-link="true"
        >
          ⚡ ${escapeHtml(t("portalScanQrOpenUpiAppBtn"))}${amountVal > 0 ? ` (${escapeHtml(amountDisplay)})` : ""}
        </a>
        <button type="button" class="btn-outline btn-sm" data-open-portal-qr-scanner="true">
          📷 ${escapeHtml(t("portalScanQrRescanBtn"))}
        </button>
      </div>
      <p class="upi-security-note" style="margin:0;">🔒 ${escapeHtml(t("portalScanQrAfterPayNote"))}</p>
    </section>
  `;
}

const DEFAULT_DIGITAL_ZOOM_RANGE = Object.freeze({
  minZoom: 1,
  maxZoom: 3,
  step: 0.1
});

function clampNumber(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, num));
}

function quantizeZoom(value, minZoom, maxZoom, step) {
  const clamped = clampNumber(value, minZoom, maxZoom);
  const safeStep = Number(step);
  if (Number.isFinite(safeStep) && safeStep > 0) {
    const steps = Math.round((clamped - minZoom) / safeStep);
    return Number(clampNumber(minZoom + steps * safeStep, minZoom, maxZoom).toFixed(2));
  }
  return Number(clamped.toFixed(2));
}

/**
 * Extracts normalized QR bounding box, apparent viewfinder coverage (distance proxy),
 * and center offset from BarcodeDetector, jsQR location, or plain rectangle objects.
 */
export function extractQrBoundsFromDetection(detection, frameWidth, frameHeight) {
  const fw = Number(frameWidth || 0);
  const fh = Number(frameHeight || 0);
  if (!detection || typeof detection !== "object" || fw <= 0 || fh <= 0) return null;

  let x = 0;
  let y = 0;
  let width = 0;
  let height = 0;

  if (detection.boundingBox && typeof detection.boundingBox === "object") {
    x = Number(detection.boundingBox.x ?? detection.boundingBox.left ?? 0);
    y = Number(detection.boundingBox.y ?? detection.boundingBox.top ?? 0);
    width = Number(detection.boundingBox.width ?? 0);
    height = Number(detection.boundingBox.height ?? 0);
  } else if (Array.isArray(detection.cornerPoints) && detection.cornerPoints.length >= 2) {
    const xs = detection.cornerPoints.map((p) => Number(p?.x)).filter(Number.isFinite);
    const ys = detection.cornerPoints.map((p) => Number(p?.y)).filter(Number.isFinite);
    if (xs.length >= 2 && ys.length >= 2) {
      x = Math.min(...xs);
      y = Math.min(...ys);
      width = Math.max(...xs) - x;
      height = Math.max(...ys) - y;
    }
  } else if (detection.location && typeof detection.location === "object") {
    const pts = [
      detection.location.topLeftCorner,
      detection.location.topRightCorner,
      detection.location.bottomRightCorner,
      detection.location.bottomLeftCorner
    ].filter((p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)));
    if (pts.length >= 2) {
      const xs = pts.map((p) => Number(p.x));
      const ys = pts.map((p) => Number(p.y));
      x = Math.min(...xs);
      y = Math.min(...ys);
      width = Math.max(...xs) - x;
      height = Math.max(...ys) - y;
    }
  } else if (
    Number.isFinite(Number(detection.width)) &&
    Number.isFinite(Number(detection.height))
  ) {
    x = Number(detection.x ?? 0);
    y = Number(detection.y ?? 0);
    width = Number(detection.width);
    height = Number(detection.height);
  }

  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null;
  }

  const clampedX = clampNumber(x, 0, fw);
  const clampedY = clampNumber(y, 0, fh);
  const clampedW = clampNumber(width, 1, fw);
  const clampedH = clampNumber(height, 1, fh);
  const centerX = clampNumber(clampedX + clampedW / 2, 0, fw);
  const centerY = clampNumber(clampedY + clampedH / 2, 0, fh);
  const minFrameDim = Math.min(fw, fh);
  const coverageRatio = Number(
    clampNumber(Math.max(clampedW, clampedH) / minFrameDim, 0.01, 1.5).toFixed(4)
  );
  const offsetX = Number((centerX / fw - 0.5).toFixed(4));
  const offsetY = Number((centerY / fh - 0.5).toFixed(4));

  return {
    x: clampedX,
    y: clampedY,
    width: clampedW,
    height: clampedH,
    frameWidth: fw,
    frameHeight: fh,
    centerX,
    centerY,
    coverageRatio,
    offsetX,
    offsetY
  };
}

function isFinderRatioMatch(r0, r1, r2, r3, r4) {
  const total = r0 + r1 + r2 + r3 + r4;
  if (total < 7) return false;
  const unit = total / 7;
  const maxVariance = unit * 0.52;
  return (
    Math.abs(r0 - unit) <= maxVariance &&
    Math.abs(r1 - unit) <= maxVariance &&
    Math.abs(r2 - 3 * unit) <= 3 * maxVariance &&
    Math.abs(r3 - unit) <= maxVariance &&
    Math.abs(r4 - unit) <= maxVariance
  );
}

/**
 * Lightweight pure-JS QR finder-pattern (1:1:3:1:1) scanner that estimates distant/small
 * QR code bounding boxes from RGBA ImageData even before full payload decode succeeds.
 */
export function detectQrCandidateBoundsFromImageData(imageData) {
  const data = imageData?.data;
  const width = Number(imageData?.width || 0);
  const height = Number(imageData?.height || 0);
  if (!data || width < 21 || height < 21 || data.length < width * height * 4) {
    return null;
  }

  // Compute global frame luminance range for reliable thresholding
  let minLum = 255;
  let maxLum = 0;
  const sampleStepX = Math.max(1, Math.floor(width / 64));
  const sampleStepY = Math.max(1, Math.floor(height / 64));
  for (let y = 0; y < height; y += sampleStepY) {
    const rowOff = y * width * 4;
    for (let x = 0; x < width; x += sampleStepX) {
      const idx = rowOff + x * 4;
      const lum = (data[idx] * 77 + data[idx + 1] * 150 + data[idx + 2] * 29) >> 8;
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
    }
  }
  if (maxLum - minLum < 35) return null;
  const threshold = (minLum + maxLum) * 0.5;

  const isDarkAt = (x, y) => {
    const idx = (y * width + x) * 4;
    const lum = (data[idx] * 77 + data[idx + 1] * 150 + data[idx + 2] * 29) >> 8;
    return lum < threshold;
  };

  const verifyVerticalFinder = (cx, cy, expectedTotal) => {
    const halfSpan = Math.max(4, Math.round(expectedTotal * 0.85));
    const yStart = Math.max(0, cy - halfSpan);
    const yEnd = Math.min(height - 1, cy + halfSpan);
    const runs = [];
    let currentDark = isDarkAt(cx, yStart);
    let len = 1;
    for (let y = yStart + 1; y <= yEnd; y += 1) {
      const dark = isDarkAt(cx, y);
      if (dark === currentDark) {
        len += 1;
      } else {
        runs.push({ dark: currentDark, len });
        currentDark = dark;
        len = 1;
      }
    }
    runs.push({ dark: currentDark, len });

    for (let i = 0; i + 4 < runs.length; i += 1) {
      if (
        runs[i].dark &&
        !runs[i + 1].dark &&
        runs[i + 2].dark &&
        !runs[i + 3].dark &&
        runs[i + 4].dark &&
        isFinderRatioMatch(
          runs[i].len,
          runs[i + 1].len,
          runs[i + 2].len,
          runs[i + 3].len,
          runs[i + 4].len
        )
      ) {
        const vTotal =
          runs[i].len + runs[i + 1].len + runs[i + 2].len + runs[i + 3].len + runs[i + 4].len;
        if (Math.abs(vTotal - expectedTotal) <= expectedTotal * 0.45) {
          return true;
        }
      }
    }
    return false;
  };

  const rowStride = Math.max(1, Math.floor(height / 140));
  const rawCenters = [];

  for (let y = 0; y < height; y += rowStride) {
    const runs = [];
    let currentDark = isDarkAt(0, y);
    let len = 1;
    let startX = 0;
    for (let x = 1; x < width; x += 1) {
      const dark = isDarkAt(x, y);
      if (dark === currentDark) {
        len += 1;
      } else {
        runs.push({ dark: currentDark, len, startX });
        currentDark = dark;
        startX = x;
        len = 1;
      }
    }
    runs.push({ dark: currentDark, len, startX });

    for (let i = 0; i + 4 < runs.length; i += 1) {
      if (
        runs[i].dark &&
        !runs[i + 1].dark &&
        runs[i + 2].dark &&
        !runs[i + 3].dark &&
        runs[i + 4].dark &&
        isFinderRatioMatch(
          runs[i].len,
          runs[i + 1].len,
          runs[i + 2].len,
          runs[i + 3].len,
          runs[i + 4].len
        )
      ) {
        const total =
          runs[i].len + runs[i + 1].len + runs[i + 2].len + runs[i + 3].len + runs[i + 4].len;
        const cx = Math.round(runs[i].startX + total / 2);
        if (cx >= 0 && cx < width && verifyVerticalFinder(cx, y, total)) {
          rawCenters.push({ cx, cy: y, size: total });
        }
      }
    }
  }

  if (rawCenters.length === 0) return null;

  // Cluster nearby detections into distinct finder patterns
  const clusters = [];
  for (const pt of rawCenters) {
    const existing = clusters.find(
      (c) =>
        Math.hypot(c.cx - pt.cx, c.cy - pt.cy) <= Math.max(c.size, pt.size) * 0.75
    );
    if (existing) {
      const n = existing.count + 1;
      existing.cx = (existing.cx * existing.count + pt.cx) / n;
      existing.cy = (existing.cy * existing.count + pt.cy) / n;
      existing.size = (existing.size * existing.count + pt.size) / n;
      existing.count = n;
    } else {
      clusters.push({ cx: pt.cx, cy: pt.cy, size: pt.size, count: 1 });
    }
  }

  if (clusters.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  if (clusters.length >= 2) {
    for (const c of clusters) {
      const half = c.size * 0.65;
      minX = Math.min(minX, c.cx - half);
      minY = Math.min(minY, c.cy - half);
      maxX = Math.max(maxX, c.cx + half);
      maxY = Math.max(maxY, c.cy + half);
    }
  } else {
    // Single finder detected: estimate full QR span (~3.2x finder width)
    const c = clusters[0];
    const estHalf = c.size * 1.6;
    minX = c.cx - estHalf;
    minY = c.cy - estHalf;
    maxX = c.cx + estHalf;
    maxY = c.cy + estHalf;
  }

  const bounds = extractQrBoundsFromDetection(
    {
      x: Math.max(0, minX),
      y: Math.max(0, minY),
      width: Math.max(1, Math.min(width, maxX) - Math.max(0, minX)),
      height: Math.max(1, Math.min(height, maxY) - Math.max(0, minY))
    },
    width,
    height
  );

  return bounds
    ? { ...bounds, source: "finder-pattern", finderCount: clusters.length }
    : null;
}

/**
 * Pure proportional auto-zoom & viewfinder centering controller.
 * Computes the next hardware or digital zoom level and safe centering pan offsets
 * based on detected QR distance (coverageRatio) and offset from viewfinder center.
 */
export function computeAutoZoomAdjustment({
  bounds = null,
  currentZoom = 1,
  minZoom = 1,
  maxZoom = 4,
  step = 0.1,
  targetCoverage = 0.52,
  damping = 0.65,
  mode = "hardware"
} = {}) {
  const safeMin = Math.max(1, Number(minZoom) || 1);
  const safeMax = Math.max(safeMin, Number(maxZoom) || safeMin);
  const safeCurrent = clampNumber(currentZoom, safeMin, safeMax);

  if (!bounds || !Number.isFinite(Number(bounds.coverageRatio)) || bounds.coverageRatio <= 0) {
    return {
      targetZoom: Number(safeCurrent.toFixed(2)),
      zoomDelta: 0,
      changed: false,
      distanceState: "scanning",
      coverageRatio: 0,
      offsetX: 0,
      offsetY: 0,
      isCentered: false,
      panXPercent: 0,
      panYPercent: 0,
      displayScale: mode === "digital" ? Number(safeCurrent.toFixed(2)) : 1
    };
  }

  const coverageRatio = clampNumber(bounds.coverageRatio, 0.02, 1.5);
  const offsetX = clampNumber(bounds.offsetX ?? 0, -0.5, 0.5);
  const offsetY = clampNumber(bounds.offsetY ?? 0, -0.5, 0.5);
  const distanceState =
    coverageRatio < 0.34 ? "far" : coverageRatio > 0.68 ? "close" : "optimal";

  const clampedCoverage = clampNumber(coverageRatio, 0.08, 0.95);
  const idealZoom = safeCurrent * (targetCoverage / clampedCoverage);
  const dampedZoom = safeCurrent + (idealZoom - safeCurrent) * clampNumber(damping, 0.2, 1);
  const quantizedZoom = quantizeZoom(dampedZoom, safeMin, safeMax, step);
  const deadband = Math.max(Number(step) || 0.05, 0.05);
  const changed = Math.abs(quantizedZoom - safeCurrent) >= deadband;
  const targetZoom = changed ? quantizedZoom : Number(safeCurrent.toFixed(2));
  const zoomDelta = Number((targetZoom - safeCurrent).toFixed(2));

  const isCentered = Math.hypot(offsetX, offsetY) <= 0.12;
  const displayScale =
    mode === "digital"
      ? targetZoom
      : !isCentered
      ? 1.18
      : 1;

  const maxPanPercent =
    displayScale > 1
      ? Math.min(28, ((displayScale - 1) / (2 * displayScale)) * 100)
      : 0;
  const panXPercent =
    maxPanPercent > 0
      ? Number(clampNumber(-offsetX * 100, -maxPanPercent, maxPanPercent).toFixed(1))
      : 0;
  const panYPercent =
    maxPanPercent > 0
      ? Number(clampNumber(-offsetY * 100, -maxPanPercent, maxPanPercent).toFixed(1))
      : 0;

  return {
    targetZoom,
    zoomDelta,
    changed,
    distanceState,
    coverageRatio: Number(coverageRatio.toFixed(4)),
    offsetX: Number(offsetX.toFixed(4)),
    offsetY: Number(offsetY.toFixed(4)),
    isCentered,
    panXPercent,
    panYPercent,
    displayScale: Number(displayScale.toFixed(2))
  };
}

/**
 * Live camera QR scanner controller using MediaDevices + BarcodeDetector / jsQR.
 * Includes automatic QR distance detection, hardware/digital auto-zoom, and viewfinder centering.
 * Guarantees all MediaStreamTracks are stopped immediately on detection or close.
 */
export function createCameraQrScannerController({
  videoEl = null,
  canvasEl = null,
  onDetected = () => {},
  onError = () => {},
  onStatus = () => {},
  onScanAttempt = () => {},
  onTorchChange = () => {},
  onZoomChange = () => {},
  getUserMedia = null,
  barcodeDetector = null,
  customDecoder = null,
  customLoader = null,
  zoomCandidateDetector = null,
  autoZoomEnabled = true,
  minAutoZoomIntervalMs = 240,
  scanIntervalMs = 180
} = {}) {
  let activeStream = null;
  let scanTimer = null;
  let running = false;
  let scanningFrame = false;
  let torchSupported = false;
  let torchEnabled = false;
  let torchChecked = false;
  let detachVideoTorchListeners = null;

  let zoomSupported = false;
  let zoomMode = "none"; // "hardware" | "digital" | "none"
  let autoZoomActive = Boolean(autoZoomEnabled);
  let zoomChecked = false;
  let minZoom = DEFAULT_DIGITAL_ZOOM_RANGE.minZoom;
  let maxZoom = DEFAULT_DIGITAL_ZOOM_RANGE.maxZoom;
  let zoomStep = DEFAULT_DIGITAL_ZOOM_RANGE.step;
  let currentZoom = 1;
  let distanceState = "scanning";
  let coverageRatio = 0;
  let isCentered = false;
  let panXPercent = 0;
  let panYPercent = 0;
  let displayScale = 1;
  let lastAutoZoomAt = 0;

  const getActiveVideoTrack = () => {
    if (!activeStream) return null;
    if (typeof activeStream.getVideoTracks === "function") {
      const videoTrack = activeStream.getVideoTracks()?.[0];
      if (videoTrack) return videoTrack;
    }
    if (typeof activeStream.getTracks === "function") {
      const tracks = activeStream.getTracks();
      return tracks.find((tr) => tr?.kind === "video") || tracks[0] || null;
    }
    return null;
  };

  const applyVideoCenteringTransform = () => {
    if (!videoEl || !videoEl.style) return;
    if (displayScale <= 1.01 && Math.abs(panXPercent) < 0.2 && Math.abs(panYPercent) < 0.2) {
      videoEl.style.transform = "";
      return;
    }
    videoEl.style.transform = `scale(${displayScale.toFixed(2)}) translate(${panXPercent.toFixed(1)}%, ${panYPercent.toFixed(1)}%)`;
  };

  const getZoomState = () => ({
    supported: zoomSupported,
    mode: zoomMode,
    enabled: autoZoomActive,
    checked: zoomChecked,
    currentZoom: Number(currentZoom.toFixed(2)),
    minZoom,
    maxZoom,
    step: zoomStep,
    distanceState,
    coverageRatio,
    isCentered,
    panXPercent,
    panYPercent,
    displayScale
  });

  const emitZoomState = () => {
    applyVideoCenteringTransform();
    try {
      onZoomChange(getZoomState());
    } catch {
      // Ignore UI callback errors
    }
  };

  const detectZoomCapabilitiesSync = (track) => {
    if (track && typeof track.applyConstraints === "function") {
      if (typeof track.getCapabilities === "function") {
        try {
          const caps = track.getCapabilities();
          if (caps && caps.zoom && typeof caps.zoom === "object") {
            const cMin = Math.max(1, Number(caps.zoom.min ?? 1));
            const cMax = Number(caps.zoom.max ?? cMin);
            const cStep = Number(caps.zoom.step ?? 0.1) || 0.1;
            if (Number.isFinite(cMax) && cMax > cMin) {
              return {
                supported: true,
                mode: "hardware",
                minZoom: Number(cMin.toFixed(2)),
                maxZoom: Number(cMax.toFixed(2)),
                step: Number(cStep.toFixed(2))
              };
            }
          }
        } catch {
          // Fall through to digital zoom fallback
        }
      }
    }
    if (running && track) {
      return {
        supported: true,
        mode: "digital",
        minZoom: DEFAULT_DIGITAL_ZOOM_RANGE.minZoom,
        maxZoom: DEFAULT_DIGITAL_ZOOM_RANGE.maxZoom,
        step: DEFAULT_DIGITAL_ZOOM_RANGE.step
      };
    }
    return {
      supported: false,
      mode: "none",
      minZoom: 1,
      maxZoom: 1,
      step: 0.1
    };
  };

  const refreshZoomCapabilities = async () => {
    const track = getActiveVideoTrack();
    if (!running || !track) {
      zoomSupported = false;
      zoomMode = "none";
      zoomChecked = false;
      minZoom = 1;
      maxZoom = 1;
      zoomStep = 0.1;
      currentZoom = 1;
      distanceState = "scanning";
      coverageRatio = 0;
      isCentered = false;
      panXPercent = 0;
      panYPercent = 0;
      displayScale = 1;
      emitZoomState();
      return false;
    }

    const detected = detectZoomCapabilitiesSync(track);
    zoomSupported = detected.supported;
    zoomMode = detected.mode;
    minZoom = detected.minZoom;
    maxZoom = detected.maxZoom;
    zoomStep = detected.step;
    zoomChecked = true;

    let nextZoom = clampNumber(currentZoom, minZoom, maxZoom);
    if (zoomMode === "hardware" && typeof track.getSettings === "function") {
      try {
        const settings = track.getSettings();
        if (settings && Number.isFinite(Number(settings.zoom))) {
          nextZoom = clampNumber(Number(settings.zoom), minZoom, maxZoom);
        }
      } catch {
        // Ignore settings read errors
      }
    }
    currentZoom = Number(nextZoom.toFixed(2));
    displayScale = zoomMode === "digital" ? currentZoom : displayScale;
    emitZoomState();
    return zoomSupported;
  };

  const setZoom = async (
    nextZoomValue,
    {
      panX = panXPercent,
      panY = panYPercent,
      nextDisplayScale = null,
      nextDistanceState = null,
      nextCoverageRatio = null,
      nextIsCentered = null
    } = {}
  ) => {
    const track = getActiveVideoTrack();
    if (!running || !track) {
      return { ok: false, ...getZoomState() };
    }

    const target = quantizeZoom(nextZoomValue, minZoom, maxZoom, zoomStep);
    if (nextDistanceState !== null) distanceState = nextDistanceState;
    if (nextCoverageRatio !== null) coverageRatio = nextCoverageRatio;
    if (nextIsCentered !== null) isCentered = Boolean(nextIsCentered);
    panXPercent = Number(clampNumber(panX, -28, 28).toFixed(1));
    panYPercent = Number(clampNumber(panY, -28, 28).toFixed(1));

    if (zoomMode === "hardware" && typeof track.applyConstraints === "function") {
      try {
        await track.applyConstraints({ advanced: [{ zoom: target }] });
        currentZoom = target;
        displayScale = nextDisplayScale !== null ? Number(nextDisplayScale) : (!isCentered && Math.abs(panXPercent) + Math.abs(panYPercent) > 1 ? 1.18 : 1);
        emitZoomState();
        return { ok: true, ...getZoomState() };
      } catch {
        try {
          await track.applyConstraints({ zoom: target });
          currentZoom = target;
          displayScale = nextDisplayScale !== null ? Number(nextDisplayScale) : (!isCentered && Math.abs(panXPercent) + Math.abs(panYPercent) > 1 ? 1.18 : 1);
          emitZoomState();
          return { ok: true, ...getZoomState() };
        } catch {
          // Hardware rejected zoom constraint -> fall back smoothly to digital zoom
          zoomMode = "digital";
          minZoom = DEFAULT_DIGITAL_ZOOM_RANGE.minZoom;
          maxZoom = DEFAULT_DIGITAL_ZOOM_RANGE.maxZoom;
          zoomStep = DEFAULT_DIGITAL_ZOOM_RANGE.step;
        }
      }
    }

    currentZoom = quantizeZoom(target, minZoom, maxZoom, zoomStep);
    displayScale = nextDisplayScale !== null && zoomMode !== "digital" ? Number(nextDisplayScale) : currentZoom;
    emitZoomState();
    return { ok: true, ...getZoomState() };
  };

  const resetZoom = async () => {
    distanceState = "scanning";
    coverageRatio = 0;
    isCentered = false;
    panXPercent = 0;
    panYPercent = 0;
    displayScale = 1;
    if (!running) {
      currentZoom = 1;
      emitZoomState();
      return { ok: true, ...getZoomState() };
    }
    return setZoom(minZoom, {
      panX: 0,
      panY: 0,
      nextDisplayScale: 1,
      nextDistanceState: "scanning",
      nextCoverageRatio: 0,
      nextIsCentered: false
    });
  };

  const setAutoZoomEnabled = async (enabled) => {
    autoZoomActive = Boolean(enabled);
    if (!autoZoomActive) {
      return resetZoom();
    }
    emitZoomState();
    return { ok: true, ...getZoomState() };
  };

  const toggleAutoZoom = async () => setAutoZoomEnabled(!autoZoomActive);

  const applyAutoZoomForBounds = async (bounds) => {
    if (!running || !autoZoomActive || !bounds) return null;
    const now = Date.now();
    if (now - lastAutoZoomAt < Math.max(0, Number(minAutoZoomIntervalMs) || 0)) {
      return null;
    }
    lastAutoZoomAt = now;

    const adj = computeAutoZoomAdjustment({
      bounds,
      currentZoom,
      minZoom,
      maxZoom,
      step: zoomStep,
      mode: zoomMode === "hardware" ? "hardware" : "digital"
    });

    const panChanged =
      Math.abs(adj.panXPercent - panXPercent) >= 1 ||
      Math.abs(adj.panYPercent - panYPercent) >= 1;
    const stateChanged =
      adj.distanceState !== distanceState ||
      adj.isCentered !== isCentered ||
      Math.abs(adj.coverageRatio - coverageRatio) >= 0.03;

    if (adj.changed || panChanged || stateChanged) {
      await setZoom(adj.targetZoom, {
        panX: adj.panXPercent,
        panY: adj.panYPercent,
        nextDisplayScale: adj.displayScale,
        nextDistanceState: adj.distanceState,
        nextCoverageRatio: adj.coverageRatio,
        nextIsCentered: adj.isCentered
      });
    }
    return adj;
  };

  const detectTorchSupportSync = (track) => {
    if (!track || typeof track.applyConstraints !== "function") return false;
    if (typeof track.getCapabilities === "function") {
      try {
        const caps = track.getCapabilities();
        if (caps && "torch" in caps) {
          return Boolean(caps.torch);
        }
        if (caps && Array.isArray(caps.fillLightMode)) {
          return caps.fillLightMode.includes("flash") || caps.fillLightMode.includes("torch");
        }
      } catch {
        // Fall through to track settings probe
      }
    }
    if (typeof track.getSettings === "function") {
      try {
        const settings = track.getSettings();
        if (settings && typeof settings.torch === "boolean") {
          return true;
        }
      } catch {
        // Ignore settings query errors
      }
    }
    if (typeof track.getCapabilities === "function") {
      return false;
    }
    try {
      const supportedConstraints =
        typeof navigator !== "undefined" ? navigator.mediaDevices?.getSupportedConstraints?.() : null;
      if (supportedConstraints && "torch" in supportedConstraints) {
        return Boolean(supportedConstraints.torch);
      }
    } catch {
      // Ignore constraint query errors
    }
    return false;
  };

  const detectTorchSupportAsync = async (track) => {
    if (detectTorchSupportSync(track)) return true;
    if (!track || typeof track.applyConstraints !== "function") return false;
    const ImageCaptureCtor =
      typeof globalThis !== "undefined" && typeof globalThis.ImageCapture === "function"
        ? globalThis.ImageCapture
        : null;
    if (!ImageCaptureCtor) return false;
    try {
      const capturer = new ImageCaptureCtor(track);
      if (typeof capturer?.getPhotoCapabilities !== "function") return false;
      const photoCaps = await capturer.getPhotoCapabilities();
      if (photoCaps && "torch" in photoCaps) {
        return Boolean(photoCaps.torch);
      }
      if (photoCaps && Array.isArray(photoCaps.fillLightMode)) {
        return photoCaps.fillLightMode.includes("flash") || photoCaps.fillLightMode.includes("torch");
      }
    } catch {
      // Ignore ImageCapture capability probe errors
    }
    return false;
  };

  const emitTorchState = () => {
    try {
      onTorchChange({ supported: torchSupported, enabled: torchEnabled, checked: torchChecked });
    } catch {
      // Ignore UI callback errors
    }
  };

  const refreshTorchSupport = async () => {
    const track = getActiveVideoTrack();
    if (!running || !track) {
      if (torchSupported || torchEnabled || torchChecked) {
        torchSupported = false;
        torchEnabled = false;
        torchChecked = false;
        emitTorchState();
      }
      return false;
    }
    const nextSupported = await detectTorchSupportAsync(track);
    if (!running) return false;
    let nextEnabled = nextSupported ? torchEnabled : false;
    if (nextSupported && typeof track.getSettings === "function") {
      try {
        const settings = track.getSettings();
        if (settings && typeof settings.torch === "boolean") {
          nextEnabled = settings.torch;
        }
      } catch {
        // Ignore settings read errors
      }
    }
    const changed = nextSupported !== torchSupported || nextEnabled !== torchEnabled || !torchChecked;
    torchSupported = nextSupported;
    torchEnabled = nextEnabled;
    torchChecked = true;
    if (changed) {
      emitTorchState();
    }
    return torchSupported;
  };

  const stopTracks = () => {
    if (typeof detachVideoTorchListeners === "function") {
      try {
        detachVideoTorchListeners();
      } catch {
        // Ignore listener cleanup errors
      }
      detachVideoTorchListeners = null;
    }
    if (activeStream) {
      const videoTrack = getActiveVideoTrack();
      if (torchEnabled && videoTrack && typeof videoTrack.applyConstraints === "function") {
        try {
          Promise.resolve(videoTrack.applyConstraints({ advanced: [{ torch: false }] })).catch(() => {});
        } catch {
          // Ignore torch turn-off errors during shutdown
        }
      }
      if (
        zoomMode === "hardware" &&
        currentZoom > minZoom &&
        videoTrack &&
        typeof videoTrack.applyConstraints === "function"
      ) {
        try {
          Promise.resolve(videoTrack.applyConstraints({ advanced: [{ zoom: minZoom }] })).catch(() => {});
        } catch {
          // Ignore zoom reset errors during shutdown
        }
      }
      if (typeof activeStream.getTracks === "function") {
        for (const track of activeStream.getTracks()) {
          try {
            track.stop();
          } catch {
            // Ignore track stop errors
          }
        }
      }
    }
    activeStream = null;
    if (torchSupported || torchEnabled || torchChecked) {
      torchSupported = false;
      torchEnabled = false;
      torchChecked = false;
      emitTorchState();
    }
    if (zoomSupported || zoomChecked || currentZoom !== 1 || panXPercent !== 0 || panYPercent !== 0) {
      zoomSupported = false;
      zoomMode = "none";
      zoomChecked = false;
      minZoom = 1;
      maxZoom = 1;
      currentZoom = 1;
      distanceState = "scanning";
      coverageRatio = 0;
      isCentered = false;
      panXPercent = 0;
      panYPercent = 0;
      displayScale = 1;
      emitZoomState();
    }
    if (videoEl) {
      try {
        if (videoEl.style) videoEl.style.transform = "";
        videoEl.pause?.();
        videoEl.srcObject = null;
      } catch {
        // Ignore video cleanup errors
      }
    }
  };

  const stop = () => {
    running = false;
    scanningFrame = false;
    if (scanTimer !== null) {
      clearTimeout(scanTimer);
      scanTimer = null;
    }
    stopTracks();
  };

  const scanSingleFrame = async ({ decoder, detector }) => {
    if (!running || !videoEl) return "";

    const vw = Number(videoEl.videoWidth || videoEl.width || 0);
    const vh = Number(videoEl.videoHeight || videoEl.height || 0);

    if (detector && typeof detector.detect === "function") {
      try {
        const found = await detector.detect(videoEl);
        const first = found?.[0] || null;
        if (first) {
          const bounds = extractQrBoundsFromDetection(first, vw || 720, vh || 720);
          if (bounds && autoZoomActive) {
            await applyAutoZoomForBounds(bounds);
          }
          const val = String(first.rawValue || "").trim();
          if (val) return val;
        }
      } catch {
        // Fall through to canvas + jsQR decoding
      }
    }

    if (!canvasEl) return "";
    if (vw <= 0 || vh <= 0) return "";

    const scale = Math.min(1, 720 / Math.max(vw, vh));
    canvasEl.width = Math.max(1, Math.round(vw * scale));
    canvasEl.height = Math.max(1, Math.round(vh * scale));
    const ctx2d = canvasEl.getContext?.("2d", { willReadFrequently: true });
    if (!ctx2d) return "";

    // In digital zoom mode, crop the zoomed centered ROI from the video feed for higher QR detail
    if (zoomMode === "digital" && currentZoom > 1.02) {
      const cropW = vw / currentZoom;
      const cropH = vh / currentZoom;
      const targetCenterX = clampNumber(0.5 - panXPercent / 100, 0.1, 0.9) * vw;
      const targetCenterY = clampNumber(0.5 - panYPercent / 100, 0.1, 0.9) * vh;
      const sx = clampNumber(targetCenterX - cropW / 2, 0, Math.max(0, vw - cropW));
      const sy = clampNumber(targetCenterY - cropH / 2, 0, Math.max(0, vh - cropH));
      ctx2d.drawImage(videoEl, sx, sy, cropW, cropH, 0, 0, canvasEl.width, canvasEl.height);
    } else {
      ctx2d.drawImage(videoEl, 0, 0, canvasEl.width, canvasEl.height);
    }

    const imageData = ctx2d.getImageData(0, 0, canvasEl.width, canvasEl.height);
    let decodedText = "";
    let detectedBounds = null;

    if (typeof decoder === "function") {
      try {
        const rawRes = decoder(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "attemptBoth"
        });
        if (rawRes && typeof rawRes === "object") {
          decodedText = String(rawRes.data || "").trim();
          detectedBounds = extractQrBoundsFromDetection(rawRes, imageData.width, imageData.height);
        } else if (typeof rawRes === "string") {
          decodedText = rawRes.trim();
        }
      } catch {
        decodedText = decodeQrFromImageData(imageData, { customDecoder: decoder });
      }
      if (!decodedText) {
        decodedText = decodeQrFromImageData(imageData, { customDecoder: decoder });
      }
    }

    if (autoZoomActive) {
      if (detectedBounds) {
        await applyAutoZoomForBounds(detectedBounds);
      } else if (!decodedText) {
        const candidateDetector =
          typeof zoomCandidateDetector === "function"
            ? zoomCandidateDetector
            : detectQrCandidateBoundsFromImageData;
        const candidateBounds = candidateDetector(imageData);
        if (candidateBounds) {
          await applyAutoZoomForBounds(candidateBounds);
        }
      }
    }

    return decodedText;
  };

  const start = async () => {
    stop();
    const requestMedia =
      typeof getUserMedia === "function"
        ? getUserMedia
        : typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia
        ? (constraints) => navigator.mediaDevices.getUserMedia(constraints)
        : null;

    if (!requestMedia) {
      onError("Camera access is unavailable on this browser or device. Use the 'Upload QR Image' option below instead.");
      return false;
    }

    running = true;
    lastAutoZoomAt = 0;
    onStatus("Starting camera...");

    try {
      activeStream = await requestMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false
      });
    } catch (err) {
      running = false;
      const errName = String(err?.name || "");
      const friendly =
        errName === "NotAllowedError" || errName === "PermissionDeniedError"
          ? "Camera permission was denied. Allow camera access in your browser settings or upload a QR image below."
          : errName === "NotFoundError" || errName === "DevicesNotFoundError"
          ? "No camera was found on this device. You can upload a QR image below instead."
          : err?.message || "Unable to open the camera. You can upload a QR image below instead.";
      onError(friendly);
      return false;
    }

    if (!running) {
      stopTracks();
      return false;
    }

    const activeVideoTrack = getActiveVideoTrack();
    torchSupported = detectTorchSupportSync(activeVideoTrack);
    torchEnabled = false;
    torchChecked = false;
    emitTorchState();

    const initialZoom = detectZoomCapabilitiesSync(activeVideoTrack);
    zoomSupported = initialZoom.supported;
    zoomMode = initialZoom.mode;
    minZoom = initialZoom.minZoom;
    maxZoom = initialZoom.maxZoom;
    zoomStep = initialZoom.step;
    currentZoom = minZoom;
    zoomChecked = false;
    distanceState = "scanning";
    coverageRatio = 0;
    isCentered = false;
    panXPercent = 0;
    panYPercent = 0;
    displayScale = 1;
    emitZoomState();

    if (videoEl) {
      videoEl.srcObject = activeStream;
      videoEl.setAttribute?.("playsinline", "true");
      videoEl.muted = true;
      if (typeof videoEl.addEventListener === "function") {
        const onVideoReadyProbe = () => {
          refreshTorchSupport().catch(() => {});
          refreshZoomCapabilities().catch(() => {});
        };
        videoEl.addEventListener("loadedmetadata", onVideoReadyProbe, { once: true });
        videoEl.addEventListener("playing", onVideoReadyProbe, { once: true });
        detachVideoTorchListeners = () => {
          videoEl.removeEventListener?.("loadedmetadata", onVideoReadyProbe);
          videoEl.removeEventListener?.("playing", onVideoReadyProbe);
        };
      }
      try {
        await videoEl.play?.();
      } catch {
        // Some browsers resolve play asynchronously after metadata loads
      }
    }

    // Re-check torch & zoom capabilities after playback starts (some mobile devices populate capabilities lazily)
    await refreshTorchSupport();
    await refreshZoomCapabilities();

    const detector =
      barcodeDetector ||
      (typeof globalThis !== "undefined" && typeof globalThis.BarcodeDetector === "function"
        ? new globalThis.BarcodeDetector({ formats: ["qr_code"] })
        : null);

    let decoder = typeof customDecoder === "function" ? customDecoder : null;
    if (!decoder && !detector) {
      try {
        decoder = await loadQrDecoderRuntime({ customLoader });
      } catch {
        // Will fail gracefully below if neither decoder nor detector is ready
      }
    } else if (!decoder) {
      // Preload jsQR lazily in background as backup for BarcodeDetector
      loadQrDecoderRuntime({ customLoader })
        .then((fn) => {
          decoder = fn;
        })
        .catch(() => {});
    }

    if (!detector && !decoder) {
      stop();
      onError("QR scanner engine could not load. Check your connection or upload a QR image below.");
      return false;
    }

    onStatus("Point your camera at the STAR ARTIST STUDIO UPI QR code...");

    const tick = async () => {
      if (!running) return;
      if (!scanningFrame) {
        scanningFrame = true;
        try {
          onScanAttempt();
          const decoded = await scanSingleFrame({ decoder, detector });
          if (decoded && running) {
            stop();
            onDetected(decoded);
            return;
          }
        } catch {
          // Keep scanning next frame
        } finally {
          scanningFrame = false;
        }
      }
      if (running) {
        scanTimer = setTimeout(tick, Math.max(60, Number(scanIntervalMs) || 180));
      }
    };

    scanTimer = setTimeout(tick, 120);
    return true;
  };

  const setTorch = async (nextEnabled) => {
    const desired = Boolean(nextEnabled);
    const track = getActiveVideoTrack();
    if (!running || !track || typeof track.applyConstraints !== "function") {
      torchSupported = false;
      torchEnabled = false;
      emitTorchState();
      return {
        ok: false,
        supported: false,
        enabled: false,
        reason: "Flashlight is only available while the camera is active."
      };
    }
    try {
      await track.applyConstraints({ advanced: [{ torch: desired }] });
      torchSupported = true;
      torchEnabled = desired;
      emitTorchState();
      return { ok: true, supported: true, enabled: torchEnabled };
    } catch (err) {
      try {
        await track.applyConstraints({ torch: desired });
        torchSupported = true;
        torchEnabled = desired;
        emitTorchState();
        return { ok: true, supported: true, enabled: torchEnabled };
      } catch (fallbackErr) {
        const caps = typeof track.getCapabilities === "function" ? (() => { try { return track.getCapabilities(); } catch { return null; } })() : null;
        const supportsFillLight =
          Array.isArray(caps?.fillLightMode) &&
          (caps.fillLightMode.includes("flash") || caps.fillLightMode.includes("torch"));
        if (supportsFillLight) {
          const mode = desired
            ? caps.fillLightMode.includes("torch")
              ? "torch"
              : "flash"
            : "off";
          try {
            await track.applyConstraints({ advanced: [{ fillLightMode: mode }] });
            torchSupported = true;
            torchEnabled = desired;
            emitTorchState();
            return { ok: true, supported: true, enabled: torchEnabled };
          } catch {
            // Fall through to error handling below
          }
        }
        torchEnabled = false;
        torchChecked = true;
        const errName = String(fallbackErr?.name || err?.name || "");
        if (
          typeof track.getCapabilities !== "function" ||
          errName === "OverconstrainedError" ||
          errName === "NotSupportedError" ||
          errName === "TypeError"
        ) {
          torchSupported = false;
        }
        emitTorchState();
        return {
          ok: false,
          supported: torchSupported,
          enabled: false,
          checked: torchChecked,
          reason:
            fallbackErr?.message ||
            err?.message ||
            "Flashlight / torch mode is not supported on this device or camera."
        };
      }
    }
  };

  const toggleTorch = async () => setTorch(!torchEnabled);

  return {
    start,
    stop,
    isRunning: () => running,
    isTorchSupported: () => torchSupported,
    isTorchEnabled: () => torchEnabled,
    refreshTorchSupport,
    setTorch,
    toggleTorch,
    getZoomState,
    refreshZoomCapabilities,
    setZoom,
    resetZoom,
    setAutoZoomEnabled,
    toggleAutoZoom,
    applyAutoZoomForBounds
  };
}
