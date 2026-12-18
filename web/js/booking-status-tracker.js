/**
 * Booking Status Tracker component for the 'My Portal' view (#view-portal).
 * Pulls customer-owned records from the Firestore 'bookings' collection and
 * displays Confirmed, Pending, and Completed status badges with a 3-step
 * progress bar focused on entertainment & studio service bookings.
 *
 * Pure ES module (zero browser globals required; safe in Node.js 20 & browsers).
 */

import {
  normalizeBookingStatus,
  renderBookingStatusBadgeHtml
} from "./booking-status.js";
import {
  parseWeddingAlbumOrderRecord,
  getAlbumOrderStatusLabel,
  getAlbumOrderStatusBadgeClass
} from "./wedding-album.js";

export const TRACKER_STATUS_FILTERS = Object.freeze([
  "all",
  "confirmed",
  "pending",
  "completed"
]);

export const TRACKER_SERVICE_FILTERS = Object.freeze([
  "all",
  "entertainment",
  "singer",
  "orchestra",
  "dj",
  "podcast"
]);

const SENSITIVE_ADMIN_KEYS = new Set([
  "adminNotes",
  "internalNotes",
  "sharedByAdminEmail",
  "assignedByAdminEmail",
  "updatedByEmail",
  "fcmToken",
  "targetFcmToken",
  "photographerPhone",
  "photographerEmail",
  "professionalPhone",
  "professionalEmail",
  "totalBookings",
  "totalBookingCount",
  "studioRevenue",
  "internalMetrics"
]);

function defaultEscapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function scrubPrivateFields(record) {
  if (!record || typeof record !== "object") return {};
  const clean = {};
  for (const [key, val] of Object.entries(record)) {
    if (SENSITIVE_ADMIN_KEYS.has(key)) continue;
    clean[key] = val;
  }
  return clean;
}

function isOwnedBooking(booking, currentUid) {
  const uid = String(currentUid || "").trim();
  if (!uid || !booking || typeof booking !== "object") return false;
  const owner = String(booking.customerUid || booking.userId || "").trim();
  return owner.length > 0 && owner === uid;
}

/**
 * Detects which entertainment vertical a booking belongs to (if any):
 * 'singer' | 'orchestra' | 'dj' | 'podcast' | 'studio'
 */
export function detectEntertainmentServiceCategory(booking = {}) {
  const haystack = [
    booking?.entertainmentType,
    booking?.serviceCategory,
    booking?.serviceType,
    booking?.category
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/\bsinger\b|\bvocal(?:ist)?\b/.test(haystack)) return "singer";
  if (/\borchestra\b|\blive\s*band\b|\bensemble\b/.test(haystack)) return "orchestra";
  if (/\bdj\b|\bdisc\s*jockey\b|\bconsole\b/.test(haystack)) return "dj";
  if (/\bpodcast\b/.test(haystack)) return "podcast";
  return "studio";
}

export function isEntertainmentBooking(booking = {}) {
  return detectEntertainmentServiceCategory(booking) !== "studio";
}

/**
 * Summarizes Confirmed, Pending, Completed, and Entertainment counts
 * across a customer's bookings from the 'bookings' collection.
 */
export function summarizeBookingStatusTracker(bookings = []) {
  const summary = {
    total: 0,
    entertainmentCount: 0,
    confirmed: 0,
    pending: 0,
    completed: 0,
    cancelled: 0
  };
  if (!Array.isArray(bookings)) return summary;

  for (const booking of bookings) {
    if (!booking || typeof booking !== "object") continue;
    summary.total += 1;
    if (isEntertainmentBooking(booking)) {
      summary.entertainmentCount += 1;
    }
    const canonical = normalizeBookingStatus(booking.status).toLowerCase();
    if (canonical in summary) {
      summary[canonical] += 1;
    }
  }
  return summary;
}

/**
 * Filters tracker bookings by status (Confirmed, Pending, Completed, or All)
 * and service vertical (All, Entertainment, Singer, Orchestra, DJ, Podcast).
 */
export function filterTrackerBookings(
  bookings = [],
  { statusFilter = "all", serviceFilter = "all" } = {}
) {
  if (!Array.isArray(bookings)) return [];
  const normStatus = String(statusFilter || "all").trim().toLowerCase();
  const normService = String(serviceFilter || "all").trim().toLowerCase();

  return bookings.filter((booking) => {
    if (!booking || typeof booking !== "object") return false;

    if (normStatus && normStatus !== "all") {
      const bookingStatus = normalizeBookingStatus(booking.status).toLowerCase();
      if (bookingStatus !== normStatus) return false;
    }

    if (normService && normService !== "all") {
      const category = detectEntertainmentServiceCategory(booking);
      if (normService === "entertainment") {
        if (category === "studio") return false;
      } else if (category !== normService) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Returns visual 3-step milestone state (Pending -> Confirmed -> Completed).
 */
export function getBookingTrackerProgress(rawStatus) {
  const canonical = normalizeBookingStatus(rawStatus);
  if (canonical === "Completed") {
    return {
      canonical,
      stepIndex: 3,
      steps: [
        { key: "pending", state: "done" },
        { key: "confirmed", state: "done" },
        { key: "completed", state: "done" }
      ]
    };
  }
  if (canonical === "Confirmed") {
    return {
      canonical,
      stepIndex: 2,
      steps: [
        { key: "pending", state: "done" },
        { key: "confirmed", state: "active" },
        { key: "completed", state: "upcoming" }
      ]
    };
  }
  if (canonical === "Cancelled") {
    return {
      canonical,
      stepIndex: 0,
      steps: [
        { key: "pending", state: "cancelled" },
        { key: "confirmed", state: "cancelled" },
        { key: "completed", state: "cancelled" }
      ]
    };
  }
  return {
    canonical: "Pending",
    stepIndex: 1,
    steps: [
      { key: "pending", state: "active" },
      { key: "confirmed", state: "upcoming" },
      { key: "completed", state: "upcoming" }
    ]
  };
}

function getCategoryLabel(category, t) {
  switch (category) {
    case "singer":
      return t("entSingerTitle");
    case "orchestra":
      return t("entOrchestraTitle");
    case "dj":
      return t("entDjTitle");
    case "podcast":
      return t("entPodcastTitle");
    default:
      return t("portalShootBookingType");
  }
}

function getStepLabel(stepKey, t) {
  if (stepKey === "confirmed") return t("bstStepConfirmed");
  if (stepKey === "completed") return t("bstStepCompleted");
  return t("bstStepPending");
}

function getStatusGuidance(canonical, isEntertainment, t) {
  if (canonical === "Completed") {
    return isEntertainment ? t("bstGuideCompletedEnt") : t("bstGuideCompletedStudio");
  }
  if (canonical === "Confirmed") {
    return isEntertainment ? t("bstGuideConfirmedEnt") : t("bstGuideConfirmedStudio");
  }
  if (canonical === "Cancelled") {
    return t("bstGuideCancelled");
  }
  return isEntertainment ? t("bstGuidePendingEnt") : t("bstGuidePendingStudio");
}

/**
 * Toggles the booking-status chart info tooltip open or closed with synchronized ARIA attributes.
 */
export function setBookingStatusInfoTooltipOpen(triggerBtn, tooltipEl, isOpen, backdropEl = null) {
  const open = Boolean(isOpen);
  if (tooltipEl) {
    tooltipEl.classList?.toggle?.("hidden", !open);
    tooltipEl.setAttribute?.("aria-hidden", open ? "false" : "true");
  }
  if (backdropEl) {
    backdropEl.classList?.toggle?.("hidden", !open);
    backdropEl.setAttribute?.("aria-hidden", open ? "false" : "true");
  }
  if (triggerBtn) {
    triggerBtn.setAttribute?.("aria-expanded", open ? "true" : "false");
    triggerBtn.classList?.toggle?.("is-open", open);
  }
  return open;
}

/**
 * Toggles the dedicated #bookingStatusInfoModal dialog open or closed with synchronized ARIA attributes.
 */
export function setBookingStatusInfoModalOpen(modalEl, triggerBtn, isOpen) {
  const open = Boolean(isOpen);
  if (modalEl) {
    modalEl.classList?.toggle?.("hidden", !open);
    modalEl.setAttribute?.("aria-hidden", open ? "false" : "true");
  }
  if (triggerBtn) {
    triggerBtn.setAttribute?.("aria-expanded", open ? "true" : "false");
    triggerBtn.classList?.toggle?.("is-open", open);
  }
  return open;
}

/**
 * Renders the Confirmed, Pending, and Completed entertainment booking status definitions
 * inside #bookingStatusInfoModal.
 */
export function renderBookingStatusInfoModalBodyHtml({
  lang = "en",
  t = (k) => k,
  escapeHtml = defaultEscapeHtml
} = {}) {
  const lifecycleHtml = `
    <div class="bst-info-lifecycle-strip" aria-label="${escapeHtml(t("bstInfoModalFlowLabel"))}">
      <div class="bst-info-lifecycle-step is-pending">
        <span class="bst-info-lifecycle-num" aria-hidden="true">1</span>
        <span>${escapeHtml(t("bstBadgePending"))}</span>
      </div>
      <span class="bst-info-lifecycle-arrow" aria-hidden="true">→</span>
      <div class="bst-info-lifecycle-step is-confirmed">
        <span class="bst-info-lifecycle-num" aria-hidden="true">2</span>
        <span>${escapeHtml(t("bstBadgeConfirmed"))}</span>
      </div>
      <span class="bst-info-lifecycle-arrow" aria-hidden="true">→</span>
      <div class="bst-info-lifecycle-step is-completed">
        <span class="bst-info-lifecycle-num" aria-hidden="true">3</span>
        <span>${escapeHtml(t("bstBadgeCompleted"))}</span>
      </div>
    </div>`;

  const items = [
    {
      key: "confirmed",
      canonical: "Confirmed",
      desc: t("bstChartInfoConfirmed"),
      nextStep: t("bstInfoModalNextConfirmed")
    },
    {
      key: "pending",
      canonical: "Pending",
      desc: t("bstChartInfoPending"),
      nextStep: t("bstInfoModalNextPending")
    },
    {
      key: "completed",
      canonical: "Completed",
      desc: t("bstChartInfoCompleted"),
      nextStep: t("bstInfoModalNextCompleted")
    }
  ];

  const cardsHtml = items
    .map(
      (item) => `
      <div class="bst-info-status-card is-${item.key}" data-modal-status-definition="${item.key}">
        <div class="bst-info-status-head">
          ${renderBookingStatusBadgeHtml(item.canonical, lang)}
        </div>
        <p class="bst-info-status-desc">${escapeHtml(item.desc)}</p>
        <p class="bst-info-status-next"><strong>${escapeHtml(t("bstInfoModalNextPrefix"))}</strong> ${escapeHtml(item.nextStep)}</p>
      </div>`
    )
    .join("");

  return `${lifecycleHtml}${cardsHtml}`;
}

/**
 * Toggles the #view-portal Entertainment Services '?' help tooltip open or closed with synchronized ARIA attributes.
 */
export function setPortalEntHelpTooltipOpen(triggerBtn, tooltipEl, isOpen) {
  const open = Boolean(isOpen);
  if (tooltipEl) {
    tooltipEl.classList?.toggle?.("hidden", !open);
    tooltipEl.setAttribute?.("aria-hidden", open ? "false" : "true");
  }
  if (triggerBtn) {
    triggerBtn.setAttribute?.("aria-expanded", open ? "true" : "false");
    triggerBtn.classList?.toggle?.("is-open", open);
  }
  return open;
}

/**
 * Renders the 'Entertainment Services' title bar in #view-portal with a '?' icon button
 * triggering an informative tooltip explaining Confirmed, Pending, and Completed booking statuses.
 */
export function renderPortalEntertainmentHeaderHtml({
  lang = "en",
  t = (k) => k,
  escapeHtml = defaultEscapeHtml
} = {}) {
  return `
    <div class="portal-ent-header-bar" data-portal-ent-header="true">
      <div class="portal-ent-title-row">
        <h3 id="portalEntertainmentServicesTitle" class="portal-ent-title">${escapeHtml(t("portalEntServicesTitle"))}</h3>
        <button
          id="portalEntServicesInfoBtn"
          type="button"
          class="portal-ent-info-btn"
          data-ent-status-info-modal-trigger="true"
          aria-label="${escapeHtml(t("portalEntInfoBtnAria"))}"
          aria-haspopup="dialog"
          aria-expanded="false"
          aria-controls="bookingStatusInfoModal"
          title="${escapeHtml(t("portalEntInfoBtnAria"))}"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="16" x2="12" y2="12"></line>
            <line x1="12" y1="8" x2="12.01" y2="8"></line>
          </svg>
          <span class="portal-ent-info-btn-label">${escapeHtml(t("portalEntInfoBtnLabel"))}</span>
        </button>
        <div class="portal-ent-help-wrap">
          <button
            id="portalEntServicesHelpBtn"
            type="button"
            class="portal-ent-help-btn"
            data-ent-status-help-toggle="true"
            data-ent-status-help-modal="bookingStatusInfoModal"
            aria-label="${escapeHtml(t("portalEntHelpBtnAria"))}"
            aria-haspopup="dialog"
            aria-expanded="false"
            aria-controls="portalEntServicesHelpTooltip"
            title="${escapeHtml(t("portalEntHelpBtnAria"))}"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
              <circle cx="12" cy="12" r="10"></circle>
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
              <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
          </button>
          <div
            id="portalEntServicesHelpTooltip"
            class="portal-ent-help-tooltip hidden"
            role="tooltip"
            data-ent-status-help-tooltip="true"
            aria-hidden="true"
          >
            <div class="portal-ent-help-tooltip-head">
              <strong class="portal-ent-help-tooltip-title">${escapeHtml(t("portalEntHelpTooltipTitle"))}</strong>
              <button
                type="button"
                class="portal-ent-help-close-btn"
                data-ent-status-help-close="true"
                aria-label="${escapeHtml(t("portalEntHelpTooltipCloseAria"))}"
              >✕</button>
            </div>
            <ul class="portal-ent-help-list">
              <li class="portal-ent-help-item" data-ent-help-status="confirmed">
                <div class="portal-ent-help-badge-row">
                  ${renderBookingStatusBadgeHtml("Confirmed", lang)}
                </div>
                <p>${escapeHtml(t("bstChartInfoConfirmed"))}</p>
              </li>
              <li class="portal-ent-help-item" data-ent-help-status="pending">
                <div class="portal-ent-help-badge-row">
                  ${renderBookingStatusBadgeHtml("Pending", lang)}
                </div>
                <p>${escapeHtml(t("bstChartInfoPending"))}</p>
              </li>
              <li class="portal-ent-help-item" data-ent-help-status="completed">
                <div class="portal-ent-help-badge-row">
                  ${renderBookingStatusBadgeHtml("Completed", lang)}
                </div>
                <p>${escapeHtml(t("bstChartInfoCompleted"))}</p>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Renders the 30-day Recharts BarChart card container shown directly in My Portal (#view-portal).
 */
export function renderBookingStatusChartSectionHtml({
  chartMode = "daily",
  isLoading = false,
  t = (k) => k,
  escapeHtml = defaultEscapeHtml
} = {}) {
  const safeMode = String(chartMode || "").toLowerCase() === "distribution" ? "distribution" : "daily";
  return `
    <section
      class="studio-card bst-chart-card portal-overview-chart-card"
      aria-labelledby="portalBookingStatusChartTitle"
      data-booking-status-chart-section="true"
      data-source-collection="bookings"
      data-chart-mode="${safeMode}"
    >
      <div class="bst-chart-head">
        <div class="bst-chart-title-block">
          <div class="bst-chart-title-row">
            <h4 id="portalBookingStatusChartTitle" class="bst-chart-title">${escapeHtml(t("bstChartTitle"))}</h4>
            <div class="bst-chart-info-wrap">
              <button
                id="portalBookingStatusInfoBtn"
                type="button"
                class="bst-chart-info-btn"
                data-booking-chart-info-toggle="true"
                aria-label="${escapeHtml(t("bstChartInfoBtnAria"))}"
                aria-haspopup="dialog"
                aria-expanded="false"
                aria-controls="portalBookingStatusInfoTooltip"
                title="${escapeHtml(t("bstChartInfoBtnAria"))}"
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="16" x2="12" y2="12"></line>
                  <line x1="12" y1="8" x2="12.01" y2="8"></line>
                </svg>
              </button>
              <div
                id="portalBookingStatusInfoBackdrop"
                class="bst-chart-info-backdrop hidden"
                data-booking-chart-info-close="true"
                aria-hidden="true"
              ></div>
              <div
                id="portalBookingStatusInfoTooltip"
                class="bst-chart-info-tooltip hidden"
                role="tooltip"
                data-booking-chart-info-tooltip="true"
                aria-hidden="true"
              >
                <div class="bst-chart-info-tooltip-head">
                  <strong class="bst-chart-info-tooltip-title">${escapeHtml(t("bstChartInfoTitle"))}</strong>
                  <button
                    type="button"
                    class="bst-chart-info-close-btn"
                    data-booking-chart-info-close="true"
                    aria-label="${escapeHtml(t("bstChartInfoCloseAria"))}"
                  >✕</button>
                </div>
                <ul class="bst-chart-info-list">
                  <li class="bst-chart-info-item" data-status-info="confirmed">
                    <span class="bst-chart-info-dot" style="background:#22c55e" aria-hidden="true"></span>
                    <div>
                      <strong>${escapeHtml(t("bstBadgeConfirmed"))}</strong>
                      <p>${escapeHtml(t("bstChartInfoConfirmed"))}</p>
                    </div>
                  </li>
                  <li class="bst-chart-info-item" data-status-info="pending">
                    <span class="bst-chart-info-dot" style="background:#f59e0b" aria-hidden="true"></span>
                    <div>
                      <strong>${escapeHtml(t("bstBadgePending"))}</strong>
                      <p>${escapeHtml(t("bstChartInfoPending"))}</p>
                    </div>
                  </li>
                  <li class="bst-chart-info-item" data-status-info="completed">
                    <span class="bst-chart-info-dot" style="background:#38bdf8" aria-hidden="true"></span>
                    <div>
                      <strong>${escapeHtml(t("bstBadgeCompleted"))}</strong>
                      <p>${escapeHtml(t("bstChartInfoCompleted"))}</p>
                    </div>
                  </li>
                </ul>
              </div>
            </div>
          </div>
          <p class="bst-chart-sub">${escapeHtml(t("bstChartSub"))}</p>
        </div>
        <div class="bst-chart-head-controls">
          <div class="bst-chart-mode-toggle" role="group" aria-label="${escapeHtml(t("bstChartModeAria"))}">
            <button
              type="button"
              class="bst-chart-mode-btn ${safeMode === "daily" ? "active" : ""}"
              data-booking-chart-mode="daily"
              aria-pressed="${safeMode === "daily"}"
            >${escapeHtml(t("bstChartModeDaily"))}</button>
            <button
              type="button"
              class="bst-chart-mode-btn ${safeMode === "distribution" ? "active" : ""}"
              data-booking-chart-mode="distribution"
              aria-pressed="${safeMode === "distribution"}"
            >${escapeHtml(t("bstChartModeDistribution"))}</button>
          </div>
          <span class="bst-chart-window-pill">${escapeHtml(t("bstChartWindowBadge"))}</span>
          <button
            type="button"
            class="btn-outline btn-sm bst-chart-refresh-btn"
            data-refresh-booking-status="true"
            ${isLoading ? "disabled" : ""}
          >${escapeHtml(isLoading ? t("bstRefreshingBtn") : t("bstRefreshBtn"))}</button>
        </div>
      </div>
      <div
        id="portalBookingStatusChartMetrics"
        class="bst-chart-metrics-grid"
        aria-label="${escapeHtml(t("bstSummaryAria"))}"
      ></div>
      <div
        id="portalBookingStatusChartMount"
        class="bst-chart-mount"
        data-booking-status-chart-mount="true"
      ></div>
      <div
        id="portalBookingStatusChartStatus"
        class="bst-chart-status"
        aria-live="polite"
      ></div>
    </section>
  `;
}

/**
 * Renders the 'Booking Status' tracker component inside 'My Portal'.
 */
export function renderBookingStatusTrackerHtml({
  bookings = [],
  currentUid = "",
  statusFilter = "all",
  serviceFilter = "all",
  isLoading = false,
  errorMessage = "",
  highlightedBookingId = "",
  includeChartSection = false,
  lang = "en",
  t = (k) => k,
  escapeHtml = defaultEscapeHtml
} = {}) {
  const safeUid = String(currentUid || "").trim();
  const ownedBookings = safeUid
    ? (Array.isArray(bookings) ? bookings : [])
        .filter((b) => isOwnedBooking(b, safeUid))
        .map((b) => scrubPrivateFields(b))
    : [];

  const activeStatus = TRACKER_STATUS_FILTERS.includes(String(statusFilter || "").toLowerCase())
    ? String(statusFilter).toLowerCase()
    : "all";
  const activeService = TRACKER_SERVICE_FILTERS.includes(String(serviceFilter || "").toLowerCase())
    ? String(serviceFilter).toLowerCase()
    : "all";

  const summary = summarizeBookingStatusTracker(ownedBookings);
  const filtered = filterTrackerBookings(ownedBookings, {
    statusFilter: activeStatus,
    serviceFilter: activeService
  });
  const hasActiveFilters = activeStatus !== "all" || activeService !== "all";

  const statusChipsHtml = [
    { key: "all", label: t("filterAll"), count: summary.total },
    { key: "confirmed", label: t("bstBadgeConfirmed"), count: summary.confirmed },
    { key: "pending", label: t("bstBadgePending"), count: summary.pending },
    { key: "completed", label: t("bstBadgeCompleted"), count: summary.completed }
  ]
    .map(
      (item) => `
      <button
        type="button"
        class="chip-btn ${activeStatus === item.key ? "active" : ""}"
        data-tracker-status-filter="${item.key}"
        aria-pressed="${activeStatus === item.key}"
      >
        <span>${escapeHtml(item.label)}</span>
        <span class="filter-count-badge">${item.count}</span>
      </button>`
    )
    .join("");

  const serviceChipsHtml = [
    { key: "all", label: t("bstServiceFilterAll") },
    { key: "entertainment", label: t("bstServiceFilterEntertainment") },
    { key: "singer", label: t("entSingerTitle") },
    { key: "orchestra", label: t("entOrchestraTitle") },
    { key: "dj", label: t("entDjTitle") },
    { key: "podcast", label: t("entPodcastTitle") }
  ]
    .map(
      (item) => `
      <button
        type="button"
        class="chip-btn chip-btn-subtle ${activeService === item.key ? "active" : ""}"
        data-tracker-service-filter="${item.key}"
        aria-pressed="${activeService === item.key}"
      >
        <span>${escapeHtml(item.label)}</span>
      </button>`
    )
    .join("");

  const cardsHtml = filtered
    .map((booking) => {
      const category = detectEntertainmentServiceCategory(booking);
      const isEnt = category !== "studio";
      const albumOrd = parseWeddingAlbumOrderRecord(booking);
      const progress = getBookingTrackerProgress(booking.status);
      const badgeHtml = albumOrd
        ? `<span class="badge ${getAlbumOrderStatusBadgeClass(albumOrd.orderStatus)}" data-album-order-status="${escapeHtml(albumOrd.orderStatus)}">${escapeHtml(getAlbumOrderStatusLabel(albumOrd.orderStatus, lang))}</span>`
        : renderBookingStatusBadgeHtml(booking.status, lang);
      const isHighlighted = highlightedBookingId && highlightedBookingId === booking.id;
      const refCode = booking.id ? `#${String(booking.id).slice(-6).toUpperCase()}` : "—";
      const guidance = getStatusGuidance(progress.canonical, isEnt, t);

      const stepperHtml = progress.steps
        .map(
          (step, idx) => `
          <div class="bst-step is-${step.state}" data-tracker-step="${step.key}" data-tracker-step-state="${step.state}">
            <span class="bst-step-dot" aria-hidden="true">${step.state === "done" ? "✓" : idx + 1}</span>
            <span class="bst-step-label">${escapeHtml(getStepLabel(step.key, t))}</span>
          </div>`
        )
        .join('<div class="bst-step-line" aria-hidden="true"></div>');

      return `
        <article
          class="studio-card bst-card ${isEnt ? "bst-card-entertainment" : ""} ${isHighlighted ? "is-highlighted" : ""}"
          data-tracker-booking-id="${escapeHtml(booking.id || "")}"
          data-tracker-category="${escapeHtml(category)}"
          data-tracker-status="${escapeHtml(progress.canonical.toLowerCase())}"
        >
          <div class="bst-card-head">
            <div class="bst-card-badges">
              <span class="bst-category-pill ${isEnt ? "is-entertainment" : ""}">
                ${escapeHtml(getCategoryLabel(category, t))}
              </span>
              <span class="bst-ref-code">${escapeHtml(refCode)}</span>
            </div>
            ${badgeHtml}
          </div>

          <h4 class="bst-card-title">${escapeHtml(booking.serviceType || t("portalShootBookingType"))}</h4>

          <div class="bst-stepper" role="list" aria-label="${escapeHtml(t("bstProgressAria"))}">
            ${stepperHtml}
          </div>

          <p class="bst-status-guidance">${escapeHtml(guidance)}</p>

          <div class="portal-kv-list bst-meta-grid">
            <div><span>${escapeHtml(t("portalEventDateLabel"))}:</span> <strong>${escapeHtml(booking.preferredDate || "—")}</strong></div>
            <div><span>${escapeHtml(t("portalEventTimeLabel"))}:</span> <strong>${escapeHtml(booking.preferredTime || "—")}</strong></div>
            <div><span>${escapeHtml(t("portalLocationLabel"))}:</span> <strong>${escapeHtml(booking.location || "—")}</strong></div>
            ${booking.clientName ? `<div><span>${escapeHtml(t("clientNameLabel"))}:</span> <strong>${escapeHtml(booking.clientName)}</strong></div>` : ""}
          </div>

          <div class="portal-card-actions">
            <button
              type="button"
              class="btn-outline btn-sm"
              data-portal-message-admin="true"
              data-chat-context-type="hiring"
              data-chat-context-id="${escapeHtml(booking.id || "studio")}"
              data-chat-context-label="${escapeHtml(`Booking Status: ${booking.serviceType || "Service"} (${booking.preferredDate || ""})`)}"
            >
              ${escapeHtml(t("portalMessageAdminBtn"))}
            </button>
          </div>
        </article>`;
    })
    .join("");

  let bodyHtml = "";
  if (isLoading && ownedBookings.length === 0) {
    bodyHtml = `
      <div class="studio-card portal-empty-card bst-loading-card" role="status" aria-live="polite">
        <p style="margin:0;color:var(--gold-light);font-weight:600;">${escapeHtml(t("bstLoadingText"))}</p>
      </div>`;
  } else if (errorMessage && ownedBookings.length === 0) {
    bodyHtml = `
      <div class="studio-card portal-empty-card bst-error-card" role="alert">
        <p style="margin:0 0 10px;color:#fca5a5;">${escapeHtml(errorMessage)}</p>
        <button type="button" class="btn-outline btn-sm" data-refresh-booking-status="true">
          ${escapeHtml(t("bstRefreshBtn"))}
        </button>
      </div>`;
  } else if (filtered.length > 0) {
    bodyHtml = `<div class="bst-cards-grid">${cardsHtml}</div>`;
  } else if (hasActiveFilters && ownedBookings.length > 0) {
    bodyHtml = `
      <div class="studio-card portal-empty-card">
        <p style="margin:0 0 12px;color:var(--text-secondary);">${escapeHtml(t("bstEmptyFiltered"))}</p>
        <button type="button" class="btn-outline btn-sm" data-reset-booking-tracker-filters="true">
          ${escapeHtml(t("bstResetFiltersBtn"))}
        </button>
      </div>`;
  } else {
    bodyHtml = `
      <div class="studio-card portal-empty-card">
        <p style="margin:0 0 12px;color:var(--text-secondary);">${escapeHtml(t("bstEmptyAll"))}</p>
        <button type="button" class="btn-gold btn-sm" data-route="booking">
          ${escapeHtml(t("bstBookServiceCta"))}
        </button>
      </div>`;
  }

  return `
    <div
      id="portalBookingStatusTracker"
      class="portal-section-panel booking-status-tracker"
      data-portal-panel="booking-status"
      data-source-collection="bookings"
    >
      <div class="portal-panel-header bst-header-row">
        <div>
          <h3 style="margin:0;color:var(--gold);">${escapeHtml(t("bstHeading"))}</h3>
          <p style="margin:4px 0 0;font-size:0.86rem;color:var(--text-secondary);">${escapeHtml(t("bstSubheading"))}</p>
        </div>
        <button
          type="button"
          class="btn-outline btn-sm"
          data-refresh-booking-status="true"
          ${isLoading ? "disabled" : ""}
        >
          ${escapeHtml(isLoading ? t("bstRefreshingBtn") : t("bstRefreshBtn"))}
        </button>
      </div>

      ${errorMessage && ownedBookings.length > 0 ? `<div class="portal-denied-banner" role="alert">${escapeHtml(errorMessage)}</div>` : ""}

      <div class="bst-summary-grid" aria-label="${escapeHtml(t("bstSummaryAria"))}">
        <div class="studio-card bst-summary-card bst-summary-confirmed" data-tracker-summary="confirmed">
          <div class="bst-summary-top">
            ${renderBookingStatusBadgeHtml("Confirmed", lang)}
          </div>
          <div class="bst-summary-count">${summary.confirmed}</div>
        </div>
        <div class="studio-card bst-summary-card bst-summary-pending" data-tracker-summary="pending">
          <div class="bst-summary-top">
            ${renderBookingStatusBadgeHtml("Pending", lang)}
          </div>
          <div class="bst-summary-count">${summary.pending}</div>
        </div>
        <div class="studio-card bst-summary-card bst-summary-completed" data-tracker-summary="completed">
          <div class="bst-summary-top">
            ${renderBookingStatusBadgeHtml("Completed", lang)}
          </div>
          <div class="bst-summary-count">${summary.completed}</div>
        </div>
      </div>

      ${includeChartSection ? renderBookingStatusChartSectionHtml({ t, escapeHtml }) : ""}

      <div class="bst-filters-wrap">
        <div class="bst-filter-group" role="group" aria-label="${escapeHtml(t("bstStatusFilterAria"))}">
          ${statusChipsHtml}
        </div>
        <div class="bst-filter-group" role="group" aria-label="${escapeHtml(t("bstServiceFilterAria"))}">
          ${serviceChipsHtml}
        </div>
      </div>

      ${bodyHtml}
    </div>
  `;
}
