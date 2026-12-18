/**
 * STAR ARTIST STUDIO — Category-wise Booking List & Booked/Available Slot Marking System
 *
 * Pure ES module (safe in Browser and Node.js 20).
 * Responsibilities:
 *  - Defines canonical service categories mapped 1-to-1 to existing Studio & Entertainment services.
 *  - Strictly partitions bookings & slots by categoryId so records never mix across categories.
 *  - Enforces privacy-safe customer filtering (strict UID isolation, zero PII leakage).
 *  - Prevents double-booking of the same category + date + time slot.
 *  - Renders Customer Category Selector / Availability List and Admin Category Dashboard + Controls.
 */

import { STUDIO_TIME_SLOTS, normalizeStudioSlotCode, isValidIsoDateString, isActiveBlockingBookingStatus } from "./booking-calendar.js";
import {
  ALBUM_ORDER_STATUSES,
  parseWeddingAlbumOrderRecord,
  getAlbumOrderStatusLabel,
  getAlbumOrderStatusBadgeClass
} from "./wedding-album.js";
import { formatInrCurrency } from "./wedding-packages.js";

export const BOOKING_CATEGORIES = Object.freeze([
  Object.freeze({
    id: "wedding",
    labelEn: "Wedding Packages",
    labelHi: "वेडिंग पैकेज",
    icon: "💍",
    group: "studio"
  }),
  Object.freeze({
    id: "photography",
    labelEn: "Photography",
    labelHi: "फोटोग्राफी",
    icon: "📸",
    group: "studio"
  }),
  Object.freeze({
    id: "modeling",
    labelEn: "Modeling & Casting",
    labelHi: "मॉडलिंग व कास्टिंग",
    icon: "✨",
    group: "studio"
  }),
  Object.freeze({
    id: "production",
    labelEn: "4K Cinema & Video",
    labelHi: "4K सिनेमा व वीडियो",
    icon: "🎬",
    group: "studio"
  }),
  Object.freeze({
    id: "entertainment_singer",
    labelEn: "Singer Booking",
    labelHi: "सिंगर बुकिंग",
    icon: "🎤",
    group: "entertainment"
  }),
  Object.freeze({
    id: "entertainment_orchestra",
    labelEn: "Orchestra Booking",
    labelHi: "ऑर्केस्ट्रा बुकिंग",
    icon: "🎻",
    group: "entertainment"
  }),
  Object.freeze({
    id: "entertainment_dj",
    labelEn: "DJ Booking",
    labelHi: "डीजे बुकिंग",
    icon: "🎧",
    group: "entertainment"
  }),
  Object.freeze({
    id: "entertainment_podcast",
    labelEn: "Podcast Booking",
    labelHi: "पॉडकास्ट बुकिंग",
    icon: "🎙️",
    group: "entertainment"
  })
]);

export const VALID_BOOKING_CATEGORY_IDS = Object.freeze(BOOKING_CATEGORIES.map((c) => c.id));
const VALID_CATEGORY_SET = new Set(VALID_BOOKING_CATEGORY_IDS);

export const SLOT_MARKING_STATUSES = Object.freeze(["Available", "Booked", "Cancelled"]);

function defaultEscapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function getBookingCategoryById(categoryId = "") {
  const clean = String(categoryId || "").trim().toLowerCase();
  return BOOKING_CATEGORIES.find((c) => c.id === clean) || null;
}

export function getBookingCategoryLabel(categoryId = "", lang = "en") {
  const cat = getBookingCategoryById(categoryId);
  if (!cat) return lang === "hi" ? "स्टूडियो सेवा" : "Studio Service";
  return lang === "hi" ? cat.labelHi : cat.labelEn;
}

/**
 * Resolves a deterministic canonical categoryId from an explicit categoryId or serviceType string.
 * Never returns an unknown or empty category ID; falls back cleanly to "photography".
 */
export function resolveBookingCategoryId(serviceType = "", explicitCategoryId = "") {
  const explicitClean = String(explicitCategoryId || "").trim().toLowerCase();
  if (explicitClean && VALID_CATEGORY_SET.has(explicitClean)) {
    return explicitClean;
  }

  const raw = String(serviceType || "").trim().toLowerCase();
  if (!raw) return "photography";

  if (raw.includes("singer")) return "entertainment_singer";
  if (raw.includes("orchestra")) return "entertainment_orchestra";
  if (raw.includes("podcast")) return "entertainment_podcast";
  if (/(^|[^a-z])dj([^a-z]|$)/.test(raw) || raw.includes("dj booking")) return "entertainment_dj";
  if (raw.includes("wedding") && !raw.includes("pre-wedding")) return "wedding";
  if (raw.includes("modeling") || raw.includes("model") || raw.includes("comp-card") || raw.includes("runway") || raw.includes("lookbook")) {
    return "modeling";
  }
  if (raw.includes("video") || raw.includes("cinema") || raw.includes("music video") || raw.includes("ad film") || raw.includes("production")) {
    return "production";
  }
  return "photography";
}

/**
 * Builds a category-scoped deterministic Firestore slot document key:
 *   `${categoryId}__${YYYY-MM-DD}__${slotCode}`
 * Ensures separate booking slot lists per category while blocking duplicate bookings within a category.
 */
export function buildCategorySlotKey(categoryId = "", dateStr = "", preferredTime = "") {
  const cleanCat = resolveBookingCategoryId("", categoryId);
  const cleanDate = String(dateStr || "").trim();
  if (!isValidIsoDateString(cleanDate)) return "";
  const slotCode = normalizeStudioSlotCode(preferredTime);
  return `${cleanCat}__${cleanDate}__${slotCode}`;
}

/**
 * Parses either a category-scoped slot key (`cat__YYYY-MM-DD__code`)
 * or a legacy slot key (`YYYY-MM-DD__code`).
 */
export function parseSlotKeyMeta(slotKey = "", fallbackCategoryId = "") {
  const raw = String(slotKey || "").trim();
  const catMatch = raw.match(/^([a-z0-9_]+)__(\d{4}-\d{2}-\d{2})__([a-z0-9_]+)$/);
  if (catMatch) {
    return {
      isCategoryScoped: true,
      categoryId: resolveBookingCategoryId("", catMatch[1]),
      date: catMatch[2],
      slotCode: catMatch[3]
    };
  }
  const legacyMatch = raw.match(/^(\d{4}-\d{2}-\d{2})__([a-z0-9_]+)$/);
  if (legacyMatch) {
    return {
      isCategoryScoped: false,
      categoryId: fallbackCategoryId ? resolveBookingCategoryId("", fallbackCategoryId) : "",
      date: legacyMatch[1],
      slotCode: legacyMatch[2]
    };
  }
  return null;
}

/**
 * Normalizes a booking record's slot marking status into one of:
 *   "Booked" | "Available" | "Cancelled"
 */
export function resolveBookingSlotMarkingStatus(booking = {}) {
  const explicit = String(booking?.slotStatus || "").trim().toLowerCase();
  const bkStatus = String(booking?.status || "").trim().toLowerCase();
  if (bkStatus === "cancelled" || bkStatus === "rejected" || explicit === "cancelled") {
    return "Cancelled";
  }
  if (explicit === "available") {
    return "Available";
  }
  if (explicit === "booked") {
    return "Booked";
  }
  if (bkStatus === "completed") {
    return "Booked";
  }
  return isActiveBlockingBookingStatus(bkStatus) ? "Booked" : "Available";
}

/**
 * Returns true if the booking actively occupies its category slot (prevents double-booking).
 */
export function isBookingOccupyingSlot(booking = {}) {
  if (!booking || typeof booking !== "object") return false;
  const bkStatus = String(booking.status || "").trim().toLowerCase();
  if (bkStatus === "cancelled" || bkStatus === "rejected") return false;
  const slotMarking = String(booking.slotStatus || "").trim().toLowerCase();
  if (slotMarking === "available" || slotMarking === "cancelled") return false;
  return true;
}

/**
 * Checks whether a new or admin-confirmed booking would conflict with an already
 * occupied slot in the same category, date, and time.
 */
export function hasCategorySlotConflict({
  bookings = [],
  bookedSlots = [],
  categoryId = "",
  date = "",
  preferredTime = "",
  excludeBookingId = ""
} = {}) {
  const targetCat = resolveBookingCategoryId("", categoryId);
  const cleanDate = String(date || "").trim();
  if (!isValidIsoDateString(cleanDate)) return false;
  const targetCode = normalizeStudioSlotCode(preferredTime);
  const excludeId = String(excludeBookingId || "").trim();

  for (const bk of Array.isArray(bookings) ? bookings : []) {
    if (!bk || typeof bk !== "object") continue;
    if (excludeId && String(bk.id || "") === excludeId) continue;
    if (!isBookingOccupyingSlot(bk)) continue;
    const bkCat = resolveBookingCategoryId(bk.serviceType, bk.categoryId);
    if (bkCat !== targetCat) continue;
    if (String(bk.preferredDate || "").trim() !== cleanDate) continue;
    if (normalizeStudioSlotCode(bk.preferredTime) === targetCode) {
      return true;
    }
  }

  for (const slot of Array.isArray(bookedSlots) ? bookedSlots : []) {
    if (!slot || typeof slot !== "object") continue;
    if (!isActiveBlockingBookingStatus(slot.status || "reserved")) continue;
    if (excludeId && String(slot.bookingId || "") === excludeId) continue;
    const parsed = parseSlotKeyMeta(slot.slotKey || slot.id, slot.categoryId);
    const slotDate = String(slot.date || parsed?.date || "").trim();
    const slotCode = normalizeStudioSlotCode(slot.slotCode || slot.preferredTime || parsed?.slotCode);
    if (slotDate !== cleanDate || slotCode !== targetCode) continue;
    const slotCat = slot.categoryId
      ? resolveBookingCategoryId("", slot.categoryId)
      : parsed?.isCategoryScoped
      ? parsed.categoryId
      : "";
    // Category-scoped slot blocks ONLY that category; legacy unscoped slot blocks the studio slot
    if (!slotCat || slotCat === targetCat) {
      return true;
    }
  }

  return false;
}

/**
 * Builds a category-scoped occupancy index: Map<YYYY-MM-DD, Set<slotCode>>
 * strictly for the given categoryId (never mixing bookings from other categories).
 */
export function buildCategoryBookedSlotIndex(categoryId = "", bookedSlots = [], ownBookings = []) {
  const targetCat = resolveBookingCategoryId("", categoryId);
  const index = new Map();
  const mark = (dateStr, timeOrCode) => {
    const cleanDate = String(dateStr || "").trim();
    if (!isValidIsoDateString(cleanDate)) return;
    const code = normalizeStudioSlotCode(timeOrCode);
    if (!index.has(cleanDate)) index.set(cleanDate, new Set());
    index.get(cleanDate).add(code);
  };

  for (const slot of Array.isArray(bookedSlots) ? bookedSlots : []) {
    if (!slot || typeof slot !== "object") continue;
    if (!isActiveBlockingBookingStatus(slot.status || "reserved")) continue;
    const parsed = parseSlotKeyMeta(slot.slotKey || slot.id, slot.categoryId);
    const slotCat = slot.categoryId
      ? resolveBookingCategoryId("", slot.categoryId)
      : parsed?.isCategoryScoped
      ? parsed.categoryId
      : "";
    if (slotCat && slotCat !== targetCat) continue;
    mark(slot.date || parsed?.date, slot.slotCode || slot.preferredTime || parsed?.slotCode);
  }

  for (const bk of Array.isArray(ownBookings) ? ownBookings : []) {
    if (!bk || typeof bk !== "object") continue;
    if (!isBookingOccupyingSlot(bk)) continue;
    const bkCat = resolveBookingCategoryId(bk.serviceType, bk.categoryId);
    if (bkCat !== targetCat) continue;
    mark(bk.preferredDate, bk.preferredTime);
  }

  return index;
}

/**
 * Strictly filters bookings to ONLY the authenticated customer's own records
 * AND strictly for the selected categoryId (never leaks another user's or another category's records).
 */
export function filterCustomerCategoryBookings({
  bookings = [],
  customerUid = "",
  categoryId = ""
} = {}) {
  const uid = String(customerUid || "").trim();
  if (!uid) return [];
  const targetCat = categoryId && categoryId !== "all" ? resolveBookingCategoryId("", categoryId) : "all";

  return (Array.isArray(bookings) ? bookings : []).filter((bk) => {
    if (!bk || typeof bk !== "object") return false;
    if (String(bk.userId || "").trim() !== uid) return false;
    if (targetCat === "all") return true;
    return resolveBookingCategoryId(bk.serviceType, bk.categoryId) === targetCat;
  });
}

/**
 * Groups all bookings (Admin view) strictly by categoryId with zero cross-category mixing.
 * Also computes totalBookings, bookedSlotsCount, availableSlotsCount (for targetDate),
 * confirmedCount, cancelledCount, and completedCount per category.
 */
export function buildAdminCategoryBookingSummaries({
  bookings = [],
  bookedSlots = [],
  targetDate = ""
} = {}) {
  const activeDate = isValidIsoDateString(targetDate)
    ? targetDate
    : new Date(Date.now() + 86400000).toISOString().split("T")[0];

  return BOOKING_CATEGORIES.map((cat) => {
    const catBookings = (Array.isArray(bookings) ? bookings : []).filter(
      (bk) => bk && typeof bk === "object" && resolveBookingCategoryId(bk.serviceType, bk.categoryId) === cat.id
    );

    const slotIndex = buildCategoryBookedSlotIndex(cat.id, bookedSlots, catBookings);
    const bookedOnDateSet = slotIndex.get(activeDate) || new Set();
    const bookedSlotsCount = STUDIO_TIME_SLOTS.filter((s) => bookedOnDateSet.has(s.code)).length;
    const availableSlotsCount = Math.max(0, STUDIO_TIME_SLOTS.length - bookedSlotsCount);

    let confirmedCount = 0;
    let pendingCount = 0;
    let cancelledCount = 0;
    let completedCount = 0;

    for (const bk of catBookings) {
      const st = String(bk.status || "Pending").trim().toLowerCase();
      if (st === "confirmed" || st === "approved") confirmedCount += 1;
      else if (st === "cancelled" || st === "rejected") cancelledCount += 1;
      else if (st === "completed") completedCount += 1;
      else pendingCount += 1;
    }

    return {
      ...cat,
      targetDate: activeDate,
      bookings: catBookings,
      totalBookings: catBookings.length,
      bookedSlotsCount,
      availableSlotsCount,
      totalSlotsPerDay: STUDIO_TIME_SLOTS.length,
      confirmedCount,
      pendingCount,
      cancelledCount,
      completedCount
    };
  });
}

/**
 * Returns the slot matrix for a single category + date so both Customer (read-only privacy-safe)
 * and Admin (interactive Booked/Available toggle) see exact slot status.
 */
export function buildCategoryDateSlotRows({
  categoryId = "",
  date = "",
  bookedSlots = [],
  bookings = []
} = {}) {
  const targetCat = resolveBookingCategoryId("", categoryId);
  const activeDate = isValidIsoDateString(date)
    ? date
    : new Date(Date.now() + 86400000).toISOString().split("T")[0];

  const slotIndex = buildCategoryBookedSlotIndex(targetCat, bookedSlots, bookings);
  const bookedSet = slotIndex.get(activeDate) || new Set();

  return STUDIO_TIME_SLOTS.map((slot) => {
    const slotKey = buildCategorySlotKey(targetCat, activeDate, slot.value);
    const matchingSlotDoc = (Array.isArray(bookedSlots) ? bookedSlots : []).find((s) => {
      if (!s || typeof s !== "object") return false;
      if (!isActiveBlockingBookingStatus(s.status || "reserved")) return false;
      const parsed = parseSlotKeyMeta(s.slotKey || s.id, s.categoryId);
      const sDate = String(s.date || parsed?.date || "").trim();
      const sCode = normalizeStudioSlotCode(s.slotCode || s.preferredTime || parsed?.slotCode);
      if (sDate !== activeDate || sCode !== slot.code) return false;
      const sCat = s.categoryId
        ? resolveBookingCategoryId("", s.categoryId)
        : parsed?.isCategoryScoped
        ? parsed.categoryId
        : "";
      return !sCat || sCat === targetCat;
    }) || null;

    const isBooked = bookedSet.has(slot.code);
    return {
      categoryId: targetCat,
      date: activeDate,
      slotCode: slot.code,
      slotKey,
      value: slot.value,
      labelEn: slot.labelEn,
      labelHi: slot.labelHi,
      status: isBooked ? "Booked" : "Available",
      isBooked,
      bookingId: matchingSlotDoc?.bookingId || "",
      rawSlotDocId: matchingSlotDoc?.id || matchingSlotDoc?.slotKey || slotKey
    };
  });
}

/**
 * Renders the Customer-facing Category selector tabs inside #view-booking.
 */
export function renderCustomerCategoryTabsHtml({
  selectedCategoryId = "wedding",
  myBookings = [],
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const activeCat = resolveBookingCategoryId("", selectedCategoryId);
  return BOOKING_CATEGORIES.map((cat) => {
    const label = lang === "hi" ? cat.labelHi : cat.labelEn;
    const isActive = cat.id === activeCat;
    const myCount = (Array.isArray(myBookings) ? myBookings : []).filter(
      (bk) => resolveBookingCategoryId(bk?.serviceType, bk?.categoryId) === cat.id
    ).length;
    return `
      <button
        type="button"
        role="tab"
        class="booking-cat-pill ${isActive ? "active" : ""}"
        data-booking-category-select="${escapeHtml(cat.id)}"
        aria-selected="${isActive ? "true" : "false"}"
      >
        <span aria-hidden="true">${cat.icon}</span>
        <span>${escapeHtml(label)}</span>
        ${myCount > 0 ? `<span class="pill-count">${myCount}</span>` : ""}
      </button>`;
  }).join("");
}

/**
 * Renders the Customer-facing privacy-safe Category Slot Availability strip
 * (shows ONLY Available / Booked — ZERO other customer PII, names, phones, or payments).
 */
export function renderCustomerCategorySlotListHtml({
  categoryId = "wedding",
  date = "",
  bookedSlots = [],
  ownBookings = [],
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const catLabel = getBookingCategoryLabel(categoryId, lang);
  const rows = buildCategoryDateSlotRows({
    categoryId,
    date,
    bookedSlots,
    bookings: ownBookings
  });
  const bookedCount = rows.filter((r) => r.isBooked).length;
  const availableCount = rows.length - bookedCount;
  const heading =
    lang === "hi"
      ? `${catLabel} — स्लॉट उपलब्धता (${rows[0]?.date || ""})`
      : `${catLabel} — Slot Availability (${rows[0]?.date || ""})`;
  const summaryText =
    lang === "hi"
      ? `उपलब्ध: ${availableCount} • बुक: ${bookedCount}`
      : `Available: ${availableCount} • Booked: ${bookedCount}`;

  return `
    <div class="cat-slot-panel" data-customer-cat-slot-list="${escapeHtml(categoryId)}">
      <div class="cat-slot-panel-head">
        <strong>${escapeHtml(heading)}</strong>
        <span class="cat-slot-summary-chip">${escapeHtml(summaryText)}</span>
      </div>
      <div class="cat-slot-status-grid">
        ${rows
          .map((row) => {
            const label = lang === "hi" ? row.labelHi : row.labelEn;
            const badgeText =
              row.isBooked
                ? lang === "hi" ? "Booked (बुक)" : "Booked"
                : lang === "hi" ? "Available (उपलब्ध)" : "Available";
            return `
              <div class="cat-slot-row ${row.isBooked ? "is-booked" : "is-available"}" data-cat-slot-code="${escapeHtml(row.slotCode)}" data-cat-slot-state="${escapeHtml(row.status)}">
                <span class="cat-slot-time">${escapeHtml(label)}</span>
                <span class="cat-slot-badge ${row.isBooked ? "badge-booked" : "badge-available"}">${escapeHtml(badgeText)}</span>
              </div>`;
          })
          .join("")}
      </div>
    </div>`;
}

/**
 * Renders the Admin Category-wise Booking Dashboard:
 *  - Category Summary Cards (Total Bookings, Available Slots, Booked Slots)
 *  - Selected Category Date Slot Booked/Available Toggle Matrix
 *  - Selected Category Booking List with Customer ID, Category ID, Booking ID & 1-click Booked/Available/Cancelled controls
 */
export function renderAdminCategoryBookingsSectionHtml({
  bookings = [],
  bookedSlots = [],
  selectedCategoryId = "wedding",
  targetDate = "",
  lang = "en",
  t = (k) => k,
  renderTimelineChip = () => "",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const activeCatId = resolveBookingCategoryId("", selectedCategoryId);
  const summaries = buildAdminCategoryBookingSummaries({ bookings, bookedSlots, targetDate });
  const activeSummary = summaries.find((s) => s.id === activeCatId) || summaries[0];
  const slotRows = buildCategoryDateSlotRows({
    categoryId: activeSummary.id,
    date: activeSummary.targetDate,
    bookedSlots,
    bookings: activeSummary.bookings
  });

  const isHi = lang === "hi";
  const categoryCardsHtml = summaries
    .map((cat) => {
      const label = isHi ? cat.labelHi : cat.labelEn;
      const isActive = cat.id === activeSummary.id;
      return `
        <button
          type="button"
          class="admin-cat-card ${isActive ? "is-active" : ""}"
          data-adm-bk-cat="${escapeHtml(cat.id)}"
          aria-pressed="${isActive ? "true" : "false"}"
        >
          <div class="admin-cat-card-top">
            <span class="admin-cat-icon" aria-hidden="true">${cat.icon}</span>
            <strong class="admin-cat-title">${escapeHtml(label)}</strong>
          </div>
          <div class="admin-cat-metrics">
            <span class="admin-cat-metric">
              <em>${isHi ? "कुल बुकिंग" : "Total"}</em>
              <b>${cat.totalBookings}</b>
            </span>
            <span class="admin-cat-metric is-available">
              <em>${isHi ? "उपलब्ध" : "Available"}</em>
              <b>${cat.availableSlotsCount}</b>
            </span>
            <span class="admin-cat-metric is-booked">
              <em>${isHi ? "बुक" : "Booked"}</em>
              <b>${cat.bookedSlotsCount}</b>
            </span>
          </div>
          <div class="admin-cat-id-tag">ID: ${escapeHtml(cat.id)}</div>
        </button>`;
    })
    .join("");

  const slotMatrixHtml = slotRows
    .map((row) => {
      const label = isHi ? row.labelHi : row.labelEn;
      return `
        <div class="admin-slot-toggle-row ${row.isBooked ? "is-booked" : "is-available"}" data-adm-slot-key="${escapeHtml(row.slotKey)}">
          <div class="admin-slot-toggle-info">
            <strong>${escapeHtml(label)}</strong>
            <span class="cat-slot-badge ${row.isBooked ? "badge-booked" : "badge-available"}">
              ${escapeHtml(row.status)}
            </span>
            ${row.bookingId ? `<span class="admin-slot-bk-ref">Booking ID: ${escapeHtml(row.bookingId)}</span>` : ""}
          </div>
          <label class="admin-slot-checkbox-wrap">
            <input
              type="checkbox"
              class="admin-slot-checkbox"
              data-adm-slot-toggle="true"
              data-adm-slot-category="${escapeHtml(row.categoryId)}"
              data-adm-slot-date="${escapeHtml(row.date)}"
              data-adm-slot-time="${escapeHtml(row.value)}"
              data-adm-slot-raw-id="${escapeHtml(row.rawSlotDocId)}"
              ${row.isBooked ? "checked" : ""}
            />
            <span>${escapeHtml(row.isBooked ? (isHi ? "Booked (Available करें)" : "Booked (Uncheck = Available)") : (isHi ? "Available (Booked करें)" : "Available (Check = Booked)"))}</span>
          </label>
        </div>`;
    })
    .join("");

  const activeLabel = isHi ? activeSummary.labelHi : activeSummary.labelEn;
  const bookingCardsHtml = activeSummary.bookings.length
    ? activeSummary.bookings
        .map((b) => {
          const bkCatId = resolveBookingCategoryId(b.serviceType, b.categoryId);
          const albumOrd = parseWeddingAlbumOrderRecord(b);
          const slotMarking = resolveBookingSlotMarkingStatus(b);
          const isBookedMarked = slotMarking === "Booked";
          const isCancelledMarked = slotMarking === "Cancelled";
          const slotBadgeCls = isCancelledMarked
            ? "badge-cancelled"
            : isBookedMarked
            ? "badge-booked"
            : "badge-available";
          const albumSummaryLine = albumOrd
            ? `<div style="font-size:0.84rem;color:var(--gold-light);margin-top:4px;">📖 ${escapeHtml(albumOrd.albumSize)} • ${escapeHtml(albumOrd.sheetQuantity)} ${escapeHtml(albumOrd.paperQuality)} (${escapeHtml(formatInrCurrency(albumOrd.paperTotal))}) + ${escapeHtml(albumOrd.coverType)} (${escapeHtml(formatInrCurrency(albumOrd.coverPrice))}) + ${escapeHtml(albumOrd.boxType)} (${escapeHtml(formatInrCurrency(albumOrd.boxPrice))}) = <strong>${escapeHtml(formatInrCurrency(albumOrd.finalTotal))}</strong> • ${escapeHtml(albumOrd.orderStatus)}</div>`
            : "";
          return `
            <div class="studio-card admin-cat-booking-card" data-adm-booking-card="${escapeHtml(b.id)}" data-adm-booking-category="${escapeHtml(bkCatId)}">
              <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center;">
                <strong>${escapeHtml(b.clientName)} — ${escapeHtml(b.serviceType)}</strong>
                <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                  <span class="cat-slot-badge ${slotBadgeCls}">${escapeHtml(slotMarking)}</span>
                  ${renderTimelineChip(b)}
                  <span class="badge ${albumOrd ? getAlbumOrderStatusBadgeClass(albumOrd.orderStatus) : `status-${String(b.status || "pending").toLowerCase()}`}" ${albumOrd ? `data-album-order-status="${escapeHtml(albumOrd.orderStatus)}"` : ""}>${escapeHtml(albumOrd ? getAlbumOrderStatusLabel(albumOrd.orderStatus, lang) : b.status)}</span>
                </div>
              </div>
              <div class="admin-booking-ids-row">
                <span><strong>Booking ID:</strong> ${escapeHtml(b.id)}</span>
                <span><strong>Customer ID:</strong> ${escapeHtml(b.userId || "—")}</span>
                <span><strong>Category ID:</strong> ${escapeHtml(bkCatId)}</span>
              </div>
              <div style="font-size:0.86rem;color:var(--text-secondary);">
                ${escapeHtml(b.preferredDate)} ${escapeHtml(b.preferredTime || "")} • ${escapeHtml(b.contactNumber)} • ${escapeHtml(b.location || "")}
              </div>
              ${albumSummaryLine}
              ${
                albumOrd
                  ? `<div class="admin-album-status-bar" style="margin-top:8px;">
                      <label for="catAlbumStatus-${escapeHtml(b.id)}" style="font-size:0.82rem;color:var(--text-secondary);">${escapeHtml(isHi ? "एल्बम ऑर्डर स्टेटस (6 स्वतंत्र विकल्प):" : "Album Order Status (6 Independent States):")}</label>
                      <select id="catAlbumStatus-${escapeHtml(b.id)}" class="studio-input admin-album-status-select" data-admin-album-status-select="${escapeHtml(b.id)}">
                        ${ALBUM_ORDER_STATUSES.map(
                          (st) => `<option value="${escapeHtml(st)}" ${albumOrd.orderStatus === st ? "selected" : ""}>${escapeHtml(getAlbumOrderStatusLabel(st, lang))}</option>`
                        ).join("")}
                      </select>
                      <button type="button" class="btn-gold btn-sm" data-admin-album-status-save="${escapeHtml(b.id)}">${escapeHtml(isHi ? "स्टेटस सेव करें" : "Save Status")}</button>
                      <button type="button" class="chip-btn" data-open-email-preview-type="booking" data-open-email-preview-id="${escapeHtml(b.id)}">${escapeHtml(t("adminEmailPreviewQuickBtn"))}</button>
                    </div>`
                  : `<div class="admin-booking-slot-controls">
                      <label class="admin-slot-checkbox-wrap">
                        <input
                          type="checkbox"
                          class="admin-slot-checkbox"
                          data-adm-bk-slot-check="${escapeHtml(b.id)}"
                          ${isBookedMarked ? "checked" : ""}
                        />
                        <span>${escapeHtml(isBookedMarked ? (isHi ? "Slot Booked" : "Marked Booked") : (isHi ? "Mark Booked" : "Mark as Booked"))}</span>
                      </label>
                      <button type="button" class="chip-btn ${isBookedMarked ? "active" : ""}" data-adm-bk-mark-id="${escapeHtml(b.id)}" data-adm-bk-mark="Booked">Booked</button>
                      <button type="button" class="chip-btn ${slotMarking === "Available" ? "active" : ""}" data-adm-bk-mark-id="${escapeHtml(b.id)}" data-adm-bk-mark="Available">Available</button>
                      <button type="button" class="chip-btn ${isCancelledMarked ? "active" : ""}" data-adm-bk-mark-id="${escapeHtml(b.id)}" data-adm-bk-mark="Cancelled">Cancelled</button>
                    </div>
                    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;">
                      <button type="button" class="chip-btn" data-adm-bk-id="${escapeHtml(b.id)}" data-adm-bk-st="Approved">Approve</button>
                      <button type="button" class="chip-btn" data-adm-bk-id="${escapeHtml(b.id)}" data-adm-bk-st="Confirmed">Confirm</button>
                      <button type="button" class="chip-btn" data-adm-bk-id="${escapeHtml(b.id)}" data-adm-bk-st="Rejected">Reject</button>
                      <button type="button" class="chip-btn" data-adm-bk-id="${escapeHtml(b.id)}" data-adm-bk-st="Completed">Complete</button>
                      <button type="button" class="chip-btn" data-adm-bk-id="${escapeHtml(b.id)}" data-adm-bk-st="Cancelled">Cancel</button>
                      <button type="button" class="chip-btn" data-open-email-preview-type="booking" data-open-email-preview-id="${escapeHtml(b.id)}">${escapeHtml(t("adminEmailPreviewQuickBtn"))}</button>
                      <button type="button" class="btn-danger" data-adm-bk-del="${escapeHtml(b.id)}">Delete</button>
                    </div>`
              }
            </div>`;
        })
        .join("")
    : `<div class="studio-card"><p style="margin:0;color:var(--text-secondary);">${escapeHtml(isHi ? `${activeLabel} श्रेणी में अभी कोई बुकिंग नहीं है।` : `No bookings in ${activeLabel} category yet.`)}</p></div>`;

  return `
    <div class="admin-cat-bookings-shell" data-admin-cat-bookings="true">
      <div class="studio-card admin-cat-overview-card">
        <div class="admin-cat-overview-head">
          <div>
            <h3 style="margin:0;color:var(--gold);">${escapeHtml(isHi ? "Category-wise Booking Lists" : "Category-wise Booking Lists")}</h3>
            <p style="margin:4px 0 0;font-size:0.86rem;color:var(--text-secondary);">
              ${escapeHtml(isHi ? "हर सेवा श्रेणी की बुकिंग और Booked/Available स्लॉट अलग-अलग देखें व नियंत्रित करें।" : "Select any service category below to inspect its isolated bookings and mark slots Booked, Available, or Cancelled.")}
            </p>
          </div>
          <label class="admin-cat-date-picker">
            <span>${escapeHtml(isHi ? "स्लॉट तारीख:" : "Slot Date:")}</span>
            <input type="date" id="adminCategorySlotDateInput" class="input" value="${escapeHtml(activeSummary.targetDate)}" />
          </label>
        </div>
        <div class="admin-cat-cards-grid">${categoryCardsHtml}</div>
      </div>

      <div class="studio-card admin-cat-slot-matrix-card">
        <div class="cat-slot-panel-head">
          <strong>${escapeHtml(`${activeSummary.icon} ${activeLabel} — ${isHi ? "स्लॉट कंट्रोल" : "Slot Availability Controls"} (${activeSummary.targetDate})`)}</strong>
          <span class="cat-slot-summary-chip">
            ${escapeHtml(`${isHi ? "उपलब्ध" : "Available"}: ${activeSummary.availableSlotsCount} • ${isHi ? "बुक" : "Booked"}: ${activeSummary.bookedSlotsCount}`)}
          </span>
        </div>
        <div class="admin-slot-toggle-list">${slotMatrixHtml}</div>
      </div>

      <div class="admin-cat-list-header">
        <h4 style="margin:0;color:var(--gold);">
          ${escapeHtml(`${activeSummary.icon} ${activeLabel} — ${isHi ? "बुकिंग सूची" : "Booking List"} (${activeSummary.totalBookings})`)}
        </h4>
        <span class="cat-slot-summary-chip">
          ${escapeHtml(`Confirmed: ${activeSummary.confirmedCount} • Pending: ${activeSummary.pendingCount} • Completed: ${activeSummary.completedCount} • Cancelled: ${activeSummary.cancelledCount}`)}
        </span>
      </div>
      <div class="admin-cat-bookings-list" data-adm-active-category="${escapeHtml(activeSummary.id)}">
        ${bookingCardsHtml}
      </div>
    </div>`;
}
