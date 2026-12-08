/**
 * STAR ARTIST STUDIO — Spark-Free (₹0) Email Relay Client Module
 * ==============================================================
 * Connects Web PWA actions to the Admin-configured Google Apps Script Web App URL
 * stored in Firestore `studioConfig/emailRelay`.
 *
 * SECURITY GUARANTEES:
 * - Zero Gmail passwords, SMTP credentials, or API secrets in frontend code.
 * - Strict allowlist validating `https://script.google.com/macros/s/<id>/exec` URLs only.
 * - Authenticates every request with the caller's live Firebase Auth ID Token.
 * - Uses `Content-Type: text/plain;charset=utf-8` so Google Apps Script accepts cross-origin
 *   POST requests cleanly without CORS preflight failures.
 * - Non-blocking: never breaks user booking/registration flows if relay is unconfigured or offline.
 */

export const APPS_SCRIPT_RELAY_URL_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{10,200}\/exec$/;

export const SPARK_EMAIL_EVENT_TYPES = Object.freeze([
  "new_booking",
  "booking_status_changed",
  "new_model_application",
  "model_status_changed",
  "creator_registered",
  "creator_booking_created",
  "creator_booking_status_changed",
  "professional_hiring_created",
  "outsourcing_request_created",
  "payment_submitted",
  "payment_status_changed",
  "admin_test_email"
]);

export const DEFAULT_SPARK_EMAIL_RELAY_CONFIG = Object.freeze({
  enabled: false,
  relayUrl: "",
  notifyAdminOnNew: true,
  notifyCreatorOnReg: true,
  notifyModelStatus: true,
  notifyWeddingBooking: true,
  notifyProHiring: true,
  notifyPayments: true,
  notifyCreatorBookingStatus: true
});

export function isValidAppsScriptRelayUrl(rawUrl) {
  const clean = String(rawUrl || "").trim();
  return clean === "" || APPS_SCRIPT_RELAY_URL_RE.test(clean);
}

export function normalizeSparkEmailRelayConfig(raw = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const cleanUrl = String(src.relayUrl || "").trim();
  return {
    enabled: Boolean(src.enabled) && APPS_SCRIPT_RELAY_URL_RE.test(cleanUrl),
    relayUrl: APPS_SCRIPT_RELAY_URL_RE.test(cleanUrl) ? cleanUrl : "",
    notifyAdminOnNew: src.notifyAdminOnNew !== false,
    notifyCreatorOnReg: src.notifyCreatorOnReg !== false,
    notifyModelStatus: src.notifyModelStatus !== false,
    notifyWeddingBooking: src.notifyWeddingBooking !== false,
    notifyProHiring: src.notifyProHiring !== false,
    notifyPayments: src.notifyPayments !== false,
    notifyCreatorBookingStatus: src.notifyCreatorBookingStatus !== false
  };
}

export function isRelayEventEnabled(config, eventType) {
  const cfg = normalizeSparkEmailRelayConfig(config);
  if (!cfg.enabled || !cfg.relayUrl) return false;
  switch (eventType) {
    case "new_booking":
    case "new_model_application":
    case "creator_booking_created":
      return cfg.notifyAdminOnNew;
    case "creator_registered":
      return cfg.notifyCreatorOnReg || cfg.notifyAdminOnNew;
    case "model_status_changed":
      return cfg.notifyModelStatus;
    case "booking_status_changed":
      return cfg.notifyWeddingBooking;
    case "professional_hiring_created":
    case "outsourcing_request_created":
      return cfg.notifyProHiring;
    case "payment_submitted":
    case "payment_status_changed":
      return cfg.notifyPayments;
    case "creator_booking_status_changed":
      return cfg.notifyCreatorBookingStatus;
    case "admin_test_email":
      return true;
    default:
      return false;
  }
}

export const SPARK_RELAY_TIMEOUT_MS = 15000;

/**
 * Dispatches a single authenticated event to the Google Apps Script Gmail Relay.
 */
export async function dispatchSparkEmailEvent({
  relayConfig = DEFAULT_SPARK_EMAIL_RELAY_CONFIG,
  eventType = "",
  docId = "",
  idToken = "",
  timeoutMs = SPARK_RELAY_TIMEOUT_MS,
  fetchImpl = typeof fetch === "function" ? fetch : null
} = {}) {
  if (!SPARK_EMAIL_EVENT_TYPES.includes(eventType)) {
    return { ok: false, sent: false, skipped: true, reason: "unsupported_event_type" };
  }
  const cfg = normalizeSparkEmailRelayConfig(relayConfig);
  if (!isRelayEventEnabled(cfg, eventType)) {
    return { ok: false, sent: false, skipped: true, reason: "relay_disabled_or_unconfigured" };
  }
  const cleanToken = String(idToken || "").trim();
  if (!cleanToken) {
    return { ok: false, sent: false, skipped: true, reason: "missing_id_token" };
  }
  if (eventType !== "admin_test_email" && !/^[a-zA-Z0-9_-]{3,128}$/.test(String(docId || "").trim())) {
    return { ok: false, sent: false, skipped: true, reason: "invalid_doc_id" };
  }
  if (typeof fetchImpl !== "function") {
    return { ok: false, sent: false, skipped: true, reason: "fetch_unavailable" };
  }

  const effectiveTimeoutMs = Math.max(1, Number(timeoutMs) || SPARK_RELAY_TIMEOUT_MS);
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), effectiveTimeoutMs) : null;

  try {
    const fetchOpts = {
      method: "POST",
      // text/plain avoids CORS preflight OPTIONS on Google Apps Script Web Apps
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        eventType,
        docId: String(docId || "").trim(),
        idToken: cleanToken
      })
    };
    if (controller) {
      fetchOpts.signal = controller.signal;
    }
    const response = await fetchImpl(cfg.relayUrl, fetchOpts);
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      return {
        ok: response.ok,
        sent: response.ok,
        status: response.status,
        reason: response.ok ? "sent" : "non_json_response"
      };
    }
  } catch (err) {
    if (err?.name === "AbortError") {
      return {
        ok: false,
        sent: false,
        reason: "request_timeout",
        message: `Email relay request timed out after ${Math.round(effectiveTimeoutMs / 1000)}s.`
      };
    }
    return {
      ok: false,
      sent: false,
      reason: "network_error",
      message: String(err?.message || err || "Network error").slice(0, 180)
    };
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
  }
}

function escapeHtmlSafe(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Renders the Black & Gold Admin Dashboard panel for configuring & testing
 * the ₹0 Spark-Free Google Apps Script Gmail Email Relay across all 7 alert types.
 */
export function renderSparkEmailRelayPanelHtml({
  relayConfig = DEFAULT_SPARK_EMAIL_RELAY_CONFIG,
  isSaving = false,
  isTesting = false,
  lastTestResult = null,
  escapeHtml = escapeHtmlSafe
} = {}) {
  const cfg = normalizeSparkEmailRelayConfig(relayConfig);
  const isConfigured = Boolean(cfg.enabled && cfg.relayUrl);

  const testBannerHtml = lastTestResult
    ? `<div class="studio-card" style="margin-top:12px;padding:12px 14px;border-color:${lastTestResult.ok ? "rgba(52,211,153,0.55)" : "rgba(248,113,113,0.55)"};background:${lastTestResult.ok ? "rgba(16,185,129,0.08)" : "rgba(239,68,68,0.08)"};">
        <strong style="color:${lastTestResult.ok ? "#6ee7b7" : "#fca5a5"};">
          ${escapeHtml(lastTestResult.ok ? "Live Test Email Sent via Gmail Relay!" : `Relay Test Notice: ${lastTestResult.reason || "Check Relay URL"}`)}
        </strong>
        ${
          lastTestResult.remainingDailyQuota !== undefined
            ? `<div style="font-size:0.84rem;color:var(--text-secondary);margin-top:4px;">Remaining Gmail Free Daily Quota: <strong style="color:var(--gold-light);">${escapeHtml(String(lastTestResult.remainingDailyQuota))} / 100</strong></div>`
            : ""
        }
        ${
          lastTestResult.message
            ? `<div style="font-size:0.82rem;color:var(--text-muted);margin-top:4px;">${escapeHtml(lastTestResult.message)}</div>`
            : ""
        }
      </div>`
    : "";

  return `
    <section id="sparkEmailRelayCard" class="studio-card" style="margin-top:16px;border-color:rgba(212,175,55,0.45);" aria-labelledby="sparkEmailRelayHeading">
      <div class="admin-alerts-header">
        <div>
          <span class="eyebrow">SPARK FREE PLAN (₹0) • ZERO SECRETS IN APP</span>
          <h3 id="sparkEmailRelayHeading" style="margin:6px 0 4px;color:var(--gold);">Gmail + Google Apps Script Email Relay (All 7 Alerts)</h3>
          <p style="margin:0;color:var(--text-secondary);font-size:0.88rem;">
            Sends real Admin &amp; User emails via your Gmail Apps Script Web App with live Firebase Auth ID Token verification, anti-spam rate limiting, and zero passwords in client code.
          </p>
        </div>
        <div class="admin-alerts-status-box">
          <span class="admin-alert-live-pill ${isConfigured ? "is-active" : "is-paused"}">
            ${isConfigured ? "RELAY CONNECTED" : "SETUP REQUIRED"}
          </span>
          <span class="admin-alert-recipient-chip">Quota: 100 emails/day (Free Gmail)</span>
        </div>
      </div>

      <form id="sparkEmailRelayForm" class="form-grid" style="margin-top:14px;">
        <div class="field full">
          <label for="sparkRelayUrlInput">Google Apps Script Web App URL (<code>https://script.google.com/macros/s/.../exec</code>)</label>
          <input
            id="sparkRelayUrlInput"
            type="url"
            class="input"
            placeholder="https://script.google.com/macros/s/AKfycb.../exec"
            value="${escapeHtml(cfg.relayUrl)}"
          />
          <small style="color:var(--text-muted);">Deploy <code>apps-script/EmailRelay.gs</code> from your <code>chanderstudio0@gmail.com</code> account and paste the Web App URL here.</small>
        </div>

        <div class="admin-alerts-toggles-grid" style="grid-column:1 / -1;">
          <label class="admin-alert-toggle-row">
            <input id="sparkRelayEnabled" type="checkbox" ${cfg.enabled ? "checked" : ""} />
            <span><strong>Enable Live Spark-Free Email Relay</strong><small>Master switch for both Website &amp; Android App</small></span>
          </label>
          <label class="admin-alert-toggle-row">
            <input id="sparkRelayAdminNew" type="checkbox" ${cfg.notifyAdminOnNew ? "checked" : ""} />
            <span><strong>1. Admin New Registration &amp; Booking</strong><small>Bookings, 18+ Models, Creators &amp; Company requests</small></span>
          </label>
          <label class="admin-alert-toggle-row">
            <input id="sparkRelayCreatorReg" type="checkbox" ${cfg.notifyCreatorOnReg ? "checked" : ""} />
            <span><strong>2. Creator Registration Confirmation</strong><small>Welcome email to Content Creator + Admin alert</small></span>
          </label>
          <label class="admin-alert-toggle-row">
            <input id="sparkRelayModelStatus" type="checkbox" ${cfg.notifyModelStatus ? "checked" : ""} />
            <span><strong>3. Model Approval / Rejection</strong><small>Notifies 18+ model applicant on Admin decision</small></span>
          </label>
          <label class="admin-alert-toggle-row">
            <input id="sparkRelayWedding" type="checkbox" ${cfg.notifyWeddingBooking ? "checked" : ""} />
            <span><strong>4. Wedding Booking Confirmation</strong><small>Customer receipt + Admin confirmation email</small></span>
          </label>
          <label class="admin-alert-toggle-row">
            <input id="sparkRelayProHiring" type="checkbox" ${cfg.notifyProHiring ? "checked" : ""} />
            <span><strong>5. Pro Hiring &amp; Outsourcing</strong><small>Admin &amp; requester alerts for Pro Network requests</small></span>
          </label>
          <label class="admin-alert-toggle-row">
            <input id="sparkRelayPayments" type="checkbox" ${cfg.notifyPayments ? "checked" : ""} />
            <span><strong>6. Payment Submitted / Approved / Rejected</strong><small>UPI UTR submission &amp; Admin verification emails</small></span>
          </label>
          <label class="admin-alert-toggle-row">
            <input id="sparkRelayCreatorBooking" type="checkbox" ${cfg.notifyCreatorBookingStatus ? "checked" : ""} />
            <span><strong>7. Creator Booking Approved / Rejected</strong><small>Notifies Content Creator when Admin reviews shoot</small></span>
          </label>
        </div>

        <div class="admin-alerts-settings-footer" style="grid-column:1 / -1;">
          <button id="saveSparkRelayBtn" type="submit" class="btn-gold btn-sm" ${isSaving ? "disabled" : ""}>
            ${isSaving ? "Saving Relay Settings..." : "Save Relay Settings"}
          </button>
          <button id="testSparkRelayBtn" type="button" class="btn-outline btn-sm" data-spark-relay-test="true" ${isTesting || !isConfigured ? "disabled" : ""}>
            ${isTesting ? "Sending Live Test Email..." : "Send Live Test Email"}
          </button>
        </div>
      </form>
      ${testBannerHtml}
    </section>
  `;
}
