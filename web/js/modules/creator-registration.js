import {
  CONTENT_CREATOR_CATEGORIES,
  CONTENT_CREATOR_EXPERIENCE_LEVELS,
  MAX_CREATOR_PHOTO_DATA_URL_CHARS,
  parseCreatorPortfolioLinks,
  sanitizeCreatorProfilePhotoUrl,
  validateContentCreatorRegistration
} from "../content-creator.js";
import {
  validateRegistrationInput,
  validateLoginInput,
  isAuthenticatedMember
} from "../auth-gate.js";
import {
  CREATORS_COLLECTION,
  registerWithEmailPassword,
  signInWithEmailPassword,
  signInWithGooglePopup,
  fetchCreatorProfile,
  upsertCreatorProfile,
  deleteMyCreatorProfile
} from "../firebase.js";
import { encodeImageFileToStudioPayloads } from "../image-upload.js";

export {
  CREATORS_COLLECTION,
  CONTENT_CREATOR_CATEGORIES,
  CONTENT_CREATOR_EXPERIENCE_LEVELS,
  MAX_CREATOR_PHOTO_DATA_URL_CHARS,
  parseCreatorPortfolioLinks,
  sanitizeCreatorProfilePhotoUrl,
  validateContentCreatorRegistration
};

const SAFE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const CREATOR_REGISTRATION_REQUIRED_FIELDS = Object.freeze([
  Object.freeze({ id: "creatorFullName", key: "fullName", label: "Full Name", required: true }),
  Object.freeze({ id: "creatorBrandName", key: "creatorName", label: "Creator / Company Name", required: true }),
  Object.freeze({ id: "creatorCity", key: "city", label: "City (City / State)", required: true }),
  Object.freeze({ id: "creatorState", key: "state", label: "State (City / State)", required: true }),
  Object.freeze({ id: "creatorEmail", key: "email", label: "Email Address", required: true }),
  Object.freeze({ id: "creatorMobile", key: "mobileNumber", label: "Mobile Number", required: true }),
  Object.freeze({ id: "creatorCategory", key: "contentCategory", label: "Content Category", required: true }),
  Object.freeze({ id: "creatorExperience", key: "experience", label: "Experience", required: true }),
  Object.freeze({ id: "creatorPortfolioLinks", key: "portfolioLinks", label: "Portfolio Links", required: true })
]);

function sanitizeText(value, maxLen = 120) {
  return String(value ?? "").trim().slice(0, maxLen);
}

/**
 * Resolves `city` and `state` from separate inputs or a combined `cityState` string
 * (e.g., "Sirsa, Haryana" or "Sirsa / Haryana") so Firestore `creators` always
 * stores clean `city` and `state` fields compliant with `firestore.rules`.
 */
export function parseCreatorCityState({ city = "", state = "", cityState = "" } = {}) {
  let cleanCity = sanitizeText(city, 80);
  let cleanState = sanitizeText(state, 80);
  const combined = sanitizeText(cityState, 165);
  if (combined && (!cleanCity || !cleanState)) {
    const parts = combined
      .split(/[,/|]+/)
      .map((part) => part.trim())
      .filter(Boolean);
    if (!cleanCity && parts[0]) cleanCity = sanitizeText(parts[0], 80);
    if (!cleanState && parts[1]) cleanState = sanitizeText(parts.slice(1).join(", "), 80);
  }
  return { city: cleanCity, state: cleanState };
}

/**
 * Builds a minimal, rules-compliant bootstrap record for the Firestore `creators`
 * collection immediately after Firebase Auth signup/login in Creator mode.
 */
export function buildCreatorAuthBootstrapPayload(user, overrides = {}) {
  const email = sanitizeText(overrides.email || user?.email || "", 128).toLowerCase();
  const fallbackName = email && email.includes("@") ? email.split("@")[0] : "Creator";
  let fullName = sanitizeText(overrides.fullName || user?.displayName || fallbackName, 100);
  if (fullName.length < 2) {
    fullName = "Creator";
  }

  const creatorName = sanitizeText(overrides.creatorName || "", 120);
  const city = sanitizeText(overrides.city || "", 80);
  const state = sanitizeText(overrides.state || "", 80);
  const mobileNumber = sanitizeText(overrides.mobileNumber || "", 20);
  const rawCategory = sanitizeText(overrides.contentCategory || "YouTube", 60);
  const contentCategory = CONTENT_CREATOR_CATEGORIES.includes(rawCategory) ? rawCategory : "YouTube";
  const rawExperience = sanitizeText(overrides.experience || "1-2 Years", 40);
  const experience = CONTENT_CREATOR_EXPERIENCE_LEVELS.includes(rawExperience) ? rawExperience : "1-2 Years";
  const portfolioLinks = parseCreatorPortfolioLinks(overrides.portfolioLinks || []).valid;
  const profilePhotoUrl = sanitizeCreatorProfilePhotoUrl(overrides.profilePhotoUrl || "");
  const authProvider = sanitizeText(
    overrides.authProvider || user?.providerData?.[0]?.providerId || "password",
    40
  );

  return {
    fullName,
    creatorName,
    city,
    state,
    email: SAFE_EMAIL_RE.test(email) ? email : "",
    mobileNumber,
    contentCategory,
    experience,
    portfolioLinks,
    profilePhotoUrl,
    profileCompleted: false,
    authProvider
  };
}

/**
 * Validates and prepares a complete Content Creator profile document
 * (Full Name, Creator/Company Name, City/State, Email, Mobile Number,
 * Content Category, Experience, and Portfolio Links) for saving to the
 * Firestore `creators/{uid}` collection.
 */
export function buildCreatorProfilePayload(rawInput = {}, { lang = "en", authProvider = "" } = {}) {
  const { city, state } = parseCreatorCityState(rawInput);
  const normalizedInput = {
    ...rawInput,
    city,
    state
  };
  const validation = validateContentCreatorRegistration(normalizedInput, lang);
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      payload: null
    };
  }

  const cleanProvider = sanitizeText(authProvider, 40);
  return {
    valid: true,
    errors: [],
    payload: {
      ...validation.cleaned,
      profileCompleted: true,
      ...(cleanProvider ? { authProvider: cleanProvider } : {})
    }
  };
}

/**
 * Idempotently syncs the authenticated user's profile in the Firestore `creators`
 * collection right after Firebase Auth completes. Existing completed profiles are
 * never overwritten by an Auth bootstrap.
 */
export async function syncCreatorProfileAfterAuth(
  user,
  { isCreatorIntent = false, fallbackFullName = "", authProvider = "", profileOverrides = {} } = {},
  deps = {}
) {
  if (!isAuthenticatedMember(user)) return null;

  const fetchFn = deps.fetchCreatorProfile || fetchCreatorProfile;
  const upsertFn = deps.upsertCreatorProfile || upsertCreatorProfile;

  const existing = await fetchFn(user.uid);
  if (existing) {
    return existing;
  }

  if (!isCreatorIntent) {
    return null;
  }

  const bootstrapPayload = buildCreatorAuthBootstrapPayload(user, {
    ...profileOverrides,
    fullName: profileOverrides.fullName || fallbackFullName || user.displayName || "",
    email: profileOverrides.email || user.email || "",
    authProvider: authProvider || user?.providerData?.[0]?.providerId || "password"
  });

  if (!bootstrapPayload.email) {
    return null;
  }

  return upsertFn(bootstrapPayload, { isAuthBootstrap: true });
}

/**
 * Firebase Auth Email/Password registration flow for Content Creators.
 * Validates registration credentials, creates the Firebase Auth account, and
 * initializes the UID-locked document in the Firestore `creators` collection.
 */
export async function registerCreatorWithEmail(
  { fullName = "", email = "", password = "", confirmPassword = "", profileOverrides = {} } = {},
  deps = {}
) {
  const validation = validateRegistrationInput({ fullName, email, password, confirmPassword });
  if (!validation.valid) {
    return {
      ok: false,
      errorKey: validation.errorKey,
      user: null,
      profile: null
    };
  }

  const registerFn = deps.registerWithEmailPassword || registerWithEmailPassword;
  const cred = await registerFn(validation.clean.email, validation.clean.password, {
    fullName: validation.clean.fullName
  });
  const user = cred?.user || null;

  let profile = null;
  if (isAuthenticatedMember(user)) {
    try {
      profile = await syncCreatorProfileAfterAuth(
        user,
        {
          isCreatorIntent: true,
          fallbackFullName: validation.clean.fullName,
          authProvider: "password",
          profileOverrides
        },
        deps
      );
    } catch {
      profile = null;
    }
  }

  return {
    ok: true,
    errorKey: "",
    cred,
    user,
    profile
  };
}

/**
 * Firebase Auth Email/Password login flow for Content Creators.
 * Signs the creator in and loads (or initializes) their Firestore `creators/{uid}` record.
 */
export async function signInCreatorWithEmail(
  { email = "", password = "", ensureCreatorDoc = true } = {},
  deps = {}
) {
  const validation = validateLoginInput({ email, password });
  if (!validation.valid) {
    return {
      ok: false,
      errorKey: validation.errorKey,
      user: null,
      profile: null
    };
  }

  const signInFn = deps.signInWithEmailPassword || signInWithEmailPassword;
  const cred = await signInFn(validation.clean.email, validation.clean.password);
  const user = cred?.user || null;

  let profile = null;
  if (isAuthenticatedMember(user)) {
    try {
      profile = await syncCreatorProfileAfterAuth(
        user,
        {
          isCreatorIntent: Boolean(ensureCreatorDoc),
          authProvider: "password"
        },
        deps
      );
    } catch {
      profile = null;
    }
  }

  return {
    ok: true,
    errorKey: "",
    cred,
    user,
    profile
  };
}

/**
 * Firebase Auth Google Sign-In / Sign-Up flow for Content Creators.
 * Runs the existing studio Google Auth flow and syncs the Firestore `creators/{uid}` document.
 */
export async function authenticateCreatorWithGoogle(
  { mode = "login", profileOverrides = {} } = {},
  deps = {}
) {
  const googleAuthFn = deps.signInWithGooglePopup || signInWithGooglePopup;
  const result = await googleAuthFn({ mode });
  const user = result?.user || result?.cred?.user || null;

  let profile = null;
  if (isAuthenticatedMember(user)) {
    try {
      profile = await syncCreatorProfileAfterAuth(
        user,
        {
          isCreatorIntent: true,
          authProvider: "google.com",
          profileOverrides
        },
        deps
      );
    } catch {
      profile = null;
    }
  }

  return {
    ok: true,
    result,
    user,
    profile
  };
}

/**
 * Loads the authenticated creator's profile document from Firestore `creators/{uid}`
 * (with transparent fallback to legacy `contentCreators/{uid}`).
 */
export async function loadCreatorProfileManagement(uid, deps = {}) {
  if (!uid) return null;
  const fetchFn = deps.fetchCreatorProfile || fetchCreatorProfile;
  return fetchFn(uid);
}

/**
 * Validates and saves full Content Creator profile updates into Firestore `creators/{uid}`.
 */
export async function saveCreatorProfileManagement(
  rawFormPayload = {},
  { user = null, lang = "en" } = {},
  deps = {}
) {
  const built = buildCreatorProfilePayload(rawFormPayload, {
    lang,
    authProvider: user?.providerData?.[0]?.providerId || ""
  });
  if (!built.valid) {
    return {
      ok: false,
      errors: built.errors,
      profile: null
    };
  }
  if (!isAuthenticatedMember(user)) {
    return {
      ok: false,
      requiresAuth: true,
      errors: [lang === "hi" ? "कृपया पहले साइन इन करें।" : "Please sign in first to save your profile."],
      profile: null
    };
  }

  const upsertFn = deps.upsertCreatorProfile || upsertCreatorProfile;
  const saved = await upsertFn(built.payload, { isAuthBootstrap: false });
  const profile = {
    id: user.uid,
    userId: user.uid,
    ...built.payload,
    ...(saved && typeof saved === "object" ? saved : {})
  };

  return {
    ok: true,
    collection: CREATORS_COLLECTION,
    errors: [],
    profile
  };
}

/**
 * Deletes the currently signed-in creator's Firestore `creators/{uid}` profile.
 */
export async function removeCreatorProfileManagement({ user = null } = {}, deps = {}) {
  if (!isAuthenticatedMember(user)) {
    throw new Error("Please sign in first.");
  }
  const deleteFn = deps.deleteMyCreatorProfile || deleteMyCreatorProfile;
  return deleteFn();
}

function defaultEscapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Renders the integrated Firebase Auth status strip inside `#contentCreatorProfileForm`.
 */
export function renderCreatorAuthStatusHtml({
  user = null,
  t = (k) => k,
  escapeHtml = defaultEscapeHtml
} = {}) {
  if (isAuthenticatedMember(user)) {
    const providerRaw = String(user?.providerData?.[0]?.providerId || "password").toLowerCase();
    const providerLabel = providerRaw.includes("google") ? "Google Auth" : "Email & Password";
    const emailDisplay = sanitizeText(user?.email || "", 128);
    return `
      <div class="creator-auth-strip-meta" data-creator-auth-state="authenticated">
        <span class="creator-auth-strip-title">✓ ${escapeHtml(t("creatorAuthVerifiedTitle"))}</span>
        <span class="creator-auth-strip-sub">${escapeHtml(emailDisplay || t("creatorAuthLinkedSub"))} • ${escapeHtml(providerLabel)}</span>
      </div>
      <div class="creator-auth-strip-actions">
        <span class="badge status-approved">Firebase Auth</span>
      </div>`;
  }

  return `
    <div class="creator-auth-strip-meta" data-creator-auth-state="unauthenticated">
      <span class="creator-auth-strip-title">🔒 ${escapeHtml(t("creatorAuthSignInTitle"))}</span>
      <span class="creator-auth-strip-sub">${escapeHtml(t("creatorAuthSignInSub"))}</span>
    </div>
    <div class="creator-auth-strip-actions">
      <button id="creatorInlineGoogleAuthBtn" type="button" class="btn-gold btn-sm">${escapeHtml(t("creatorAuthGoogleBtn"))}</button>
      <button id="creatorInlineEmailAuthBtn" type="button" class="btn-outline btn-sm">${escapeHtml(t("creatorAuthEmailBtn"))}</button>
    </div>`;
}

/**
 * Renders the Content Creator registration form fields HTML with all mandatory
 * fields (Full Name, Creator/Company Name, City/State, Email, Mobile Number,
 * Content Category, Experience, and Portfolio Links) wired for the Firestore
 * `creators` collection.
 */
export function renderCreatorRegistrationFormHtml({
  profile = null,
  user = null,
  t = (k) => k,
  escapeHtml = defaultEscapeHtml
} = {}) {
  const fullName = sanitizeText(profile?.fullName || user?.displayName || "", 100);
  const creatorName = sanitizeText(profile?.creatorName || "", 120);
  const city = sanitizeText(profile?.city || "", 80);
  const stateVal = sanitizeText(profile?.state || "", 80);
  const email = sanitizeText(profile?.email || user?.email || "", 128);
  const mobileNumber = sanitizeText(profile?.mobileNumber || "", 20);
  const selectedCategory =
    profile?.profileCompleted !== false && CONTENT_CREATOR_CATEGORIES.includes(profile?.contentCategory)
      ? profile.contentCategory
      : "";
  const selectedExperience = CONTENT_CREATOR_EXPERIENCE_LEVELS.includes(profile?.experience)
    ? profile.experience
    : "1-2 Years";
  const portfolioLinksText = Array.isArray(profile?.portfolioLinks)
    ? profile.portfolioLinks.join("\n")
    : String(profile?.portfolioLinks || "");

  const categoryOptionsHtml = CONTENT_CREATOR_CATEGORIES.map((cat) => {
    const selectedAttr = cat === selectedCategory ? " selected" : "";
    return `<option value="${escapeHtml(cat)}"${selectedAttr}>${escapeHtml(cat)}</option>`;
  }).join("");

  const experienceOptionsHtml = CONTENT_CREATOR_EXPERIENCE_LEVELS.map((exp) => {
    const selectedAttr = exp === selectedExperience ? " selected" : "";
    return `<option value="${escapeHtml(exp)}"${selectedAttr}>${escapeHtml(exp)}</option>`;
  }).join("");

  return `
    <div class="field full">
      <h3 style="margin: 0; color: var(--gold);" data-i18n="creatorRegFormTitle">${escapeHtml(t("creatorRegFormTitle"))}</h3>
      <p style="margin: 4px 0 0; font-size: 0.85rem; color: var(--text-secondary);" data-i18n="creatorRegFormSub">${escapeHtml(t("creatorRegFormSub"))}</p>
      <p style="margin: 4px 0 0; font-size: 0.78rem; color: var(--gold-light);" data-i18n="creatorMandatoryHint">${escapeHtml(t("creatorMandatoryHint"))}</p>
    </div>
    <div class="field full">
      <div id="creatorAuthStatusBar" class="creator-auth-strip" role="status" aria-live="polite">${renderCreatorAuthStatusHtml({ user, t, escapeHtml })}</div>
    </div>
    <div class="field full">
      <div id="creatorRegFormAlert" class="creator-form-alert hidden" role="alert" aria-live="polite"></div>
    </div>
    <div class="field">
      <label for="creatorFullName"><span data-i18n="creatorFullNameLabel">Full Name</span> <span class="creator-required-star" aria-hidden="true">*</span></label>
      <input id="creatorFullName" name="fullName" class="input" type="text" required aria-required="true" minlength="2" maxlength="100" autocomplete="name" value="${escapeHtml(fullName)}" />
    </div>
    <div class="field">
      <label for="creatorBrandName"><span data-i18n="creatorBrandNameLabel">Creator / Company Name</span> <span class="creator-required-star" aria-hidden="true">*</span></label>
      <input id="creatorBrandName" name="creatorName" class="input" type="text" required aria-required="true" minlength="2" maxlength="120" placeholder="Channel, Brand, or Production Name" value="${escapeHtml(creatorName)}" />
    </div>
    <div class="field">
      <label for="creatorCity"><span data-i18n="creatorCityLabel">City</span> <span class="creator-required-star" aria-hidden="true">*</span></label>
      <input id="creatorCity" name="city" class="input" type="text" required aria-required="true" minlength="2" maxlength="80" placeholder="Sirsa, Chandigarh, Mumbai..." value="${escapeHtml(city)}" />
    </div>
    <div class="field">
      <label for="creatorState"><span data-i18n="creatorStateLabel">State</span> <span class="creator-required-star" aria-hidden="true">*</span></label>
      <input id="creatorState" name="state" class="input" type="text" required aria-required="true" minlength="2" maxlength="80" placeholder="Haryana, Punjab, Delhi..." value="${escapeHtml(stateVal)}" />
    </div>
    <div class="field">
      <label for="creatorEmail"><span data-i18n="emailLabel">Email Address</span> <span class="creator-required-star" aria-hidden="true">*</span></label>
      <input id="creatorEmail" name="email" class="input" type="email" required aria-required="true" maxlength="128" autocomplete="email" value="${escapeHtml(email)}" />
    </div>
    <div class="field">
      <label for="creatorMobile"><span data-i18n="creatorMobileLabel">Mobile Number</span> <span class="creator-required-star" aria-hidden="true">*</span></label>
      <input id="creatorMobile" name="mobileNumber" class="input" type="tel" required aria-required="true" minlength="10" maxlength="20" placeholder="+91 98XXXXXXXX" value="${escapeHtml(mobileNumber)}" />
    </div>
    <div class="field">
      <label for="creatorCategory"><span data-i18n="creatorCategoryLabel">Content Category</span> <span class="creator-required-star" aria-hidden="true">*</span></label>
      <select id="creatorCategory" name="contentCategory" class="input" required aria-required="true">
        <option value="" data-i18n="creatorSelectCategoryOption">-- Select Content Category --</option>
        ${categoryOptionsHtml}
      </select>
    </div>
    <div class="field">
      <label for="creatorExperience"><span data-i18n="creatorExperienceLabel">Experience</span> <span class="creator-required-star" aria-hidden="true">*</span></label>
      <select id="creatorExperience" name="experience" class="input" required aria-required="true">
        ${experienceOptionsHtml}
      </select>
    </div>
    <div class="field full">
      <label for="creatorPortfolioLinks"><span data-i18n="creatorLinksLabel">Portfolio / Social Media Links</span> <span class="creator-required-star" aria-hidden="true">*</span></label>
      <textarea id="creatorPortfolioLinks" name="portfolioLinks" rows="3" class="input" required aria-required="true" maxlength="1200" placeholder="https://youtube.com/@yourchannel&#10;https://instagram.com/yourhandle">${escapeHtml(portfolioLinksText)}</textarea>
      <span style="font-size: 0.78rem; color: var(--text-muted);" data-i18n="creatorLinksHint">At least 1 valid https:// YouTube, Instagram, or portfolio URL is required (one per line or comma-separated).</span>
    </div>
    <div class="field full">
      <label for="creatorPhotoFile" data-i18n="creatorPhotoLabel">Profile Photo (Auto-compressed for Free Cloud Sync)</label>
      <div class="creator-photo-upload-row">
        <div id="creatorPhotoPreview" class="creator-photo-preview-box" aria-label="Creator profile photo preview">★</div>
        <div class="creator-photo-upload-actions">
          <input id="creatorPhotoFile" type="file" accept="image/jpeg,image/png,image/webp" class="hidden" />
          <button id="creatorPickPhotoBtn" type="button" class="btn-outline btn-sm" data-i18n="creatorChoosePhotoBtn">Choose Profile Photo</button>
          <button id="creatorRemovePhotoBtn" type="button" class="chip-btn hidden" data-i18n="creatorRemovePhotoBtn">Remove Photo</button>
        </div>
      </div>
    </div>
    <div class="field full">
      <button id="saveCreatorProfileBtn" type="submit" class="btn-gold" data-i18n="creatorSaveProfileBtn">Save Content Creator Profile</button>
    </div>`;
}

/**
 * Binds DOM controls inside `#view-creators` for Content Creator profile editing,
 * integrated Firebase Auth actions, Spark-free photo compression, and Firestore `creators` persistence.
 */
export function createCreatorRegistrationController({
  doc = typeof document !== "undefined" ? document : null,
  getUser = () => null,
  getLang = () => "en",
  getPhotoDraft = () => "",
  setPhotoDraft = () => {},
  onPhotoPreviewChange = () => {},
  onProfileSaved = () => {},
  onAuthRequired = () => {},
  showToast = () => {},
  t = (k) => k,
  deps = {}
} = {}) {
  if (!doc) return { bind() {}, renderAuthStatus() {} };

  const encodePhotoFn = deps.encodeImageFileToStudioPayloads || encodeImageFileToStudioPayloads;

  function setFormAlert(message = "") {
    const alertEl = doc.getElementById("creatorRegFormAlert");
    if (!alertEl) return;
    const clean = String(message || "").trim();
    alertEl.textContent = clean;
    alertEl.classList.toggle("hidden", !clean);
  }

  function renderAuthStatus() {
    const bar = doc.getElementById("creatorAuthStatusBar");
    if (!bar) return;
    const user = getUser();
    const signedIn = isAuthenticatedMember(user);
    bar.classList.toggle("is-unauth", !signedIn);
    bar.innerHTML = renderCreatorAuthStatusHtml({ user, t });
    if (signedIn && user?.email) {
      const emailEl = doc.getElementById("creatorEmail");
      if (emailEl && !String(emailEl.value || "").trim()) {
        emailEl.value = user.email;
      }
    }
  }

  function syncRequiredFieldAttributes() {
    for (const field of CREATOR_REGISTRATION_REQUIRED_FIELDS) {
      const el = doc.getElementById(field.id);
      if (!el) continue;
      if (field.required) {
        el.required = true;
        el.setAttribute?.("required", "");
        el.setAttribute?.("aria-required", "true");
      }
    }
  }

  function clearFieldInvalidStates() {
    for (const field of CREATOR_REGISTRATION_REQUIRED_FIELDS) {
      doc.getElementById(field.id)?.removeAttribute?.("aria-invalid");
    }
  }

  function readFormPayload() {
    const user = getUser();
    const emailInput = doc.getElementById("creatorEmail")?.value;
    const { city, state } = parseCreatorCityState({
      city: doc.getElementById("creatorCity")?.value,
      state: doc.getElementById("creatorState")?.value,
      cityState: doc.getElementById("creatorCityState")?.value
    });
    return {
      fullName: doc.getElementById("creatorFullName")?.value,
      creatorName: doc.getElementById("creatorBrandName")?.value,
      city,
      state,
      email: String(emailInput || "").trim() || String(user?.email || "").trim(),
      mobileNumber: doc.getElementById("creatorMobile")?.value,
      contentCategory: doc.getElementById("creatorCategory")?.value,
      experience: doc.getElementById("creatorExperience")?.value || "1-2 Years",
      portfolioLinks: doc.getElementById("creatorPortfolioLinks")?.value,
      profilePhotoUrl: getPhotoDraft() || ""
    };
  }

  function focusFirstInvalidMandatoryField(payload) {
    const parsedLinks = parseCreatorPortfolioLinks(payload.portfolioLinks);
    const checks = [
      ["creatorFullName", String(payload.fullName || "").trim().length >= 2],
      ["creatorBrandName", String(payload.creatorName || "").trim().length >= 2],
      ["creatorCity", String(payload.city || "").trim().length >= 2],
      ["creatorState", String(payload.state || "").trim().length >= 2],
      ["creatorEmail", SAFE_EMAIL_RE.test(String(payload.email || "").trim())],
      ["creatorMobile", String(payload.mobileNumber || "").replace(/\D/g, "").length >= 10],
      ["creatorCategory", CONTENT_CREATOR_CATEGORIES.includes(String(payload.contentCategory || "").trim())],
      ["creatorExperience", CONTENT_CREATOR_EXPERIENCE_LEVELS.includes(String(payload.experience || "").trim())],
      ["creatorPortfolioLinks", parsedLinks.valid.length >= 1 && parsedLinks.invalid.length === 0]
    ];
    let firstInvalidEl = null;
    for (const [id, ok] of checks) {
      const el = doc.getElementById(id);
      if (!el) continue;
      if (!ok) {
        el.setAttribute?.("aria-invalid", "true");
        if (!firstInvalidEl) firstInvalidEl = el;
      } else {
        el.removeAttribute?.("aria-invalid");
      }
    }
    firstInvalidEl?.focus?.();
  }

  function bind() {
    const formEl = doc.getElementById("contentCreatorProfileForm");
    if (formEl && !doc.getElementById("creatorFullName")) {
      formEl.innerHTML = renderCreatorRegistrationFormHtml({ user: getUser(), t });
    }
    syncRequiredFieldAttributes();
    renderAuthStatus();

    for (const field of CREATOR_REGISTRATION_REQUIRED_FIELDS) {
      const el = doc.getElementById(field.id);
      if (!el) continue;
      const clearInvalid = () => el.removeAttribute?.("aria-invalid");
      el.addEventListener?.("input", clearInvalid);
      el.addEventListener?.("change", clearInvalid);
    }

    doc.getElementById("creatorAuthStatusBar")?.addEventListener("click", async (e) => {
      if (e.target.closest("#creatorInlineGoogleAuthBtn")) {
        setFormAlert("");
        try {
          const authRes = await authenticateCreatorWithGoogle({ mode: "signup" }, deps);
          renderAuthStatus();
          if (authRes?.profile) {
            onProfileSaved(authRes.profile);
          }
          showToast(t("authLoginSuccessToast"));
        } catch (err) {
          const msg = err?.message || "Unable to sign in with Google.";
          setFormAlert(msg);
          showToast(msg);
        }
      } else if (e.target.closest("#creatorInlineEmailAuthBtn")) {
        onAuthRequired();
      }
    });

    doc.getElementById("creatorProfileSummaryCard")?.addEventListener("click", (e) => {
      if (e.target.closest("[data-creator-edit-profile]")) {
        doc.getElementById("contentCreatorProfileForm")?.scrollIntoView({ behavior: "smooth", block: "start" });
        doc.getElementById("creatorFullName")?.focus();
      }
    });

    const photoInput = doc.getElementById("creatorPhotoFile");
    doc.getElementById("creatorPickPhotoBtn")?.addEventListener("click", () => {
      photoInput?.click();
    });

    photoInput?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const encoded = await encodePhotoFn(file, {
          maxMainDim: 480,
          maxThumbDim: 480
        });
        const safePhoto = sanitizeCreatorProfilePhotoUrl(encoded?.thumbnailUrl || encoded?.fullDataUrl || "");
        if (!safePhoto) {
          showToast(
            getLang() === "hi"
              ? "प्रोफ़ाइल फ़ोटो JPG/PNG/WebP और 180KB से कम होनी चाहिए।"
              : "Profile photo must be a compressed JPG, PNG, or WebP image under 180 KB."
          );
          return;
        }
        setPhotoDraft(safePhoto);
        onPhotoPreviewChange(safePhoto);
      } catch (err) {
        showToast(err?.message || "Unable to process profile photo.");
      } finally {
        e.target.value = "";
      }
    });

    doc.getElementById("creatorRemovePhotoBtn")?.addEventListener("click", () => {
      setPhotoDraft("");
      onPhotoPreviewChange("");
    });

    doc.getElementById("contentCreatorProfileForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setFormAlert("");
      const user = getUser();
      const lang = getLang();
      const payload = readFormPayload();
      const saveBtn = doc.getElementById("saveCreatorProfileBtn");
      if (saveBtn) saveBtn.disabled = true;
      try {
        const res = await saveCreatorProfileManagement(
          payload,
          { user, lang },
          deps
        );
        if (!res.ok) {
          const msg = res.requiresAuth
            ? t("authRequiredNotice")
            : res.errors[0] || "Please complete all mandatory Content Creator fields.";
          setFormAlert(msg);
          showToast(msg);
          if (res.requiresAuth) {
            onAuthRequired();
          } else {
            focusFirstInvalidMandatoryField(payload);
          }
          return;
        }
        clearFieldInvalidStates();
        setFormAlert("");
        onProfileSaved(res.profile);
        renderAuthStatus();
        showToast(t("creatorProfileSavedToast"));
      } catch (err) {
        const msg = err?.message || "Unable to save Content Creator profile.";
        setFormAlert(msg);
        showToast(msg);
      } finally {
        if (saveBtn) saveBtn.disabled = false;
      }
    });
  }

  return {
    bind,
    renderAuthStatus,
    readFormPayload,
    syncRequiredFieldAttributes
  };
}
