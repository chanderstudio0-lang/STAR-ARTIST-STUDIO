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

function sanitizeText(value, maxLen = 120) {
  return String(value ?? "").trim().slice(0, maxLen);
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
 * Validates and prepares a complete 9-field Content Creator profile document
 * for saving to the Firestore `creators/{uid}` collection.
 */
export function buildCreatorProfilePayload(rawInput = {}, { lang = "en", authProvider = "" } = {}) {
  const validation = validateContentCreatorRegistration(rawInput, lang);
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

  function readFormPayload() {
    const user = getUser();
    const emailInput = doc.getElementById("creatorEmail")?.value;
    return {
      fullName: doc.getElementById("creatorFullName")?.value,
      creatorName: doc.getElementById("creatorBrandName")?.value,
      city: doc.getElementById("creatorCity")?.value,
      state: doc.getElementById("creatorState")?.value,
      email: String(emailInput || "").trim() || String(user?.email || "").trim(),
      mobileNumber: doc.getElementById("creatorMobile")?.value,
      contentCategory: doc.getElementById("creatorCategory")?.value,
      experience: doc.getElementById("creatorExperience")?.value,
      portfolioLinks: doc.getElementById("creatorPortfolioLinks")?.value,
      profilePhotoUrl: getPhotoDraft() || ""
    };
  }

  function focusFirstInvalidMandatoryField(payload) {
    const checks = [
      ["creatorFullName", String(payload.fullName || "").trim().length >= 2],
      ["creatorBrandName", String(payload.creatorName || "").trim().length >= 2],
      ["creatorCity", String(payload.city || "").trim().length >= 2],
      ["creatorState", String(payload.state || "").trim().length >= 2],
      ["creatorEmail", SAFE_EMAIL_RE.test(String(payload.email || "").trim())],
      ["creatorMobile", String(payload.mobileNumber || "").replace(/\D/g, "").length >= 10],
      ["creatorCategory", CONTENT_CREATOR_CATEGORIES.includes(String(payload.contentCategory || "").trim())],
      ["creatorPortfolioLinks", parseCreatorPortfolioLinks(payload.portfolioLinks).valid.length >= 1 && parseCreatorPortfolioLinks(payload.portfolioLinks).invalid.length === 0]
    ];
    for (const [id, ok] of checks) {
      if (!ok) {
        doc.getElementById(id)?.focus?.();
        return;
      }
    }
  }

  function bind() {
    renderAuthStatus();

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
    readFormPayload
  };
}
