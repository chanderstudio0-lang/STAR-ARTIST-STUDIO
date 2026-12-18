import { formatInrCurrency } from "./wedding-packages.js";

export const WEDDING_VIDEO_ONLY_PACKAGE_ID = "wedding_video_only";
export const WEDDING_VIDEO_ONLY_BOOKING_VALUE = "Wedding Video Shoot Only";
export const WEDDING_VIDEO_ONLY_STORAGE_KEY = "star_artist_wedding_video_only_config_v1";
export const WEDDING_ALBUM_PRICING_STORAGE_KEY = "star_artist_wedding_album_pricing_v1";
export const WEDDING_ALBUM_ORDER_MARKER = "[WEDDING_ALBUM_ORDER_V1]";

export const ALBUM_ORDER_STATUSES = Object.freeze([
  "Pending",
  "Confirmed",
  "In Progress",
  "Completed",
  "Delivered",
  "Cancelled"
]);

export const ALBUM_SIZES = Object.freeze([
  { id: "12x18", labelEn: "12×18 Inch", labelHi: "12×18 इंच" },
  { id: "12x24", labelEn: "12×24 Inch", labelHi: "12×24 इंच" },
  { id: "14x18", labelEn: "14×18 Inch", labelHi: "14×18 इंच" },
  { id: "12x36", labelEn: "12×36 Inch", labelHi: "12×36 इंच" }
]);

export const ALBUM_PAPER_TYPES = Object.freeze([
  { id: "glossy", labelEn: "Glossy", labelHi: "ग्लॉसी (Glossy)" },
  { id: "matte", labelEn: "Matte", labelHi: "मैट (Matte)" },
  { id: "silky_matt", labelEn: "Silky Matt", labelHi: "सिल्की मैट (Silky Matt)" },
  { id: "hd_ntr", labelEn: "HD NTR", labelHi: "HD NTR" },
  { id: "luster", labelEn: "Luster", labelHi: "लस्टर (Luster)" },
  { id: "velvet", labelEn: "Velvet", labelHi: "वेलवेट (Velvet)" },
  { id: "metallic", labelEn: "Metallic", labelHi: "मैटेलिक (Metallic)" },
  { id: "embossed", labelEn: "Embossed", labelHi: "एम्बॉस्ड (Embossed)" }
]);

export const ALBUM_COVER_TYPES = Object.freeze([
  { id: "normal", labelEn: "Normal Cover", labelHi: "नॉर्मल कवर (Normal Cover)" },
  { id: "leather", labelEn: "Leather Cover", labelHi: "लेदर कवर (Leather Cover)" },
  { id: "crystal", labelEn: "Crystal Cover", labelHi: "क्रिस्टल कवर (Crystal Cover)" },
  { id: "acrylic", labelEn: "Acrylic Cover", labelHi: "एक्रिलिक कवर (Acrylic Cover)" },
  { id: "designer", labelEn: "Designer Cover", labelHi: "डिज़ाइनर कवर (Designer Cover)" },
  { id: "luxury", labelEn: "Luxury Cover", labelHi: "लक्ज़री कवर (Luxury Cover)" }
]);

export const ALBUM_BOX_TYPES = Object.freeze([
  { id: "normal", labelEn: "Normal Box", labelHi: "नॉर्मल बॉक्स (Normal Box)" },
  { id: "premium", labelEn: "Premium Box", labelHi: "प्रीमियम बॉक्स (Premium Box)" },
  { id: "luxury", labelEn: "Luxury Box", labelHi: "लक्ज़री बॉक्स (Luxury Box)" }
]);

export const DEFAULT_WEDDING_VIDEO_ONLY_CONFIG = Object.freeze({
  id: WEDDING_VIDEO_ONLY_PACKAGE_ID,
  packageNameEn: "Wedding Video Shoot Only",
  packageNameHi: "वेडिंग वीडियो शूट ओनली (केवल वीडियो)",
  priceInr: 12000,
  available: true,
  includedEn: Object.freeze([
    "Only Wedding Video Shooting included",
    "Photography is NOT included",
    "Wedding Photography or Photo Album are NOT included in this package"
  ]),
  includedHi: Object.freeze([
    "केवल Wedding Video Shooting शामिल है",
    "Photography शामिल नहीं होगी",
    "Wedding Photography या Photo Album इस पैकेज में शामिल नहीं होंगे"
  ])
});

export const DEFAULT_WEDDING_ALBUM_PRICING = Object.freeze({
  "12x18": Object.freeze({
    papers: Object.freeze({
      glossy: 200,
      matte: 200,
      silky_matt: 250,
      hd_ntr: 250,
      luster: 300,
      velvet: 300,
      metallic: 350,
      embossed: 400
    }),
    covers: Object.freeze({
      normal: 750,
      leather: 1000,
      crystal: 1250,
      acrylic: 1500,
      designer: 1750,
      luxury: 2250
    }),
    boxes: Object.freeze({
      normal: 500,
      premium: 750,
      luxury: 1000
    })
  }),
  "12x24": Object.freeze({
    papers: Object.freeze({
      glossy: 250,
      matte: 300,
      silky_matt: 300,
      hd_ntr: 350,
      luster: 400,
      velvet: 400,
      metallic: 450,
      embossed: 550
    }),
    covers: Object.freeze({
      normal: 1000,
      leather: 1350,
      crystal: 1700,
      acrylic: 2000,
      designer: 2350,
      luxury: 3000
    }),
    boxes: Object.freeze({
      normal: 700,
      premium: 1000,
      luxury: 1350
    })
  }),
  "14x18": Object.freeze({
    papers: Object.freeze({
      glossy: 250,
      matte: 250,
      silky_matt: 300,
      hd_ntr: 300,
      luster: 350,
      velvet: 350,
      metallic: 400,
      embossed: 450
    }),
    covers: Object.freeze({
      normal: 900,
      leather: 1200,
      crystal: 1500,
      acrylic: 1750,
      designer: 2050,
      luxury: 2650
    }),
    boxes: Object.freeze({
      normal: 600,
      premium: 900,
      luxury: 1200
    })
  }),
  "12x36": Object.freeze({
    papers: Object.freeze({
      glossy: 350,
      matte: 400,
      silky_matt: 450,
      hd_ntr: 500,
      luster: 550,
      velvet: 600,
      metallic: 700,
      embossed: 800
    }),
    covers: Object.freeze({
      normal: 1500,
      leather: 2000,
      crystal: 2500,
      acrylic: 3000,
      designer: 3500,
      luxury: 4500
    }),
    boxes: Object.freeze({
      normal: 1000,
      premium: 1500,
      luxury: 2000
    })
  })
});

function defaultEscapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function parsePositiveInt(val, fallback) {
  const n = Number.parseInt(String(val ?? "").replace(/[^\d]/g, ""), 10);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(n, 5000000);
}

export function cloneWeddingAlbumPricing(source = DEFAULT_WEDDING_ALBUM_PRICING) {
  const out = {};
  ALBUM_SIZES.forEach((sz) => {
    const defSize = DEFAULT_WEDDING_ALBUM_PRICING[sz.id];
    const srcSize = source && typeof source === "object" ? source[sz.id] : null;
    const papers = {};
    ALBUM_PAPER_TYPES.forEach((p) => {
      papers[p.id] = parsePositiveInt(srcSize?.papers?.[p.id], defSize.papers[p.id]);
    });
    const covers = {};
    ALBUM_COVER_TYPES.forEach((c) => {
      covers[c.id] = parsePositiveInt(srcSize?.covers?.[c.id], defSize.covers[c.id]);
    });
    const boxes = {};
    ALBUM_BOX_TYPES.forEach((b) => {
      boxes[b.id] = parsePositiveInt(srcSize?.boxes?.[b.id], defSize.boxes[b.id]);
    });
    out[sz.id] = { papers, covers, boxes };
  });
  return out;
}

export function normalizeWeddingVideoOnlyConfig(raw = null) {
  const priceInr = parsePositiveInt(raw?.priceInr, DEFAULT_WEDDING_VIDEO_ONLY_CONFIG.priceInr);
  const available = typeof raw?.available === "boolean" ? raw.available : true;
  return {
    ...DEFAULT_WEDDING_VIDEO_ONLY_CONFIG,
    priceInr,
    priceFormatted: formatInrCurrency(priceInr),
    available,
    updatedAtIso: typeof raw?.updatedAtIso === "string" ? raw.updatedAtIso : ""
  };
}

export function loadWeddingVideoOnlyConfig(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  try {
    const raw = storage?.getItem?.(WEDDING_VIDEO_ONLY_STORAGE_KEY);
    if (!raw) return normalizeWeddingVideoOnlyConfig(null);
    return normalizeWeddingVideoOnlyConfig(JSON.parse(raw));
  } catch {
    return normalizeWeddingVideoOnlyConfig(null);
  }
}

export function saveWeddingVideoOnlyConfig(
  { priceInr, available },
  storage = typeof localStorage !== "undefined" ? localStorage : null
) {
  const parsedPrice = Number.parseInt(String(priceInr ?? "").replace(/[^\d]/g, ""), 10);
  if (!Number.isInteger(parsedPrice) || parsedPrice < 1000 || parsedPrice > 5000000) {
    throw new Error("Please enter a valid INR price between ₹1,000 and ₹50,00,000 for Wedding Video Shoot Only.");
  }
  const normalized = normalizeWeddingVideoOnlyConfig({
    priceInr: parsedPrice,
    available: Boolean(available),
    updatedAtIso: new Date().toISOString()
  });
  try {
    storage?.setItem?.(
      WEDDING_VIDEO_ONLY_STORAGE_KEY,
      JSON.stringify({
        priceInr: normalized.priceInr,
        available: normalized.available,
        updatedAtIso: normalized.updatedAtIso
      })
    );
  } catch {
    // Ignore restricted storage contexts
  }
  return normalized;
}

export function resetWeddingVideoOnlyConfig(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  try {
    storage?.removeItem?.(WEDDING_VIDEO_ONLY_STORAGE_KEY);
  } catch {
    // Ignore
  }
  return normalizeWeddingVideoOnlyConfig(null);
}

export function loadWeddingAlbumPricing(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  try {
    const raw = storage?.getItem?.(WEDDING_ALBUM_PRICING_STORAGE_KEY);
    if (!raw) return cloneWeddingAlbumPricing(DEFAULT_WEDDING_ALBUM_PRICING);
    return cloneWeddingAlbumPricing(JSON.parse(raw));
  } catch {
    return cloneWeddingAlbumPricing(DEFAULT_WEDDING_ALBUM_PRICING);
  }
}

export function saveWeddingAlbumPricing(
  pricingMatrix,
  storage = typeof localStorage !== "undefined" ? localStorage : null
) {
  const clean = cloneWeddingAlbumPricing(pricingMatrix);
  try {
    storage?.setItem?.(WEDDING_ALBUM_PRICING_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore restricted storage contexts
  }
  return clean;
}

export function resetWeddingAlbumPricing(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  try {
    storage?.removeItem?.(WEDDING_ALBUM_PRICING_STORAGE_KEY);
  } catch {
    // Ignore
  }
  return cloneWeddingAlbumPricing(DEFAULT_WEDDING_ALBUM_PRICING);
}

export function isWeddingVideoOnlyServiceValue(serviceType = "") {
  const lower = String(serviceType || "").trim().toLowerCase();
  return lower === WEDDING_VIDEO_ONLY_BOOKING_VALUE.toLowerCase() || lower.includes("wedding video shoot only");
}

export function getAlbumSizeMeta(sizeId) {
  return ALBUM_SIZES.find((s) => s.id === sizeId) || ALBUM_SIZES[0];
}

export function getAlbumPaperMeta(paperId) {
  return ALBUM_PAPER_TYPES.find((p) => p.id === paperId) || ALBUM_PAPER_TYPES[0];
}

export function getAlbumCoverMeta(coverId) {
  return ALBUM_COVER_TYPES.find((c) => c.id === coverId) || ALBUM_COVER_TYPES[0];
}

export function getAlbumBoxMeta(boxId) {
  return ALBUM_BOX_TYPES.find((b) => b.id === boxId) || ALBUM_BOX_TYPES[0];
}

/**
 * Pure price calculation for Wedding Album Collection.
 * Formula:
 *   Paper Total = Per Sheet Price × Number of Sheets
 *   Final Album Price = Paper Total + Cover Price + Box Price
 * IMPORTANT: Designing, GST, and Delivery Charges are NEVER auto-added here.
 */
export function calculateWeddingAlbumPrice({
  sizeId = "12x18",
  paperId = "glossy",
  sheets = 20,
  coverId = "leather",
  boxId = "premium",
  pricing = DEFAULT_WEDDING_ALBUM_PRICING
} = {}) {
  const matrix = cloneWeddingAlbumPricing(pricing);
  const sizeMeta = getAlbumSizeMeta(sizeId);
  const paperMeta = getAlbumPaperMeta(paperId);
  const coverMeta = getAlbumCoverMeta(coverId);
  const boxMeta = getAlbumBoxMeta(boxId);

  const parsedSheets = Number.parseInt(String(sheets ?? "20"), 10);
  const safeSheets = Number.isFinite(parsedSheets) ? Math.min(Math.max(parsedSheets, 1), 300) : 20;

  const sizeTable = matrix[sizeMeta.id];
  const perSheetPrice = sizeTable.papers[paperMeta.id];
  const coverPrice = sizeTable.covers[coverMeta.id];
  const boxPrice = sizeTable.boxes[boxMeta.id];

  const paperTotal = perSheetPrice * safeSheets;
  const finalTotal = paperTotal + coverPrice + boxPrice;

  return {
    sizeId: sizeMeta.id,
    albumSize: sizeMeta.labelEn,
    albumSizeHi: sizeMeta.labelHi,
    paperId: paperMeta.id,
    paperQuality: paperMeta.labelEn,
    paperQualityHi: paperMeta.labelHi,
    perSheetPrice,
    sheetQuantity: safeSheets,
    coverId: coverMeta.id,
    coverType: coverMeta.labelEn,
    coverTypeHi: coverMeta.labelHi,
    coverPrice,
    boxId: boxMeta.id,
    boxType: boxMeta.labelEn,
    boxTypeHi: boxMeta.labelHi,
    boxPrice,
    paperTotal,
    finalTotal,
    extraChargesExcluded: true
  };
}

export function normalizeAlbumOrderStatus(status = "Pending") {
  const raw = String(status || "Pending").trim();
  const matched = ALBUM_ORDER_STATUSES.find((s) => s.toLowerCase() === raw.toLowerCase());
  return matched || "Pending";
}

/**
 * Maps all 6 Album Order statuses to valid Firestore `bookings/{bookingId}.status`
 * values allowed by existing unmodified `firestore.rules` (Option A).
 * The exact 6-state albumStatus is preserved inside the structured `notes` JSON.
 */
export function mapAlbumStatusToBookingStatus(albumStatus = "Pending") {
  const normalized = normalizeAlbumOrderStatus(albumStatus);
  switch (normalized) {
    case "Confirmed":
      return "Confirmed";
    case "In Progress":
      return "Confirmed";
    case "Completed":
      return "Completed";
    case "Delivered":
      return "Completed";
    case "Cancelled":
      return "Cancelled";
    default:
      return "Pending";
  }
}

export function buildAlbumOrderNotesPayload({
  calculation,
  orderDate = new Date().toISOString().slice(0, 10),
  orderStatus = "Pending",
  linkedBookingId = "",
  linkedBookingSummary = "",
  customerNotes = ""
}) {
  const safeStatus = normalizeAlbumOrderStatus(orderStatus);
  const safeOrderDate = String(orderDate || new Date().toISOString().slice(0, 10)).trim().slice(0, 20);
  const safeLinkedId = String(linkedBookingId || "").trim().slice(0, 64);
  const safeLinkedLabel = String(linkedBookingSummary || "").trim().slice(0, 90);
  const baseObj = {
    v: 1,
    sz: calculation.albumSize,
    szId: calculation.sizeId,
    pp: calculation.paperQuality,
    ppId: calculation.paperId,
    ps: calculation.perSheetPrice,
    sh: calculation.sheetQuantity,
    cv: calculation.coverType,
    cvId: calculation.coverId,
    cp: calculation.coverPrice,
    bx: calculation.boxType,
    bxId: calculation.boxId,
    bp: calculation.boxPrice,
    pt: calculation.paperTotal,
    ft: calculation.finalTotal,
    od: safeOrderDate,
    st: safeStatus,
    lb: safeLinkedId,
    ll: safeLinkedLabel,
    nt: ""
  };

  const prefix = `${WEDDING_ALBUM_ORDER_MARKER}`;
  const cleanNote = String(customerNotes || "").trim().replace(/\s+/g, " ");
  let serialized = `${prefix}${JSON.stringify(baseObj)}`;
  if (cleanNote) {
    const budget = Math.max(0, 960 - serialized.length);
    if (budget > 0) {
      baseObj.nt = cleanNote.slice(0, budget);
      serialized = `${prefix}${JSON.stringify(baseObj)}`;
    }
  }
  return serialized.slice(0, 995);
}

/**
 * Builds a complete Firestore `bookings/{bookingId}` payload that strictly
 * satisfies existing unmodified `firestore.rules` (Option A) and freezes
 * the calculated album prices forever so future Admin price edits NEVER alter old orders.
 */
export function buildWeddingAlbumOrderBookingPayload({
  customerName,
  phoneNumber,
  weddingDate,
  sizeId,
  paperId,
  sheets,
  coverId,
  boxId,
  linkedBookingId = "",
  linkedBookingSummary = "",
  customerNotes = "",
  orderDate = new Date().toISOString().slice(0, 10),
  pricing = DEFAULT_WEDDING_ALBUM_PRICING
}) {
  const cleanName = String(customerName || "").trim();
  const cleanPhone = String(phoneNumber || "").trim();
  const cleanDate = String(weddingDate || "").trim();
  if (cleanName.length < 2 || cleanName.length > 100) {
    throw new Error("Please enter Customer Name (2–100 characters).");
  }
  if (cleanPhone.length < 8 || cleanPhone.length > 20) {
    throw new Error("Please enter a valid Phone Number (8–20 digits).");
  }
  if (!cleanDate) {
    throw new Error("Please select Wedding Date.");
  }

  const parsedSheets = Number.parseInt(String(sheets ?? ""), 10);
  if (!Number.isInteger(parsedSheets) || parsedSheets < 1 || parsedSheets > 300) {
    throw new Error("Please enter a valid Sheet Quantity between 1 and 300.");
  }

  const calculation = calculateWeddingAlbumPrice({
    sizeId,
    paperId,
    sheets: parsedSheets,
    coverId,
    boxId,
    pricing
  });

  const safeLinkedId = String(linkedBookingId || "").trim().slice(0, 64);
  const serviceType = `Wedding Album Order — ${calculation.albumSize} (${calculation.sheetQuantity} ${calculation.paperQuality})`.slice(0, 100);
  const location = safeLinkedId
    ? `Linked Wedding Shoot Booking: ${safeLinkedId}`.slice(0, 200)
    : "Standalone Wedding Album Order";
  const notes = buildAlbumOrderNotesPayload({
    calculation,
    orderDate,
    orderStatus: "Pending",
    linkedBookingId: safeLinkedId,
    linkedBookingSummary,
    customerNotes
  });

  return {
    bookingDoc: {
      clientName: cleanName,
      contactNumber: cleanPhone,
      serviceType,
      categoryId: "wedding",
      categoryLabel: "Wedding Shoot",
      preferredDate: cleanDate.slice(0, 50),
      preferredTime: "Album Order",
      location,
      notes,
      status: "Pending"
    },
    orderSummary: {
      customerName: cleanName,
      phoneNumber: cleanPhone,
      weddingDate: cleanDate,
      albumSize: calculation.albumSize,
      paperQuality: calculation.paperQuality,
      perSheetPrice: calculation.perSheetPrice,
      sheetQuantity: calculation.sheetQuantity,
      coverType: calculation.coverType,
      boxType: calculation.boxType,
      paperTotal: calculation.paperTotal,
      coverPrice: calculation.coverPrice,
      boxPrice: calculation.boxPrice,
      finalTotal: calculation.finalTotal,
      orderDate: String(orderDate || new Date().toISOString().slice(0, 10)).slice(0, 20),
      orderStatus: "Pending",
      linkedBookingId: safeLinkedId,
      linkedBookingSummary: String(linkedBookingSummary || "").trim(),
      customerNotes: String(customerNotes || "").trim()
    }
  };
}

export function isWeddingAlbumOrderRecord(booking = null) {
  if (!booking || typeof booking !== "object") return false;
  const notes = String(booking.notes || "");
  if (notes.startsWith(WEDDING_ALBUM_ORDER_MARKER)) return true;
  const svc = String(booking.serviceType || "").toLowerCase();
  return svc.startsWith("wedding album order");
}

export function parseWeddingAlbumOrderRecord(booking = null) {
  if (!isWeddingAlbumOrderRecord(booking)) return null;
  const notes = String(booking.notes || "");
  let parsed = null;
  if (notes.startsWith(WEDDING_ALBUM_ORDER_MARKER)) {
    try {
      parsed = JSON.parse(notes.slice(WEDDING_ALBUM_ORDER_MARKER.length));
    } catch {
      parsed = null;
    }
  }
  const fallbackCreatedDate = booking.createdAt?.seconds
    ? new Date(booking.createdAt.seconds * 1000).toISOString().slice(0, 10)
    : "";

  const perSheetPrice = Number(parsed?.ps || 0);
  const sheetQuantity = Number(parsed?.sh || 0);
  const paperTotal = Number(parsed?.pt ?? perSheetPrice * sheetQuantity);
  const coverPrice = Number(parsed?.cp || 0);
  const boxPrice = Number(parsed?.bp || 0);
  const finalTotal = Number(parsed?.ft ?? paperTotal + coverPrice + boxPrice);
  const orderStatus = normalizeAlbumOrderStatus(parsed?.st || booking.status || "Pending");

  return {
    id: String(booking.id || ""),
    userId: String(booking.userId || ""),
    customerName: String(booking.clientName || ""),
    phoneNumber: String(booking.contactNumber || ""),
    weddingDate: String(booking.preferredDate || ""),
    albumSize: String(parsed?.sz || "12×18 Inch"),
    sizeId: String(parsed?.szId || "12x18"),
    paperQuality: String(parsed?.pp || "Glossy"),
    paperId: String(parsed?.ppId || "glossy"),
    perSheetPrice,
    sheetQuantity,
    coverType: String(parsed?.cv || "Normal Cover"),
    coverId: String(parsed?.cvId || "normal"),
    boxType: String(parsed?.bx || "Normal Box"),
    boxId: String(parsed?.bxId || "normal"),
    paperTotal,
    coverPrice,
    boxPrice,
    finalTotal,
    orderDate: String(parsed?.od || fallbackCreatedDate || "—"),
    orderStatus,
    firestoreStatus: String(booking.status || "Pending"),
    linkedBookingId: String(parsed?.lb || ""),
    linkedBookingSummary: String(parsed?.ll || ""),
    customerNotes: String(parsed?.nt || ""),
    rawNotes: notes
  };
}

/**
 * Updates ONLY the orderStatus inside the frozen album notes payload.
 * Guarantees frozen prices (ps, cp, bp, pt, ft) are NEVER recalculated or modified.
 */
export function updateAlbumOrderStatusInNotes(existingNotes = "", nextAlbumStatus = "Pending") {
  const safeStatus = normalizeAlbumOrderStatus(nextAlbumStatus);
  const raw = String(existingNotes || "");
  if (!raw.startsWith(WEDDING_ALBUM_ORDER_MARKER)) {
    return raw;
  }
  try {
    const obj = JSON.parse(raw.slice(WEDDING_ALBUM_ORDER_MARKER.length));
    obj.st = safeStatus;
    return `${WEDDING_ALBUM_ORDER_MARKER}${JSON.stringify(obj)}`.slice(0, 995);
  } catch {
    return raw;
  }
}

export function getAlbumOrderStatusLabel(status, lang = "en") {
  const s = normalizeAlbumOrderStatus(status);
  if (lang !== "hi") return s;
  switch (s) {
    case "Pending":
      return "पेंडिंग (Pending)";
    case "Confirmed":
      return "कन्फर्म (Confirmed)";
    case "In Progress":
      return "प्रगति पर (In Progress)";
    case "Completed":
      return "पूर्ण (Completed)";
    case "Delivered":
      return "डिलीवर (Delivered)";
    case "Cancelled":
      return "रद्द (Cancelled)";
    default:
      return s;
  }
}

export function getAlbumOrderStatusBadgeClass(status) {
  const s = normalizeAlbumOrderStatus(status);
  switch (s) {
    case "Confirmed":
      return "status-confirmed";
    case "In Progress":
      return "status-in-progress";
    case "Completed":
      return "status-completed";
    case "Delivered":
      return "status-delivered";
    case "Cancelled":
      return "status-cancelled";
    default:
      return "status-pending";
  }
}

export function renderWeddingVideoOnlyCardHtml({
  config = DEFAULT_WEDDING_VIDEO_ONLY_CONFIG,
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const cfg = normalizeWeddingVideoOnlyConfig(config);
  const isHi = lang === "hi";
  const points = isHi ? cfg.includedHi : cfg.includedEn;
  const statusPill = cfg.available
    ? `<span class="badge status-confirmed">${escapeHtml(isHi ? "उपलब्ध (Available)" : "Available")}</span>`
    : `<span class="badge status-cancelled">${escapeHtml(isHi ? "अस्थायी रूप से अनुपलब्ध" : "Currently Unavailable")}</span>`;

  return `
    <article class="studio-card wedding-video-only-card" data-testid="wedding-video-only-card">
      <div class="wedding-video-only-head">
        <div>
          <span class="eyebrow">${escapeHtml(isHi ? "अलग वेडिंग वीडियो पैकेज • केवल वीडियो" : "SEPARATE VIDEO-ONLY WEDDING PACKAGE")}</span>
          <h3 class="wedding-video-only-title">${escapeHtml(isHi ? cfg.packageNameHi : cfg.packageNameEn)}</h3>
        </div>
        <div class="wedding-video-only-price-col">
          <div class="wedding-video-only-price">${escapeHtml(cfg.priceFormatted)}</div>
          ${statusPill}
        </div>
      </div>
      <div class="wedding-video-only-exclusion-banner" role="note">
        <strong>🎬 ${escapeHtml(isHi ? "स्पष्ट सूचना: केवल Wedding Video Shooting" : "Clear Notice: Wedding Video Shooting Only")}</strong>
        <span>${escapeHtml(
          isHi
            ? "इस पैकेज में Photography या Photo Album शामिल नहीं हैं। पूर्ण फोटोग्राफी + एल्बम पैकेज अलग से उपलब्ध हैं।"
            : "Photography and Photo Album are NOT included in this package. Complete Photography + Album wedding packages are available separately."
        )}</span>
      </div>
      <ul class="wedding-video-only-list">
        ${points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
      </ul>
      <div class="wedding-video-only-actions">
        ${
          cfg.available
            ? `<button type="button" class="btn-gold" data-book-wedding-video-only="true">🎬 ${escapeHtml(
                isHi ? "Wedding Video Shoot Only बुक करें" : "Book Wedding Video Shoot Only"
              )}</button>`
            : `<button type="button" class="btn-outline" disabled>🚫 ${escapeHtml(
                isHi ? "वर्तमान में बुकिंग के लिए बंद" : "Temporarily Unavailable"
              )}</button>`
        }
        <button type="button" class="btn-outline" data-open-album-designer="true">📖 ${escapeHtml(
          isHi ? "Premium Wedding Album Designer खोलें" : "Open Premium Wedding Album Designer"
        )}</button>
      </div>
    </article>`;
}

export function renderWeddingVideoOnlyBookingSummaryHtml({
  config = DEFAULT_WEDDING_VIDEO_ONLY_CONFIG,
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const cfg = normalizeWeddingVideoOnlyConfig(config);
  const isHi = lang === "hi";
  const points = isHi ? cfg.includedHi : cfg.includedEn;
  return `
    <div class="wedding-summary-card wedding-video-only-summary" data-testid="wedding-video-only-summary">
      <div class="wedding-summary-top">
        <div>
          <span class="wedding-summary-eyebrow">${escapeHtml(isHi ? "अलग वेडिंग वीडियो पैकेज" : "SEPARATE VIDEO-ONLY PACKAGE")}</span>
          <h4 class="wedding-summary-title">${escapeHtml(isHi ? cfg.packageNameHi : cfg.packageNameEn)}</h4>
        </div>
        <div class="wedding-summary-price">${escapeHtml(cfg.priceFormatted)}</div>
      </div>
      <div class="wedding-video-only-exclusion-banner">
        <strong>⚠️ ${escapeHtml(isHi ? "Photography या Photo Album शामिल नहीं" : "Photography & Photo Album NOT Included")}</strong>
        <span>${escapeHtml(
          isHi
            ? "यदि आपको वेडिंग एल्बम भी चाहिए, तो नीचे दिए गए Premium Wedding Album Collection से अलग ऑर्डर करें।"
            : "If you also need a Wedding Photo Album, order it separately using the Premium Wedding Album Collection section below."
        )}</span>
      </div>
      <ul class="wedding-summary-deliverables">
        ${points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
      </ul>
    </div>`;
}

export function renderWeddingAlbumDesignerHtml({
  selection = {},
  pricing = DEFAULT_WEDDING_ALBUM_PRICING,
  existingWeddingBookings = [],
  lastSubmittedOrder = null,
  customerDefaults = {},
  isSignedIn = false,
  isSubmitting = false,
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const isHi = lang === "hi";
  const calc = calculateWeddingAlbumPrice({
    sizeId: selection.sizeId || "12x18",
    paperId: selection.paperId || "glossy",
    sheets: selection.sheets ?? 20,
    coverId: selection.coverId || "leather",
    boxId: selection.boxId || "premium",
    pricing
  });
  const matrix = cloneWeddingAlbumPricing(pricing);
  const activeSizePricing = matrix[calc.sizeId];

  const orderMode = selection.orderMode === "linked" && existingWeddingBookings.length > 0 ? "linked" : "standalone";
  const linkedBookingId = orderMode === "linked" ? String(selection.linkedBookingId || existingWeddingBookings[0]?.id || "") : "";

  const sizeOptionsHtml = ALBUM_SIZES.map(
    (s) =>
      `<option value="${escapeHtml(s.id)}" ${s.id === calc.sizeId ? "selected" : ""}>${escapeHtml(
        isHi ? s.labelHi : s.labelEn
      )}</option>`
  ).join("");

  const paperOptionsHtml = ALBUM_PAPER_TYPES.map((p) => {
    const rate = activeSizePricing.papers[p.id];
    const label = `${isHi ? p.labelHi : p.labelEn} — ${formatInrCurrency(rate)} / ${isHi ? "शीट" : "sheet"}`;
    return `<option value="${escapeHtml(p.id)}" ${p.id === calc.paperId ? "selected" : ""}>${escapeHtml(label)}</option>`;
  }).join("");

  const coverOptionsHtml = ALBUM_COVER_TYPES.map((c) => {
    const rate = activeSizePricing.covers[c.id];
    const label = `${isHi ? c.labelHi : c.labelEn} — ${formatInrCurrency(rate)}`;
    return `<option value="${escapeHtml(c.id)}" ${c.id === calc.coverId ? "selected" : ""}>${escapeHtml(label)}</option>`;
  }).join("");

  const boxOptionsHtml = ALBUM_BOX_TYPES.map((b) => {
    const rate = activeSizePricing.boxes[b.id];
    const label = `${isHi ? b.labelHi : b.labelEn} — ${formatInrCurrency(rate)}`;
    return `<option value="${escapeHtml(b.id)}" ${b.id === calc.boxId ? "selected" : ""}>${escapeHtml(label)}</option>`;
  }).join("");

  const ratePreviewRowsHtml = ALBUM_PAPER_TYPES.map((p) => {
    const rate = activeSizePricing.papers[p.id];
    const isSel = p.id === calc.paperId;
    return `
      <button type="button" class="album-rate-chip ${isSel ? "is-selected" : ""}" data-album-quick-paper="${escapeHtml(p.id)}">
        <span>${escapeHtml(isHi ? p.labelHi : p.labelEn)}</span>
        <strong>${escapeHtml(formatInrCurrency(rate))}</strong>
      </button>`;
  }).join("");

  const linkedBookingOptionsHtml = existingWeddingBookings
    .map((bk) => {
      const label = `${bk.serviceType || "Wedding Shoot"} • ${bk.preferredDate || ""} (${String(bk.id || "").slice(0, 8)})`;
      return `<option value="${escapeHtml(bk.id)}" ${String(bk.id) === linkedBookingId ? "selected" : ""}>${escapeHtml(label)}</option>`;
    })
    .join("");

  const confirmedBannerHtml = lastSubmittedOrder
    ? `
      <div class="album-order-confirmed-card" role="status" data-testid="album-order-confirmation">
        <div class="album-order-confirmed-head">
          <strong>✅ ${escapeHtml(
            isHi ? "आपका Wedding Album Order सफलतापूर्वक दर्ज हो गया है!" : "Your Wedding Album Order Has Been Placed!"
          )}</strong>
          <span class="badge ${getAlbumOrderStatusBadgeClass(lastSubmittedOrder.orderStatus)}">${escapeHtml(
            getAlbumOrderStatusLabel(lastSubmittedOrder.orderStatus, lang)
          )}</span>
        </div>
        <div class="album-summary-grid">
          <div><span>${escapeHtml(isHi ? "ग्राहक का नाम" : "Customer Name")}:</span> <strong>${escapeHtml(lastSubmittedOrder.customerName)}</strong></div>
          <div><span>${escapeHtml(isHi ? "फ़ोन नंबर" : "Phone Number")}:</span> <strong>${escapeHtml(lastSubmittedOrder.phoneNumber)}</strong></div>
          <div><span>${escapeHtml(isHi ? "शादी की तारीख" : "Wedding Date")}:</span> <strong>${escapeHtml(lastSubmittedOrder.weddingDate)}</strong></div>
          <div><span>${escapeHtml(isHi ? "ऑर्डर तारीख" : "Order Date")}:</span> <strong>${escapeHtml(lastSubmittedOrder.orderDate)}</strong></div>
          <div><span>${escapeHtml(isHi ? "एल्बम साइज़" : "Album Size")}:</span> <strong>${escapeHtml(lastSubmittedOrder.albumSize)}</strong></div>
          <div><span>${escapeHtml(isHi ? "पेपर व शीट्स" : "Paper & Sheets")}:</span> <strong>${escapeHtml(lastSubmittedOrder.sheetQuantity)} × ${escapeHtml(lastSubmittedOrder.paperQuality)} (${escapeHtml(formatInrCurrency(lastSubmittedOrder.paperTotal))})</strong></div>
          <div><span>${escapeHtml(isHi ? "कवर" : "Cover")}:</span> <strong>${escapeHtml(lastSubmittedOrder.coverType)} (${escapeHtml(formatInrCurrency(lastSubmittedOrder.coverPrice))})</strong></div>
          <div><span>${escapeHtml(isHi ? "बॉक्स" : "Box")}:</span> <strong>${escapeHtml(lastSubmittedOrder.boxType)} (${escapeHtml(formatInrCurrency(lastSubmittedOrder.boxPrice))})</strong></div>
          ${
            lastSubmittedOrder.linkedBookingId
              ? `<div class="full-span"><span>${escapeHtml(isHi ? "लिंक की गई वेडिंग बुकिंग" : "Linked Wedding Booking")}:</span> <strong>${escapeHtml(lastSubmittedOrder.linkedBookingSummary || lastSubmittedOrder.linkedBookingId)}</strong></div>`
              : `<div class="full-span"><span>${escapeHtml(isHi ? "ऑर्डर प्रकार" : "Order Mode")}:</span> <strong>${escapeHtml(isHi ? "अलग (Standalone) वेडिंग एल्बम ऑर्डर" : "Standalone Wedding Album Order")}</strong></div>`
          }
        </div>
        <div class="album-confirmed-total">
          <span>${escapeHtml(isHi ? "फाइनल एल्बम कीमत (लॉक की गई)" : "Final Album Price (Frozen)")}</span>
          <strong>${escapeHtml(formatInrCurrency(lastSubmittedOrder.finalTotal))}</strong>
        </div>
      </div>`
    : "";

  return `
    <div class="studio-card wedding-album-collection-card" data-testid="wedding-album-designer">
      <div class="section-header" style="margin-bottom: 16px;">
        <span class="eyebrow">${escapeHtml(isHi ? "कस्टम एल्बम डिज़ाइनर व लाइव प्राइस कैलकुलेटर" : "CUSTOM ALBUM DESIGNER & LIVE PRICE CALCULATOR")}</span>
        <h3 class="wedding-album-heading">STAR ARTIST STUDIO – Premium Wedding Album Collection</h3>
        <p style="margin: 4px 0 0; color: var(--text-secondary);">
          ${escapeHtml(
            isHi
              ? "स्वयं Album Size, Paper Quality, Sheets की संख्या, Cover और Box चुनें — कीमत तुरंत ₹ में Calculate होगी। इसे Wedding Shoot Booking के साथ या बिल्कुल अलग से ऑर्डर कर सकते हैं।"
              : "Choose your Album Size, Paper Quality, Sheet Quantity, Cover, and Box to calculate your exact price in ₹ instantly. Available standalone or linked to your Wedding Shoot Booking."
          )}
        </p>
      </div>

      ${confirmedBannerHtml}

      <div class="album-designer-layout">
        <!-- LEFT: INTERACTIVE CALCULATOR CONTROLS -->
        <div class="album-calculator-panel">
          <h4 class="album-sub-title">1. ${escapeHtml(isHi ? "एल्बम विकल्प चुनें" : "Configure Your Wedding Album")}</h4>

          <div class="form-grid two-col">
            <div class="field">
              <label for="albumSizeSelect">${escapeHtml(isHi ? "1. एल्बम साइज़ चुनें (Album Size)" : "1. Select Album Size")}</label>
              <select id="albumSizeSelect" class="input" data-album-calc-field="sizeId">
                ${sizeOptionsHtml}
              </select>
            </div>

            <div class="field">
              <label for="albumPaperSelect">${escapeHtml(isHi ? "2. पेपर क्वालिटी चुनें (Paper Quality)" : "2. Select Paper Quality")}</label>
              <select id="albumPaperSelect" class="input" data-album-calc-field="paperId">
                ${paperOptionsHtml}
              </select>
            </div>

            <div class="field">
              <label for="albumSheetsInput">${escapeHtml(isHi ? "3. शीट्स की संख्या (Number of Sheets)" : "3. Number of Sheets")}</label>
              <input id="albumSheetsInput" class="input" type="number" min="1" max="300" step="1" value="${escapeHtml(calc.sheetQuantity)}" data-album-calc-field="sheets" />
            </div>

            <div class="field">
              <label for="albumCoverSelect">${escapeHtml(isHi ? "4. एल्बम कवर चुनें (Album Cover)" : "4. Select Album Cover")}</label>
              <select id="albumCoverSelect" class="input" data-album-calc-field="coverId">
                ${coverOptionsHtml}
              </select>
            </div>

            <div class="field full">
              <label for="albumBoxSelect">${escapeHtml(isHi ? "5. एल्बम बॉक्स चुनें (Album Box)" : "5. Select Album Box")}</label>
              <select id="albumBoxSelect" class="input" data-album-calc-field="boxId">
                ${boxOptionsHtml}
              </select>
            </div>
          </div>

          <div class="album-rate-strip-wrap">
            <span class="album-rate-strip-label">${escapeHtml(
              isHi ? `${calc.albumSizeHi || calc.albumSize} प्रति शीट पेपर रेट (त्वरित चयन):` : `${calc.albumSize} Per-Sheet Paper Rates (Quick Select):`
            )}</span>
            <div class="album-rate-strip">${ratePreviewRowsHtml}</div>
          </div>

          <!-- LIVE PRICE BREAKDOWN CARD -->
          <div class="album-price-breakdown" data-testid="album-price-breakdown">
            <div class="album-breakdown-head">
              <strong>${escapeHtml(isHi ? "लाइव एल्बम कीमत विवरण (INR)" : "Live Album Price Breakdown (INR)")}</strong>
              <span class="badge">${escapeHtml(isHi ? calc.albumSizeHi || calc.albumSize : calc.albumSize)}</span>
            </div>
            <div class="album-breakdown-row">
              <span>${escapeHtml(isHi ? "पेपर टोटल" : "Paper Total")} (${escapeHtml(calc.sheetQuantity)} × ${escapeHtml(isHi ? calc.paperQualityHi || calc.paperQuality : calc.paperQuality)} @ ${escapeHtml(formatInrCurrency(calc.perSheetPrice))})</span>
              <strong>${escapeHtml(formatInrCurrency(calc.paperTotal))}</strong>
            </div>
            <div class="album-breakdown-row">
              <span>${escapeHtml(isHi ? "एल्बम कवर" : "Album Cover")} (${escapeHtml(isHi ? calc.coverTypeHi || calc.coverType : calc.coverType)})</span>
              <strong>${escapeHtml(formatInrCurrency(calc.coverPrice))}</strong>
            </div>
            <div class="album-breakdown-row">
              <span>${escapeHtml(isHi ? "एल्बम बॉक्स" : "Album Box")} (${escapeHtml(isHi ? calc.boxTypeHi || calc.boxType : calc.boxType)})</span>
              <strong>${escapeHtml(formatInrCurrency(calc.boxPrice))}</strong>
            </div>
            <div class="album-breakdown-total">
              <span>${escapeHtml(isHi ? "फाइनल एल्बम कीमत (Final Album Price)" : "Final Album Price")}</span>
              <strong data-testid="album-final-total">${escapeHtml(formatInrCurrency(calc.finalTotal))}</strong>
            </div>
            <div class="album-extra-charges-note" role="note" data-testid="album-extra-charges-note">
              <strong>ℹ️ ${escapeHtml(isHi ? "डिज़ाइनिंग, GST व डिलीवरी शुल्क (अतिरिक्त / अलग से):" : "Designing, GST & Delivery Charges (Shown Separately):")}</strong>
              <span>${escapeHtml(
                isHi
                  ? "यदि लागू हों, तो Album Designing, GST और Delivery Charges अलग से बताए जाएँगे। Studio Admin की पुष्टि के बिना इनका कोई शुल्क ऊपर की Final Album Price में नहीं जोड़ा गया है।"
                  : "Designing, GST, and Delivery Charges (if applicable) are NOT automatically added to the Final Album Price above and will only apply after Studio Admin confirmation."
              )}</span>
            </div>
          </div>
        </div>

        <!-- RIGHT: CUSTOMER ALBUM ORDER FORM & SUMMARY -->
        <form id="weddingAlbumOrderForm" class="album-order-form" novalidate>
          <h4 class="album-sub-title">2. ${escapeHtml(isHi ? "एल्बम ऑर्डर / बुकिंग करें" : "Place Wedding Album Order")}</h4>

          <div class="album-mode-toggle" role="radiogroup" aria-label="Album Order Mode">
            <label class="album-mode-option ${orderMode === "standalone" ? "is-active" : ""}">
              <input type="radio" name="albumOrderMode" value="standalone" ${orderMode === "standalone" ? "checked" : ""} data-album-calc-field="orderMode" />
              <span>${escapeHtml(isHi ? "अलग एल्बम ऑर्डर (Standalone)" : "Standalone Album Order")}</span>
            </label>
            <label class="album-mode-option ${orderMode === "linked" ? "is-active" : ""} ${existingWeddingBookings.length === 0 ? "is-disabled" : ""}">
              <input type="radio" name="albumOrderMode" value="linked" ${orderMode === "linked" ? "checked" : ""} ${existingWeddingBookings.length === 0 ? "disabled" : ""} data-album-calc-field="orderMode" />
              <span>${escapeHtml(isHi ? "मौजूदा वेडिंग बुकिंग से जोड़ें" : "Link to Existing Wedding Booking")}</span>
            </label>
          </div>

          ${
            orderMode === "linked" && existingWeddingBookings.length > 0
              ? `<div class="field">
                   <label for="albumLinkedBookingSelect">${escapeHtml(isHi ? "अपनी वेडिंग शूट बुकिंग चुनें" : "Select Your Wedding Shoot Booking")}</label>
                   <select id="albumLinkedBookingSelect" class="input" data-album-calc-field="linkedBookingId">
                     ${linkedBookingOptionsHtml}
                   </select>
                 </div>`
              : `<p class="album-link-hint">${escapeHtml(
                  existingWeddingBookings.length > 0
                    ? isHi
                      ? "आप चाहें तो ऊपर दिए विकल्प से अपनी मौजूदा वेडिंग शूट बुकिंग को इस एल्बम ऑर्डर से लिंक कर सकते हैं।"
                      : "You can optionally link this album order to one of your existing Wedding Shoot bookings above."
                    : isHi
                    ? "यह एल्बम ऑर्डर Wedding Shoot Booking के बिना भी अलग से बुक किया जा सकता है।"
                    : "You can order this Wedding Album independently without a Wedding Shoot booking."
                )}</p>`
          }

          <div class="form-grid two-col">
            <div class="field">
              <label for="albumCustomerName">${escapeHtml(isHi ? "ग्राहक का नाम (Customer Name)" : "Customer Name")}</label>
              <input id="albumCustomerName" name="customerName" class="input" required minlength="2" maxlength="100" value="${escapeHtml(selection.customerName ?? customerDefaults.customerName ?? "")}" placeholder="${escapeHtml(isHi ? "पूरा नाम दर्ज करें" : "Enter full name")}" />
            </div>
            <div class="field">
              <label for="albumCustomerPhone">${escapeHtml(isHi ? "फ़ोन नंबर (Phone Number)" : "Phone Number")}</label>
              <input id="albumCustomerPhone" name="phoneNumber" class="input" type="tel" required minlength="8" maxlength="20" value="${escapeHtml(selection.phoneNumber ?? customerDefaults.phoneNumber ?? "")}" placeholder="+91 98128..." />
            </div>
            <div class="field full">
              <label for="albumWeddingDate">${escapeHtml(isHi ? "शादी की तारीख (Wedding Date)" : "Wedding Date")}</label>
              <input id="albumWeddingDate" name="weddingDate" class="input" type="date" required value="${escapeHtml(selection.weddingDate ?? customerDefaults.weddingDate ?? "")}" />
            </div>
            <div class="field full">
              <label for="albumCustomerNotes">${escapeHtml(isHi ? "अतिरिक्त नोट्स / कवर नाम (वैकल्पिक)" : "Custom Cover Names / Notes (Optional)")}</label>
              <textarea id="albumCustomerNotes" name="customerNotes" class="input" rows="2" maxlength="240" placeholder="${escapeHtml(isHi ? "जैसे: दूल्हा-दुल्हन का नाम, रंग पसंद..." : "e.g., Couple name on cover, preferred color tone...")}">${escapeHtml(selection.customerNotes ?? "")}</textarea>
            </div>
          </div>

          <div class="album-live-summary-box">
            <div class="album-live-summary-title">${escapeHtml(isHi ? "ऑर्डर सारांश (Order Summary)" : "Order Summary")}</div>
            <div class="album-live-summary-line">${escapeHtml(isHi ? calc.albumSizeHi || calc.albumSize : calc.albumSize)} • ${escapeHtml(calc.sheetQuantity)} ${escapeHtml(isHi ? calc.paperQualityHi || calc.paperQuality : calc.paperQuality)} (${escapeHtml(formatInrCurrency(calc.paperTotal))})</div>
            <div class="album-live-summary-line">${escapeHtml(isHi ? calc.coverTypeHi || calc.coverType : calc.coverType)} (${escapeHtml(formatInrCurrency(calc.coverPrice))}) + ${escapeHtml(isHi ? calc.boxTypeHi || calc.boxType : calc.boxType)} (${escapeHtml(formatInrCurrency(calc.boxPrice))})</div>
            <div class="album-live-summary-total">${escapeHtml(isHi ? "कुल अनुमानित राशि:" : "Total Album Price:")} <strong>${escapeHtml(formatInrCurrency(calc.finalTotal))}</strong></div>
          </div>

          <button type="submit" class="btn-gold album-submit-btn" ${isSubmitting ? "disabled" : ""} data-testid="submit-album-order-btn">
            📖 ${escapeHtml(
              isSubmitting
                ? isHi
                  ? "ऑर्डर सुरक्षित किया जा रहा है..."
                  : "Submitting Album Order..."
                : isSignedIn
                ? isHi
                  ? `वेडिंग एल्बम ऑर्डर कन्फर्म करें (${formatInrCurrency(calc.finalTotal)})`
                  : `Confirm Wedding Album Order (${formatInrCurrency(calc.finalTotal)})`
                : isHi
                ? "ऑर्डर के लिए साइन इन करें"
                : "Sign In to Place Album Order"
            )}
          </button>
        </form>
      </div>
    </div>`;
}

export function renderCustomerAlbumOrdersHtml({
  orders = [],
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const isHi = lang === "hi";
  if (!Array.isArray(orders) || !orders.length) {
    return `
      <div class="studio-card album-orders-empty">
        <p style="margin:0; color: var(--text-secondary);">
          ${escapeHtml(
            isHi
              ? "अभी तक कोई Wedding Album Order दर्ज नहीं हुआ है। ऊपर दिए गए Premium Wedding Album Collection कैलकुलेटर से अपना कस्टम एल्बम ऑर्डर करें।"
              : "No Wedding Album Orders yet. Configure your album using the Premium Wedding Album Collection calculator above."
          )}
        </p>
      </div>`;
  }

  return orders
    .map(
      (o) => `
      <article class="studio-card album-order-card" data-album-order-id="${escapeHtml(o.id)}">
        <div class="album-order-card-head">
          <div>
            <strong style="color: var(--gold);">${escapeHtml(o.albumSize)} — ${escapeHtml(o.sheetQuantity)} ${escapeHtml(o.paperQuality)} ${escapeHtml(isHi ? "शीट्स" : "Sheets")}</strong>
            <div style="font-size: 0.82rem; color: var(--text-secondary);">
              ${escapeHtml(isHi ? "ऑर्डर तारीख" : "Order Date")}: ${escapeHtml(o.orderDate)} • ${escapeHtml(isHi ? "शादी की तारीख" : "Wedding Date")}: ${escapeHtml(o.weddingDate)}
            </div>
          </div>
          <span class="badge ${getAlbumOrderStatusBadgeClass(o.orderStatus)}">${escapeHtml(
            getAlbumOrderStatusLabel(o.orderStatus, lang)
          )}</span>
        </div>

        <div class="album-summary-grid">
          <div><span>${escapeHtml(isHi ? "ग्राहक" : "Customer")}:</span> <strong>${escapeHtml(o.customerName)}</strong> (${escapeHtml(o.phoneNumber)})</div>
          <div><span>${escapeHtml(isHi ? "पेपर टोटल" : "Paper Total")}:</span> <strong>${escapeHtml(formatInrCurrency(o.paperTotal))}</strong> (${escapeHtml(o.sheetQuantity)} × ${escapeHtml(formatInrCurrency(o.perSheetPrice))})</div>
          <div><span>${escapeHtml(isHi ? "कवर" : "Cover")}:</span> <strong>${escapeHtml(o.coverType)}</strong> (${escapeHtml(formatInrCurrency(o.coverPrice))})</div>
          <div><span>${escapeHtml(isHi ? "बॉक्स" : "Box")}:</span> <strong>${escapeHtml(o.boxType)}</strong> (${escapeHtml(formatInrCurrency(o.boxPrice))})</div>
          <div><span>${escapeHtml(isHi ? "फाइनल कीमत (लॉक)" : "Final Total (Frozen)")}:</span> <strong style="color: var(--gold-light);">${escapeHtml(formatInrCurrency(o.finalTotal))}</strong></div>
          <div><span>${escapeHtml(isHi ? "लिंक स्थिति" : "Order Type")}:</span> <strong>${escapeHtml(
            o.linkedBookingId
              ? `${isHi ? "लिंक वेडिंग बुकिंग" : "Linked Booking"} (${o.linkedBookingSummary || o.linkedBookingId.slice(0, 8)})`
              : isHi
              ? "अलग (Standalone) ऑर्डर"
              : "Standalone Album Order"
          )}</strong></div>
        </div>
        ${
          o.customerNotes
            ? `<div class="booking-card-notes">${escapeHtml(o.customerNotes)}</div>`
            : ""
        }
        <div class="album-extra-charges-micro">
          ${escapeHtml(
            isHi
              ? "नोट: डिज़ाइनिंग, GST व डिलीवरी शुल्क (यदि लागू हों) Admin की पुष्टि के बाद अलग से जुड़ेंगे।"
              : "Note: Designing, GST & Delivery charges (if applicable) are separate and only added after Admin confirmation."
          )}
        </div>
      </article>`
    )
    .join("");
}

export function renderAdminWeddingVideoOnlyControlHtml({
  config = DEFAULT_WEDDING_VIDEO_ONLY_CONFIG,
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const cfg = normalizeWeddingVideoOnlyConfig(config);
  const isHi = lang === "hi";
  return `
    <section class="studio-card admin-video-only-card" data-testid="admin-video-only-control">
      <div class="admin-wedding-pkg-header">
        <div>
          <span class="eyebrow">${escapeHtml(isHi ? "अलग पैकेज नियंत्रण (OPTION A — स्थानीय सेटिंग)" : "SEPARATE PACKAGE CONTROL (OPTION A — LOCAL CONFIG)")}</span>
          <h3 style="margin: 4px 0 0; color: var(--gold);">🎬 ${escapeHtml(cfg.packageNameEn)}</h3>
          <p style="margin: 4px 0 0; font-size: 0.84rem; color: var(--text-secondary);">
            ${escapeHtml(
              isHi
                ? "केवल Wedding Video Shooting शामिल। Photography और Photo Album शामिल नहीं। (मौजूदा firestore.rules में बदलाव किए बिना कीमत व उपलब्धता नियंत्रित करें)"
                : "Includes Wedding Video Shooting Only. Photography & Photo Album are NOT included. (Controls price & availability without modifying firestore.rules)"
            )}
          </p>
        </div>
        <div class="admin-wedding-price-preview" data-admin-video-only-preview="true">${escapeHtml(cfg.priceFormatted)}</div>
      </div>

      <form id="adminWeddingVideoOnlyForm" class="form-grid two-col" style="margin-top: 12px;">
        <div class="field">
          <label for="adminVideoOnlyPriceInput">${escapeHtml(isHi ? "कीमत (INR ₹)" : "Package Price (INR ₹)")}</label>
          <input id="adminVideoOnlyPriceInput" name="priceInr" class="input" type="number" min="1000" max="5000000" step="500" value="${escapeHtml(cfg.priceInr)}" required />
        </div>
        <div class="field" style="justify-content: center;">
          <label class="checkbox-row" style="margin-top: 22px;">
            <input id="adminVideoOnlyAvailableCheck" name="available" type="checkbox" ${cfg.available ? "checked" : ""} />
            <span>${escapeHtml(isHi ? "ग्राहकों के लिए बुकिंग उपलब्ध (Available)" : "Available for Customer Booking")}</span>
          </label>
        </div>
        <div class="field full" style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="submit" class="btn-gold" data-testid="admin-save-video-only-btn">💾 ${escapeHtml(isHi ? "सेटिंग सहेजें" : "Save Video-Only Package")}</button>
          <button type="button" class="btn-outline" data-admin-video-only-reset="true">↺ ${escapeHtml(isHi ? "₹12,000 डिफ़ॉल्ट रीसेट" : "Reset to ₹12,000 Default")}</button>
        </div>
      </form>
    </section>`;
}

export function renderAdminAlbumPricingEditorHtml({
  pricing = DEFAULT_WEDDING_ALBUM_PRICING,
  selectedSizeId = "12x18",
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const isHi = lang === "hi";
  const matrix = cloneWeddingAlbumPricing(pricing);
  const activeSize = getAlbumSizeMeta(selectedSizeId);
  const sizeRates = matrix[activeSize.id];

  const sizeTabsHtml = ALBUM_SIZES.map(
    (s) => `
      <button type="button" class="chip-btn ${s.id === activeSize.id ? "active" : ""}" data-admin-album-size-tab="${escapeHtml(s.id)}">
        ${escapeHtml(s.labelEn)}
      </button>`
  ).join("");

  const paperFieldsHtml = ALBUM_PAPER_TYPES.map(
    (p) => `
      <div class="field">
        <label for="admAlbPaper_${escapeHtml(p.id)}">${escapeHtml(p.labelEn)} (${escapeHtml(isHi ? "₹/शीट" : "₹/Sheet")})</label>
        <input id="admAlbPaper_${escapeHtml(p.id)}" name="paper_${escapeHtml(p.id)}" class="input" type="number" min="1" max="50000" value="${escapeHtml(sizeRates.papers[p.id])}" required />
      </div>`
  ).join("");

  const coverFieldsHtml = ALBUM_COVER_TYPES.map(
    (c) => `
      <div class="field">
        <label for="admAlbCover_${escapeHtml(c.id)}">${escapeHtml(c.labelEn)} (₹)</label>
        <input id="admAlbCover_${escapeHtml(c.id)}" name="cover_${escapeHtml(c.id)}" class="input" type="number" min="1" max="100000" value="${escapeHtml(sizeRates.covers[c.id])}" required />
      </div>`
  ).join("");

  const boxFieldsHtml = ALBUM_BOX_TYPES.map(
    (b) => `
      <div class="field">
        <label for="admAlbBox_${escapeHtml(b.id)}">${escapeHtml(b.labelEn)} (₹)</label>
        <input id="admAlbBox_${escapeHtml(b.id)}" name="box_${escapeHtml(b.id)}" class="input" type="number" min="1" max="100000" value="${escapeHtml(sizeRates.boxes[b.id])}" required />
      </div>`
  ).join("");

  return `
    <section class="studio-card admin-album-pricing-card" data-testid="admin-album-pricing-editor">
      <div class="section-header" style="margin-bottom: 12px;">
        <span class="eyebrow">${escapeHtml(isHi ? "एल्बम प्राइस लिस्ट प्रबंधन (पुराने ऑर्डर सुरक्षित)" : "ALBUM PRICE LIST MANAGEMENT (OLD ORDERS IMMUTABLE)")}</span>
        <h3 style="margin: 4px 0 0; color: var(--gold);">📖 ${escapeHtml(isHi ? "Premium Wedding Album Price List संपादित करें" : "Edit Premium Wedding Album Price List")}</h3>
        <p style="margin: 4px 0 0; font-size: 0.84rem; color: var(--text-secondary);">
          ${escapeHtml(
            isHi
              ? "नई कीमत बदलने पर पुराने Album Orders की सेव की गई कीमत कभी नहीं बदलेगी। (Option A: firestore.rules सुरक्षित रखे गए हैं, इसलिए कस्टम प्राइस बदलाव इस डिवाइस पर सुरक्षित रहते हैं।)"
              : "Updating prices here will NEVER retroactively alter any previous Album Order's frozen total. (Option A: firestore.rules remains untouched, so custom price overrides are stored locally on this admin device.)"
          )}
        </p>
      </div>

      <div class="filter-bar" style="margin-bottom: 14px;">${sizeTabsHtml}</div>

      <form id="adminAlbumPricingForm" data-album-pricing-size="${escapeHtml(activeSize.id)}">
        <h4 class="album-admin-group-title">${escapeHtml(activeSize.labelEn)} — ${escapeHtml(isHi ? "पेपर रेट प्रति शीट (₹)" : "Paper Price Per Sheet (₹)")}</h4>
        <div class="form-grid four-col">${paperFieldsHtml}</div>

        <h4 class="album-admin-group-title">${escapeHtml(activeSize.labelEn)} — ${escapeHtml(isHi ? "एल्बम कवर कीमत (₹)" : "Album Cover Price (₹)")}</h4>
        <div class="form-grid three-col">${coverFieldsHtml}</div>

        <h4 class="album-admin-group-title">${escapeHtml(activeSize.labelEn)} — ${escapeHtml(isHi ? "एल्बम बॉक्स कीमत (₹)" : "Album Box Price (₹)")}</h4>
        <div class="form-grid three-col">${boxFieldsHtml}</div>

        <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top: 14px;">
          <button type="submit" class="btn-gold" data-testid="admin-save-album-pricing-btn">💾 ${escapeHtml(
            isHi ? `${activeSize.labelEn} की कीमतें सहेजें` : `Save ${activeSize.labelEn} Price List`
          )}</button>
          <button type="button" class="btn-outline" data-admin-album-pricing-reset="true">↺ ${escapeHtml(
            isHi ? "सभी डिफ़ॉल्ट कीमतें रीसेट करें" : "Reset All Sizes to Studio Default"
          )}</button>
        </div>
      </form>
    </section>`;
}

export function renderAdminAlbumOrdersTabHtml({
  orders = [],
  filterStatus = "all",
  updatingOrderId = "",
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const isHi = lang === "hi";
  const allOrders = Array.isArray(orders) ? orders : [];
  const visible =
    filterStatus === "all"
      ? allOrders
      : allOrders.filter((o) => normalizeAlbumOrderStatus(o.orderStatus).toLowerCase() === String(filterStatus).toLowerCase());

  const filterBarHtml = ["all", ...ALBUM_ORDER_STATUSES]
    .map((st) => {
      const count =
        st === "all"
          ? allOrders.length
          : allOrders.filter((o) => normalizeAlbumOrderStatus(o.orderStatus) === st).length;
      const isActive = String(filterStatus).toLowerCase() === st.toLowerCase();
      const label = st === "all" ? (isHi ? "सभी" : "All") : getAlbumOrderStatusLabel(st, lang);
      return `
        <button type="button" class="chip-btn ${isActive ? "active" : ""}" data-admin-album-filter="${escapeHtml(st)}">
          <span>${escapeHtml(label)}</span>
          <span class="filter-count-badge">${count}</span>
        </button>`;
    })
    .join("");

  const cardsHtml = visible.length
    ? visible
        .map((o) => {
          const isBusy = updatingOrderId === o.id;
          const statusOpts = ALBUM_ORDER_STATUSES.map(
            (st) => `<option value="${escapeHtml(st)}" ${st === o.orderStatus ? "selected" : ""}>${escapeHtml(getAlbumOrderStatusLabel(st, lang))}</option>`
          ).join("");
          return `
            <article class="studio-card admin-album-order-card" data-admin-album-order-card="${escapeHtml(o.id)}">
              <div class="album-order-card-head">
                <div>
                  <strong style="color: var(--gold); font-size: 1.02rem;">${escapeHtml(o.customerName)}</strong>
                  <span style="color: var(--text-secondary); font-size: 0.86rem;"> • 📞 ${escapeHtml(o.phoneNumber)}</span>
                  <div style="font-size: 0.82rem; color: var(--text-secondary); margin-top: 2px;">
                    ${escapeHtml(isHi ? "शादी की तारीख" : "Wedding Date")}: <strong>${escapeHtml(o.weddingDate)}</strong> • ${escapeHtml(isHi ? "ऑर्डर तारीख" : "Order Date")}: ${escapeHtml(o.orderDate)} • ID: <code>${escapeHtml(o.id.slice(0, 10))}</code>
                  </div>
                </div>
                <span class="badge ${getAlbumOrderStatusBadgeClass(o.orderStatus)}">${escapeHtml(
                  getAlbumOrderStatusLabel(o.orderStatus, lang)
                )}</span>
              </div>

              <div class="album-summary-grid">
                <div><span>${escapeHtml(isHi ? "एल्बम साइज़" : "Album Size")}:</span> <strong>${escapeHtml(o.albumSize)}</strong></div>
                <div><span>${escapeHtml(isHi ? "पेपर क्वालिटी" : "Paper Quality")}:</span> <strong>${escapeHtml(o.paperQuality)}</strong> (${escapeHtml(formatInrCurrency(o.perSheetPrice))}/sheet)</div>
                <div><span>${escapeHtml(isHi ? "शीट्स की संख्या" : "Sheet Quantity")}:</span> <strong>${escapeHtml(o.sheetQuantity)}</strong></div>
                <div><span>${escapeHtml(isHi ? "पेपर टोटल" : "Paper Total")}:</span> <strong>${escapeHtml(formatInrCurrency(o.paperTotal))}</strong></div>
                <div><span>${escapeHtml(isHi ? "कवर प्रकार" : "Cover Type")}:</span> <strong>${escapeHtml(o.coverType)}</strong> (${escapeHtml(formatInrCurrency(o.coverPrice))})</div>
                <div><span>${escapeHtml(isHi ? "बॉक्स प्रकार" : "Box Type")}:</span> <strong>${escapeHtml(o.boxType)}</strong> (${escapeHtml(formatInrCurrency(o.boxPrice))})</div>
                <div><span>${escapeHtml(isHi ? "फाइनल कीमत (लॉक)" : "Final Total (Frozen)")}:</span> <strong style="color: var(--gold-light); font-size: 1.05rem;">${escapeHtml(formatInrCurrency(o.finalTotal))}</strong></div>
                <div><span>${escapeHtml(isHi ? "वेडिंग बुकिंग लिंक" : "Wedding Booking Link")}:</span> <strong>${escapeHtml(
                  o.linkedBookingId
                    ? o.linkedBookingSummary || o.linkedBookingId
                    : isHi
                    ? "अलग (Standalone) ऑर्डर"
                    : "Standalone Album Order"
                )}</strong></div>
              </div>
              ${o.customerNotes ? `<div class="booking-card-notes">${escapeHtml(o.customerNotes)}</div>` : ""}

              <div class="admin-album-status-bar">
                <label for="admAlbumStatus_${escapeHtml(o.id)}" style="font-size: 0.84rem; color: var(--text-secondary);">
                  ${escapeHtml(isHi ? "ऑर्डर स्टेटस बदलें:" : "Update Order Status:")}
                </label>
                <select id="admAlbumStatus_${escapeHtml(o.id)}" class="input admin-album-status-select" data-admin-album-status-select="${escapeHtml(o.id)}" ${isBusy ? "disabled" : ""}>
                  ${statusOpts}
                </select>
                <button type="button" class="btn-gold btn-sm" data-admin-album-status-save="${escapeHtml(o.id)}" ${isBusy ? "disabled" : ""}>
                  ${escapeHtml(isBusy ? (isHi ? "अपडेट हो रहा..." : "Updating...") : isHi ? "स्टेटस सेव करें" : "Save Status")}
                </button>
              </div>
            </article>`;
        })
        .join("")
    : `<div class="studio-card"><p style="margin:0; color: var(--text-secondary);">${escapeHtml(
        isHi ? "इस श्रेणी में कोई Wedding Album Order नहीं मिला।" : "No Wedding Album Orders found for this filter."
      )}</p></div>`;

  return `
    <div class="studio-card" data-testid="admin-album-orders-panel">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
        <div>
          <span class="eyebrow">${escapeHtml(isHi ? "वेडिंग एल्बम ऑर्डर प्रबंधन • डिलीट सुरक्षा सक्रिय" : "WEDDING ALBUM ORDER MANAGEMENT • DELETE PROTECTION ACTIVE")}</span>
          <h3 style="margin: 4px 0 0; color: var(--gold);">📖 ${escapeHtml(
            isHi ? `सभी Wedding Album Orders (${allOrders.length})` : `All Wedding Album Orders (${allOrders.length})`
          )}</h3>
          <p style="margin: 4px 0 0; font-size: 0.84rem; color: var(--text-secondary);">
            ${escapeHtml(
              isHi
                ? "सभी पुराने ऑर्डर की कीमतें स्थायी रूप से सुरक्षित हैं। बिना अनुमति किसी ऑर्डर को डिलीट करने का विकल्प अक्षम रखा गया है।"
                : "All saved order prices are permanently frozen. Order deletion is disabled to protect customer records."
            )}
          </p>
        </div>
      </div>
      <div class="filter-bar" style="margin-bottom: 14px;">${filterBarHtml}</div>
      <div style="display:flex; flex-direction:column; gap:12px;">${cardsHtml}</div>
    </div>`;
}
