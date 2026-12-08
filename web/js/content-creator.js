import { safeHttpUrl, normalizeCompanyBookingStatus } from "./company-booking.js";

export const CONTENT_CREATOR_CATEGORIES = [
  "YouTube",
  "Instagram Reels / Shorts",
  "Music Video Production",
  "Brand Commercial / Ads",
  "Podcast / Talk Show",
  "Fashion & Lifestyle",
  "Film / Web Series",
  "Other"
];

export const CONTENT_CREATOR_EXPERIENCE_LEVELS = [
  "Fresher",
  "1-2 Years",
  "3-5 Years",
  "5+ Years"
];

export const CREATOR_BOOKING_REQUEST_KINDS = [
  "Model Shoot Booking",
  "Casting Inquiry",
  "Audition Request"
];

export const MAX_CREATOR_PHOTO_DATA_URL_CHARS = 180000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAFE_DATA_IMG_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

function defaultEscapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Sanitizes up to 6 http(s) portfolio / social media links from either an array or
 * comma/newline-separated string. Silently drops unsafe schemes (javascript:, data:, etc.).
 */
export function parseCreatorPortfolioLinks(rawInput) {
  const tokens = Array.isArray(rawInput)
    ? rawInput
    : String(rawInput || "")
        .split(/[\n,]+/)
        .map((s) => s.trim());

  const valid = [];
  const invalid = [];
  const seen = new Set();

  for (const raw of tokens) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) continue;
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const safe = safeHttpUrl(candidate);
    if (!safe || safe.length < 10 || safe.length > 300 || !/\./.test(new URL(safe).hostname)) {
      invalid.push(trimmed);
      continue;
    }
    if (!seen.has(safe) && valid.length < 6) {
      seen.add(safe);
      valid.push(safe);
    }
  }

  return { valid, invalid };
}

/**
 * Validates a compressed Spark-free profile photo data URL (JPEG/PNG/WebP <= 180KB).
 */
export function sanitizeCreatorProfilePhotoUrl(rawUrl) {
  const clean = String(rawUrl || "").trim();
  if (!clean) return "";
  if (clean.length > MAX_CREATOR_PHOTO_DATA_URL_CHARS) return "";
  return SAFE_DATA_IMG_RE.test(clean) ? clean : "";
}

/**
 * Validates all 9 Content Creator Registration fields.
 */
export function validateContentCreatorRegistration(payload = {}, lang = "en") {
  const hi = lang === "hi";
  const errors = [];

  const fullName = String(payload.fullName || "").trim();
  const creatorName = String(payload.creatorName || "").trim();
  const city = String(payload.city || "").trim();
  const state = String(payload.state || "").trim();
  const email = String(payload.email || "").trim().toLowerCase();
  const mobileNumber = String(payload.mobileNumber || "").trim();
  const digits = mobileNumber.replace(/\D/g, "");
  const contentCategory = String(payload.contentCategory || "").trim();
  const experience = String(payload.experience || "").trim();
  const parsedLinks = parseCreatorPortfolioLinks(payload.portfolioLinks);
  const rawPhoto = String(payload.profilePhotoUrl || "").trim();
  const profilePhotoUrl = sanitizeCreatorProfilePhotoUrl(rawPhoto);

  if (fullName.length < 2 || fullName.length > 100) {
    errors.push(
      hi ? "कृपया अपना पूरा नाम दर्ज करें (2–100 अक्षर)।" : "Please enter your Full Name (2–100 characters)."
    );
  }
  if (creatorName.length < 2 || creatorName.length > 120) {
    errors.push(
      hi
        ? "कृपया क्रिएटर / चैनल या कंपनी का नाम दर्ज करें (2–120 अक्षर)।"
        : "Please enter your Creator / Channel or Company Name (2–120 characters)."
    );
  }
  if (city.length < 2 || city.length > 80) {
    errors.push(hi ? "कृपया अपना शहर (City) दर्ज करें।" : "Please enter your City (2–80 characters).");
  }
  if (state.length < 2 || state.length > 80) {
    errors.push(hi ? "कृपया अपना राज्य (State) दर्ज करें।" : "Please enter your State (2–80 characters).");
  }
  if (!EMAIL_RE.test(email) || email.length > 128) {
    errors.push(hi ? "कृपया सही ईमेल पता दर्ज करें।" : "Please enter a valid Email address.");
  }
  if (digits.length < 10 || digits.length > 15 || mobileNumber.length > 20) {
    errors.push(hi ? "कृपया 10–15 अंकों का सही मोबाइल नंबर दर्ज करें।" : "Please enter a valid 10–15 digit Mobile Number.");
  }
  if (!CONTENT_CREATOR_CATEGORIES.includes(contentCategory)) {
    errors.push(hi ? "कृपया अपनी Content Category चुनें।" : "Please select a valid Content Category.");
  }
  if (!CONTENT_CREATOR_EXPERIENCE_LEVELS.includes(experience)) {
    errors.push(hi ? "कृपया अपना अनुभव (Experience) चुनें।" : "Please select your Experience level.");
  }
  if (parsedLinks.invalid.length > 0) {
    errors.push(
      hi
        ? "कृपया केवल वैध https:// पोर्टफोलियो या सोशल मीडिया लिंक दर्ज करें।"
        : "Please enter valid https:// Portfolio or Social Media links (YouTube, Instagram, Website)."
    );
  } else if (parsedLinks.valid.length === 0) {
    errors.push(
      hi
        ? "कृपया कम से कम 1 वैध पोर्टफोलियो या सोशल मीडिया लिंक दर्ज करें (YouTube, Instagram, Website)।"
        : "Please enter at least 1 valid Portfolio or Social Media link (YouTube, Instagram, Website)."
    );
  }
  if (rawPhoto && !profilePhotoUrl) {
    errors.push(
      hi
        ? "प्रोफ़ाइल फ़ोटो JPG/PNG/WebP और 180KB से कम होनी चाहिए।"
        : "Profile photo must be a valid compressed JPG, PNG, or WebP image (under 180 KB)."
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    cleaned: {
      fullName,
      creatorName,
      city,
      state,
      email,
      mobileNumber,
      contentCategory: CONTENT_CREATOR_CATEGORIES.includes(contentCategory) ? contentCategory : "YouTube",
      experience: CONTENT_CREATOR_EXPERIENCE_LEVELS.includes(experience) ? experience : "1-2 Years",
      portfolioLinks: parsedLinks.valid,
      profilePhotoUrl
    }
  };
}

/**
 * Identifies whether a companyBookings record belongs to a Content Creator.
 */
export function isContentCreatorBookingRequest(record = {}) {
  const org = String(record?.organizationType || "").trim().toLowerCase();
  if (org === "verified content creator" || org === "content creator") return true;
  if (String(record?.creatorCategory || "").trim()) return true;
  return false;
}

/**
 * Summarizes a Creator's booking requests into Pending, Approved, Rejected, and Total counts.
 */
export function summarizeCreatorRequests(requests = []) {
  return (Array.isArray(requests) ? requests : []).reduce(
    (acc, r) => {
      acc.total += 1;
      const st = normalizeCompanyBookingStatus(r?.status);
      if (st === "Approved" || st === "Completed" || st === "Contacted") acc.approved += 1;
      else if (st === "Rejected" || st === "Cancelled") acc.rejected += 1;
      else acc.pending += 1;
      return acc;
    },
    { total: 0, pending: 0, approved: 0, rejected: 0 }
  );
}

/**
 * Renders the saved Content Creator Profile summary card inside #view-creators.
 */
export function renderContentCreatorProfileCardHtml({
  profile = null,
  t = (k) => k,
  escapeHtml = defaultEscapeHtml
} = {}) {
  if (!profile || profile.profileCompleted === false || !String(profile.creatorName || "").trim()) {
    return `
      <div class="creator-profile-empty">
        <strong style="color:var(--gold);">${escapeHtml(t("creatorProfileEmptyTitle"))}</strong>
        <p style="margin:4px 0 0;font-size:0.86rem;color:var(--text-secondary);">${escapeHtml(t("creatorProfileEmptyDesc"))}</p>
      </div>`;
  }

  const initials = String(profile.creatorName || profile.fullName || "CC")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "CC";

  const safePhoto = sanitizeCreatorProfilePhotoUrl(profile.profilePhotoUrl);
  const avatarHtml = safePhoto
    ? `<img src="${escapeHtml(safePhoto)}" alt="${escapeHtml(profile.creatorName || profile.fullName)}" class="creator-profile-avatar-img" />`
    : `<div class="creator-profile-avatar-fallback" aria-hidden="true">${escapeHtml(initials)}</div>`;

  const safeLinks = parseCreatorPortfolioLinks(profile.portfolioLinks).valid;
  const linksHtml = safeLinks.length
    ? `<div class="creator-social-links">
        ${safeLinks
          .map((href) => {
            let host = href;
            try {
              host = new URL(href).hostname.replace(/^www\./, "");
            } catch {
              host = href;
            }
            return `<a class="chip-btn creator-social-pill" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">↗ ${escapeHtml(host)}</a>`;
          })
          .join("")}
      </div>`
    : `<span style="font-size:0.82rem;color:var(--text-muted);">${escapeHtml(t("creatorNoLinksYet"))}</span>`;

  return `
    <div class="creator-profile-summary" data-creator-profile-card="true">
      <div class="creator-profile-head">
        <div class="creator-profile-identity">
          ${avatarHtml}
          <div>
            <span class="eyebrow">${escapeHtml(t("creatorVerifiedPill"))}</span>
            <h4 class="creator-profile-name">${escapeHtml(profile.creatorName)}</h4>
            <p class="creator-profile-person">${escapeHtml(profile.fullName)} • ${escapeHtml(profile.city)}, ${escapeHtml(profile.state)}</p>
          </div>
        </div>
        <button type="button" class="btn-outline btn-sm" data-creator-edit-profile="true">${escapeHtml(t("creatorEditProfileBtn"))}</button>
      </div>

      <div class="creator-profile-meta-grid">
        <div class="creator-meta-chip">
          <span>${escapeHtml(t("creatorCategoryLabel"))}</span>
          <strong>${escapeHtml(profile.contentCategory)}</strong>
        </div>
        <div class="creator-meta-chip">
          <span>${escapeHtml(t("creatorExperienceLabel"))}</span>
          <strong>${escapeHtml(profile.experience)}</strong>
        </div>
        <div class="creator-meta-chip">
          <span>${escapeHtml(t("creatorMobileLabel"))}</span>
          <strong>${escapeHtml(profile.mobileNumber)}</strong>
        </div>
        <div class="creator-meta-chip">
          <span>${escapeHtml(t("emailLabel"))}</span>
          <strong>${escapeHtml(profile.email)}</strong>
        </div>
      </div>

      <div class="creator-profile-links-wrap">
        <span class="creator-links-heading">${escapeHtml(t("creatorLinksLabel"))}</span>
        ${linksHtml}
      </div>
    </div>`;
}

/**
 * Renders the Content Creator's own Model & Shoot Booking Requests with Pending / Approved / Rejected badges.
 */
export function renderCreatorBookingRequestsHtml({
  requests = [],
  t = (k) => k,
  escapeHtml = defaultEscapeHtml
} = {}) {
  const list = Array.isArray(requests) ? requests : [];
  const counts = summarizeCreatorRequests(list);

  const summaryBar = `
    <div class="creator-req-stats-row" data-creator-booking-stats="true">
      <div class="creator-req-stat"><span>${escapeHtml(t("statusAll"))}</span><strong>${counts.total}</strong></div>
      <div class="creator-req-stat is-pending"><span>${escapeHtml(t("creatorStatusPending"))}</span><strong>${counts.pending}</strong></div>
      <div class="creator-req-stat is-approved"><span>${escapeHtml(t("creatorStatusApproved"))}</span><strong>${counts.approved}</strong></div>
      <div class="creator-req-stat is-rejected"><span>${escapeHtml(t("creatorStatusRejected"))}</span><strong>${counts.rejected}</strong></div>
    </div>`;

  if (!list.length) {
    return `${summaryBar}<div class="studio-card"><p style="margin:0;color:var(--text-secondary);">${escapeHtml(t("creatorNoBookingsYet"))}</p></div>`;
  }

  const cardsHtml = list
    .map((r) => {
      const st = normalizeCompanyBookingStatus(r.status);
      const statusCls =
        st === "Approved" || st === "Completed"
          ? "status-approved"
          : st === "Contacted"
          ? "status-confirmed"
          : st === "Rejected" || st === "Cancelled"
          ? "status-rejected"
          : "status-pending";
      const reqKind = String(r.requestKind || "").trim() || "Model Shoot Booking";
      const requestedNames = Array.isArray(r.requestedModelNames) ? r.requestedModelNames : [];

      return `
      <article class="studio-card creator-booking-req-card" data-creator-booking-id="${escapeHtml(r.id)}" data-creator-booking-status="${escapeHtml(st)}">
        <div class="creator-booking-req-head">
          <div>
            <div class="creator-booking-kind-row">
              <span class="badge creator-kind-badge">${escapeHtml(reqKind)}</span>
              ${r.creatorCategory ? `<span class="badge">${escapeHtml(r.creatorCategory)}</span>` : ""}
            </div>
            <strong style="color:var(--gold-light);font-size:0.98rem;">${escapeHtml(r.eventType)} — ${escapeHtml(r.modelsCount)} × ${escapeHtml(r.modelRequirement)}</strong>
            <div style="font-size:0.83rem;color:var(--text-secondary);margin-top:2px;">
              ${escapeHtml(r.companyName)} • ${escapeHtml(r.eventDate)} • ${escapeHtml(r.eventLocation)} • ${escapeHtml(r.budget)}
            </div>
          </div>
          <span class="badge ${statusCls}">${escapeHtml(st)}</span>
        </div>
        ${
          requestedNames.length
            ? `<div style="font-size:0.82rem;color:var(--gold-light);"><strong>${escapeHtml(t("companyRequestedModelsLabel"))}:</strong> ${escapeHtml(requestedNames.join(", "))}</div>`
            : ""
        }
        <p style="margin:0;font-size:0.85rem;color:var(--text-primary);">${escapeHtml(r.detailedRequirements)}</p>
        ${
          r.adminNotes
            ? `<div class="booking-card-notes"><strong>${escapeHtml(t("creatorAdminReplyLabel"))}:</strong> ${escapeHtml(r.adminNotes)}</div>`
            : ""
        }
        ${
          st === "Pending"
            ? `<div><button type="button" class="btn-danger btn-sm" data-cancel-company-req="${escapeHtml(r.id)}">${escapeHtml(t("cancelBookingBtn"))}</button></div>`
            : ""
        }
      </article>`;
    })
    .join("");

  return `${summaryBar}<div style="display:flex;flex-direction:column;gap:12px;">${cardsHtml}</div>`;
}

/**
 * Renders the Registered Content Creators directory inside Admin Dashboard -> Company Requests tab.
 */
export function renderAdminContentCreatorsDirectoryHtml({
  creators = [],
  t = (k) => k,
  escapeHtml = defaultEscapeHtml
} = {}) {
  const list = Array.isArray(creators) ? creators : [];
  if (!list.length) return "";

  return `
    <div class="studio-card" style="margin-top:8px;" data-admin-creators-directory="true">
      <strong style="color:var(--gold);">${escapeHtml(t("adminRegisteredCreatorsTitle"))} (${list.length})</strong>
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px;">
        ${list
          .map((c) => {
            const safePhoto = sanitizeCreatorProfilePhotoUrl(c.profilePhotoUrl);
            const safeLinks = parseCreatorPortfolioLinks(c.portfolioLinks).valid;
            return `
            <div class="admin-creator-dir-row">
              <div style="display:flex;align-items:center;gap:10px;">
                ${
                  safePhoto
                    ? `<img src="${escapeHtml(safePhoto)}" alt="${escapeHtml(c.creatorName || c.fullName)}" class="admin-creator-thumb" />`
                    : `<div class="admin-creator-thumb-fallback" aria-hidden="true">★</div>`
                }
                <div>
                  <strong>${escapeHtml(c.creatorName)}</strong>
                  <span class="badge" style="margin-left:6px;">${escapeHtml(c.contentCategory)}</span>
                  <span style="font-size:0.78rem;color:var(--gold-light);margin-left:4px;">(${escapeHtml(c.experience)})</span>
                  <div style="font-size:0.82rem;color:var(--text-secondary);">${escapeHtml(c.fullName)} • ${escapeHtml(c.mobileNumber)} • ${escapeHtml(c.email)}</div>
                  <div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(c.city)}, ${escapeHtml(c.state)}</div>
                  ${
                    safeLinks.length
                      ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;">${safeLinks
                          .map((href) => `<a class="chip-btn" style="min-height:28px;padding:2px 8px;font-size:0.74rem;" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">↗ Link</a>`)
                          .join("")}</div>`
                      : ""
                  }
                </div>
              </div>
            </div>`;
          })
          .join("")}
      </div>
    </div>`;
}
