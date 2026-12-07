/**
 * Entertainment Services catalog & UI helpers for STAR ARTIST STUDIO.
 * Covers Singer, Orchestra, DJ, and Podcast services on the Home view
 * and booking prefill flow. Pure ES module (safe in Browser and Node.js 20).
 */

export const ENTERTAINMENT_SERVICES = Object.freeze([
  Object.freeze({
    id: "singer",
    iconKey: "singer",
    bookingServiceValue: "Entertainment: Singer Booking",
    bookingLabelEn: "Singer Booking — Solo & Group Live Vocals",
    titleKey: "entSingerTitle",
    subtitleKey: "entSingerSubtitle",
    descKey: "entSingerDesc",
    tagKey: "entSingerTag",
    metaKey: "entSingerMeta",
    highlightKeys: ["entSingerHighlight1", "entSingerHighlight2", "entSingerHighlight3"],
    iconSvg: `<svg class="ent-card-icon" data-ent-icon="singer" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 10.5a6.5 6.5 0 0 0 13 0"/><path d="M12 17v4.5"/><path d="M8.5 21.5h7"/><path d="M3 7.5c-.8 1.4-.8 3.2 0 4.6"/><path d="M21 7.5c.8 1.4.8 3.2 0 4.6"/></svg>`
  }),
  Object.freeze({
    id: "orchestra",
    iconKey: "orchestra",
    bookingServiceValue: "Entertainment: Orchestra Booking",
    bookingLabelEn: "Orchestra Booking — Live Musical Band & Ensemble",
    titleKey: "entOrchestraTitle",
    subtitleKey: "entOrchestraSubtitle",
    descKey: "entOrchestraDesc",
    tagKey: "entOrchestraTag",
    metaKey: "entOrchestraMeta",
    highlightKeys: ["entOrchestraHighlight1", "entOrchestraHighlight2", "entOrchestraHighlight3"],
    iconSvg: `<svg class="ent-card-icon" data-ent-icon="orchestra" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 17.5V5.5l11-2v12"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="15.5" r="2.5"/><path d="M9 9.5l11-2"/><path d="M3 12c1.2-2.2 2.4-2.2 3.6 0"/></svg>`
  }),
  Object.freeze({
    id: "dj",
    iconKey: "dj",
    bookingServiceValue: "Entertainment: DJ Booking",
    bookingLabelEn: "DJ Booking — Pro Console, Sound & Stage Lighting",
    titleKey: "entDjTitle",
    subtitleKey: "entDjSubtitle",
    descKey: "entDjDesc",
    tagKey: "entDjTag",
    metaKey: "entDjMeta",
    highlightKeys: ["entDjHighlight1", "entDjHighlight2", "entDjHighlight3"],
    iconSvg: `<svg class="ent-card-icon" data-ent-icon="dj" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="19" height="16" rx="2.5"/><circle cx="9.5" cy="12" r="4.5"/><circle cx="9.5" cy="12" r="1.4"/><path d="M17.5 7.5v5.2l-2.2 2.2"/><circle cx="17.5" cy="7.5" r="1"/><path d="M16.5 17h2.5"/></svg>`
  }),
  Object.freeze({
    id: "podcast",
    iconKey: "podcast",
    bookingServiceValue: "Entertainment: Podcast Booking",
    bookingLabelEn: "Podcast Booking — Hosting, Studio & 4K Production",
    titleKey: "entPodcastTitle",
    subtitleKey: "entPodcastSubtitle",
    descKey: "entPodcastDesc",
    tagKey: "entPodcastTag",
    metaKey: "entPodcastMeta",
    highlightKeys: ["entPodcastHighlight1", "entPodcastHighlight2", "entPodcastHighlight3"],
    iconSvg: `<svg class="ent-card-icon" data-ent-icon="podcast" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="11" r="2.2"/><path d="M10.6 15.2h2.8l.9 6.3h-4.6l.9-6.3z"/><path d="M7.8 14.8a5.5 5.5 0 1 1 8.4 0"/><path d="M4.8 17.5a9.2 9.2 0 1 1 14.4 0"/></svg>`
  })
]);

export function getEntertainmentServiceById(serviceId) {
  const clean = String(serviceId || "").trim().toLowerCase();
  return ENTERTAINMENT_SERVICES.find((svc) => svc.id === clean) || null;
}

export function getEntertainmentBookingOptions() {
  return ENTERTAINMENT_SERVICES.map((svc) => ({
    id: svc.id,
    value: svc.bookingServiceValue,
    label: svc.bookingLabelEn
  }));
}

function defaultEscapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderEntertainmentDetailModalHtml(
  service,
  { t = (k) => k, escapeHtml = defaultEscapeHtml } = {}
) {
  const svc = typeof service === "string" ? getEntertainmentServiceById(service) : service;
  if (!svc) return "";

  const title = t(svc.titleKey);
  const subtitle = t(svc.subtitleKey);
  const desc = t(svc.descKey);
  const tag = t(svc.tagKey);
  const highlights = (svc.highlightKeys || [])
    .map((key) => `<li><span class="ent-check-dot" aria-hidden="true">✓</span><span>${escapeHtml(t(key))}</span></li>`)
    .join("");

  return `
    <div class="ent-detail-body" data-entertainment-detail="${escapeHtml(svc.id)}">
      <div class="ent-detail-hero">
        <div class="ent-icon-badge ent-icon-badge-lg" aria-hidden="true">${svc.iconSvg}</div>
        <div class="ent-detail-hero-text">
          <span class="ent-card-pill">${escapeHtml(tag)}</span>
          <h4 class="ent-detail-service-name">${escapeHtml(title)}</h4>
          <p class="ent-detail-service-sub">${escapeHtml(subtitle)}</p>
        </div>
      </div>

      <p class="ent-detail-desc">${escapeHtml(desc)}</p>

      <div class="ent-detail-highlights-box">
        <h5 class="ent-detail-section-label">${escapeHtml(t("entDetailHighlightsHeading"))}</h5>
        <ul class="ent-detail-highlights">${highlights}</ul>
      </div>

      <div class="ent-detail-policies" aria-label="${escapeHtml(t("entDetailPoliciesAria"))}">
        <span class="ent-policy-chip">${escapeHtml(t("entPolicyAgeAny"))}</span>
        <span class="ent-policy-chip">${escapeHtml(t("entPolicyAdminVerified"))}</span>
        <span class="ent-policy-chip">${escapeHtml(t("entPolicyAdminCharges"))}</span>
      </div>

      <div class="ent-detail-actions">
        <button
          type="button"
          class="btn-gold ent-detail-book-cta"
          data-book-entertainment-service="${escapeHtml(svc.id)}"
        >
          ${escapeHtml(t("entProceedToBookBtn"))}
        </button>
        <button
          type="button"
          class="btn-outline"
          data-close-entertainment-modal="true"
        >
          ${escapeHtml(t("entCloseModalBtn"))}
        </button>
      </div>
    </div>
  `;
}
