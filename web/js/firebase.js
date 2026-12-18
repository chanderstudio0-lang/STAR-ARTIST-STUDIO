import { FIREBASE_PROJECT_DEFAULTS, STUDIO_CONTACT } from "./data.js";
import { buildStorageObjectPath, computeUploadProgress } from "./image-upload.js";
import {
  buildNewsletterSubscriberDocId,
  buildNewsletterCloudPayload,
  normalizeSubscriberEmail,
  validateSubscriberEmail
} from "./newsletter.js";
import { isAuthorizedAdminUser, validateAdminTokenClaims } from "./admin-guard.js";
import { sanitizePublicModelProfile } from "./company-booking.js";
import {
  sanitizePortfolioPhotoList,
  buildModelNotificationPayload,
  validateModelSelfRegistration
} from "./model-portal.js";
import { validateWeddingTierConfig, WEDDING_TIER_IDS } from "./wedding-packages.js";
import {
  isWeddingAlbumOrderRecord,
  mapAlbumStatusToBookingStatus,
  normalizeAlbumOrderStatus,
  updateAlbumOrderStatusInNotes
} from "./wedding-album.js";
import {
  buildStudioSlotKey,
  normalizeStudioSlotCode,
  isActiveBlockingBookingStatus
} from "./booking-calendar.js";
import {
  resolveBookingCategoryId,
  getBookingCategoryLabel,
  buildCategorySlotKey,
  parseSlotKeyMeta
} from "./category-bookings.js";
import {
  DEFAULT_PAYMENT_CONFIG,
  DUPLICATE_UTR_ERROR_MESSAGE,
  OFFICIAL_STUDIO_UPI_ID,
  calculateAdvanceAndBalance,
  checkAndClaimPaymentTransactionUtr,
  computeVerifiedPaymentTransition,
  createDuplicateUtrError,
  isAllowedPaymentImageSrc,
  normalizeUtrKey,
  validateAdminPaymentConfigPayload,
  validateModelAdvanceRequestPayload,
  validateUtrReference,
  validateWeddingPaymentRequestPayload,
  verifyQrCode
} from "./payment-system.js";
import {
  DEFAULT_SPARK_EMAIL_RELAY_CONFIG,
  isValidAppsScriptRelayUrl,
  normalizeSparkEmailRelayConfig,
  dispatchSparkEmailEvent
} from "./email-relay.js";

const LEGACY_STORAGE_CONFIG_KEY = "star_artist_firebase_web_config_v1";
const LOCAL_DEV_SESSION_CONFIG_KEY = "star_artist_local_dev_firebase_config_v1";
const FIREBASE_SDK_VERSION = "11.4.0";
const SDK_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
const CLOUD_UNAVAILABLE_MESSAGE =
  "Unable to reach Star Artist Studio Cloud right now. Please check your internet connection and try again.";

let sdkPromise = null;
let storageSdkPromise = null;
let appInstance = null;
let authInstance = null;
let dbInstance = null;
let activeConfig = null;

function getCurrentHostname(hostnameOverride) {
  if (typeof hostnameOverride === "string") {
    return hostnameOverride.trim().toLowerCase();
  }
  if (typeof window !== "undefined" && window.location && typeof window.location.hostname === "string") {
    return window.location.hostname.trim().toLowerCase();
  }
  return "";
}

/**
 * Returns true on Firebase Hosting production domains (*.web.app and *.firebaseapp.com).
 */
export function isFirebaseHostingProductionHost(hostname) {
  const host = getCurrentHostname(hostname);
  if (!host) return false;
  return host === "web.app" || host.endsWith(".web.app") || host === "firebaseapp.com" || host.endsWith(".firebaseapp.com");
}

/**
 * Returns true strictly for local developer preview environments.
 */
export function isLocalDevelopmentHost(hostname) {
  const host = getCurrentHostname(hostname);
  if (!host) return false;
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local")
  );
}

/**
 * Manual Firebase setup is NEVER permitted on production Firebase Hosting (.web.app / .firebaseapp.com)
 * or any visitor/mobile domain. It may only appear in local development preview when auto-config is unavailable.
 */
export function shouldShowManualFirebaseSetup({ hostname, firebaseReady = false } = {}) {
  if (firebaseReady) return false;
  if (isFirebaseHostingProductionHost(hostname)) return false;
  return isLocalDevelopmentHost(hostname);
}

export function sanitizeWebConfig(raw) {
  if (!raw || typeof raw !== "object") return null;
  const apiKey = typeof raw.apiKey === "string" ? raw.apiKey.trim() : "";
  const appId = typeof raw.appId === "string" ? raw.appId.trim() : "";
  const projectId = String(raw.projectId || FIREBASE_PROJECT_DEFAULTS.projectId).trim();
  if (!apiKey || !appId || !projectId) return null;

  return {
    apiKey,
    appId,
    projectId,
    authDomain: String(raw.authDomain || `${projectId}.firebaseapp.com`).trim(),
    storageBucket: String(raw.storageBucket || FIREBASE_PROJECT_DEFAULTS.storageBucket).trim(),
    messagingSenderId: String(raw.messagingSenderId || FIREBASE_PROJECT_DEFAULTS.messagingSenderId).trim(),
    databaseId: String(raw.databaseId || FIREBASE_PROJECT_DEFAULTS.databaseId).trim(),
    recaptchaSiteKey: typeof raw.recaptchaSiteKey === "string" ? raw.recaptchaSiteKey.trim() : ""
  };
}

/**
 * Removes any legacy per-device localStorage Firebase config saved by older builds
 * so every mobile device always uses the permanent shared studio Firebase project.
 */
export function clearLegacyLocalWebConfig() {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(LEGACY_STORAGE_CONFIG_KEY);
    }
  } catch {
    // Ignore restricted storage contexts
  }
}

function readLocalDevSessionConfig(hostname) {
  if (!isLocalDevelopmentHost(hostname)) return null;
  try {
    if (typeof sessionStorage === "undefined") return null;
    const raw = sessionStorage.getItem(LOCAL_DEV_SESSION_CONFIG_KEY);
    if (!raw) return null;
    return sanitizeWebConfig(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveLocalDevFirebaseConfig(rawConfig, { hostname } = {}) {
  if (!isLocalDevelopmentHost(hostname)) {
    return null;
  }
  const clean = sanitizeWebConfig(rawConfig);
  if (!clean) {
    throw new Error("Please enter a valid Firebase Web API Key and Web App ID for local preview.");
  }
  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(LOCAL_DEV_SESSION_CONFIG_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore restricted storage contexts
  }
  return clean;
}

export function clearLocalDevFirebaseConfig() {
  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.removeItem(LOCAL_DEV_SESSION_CONFIG_KEY);
    }
  } catch {
    // Ignore restricted storage contexts
  }
}

async function fetchJsonConfig(url, { fetchImpl = globalThis.fetch, cache = "no-store" } = {}) {
  if (typeof fetchImpl !== "function") return null;
  try {
    const res = await fetchImpl(url, { cache });
    if (!res || !res.ok) return null;
    const contentType = String(res.headers?.get?.("content-type") || "").toLowerCase();
    // Guard against SPA HTML fallback responses when outside Firebase Hosting
    if (contentType && !contentType.includes("json") && !contentType.includes("text/plain")) {
      return null;
    }
    const json = await res.json();
    return sanitizeWebConfig(json);
  } catch {
    return null;
  }
}

/**
 * Permanently resolves the shared Firebase Web App configuration for all devices:
 * 1. On Firebase Hosting production domains (.web.app / .firebaseapp.com), automatically loads
 *    /__/firebase/init.json (with a single network retry on flaky mobile links).
 * 2. Falls back to the centralized shared web configuration (/firebase-config.json) for offline PWA
 *    launches, custom domains, or preview servers.
 * 3. Optional runtime global override (window.__STAR_ARTIST_FIREBASE_CONFIG__).
 * 4. Strictly on localhost/127.0.0.1 development previews only, supports a sessionStorage override if needed.
 * Never prompts production visitors or relies on per-device localStorage.
 */
export async function resolveFirebaseWebConfig({
  fetchImpl = globalThis.fetch,
  hostname,
  runtimeGlobal = typeof window !== "undefined" ? window.__STAR_ARTIST_FIREBASE_CONFIG__ : null
} = {}) {
  const host = getCurrentHostname(hostname);
  const isProdHosting = isFirebaseHostingProductionHost(host);

  clearLegacyLocalWebConfig();
  if (!isLocalDevelopmentHost(host)) {
    clearLocalDevFirebaseConfig();
  }

  // 1. Firebase Hosting free Spark auto-provisioned config endpoint
  let hostedCfg = await fetchJsonConfig("/__/firebase/init.json", {
    fetchImpl,
    cache: "no-store"
  });
  if (!hostedCfg && isProdHosting) {
    // Single resilient retry on production Firebase Hosting in case of a brief mobile network blip
    hostedCfg = await fetchJsonConfig("/__/firebase/init.json", {
      fetchImpl,
      cache: "no-store"
    });
  }
  if (hostedCfg) {
    // Firebase Hosting's /__/firebase/init.json omits custom App Check recaptchaSiteKey and named databaseId.
    // Safely merge those non-secret studio fields from /firebase-config.json when the projectId matches.
    let mergedRecaptchaKey = hostedCfg.recaptchaSiteKey || "";
    let mergedDatabaseId = hostedCfg.databaseId || FIREBASE_PROJECT_DEFAULTS.databaseId;
    if (!mergedRecaptchaKey) {
      const sharedMeta = await fetchJsonConfig("/firebase-config.json", {
        fetchImpl,
        cache: "no-cache"
      });
      if (sharedMeta && sharedMeta.projectId === hostedCfg.projectId) {
        if (sharedMeta.recaptchaSiteKey) {
          mergedRecaptchaKey = sharedMeta.recaptchaSiteKey;
        }
        if (sharedMeta.databaseId) {
          mergedDatabaseId = sharedMeta.databaseId;
        }
      }
    }
    return {
      ...hostedCfg,
      databaseId: mergedDatabaseId,
      recaptchaSiteKey: mergedRecaptchaKey,
      configSource: "firebase-hosting"
    };
  }

  // 2. Centralized shared Firebase Web App config bundled with the deployed website (also offline PWA fallback)
  const sharedCfg = await fetchJsonConfig("/firebase-config.json", {
    fetchImpl,
    cache: "no-cache"
  });
  if (sharedCfg) {
    return {
      ...sharedCfg,
      configSource: "shared-config"
    };
  }

  // 3. Optional runtime global injected by a custom deployment wrapper
  const globalCfg = sanitizeWebConfig(runtimeGlobal);
  if (globalCfg) {
    return {
      ...globalCfg,
      configSource: "runtime-global"
    };
  }

  // 4. Local developer preview fallback ONLY (never read on production .web.app / .firebaseapp.com)
  const localDevCfg = readLocalDevSessionConfig(host);
  if (localDevCfg) {
    return {
      ...localDevCfg,
      configSource: "local-dev-session"
    };
  }

  return null;
}

async function loadFirebaseModules() {
  if (!sdkPromise) {
    sdkPromise = Promise.all([
      import(`${SDK_BASE}/firebase-app.js`),
      import(`${SDK_BASE}/firebase-auth.js`),
      import(`${SDK_BASE}/firebase-firestore.js`),
      import(`${SDK_BASE}/firebase-app-check.js`)
    ]).then(([appMod, authMod, fsMod, appCheckMod]) => ({
      appMod,
      authMod,
      fsMod,
      appCheckMod
    }));
  }
  return sdkPromise;
}

async function loadFirebaseStorageModule() {
  if (!storageSdkPromise) {
    storageSdkPromise = import(`${SDK_BASE}/firebase-storage.js`);
  }
  return storageSdkPromise;
}

export async function initFirebaseClient() {
  const cfg = await resolveFirebaseWebConfig();
  if (!cfg) {
    return { ready: false, reason: "network_or_config_unavailable", defaults: FIREBASE_PROJECT_DEFAULTS };
  }

  const { appMod, authMod, fsMod, appCheckMod } = await loadFirebaseModules();
  if (!appInstance) {
    const existing = appMod.getApps();
    appInstance = existing.length ? existing[0] : appMod.initializeApp(cfg);
    authInstance = authMod.getAuth(appInstance);
    // Explicitly target the same named Firestore database used by the Android app
    dbInstance = fsMod.getFirestore(appInstance, cfg.databaseId || FIREBASE_PROJECT_DEFAULTS.databaseId);
    activeConfig = cfg;

    if (cfg.recaptchaSiteKey) {
      try {
        appCheckMod.initializeAppCheck(appInstance, {
          provider: new appCheckMod.ReCaptchaV3Provider(cfg.recaptchaSiteKey),
          isTokenAutoRefreshEnabled: true
        });
      } catch (err) {
        console.warn("App Check initialization skipped:", err?.message || err);
      }
    }
  }

  return {
    ready: true,
    config: activeConfig,
    app: appInstance,
    auth: authInstance,
    db: dbInstance,
    ...(await loadFirebaseModules())
  };
}

const GOOGLE_AUTH_MODE_STORAGE_KEY = "star_artist_google_auth_mode";
let authEnforcementInProgress = false;
let activeAuthStateCallback = null;

function readPendingGoogleAuthMode() {
  try {
    if (typeof sessionStorage === "undefined") return "login";
    const mode = sessionStorage.getItem(GOOGLE_AUTH_MODE_STORAGE_KEY);
    sessionStorage.removeItem(GOOGLE_AUTH_MODE_STORAGE_KEY);
    return mode === "signup" ? "signup" : "login";
  } catch {
    return "login";
  }
}

function savePendingGoogleAuthMode(mode) {
  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(GOOGLE_AUTH_MODE_STORAGE_KEY, mode === "signup" ? "signup" : "login");
    }
  } catch {
    // Ignore restricted storage contexts
  }
}

function createUnregisteredAccountError() {
  const err = new Error(
    "This account is not registered yet. Please create an account first on the Create Account / Sign Up page."
  );
  err.code = "auth/unregistered-account";
  return err;
}

async function emitVerifiedAuthState(user) {
  if (typeof activeAuthStateCallback !== "function") return;
  if (!user || user.isAnonymous === true) {
    activeAuthStateCallback({ user: null, isAdmin: false, firebaseReady: true });
    return;
  }
  const admin = await checkIsAdmin(user);
  await ensureUserDocument(user);
  activeAuthStateCallback({ user, isAdmin: admin, firebaseReady: true });
}

async function enforceGoogleRegistrationPolicy(ctx, cred, mode = "login") {
  if (!cred || !cred.user) return { cred, alreadyRegistered: false };
  const info =
    typeof ctx.authMod.getAdditionalUserInfo === "function"
      ? ctx.authMod.getAdditionalUserInfo(cred)
      : null;
  const isNewUser = Boolean(info?.isNewUser);
  const isAdminAccount = isAuthorizedAdminUser(cred.user);

  if (mode === "login" && isNewUser && !isAdminAccount) {
    const prevEnforcement = authEnforcementInProgress;
    authEnforcementInProgress = true;
    try {
      if (typeof cred.user.delete === "function") {
        await cred.user.delete().catch(() => {});
      }
      await ctx.authMod.signOut(ctx.auth).catch(() => {});
    } finally {
      authEnforcementInProgress = prevEnforcement;
    }
    throw createUnregisteredAccountError();
  }

  await ensureUserDocument(cred.user);
  return { cred, alreadyRegistered: !isNewUser };
}

export async function subscribeAuthState(onChange) {
  activeAuthStateCallback = typeof onChange === "function" ? onChange : null;
  const ctx = await initFirebaseClient();
  if (!ctx.ready) {
    onChange({ user: null, isAdmin: false, firebaseReady: false });
    return () => {};
  }

  // Complete any pending mobile redirect sign-in while enforcing mandatory registration
  if (typeof ctx.authMod.getRedirectResult === "function") {
    const redirectMode = readPendingGoogleAuthMode();
    try {
      const redirectCred = await ctx.authMod.getRedirectResult(ctx.auth);
      if (redirectCred && redirectCred.user) {
        await enforceGoogleRegistrationPolicy(ctx, redirectCred, redirectMode);
      }
    } catch (err) {
      if (err?.code === "auth/unregistered-account") {
        onChange({
          user: null,
          isAdmin: false,
          firebaseReady: true,
          authError: err
        });
      }
    }
  }

  return ctx.authMod.onAuthStateChanged(ctx.auth, async (user) => {
    if (authEnforcementInProgress) {
      return;
    }
    if (!user || user.isAnonymous === true) {
      if (user?.isAnonymous === true) {
        await ctx.authMod.signOut(ctx.auth).catch(() => {});
      }
      onChange({ user: null, isAdmin: false, firebaseReady: true });
      return;
    }
    await emitVerifiedAuthState(user);
  });
}

export async function checkIsAdmin(user) {
  if (!isAuthorizedAdminUser(user)) return false;
  if (typeof user.getIdTokenResult === "function") {
    try {
      const tokenResult = await user.getIdTokenResult();
      if (!validateAdminTokenClaims(tokenResult?.claims, user.uid)) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return true;
}

async function ensureUserDocument(user, { fullName = "" } = {}) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !user || user.isAnonymous === true) return;
  const { fsMod, db } = ctx;
  const userRef = fsMod.doc(db, "users", user.uid);
  const resolvedName = String(fullName || user.displayName || "Star Artist Member").trim() || "Star Artist Member";
  try {
    const existing = await fsMod.getDoc(userRef);
    if (!existing.exists()) {
      await fsMod.setDoc(userRef, {
        userId: user.uid,
        email: user.email || "",
        displayName: resolvedName,
        photoUrl: user.photoURL || "",
        role: "user",
        announcementsOptIn: true,
        appointmentPushOptIn: true,
        createdAt: fsMod.serverTimestamp(),
        updatedAt: fsMod.serverTimestamp()
      });
    }
  } catch (err) {
    console.warn("Unable to sync user profile doc:", err?.message || err);
  }
}

export async function syncWorkshopNewsletterOptIn() {
  const ctx = await initFirebaseClient();
  const user = ctx?.auth?.currentUser;
  if (!ctx.ready || !user) return false;
  const { fsMod, db } = ctx;
  try {
    await fsMod.updateDoc(fsMod.doc(db, "users", user.uid), {
      announcementsOptIn: true,
      updatedAt: fsMod.serverTimestamp()
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Persists a validated newsletter subscription centrally in Firestore (`newsletterSubscribers/{sub_<sha256>}`).
 * - Uses a deterministic SHA-256 doc ID + create-only rule so duplicate emails are atomically blocked
 *   across all devices without exposing existing subscriber emails to customers.
 * - Never clears or transfers existing browser localStorage entries.
 */
export async function saveNewsletterSubscriberToCloud({
  email,
  lang = "en",
  source = "footer_newsletter"
} = {}) {
  const cleanEmail = normalizeSubscriberEmail(email);
  const validationErr = validateSubscriberEmail(cleanEmail, lang);
  if (validationErr) {
    return {
      ok: false,
      savedToCloud: false,
      alreadySubscribed: false,
      error: validationErr,
      email: cleanEmail
    };
  }

  const ctx = await initFirebaseClient();
  const user = ctx?.auth?.currentUser;
  if (!ctx.ready || !user || user.isAnonymous === true) {
    return {
      ok: false,
      savedToCloud: false,
      alreadySubscribed: false,
      error:
        lang === "hi"
          ? "न्यूज़लेटर सदस्यता क्लाउड में सेव करने के लिए कृपया साइन इन करें।"
          : "Please sign in to save your newsletter subscription to the cloud.",
      email: cleanEmail
    };
  }

  const subscriberId = await buildNewsletterSubscriberDocId(cleanEmail);
  const { fsMod, db } = ctx;
  const payload = {
    ...buildNewsletterCloudPayload({
      subscriberId,
      email: cleanEmail,
      userId: user.uid,
      lang,
      source
    }),
    subscribedAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  };

  try {
    await fsMod.setDoc(fsMod.doc(db, "newsletterSubscribers", subscriberId), payload);
    // Preserve backward-compatible user profile opt-in flag
    syncWorkshopNewsletterOptIn().catch(() => {});
    return {
      ok: true,
      savedToCloud: true,
      alreadySubscribed: false,
      subscriberId,
      email: cleanEmail,
      error: null
    };
  } catch (err) {
    const code = String(err?.code || "").toLowerCase();
    const msg = String(err?.message || "");
    if (code.includes("permission-denied") || /missing or insufficient permissions/i.test(msg)) {
      // Deterministic doc already exists -> create-only rule blocks non-admin overwrite atomically
      syncWorkshopNewsletterOptIn().catch(() => {});
      return {
        ok: true,
        savedToCloud: false,
        alreadySubscribed: true,
        duplicateBlockedByCloud: true,
        subscriberId,
        email: cleanEmail,
        error: null
      };
    }
    return {
      ok: false,
      savedToCloud: false,
      alreadySubscribed: false,
      subscriberId,
      email: cleanEmail,
      error:
        lang === "hi"
          ? "क्लाउड से कनेक्ट नहीं हो सका। कृपया इंटरनेट जाँचकर दोबारा प्रयास करें।"
          : "Unable to save subscription to cloud right now. Please check your connection and try again."
    };
  }
}

export async function adminFetchNewsletterSubscribers() {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const snap = await fsMod.getDocs(fsMod.collection(db, "newsletterSubscribers"));
  const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  items.sort((a, b) => {
    const ta = a?.subscribedAt?.toMillis?.() || 0;
    const tb = b?.subscribedAt?.toMillis?.() || 0;
    return tb - ta;
  });
  return items;
}

export async function signInWithGooglePopup({ mode = "login" } = {}) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) throw new Error("Unable to reach Star Artist Studio Cloud. Please check your internet connection.");
  const normalizedMode = mode === "signup" ? "signup" : "login";
  const provider = new ctx.authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  authEnforcementInProgress = true;
  try {
    const cred = await ctx.authMod.signInWithPopup(ctx.auth, provider);
    const result = await enforceGoogleRegistrationPolicy(ctx, cred, normalizedMode);
    authEnforcementInProgress = false;
    await emitVerifiedAuthState(cred.user);
    return result;
  } catch (err) {
    authEnforcementInProgress = false;
    const code = String(err?.code || "");
    if (
      (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") &&
      typeof ctx.authMod.signInWithRedirect === "function"
    ) {
      savePendingGoogleAuthMode(normalizedMode);
      return ctx.authMod.signInWithRedirect(ctx.auth, provider);
    }
    throw err;
  }
}

export async function signInWithEmailPassword(email, password) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) throw new Error(CLOUD_UNAVAILABLE_MESSAGE);
  const cred = await ctx.authMod.signInWithEmailAndPassword(ctx.auth, email.trim(), password);
  await ensureUserDocument(cred.user);
  return cred;
}

export async function registerWithEmailPassword(email, password, { fullName = "" } = {}) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) throw new Error(CLOUD_UNAVAILABLE_MESSAGE);
  const cleanName = String(fullName || "").trim();
  const cred = await ctx.authMod.createUserWithEmailAndPassword(ctx.auth, email.trim(), password);
  if (cleanName && typeof ctx.authMod.updateProfile === "function") {
    try {
      await ctx.authMod.updateProfile(cred.user, { displayName: cleanName });
    } catch {
      // Optional display name update fallback
    }
  }
  await ensureUserDocument(cred.user, { fullName: cleanName });
  try {
    await ctx.authMod.sendEmailVerification(cred.user);
  } catch {
    // Verification email optional fallback
  }
  return cred;
}

function hasVerifiedMemberAuth(ctx) {
  const u = ctx?.auth?.currentUser;
  return Boolean(ctx?.ready && u && u.isAnonymous !== true && String(u.uid || "").trim().length > 0);
}

export async function sendPasswordReset(email) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) throw new Error(CLOUD_UNAVAILABLE_MESSAGE);
  const cleanEmail = String(email || "").trim().toLowerCase();
  await ctx.authMod.sendPasswordResetEmail(ctx.auth, cleanEmail);
}

export async function signOutFirebase() {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) return;
  await ctx.authMod.signOut(ctx.auth);
}

export async function fetchApprovedGallery() {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) return [];
  const { fsMod, db } = ctx;
  const q = fsMod.query(
    fsMod.collection(db, "gallery"),
    fsMod.where("status", "==", "approved")
  );
  const snap = await fsMod.getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

export async function fetchMyBookings(uid) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !ctx.auth?.currentUser || ctx.auth.currentUser.isAnonymous === true) return [];
  const authUid = ctx.auth.currentUser.uid;
  if (uid && uid !== authUid && !isAuthorizedAdminUser(ctx.auth.currentUser)) {
    return [];
  }
  const targetUid = isAuthorizedAdminUser(ctx.auth.currentUser) && uid ? uid : authUid;
  const { fsMod, db } = ctx;
  const q = fsMod.query(
    fsMod.collection(db, "bookings"),
    fsMod.where("userId", "==", targetUid)
  );
  const snap = await fsMod.getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((d) => d.userId === targetUid)
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

export async function fetchStudioBookedSlots() {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) return [];
  const { fsMod, db } = ctx;
  try {
    const snap = await fsMod.getDocs(fsMod.collection(db, "bookedSlots"));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((s) => isActiveBlockingBookingStatus(s.status || "reserved"));
  } catch {
    return [];
  }
}

export async function createShootBooking(payload) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) throw new Error(CLOUD_UNAVAILABLE_MESSAGE);
  const user = ctx.auth.currentUser;
  if (!user || user.isAnonymous === true) {
    throw new Error("Please sign in first to submit a booking.");
  }

  const { fsMod, db } = ctx;
  const cleanDate = String(payload.preferredDate || "").trim();
  const cleanTime = String(payload.preferredTime || "").trim() || "11:30 AM";
  const cleanService = String(payload.serviceType || "").trim();
  // Always derive canonical categoryId from selected serviceType first so stale tab state never misclassifies a service
  const categoryId = cleanService
    ? resolveBookingCategoryId(cleanService)
    : resolveBookingCategoryId("", payload.categoryId);
  const categoryLabel = getBookingCategoryLabel(categoryId, "en");
  const slotKey = buildCategorySlotKey(categoryId, cleanDate, cleanTime);
  const slotCode = normalizeStudioSlotCode(cleanTime);

  const docData = {
    userId: user.uid,
    clientName: payload.clientName.trim(),
    contactNumber: payload.contactNumber.trim(),
    serviceType: cleanService,
    categoryId,
    categoryLabel,
    ...(slotKey ? { slotKey } : {}),
    slotStatus: "Booked",
    preferredDate: cleanDate,
    preferredTime: cleanTime,
    location: payload.location.trim() || "Studio (Talwara Khurd)",
    notes: payload.notes.trim(),
    status: "Pending",
    fcmToken: "",
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  };

  if (slotKey) {
    const slotRef = fsMod.doc(db, "bookedSlots", slotKey);
    const bookingRef = fsMod.doc(fsMod.collection(db, "bookings"));
    const slotDocData = {
      slotKey,
      categoryId,
      date: cleanDate,
      slotCode,
      preferredTime: cleanTime.slice(0, 60),
      status: "reserved",
      bookingId: bookingRef.id,
      createdAt: fsMod.serverTimestamp(),
      updatedAt: fsMod.serverTimestamp()
    };
    try {
      if (typeof fsMod.runTransaction === "function") {
        await fsMod.runTransaction(db, async (tx) => {
          const existingSlot = await tx.get(slotRef);
          if (existingSlot.exists()) {
            throw new Error("This category date and time slot is already booked. Please select another available slot.");
          }
          tx.set(bookingRef, docData);
          tx.set(slotRef, slotDocData);
        });
        triggerSparkEmailRelay("new_booking", bookingRef.id).catch(() => {});
        return bookingRef.id;
      }
      const existingSlot = await fsMod.getDoc(slotRef);
      if (existingSlot.exists()) {
        throw new Error("This category date and time slot is already booked. Please select another available slot.");
      }
      await fsMod.setDoc(bookingRef, docData);
      await fsMod.setDoc(slotRef, slotDocData);
      triggerSparkEmailRelay("new_booking", bookingRef.id).catch(() => {});
      return bookingRef.id;
    } catch (err) {
      const code = String(err?.code || "").toLowerCase();
      const rawMsg = String(err?.message || "");
      if (code.includes("permission-denied") || /missing or insufficient permissions/i.test(rawMsg)) {
        const permErr = new Error(
          "Booking permission denied by Firestore. Please verify you are signed in and that the latest firestore.rules (category-scoped bookedSlots) are deployed to Firebase."
        );
        permErr.code = "permission-denied";
        throw permErr;
      }
      throw err;
    }
  }

  const ref = await fsMod.addDoc(fsMod.collection(db, "bookings"), docData);
  triggerSparkEmailRelay("new_booking", ref.id).catch(() => {});
  return ref.id;
}

/**
 * Saves a Standalone or Linked Wedding Album Order to Firestore `bookings`
 * strictly within existing unmodified `firestore.rules` (Option A).
 * Does NOT claim a studio `bookedSlots` bay so customers can order an album
 * independently or on the exact same date as their Wedding Shoot booking.
 */
export async function createWeddingAlbumOrder(albumBookingDoc) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) throw new Error(CLOUD_UNAVAILABLE_MESSAGE);
  const user = ctx.auth.currentUser;
  if (!user || user.isAnonymous === true) {
    throw new Error("Please sign in first to place a Wedding Album Order.");
  }

  const { fsMod, db } = ctx;
  const docData = {
    userId: user.uid,
    clientName: String(albumBookingDoc.clientName || "").trim().slice(0, 100),
    contactNumber: String(albumBookingDoc.contactNumber || "").trim().slice(0, 20),
    serviceType: String(albumBookingDoc.serviceType || "Wedding Album Order").trim().slice(0, 100),
    categoryId: "wedding",
    categoryLabel: "Wedding Shoot",
    preferredDate: String(albumBookingDoc.preferredDate || "").trim().slice(0, 50),
    preferredTime: String(albumBookingDoc.preferredTime || "Album Order").trim().slice(0, 50),
    location: String(albumBookingDoc.location || "Standalone Wedding Album Order").trim().slice(0, 200),
    notes: String(albumBookingDoc.notes || "").trim().slice(0, 1000),
    status: "Pending",
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  };

  const ref = await fsMod.addDoc(fsMod.collection(db, "bookings"), docData);
  triggerSparkEmailRelay("new_booking", ref.id).catch(() => {});
  return ref.id;
}

/**
 * Admin-only status update for Wedding Album Orders (all 6 statuses:
 * Pending, Confirmed, In Progress, Completed, Delivered, Cancelled).
 * Preserves the frozen order price snapshot inside `notes` and maps `status`
 * to a valid `bookings` status under unmodified `firestore.rules` (Option A).
 */
export async function adminUpdateWeddingAlbumOrderStatus(bookingId, nextAlbumStatus) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const bookingRef = fsMod.doc(db, "bookings", bookingId);
  const existingSnap = await fsMod.getDoc(bookingRef);
  if (!existingSnap.exists()) {
    throw new Error("Wedding Album Order not found.");
  }
  const existingData = existingSnap.data() || {};
  const safeAlbumStatus = normalizeAlbumOrderStatus(nextAlbumStatus);
  const mappedFirestoreStatus = mapAlbumStatusToBookingStatus(safeAlbumStatus);
  const nextNotes = updateAlbumOrderStatusInNotes(existingData.notes || "", safeAlbumStatus);

  await fsMod.updateDoc(bookingRef, {
    status: mappedFirestoreStatus,
    notes: nextNotes,
    updatedAt: fsMod.serverTimestamp()
  });

  return {
    id: bookingId,
    orderStatus: safeAlbumStatus,
    status: mappedFirestoreStatus,
    notes: nextNotes
  };
}

export async function getBookingSyncContext() {
  const projectId = activeConfig?.projectId || FIREBASE_PROJECT_DEFAULTS.projectId;
  const databaseId = activeConfig?.databaseId || FIREBASE_PROJECT_DEFAULTS.databaseId;
  const user = authInstance?.currentUser || null;
  if (!user) {
    return { uid: "", idToken: "", projectId, databaseId };
  }
  let idToken = "";
  try {
    // Use cached ID token (forceRefresh=false) so queueing succeeds even while completely offline
    idToken = await user.getIdToken(false);
  } catch {
    idToken = user.accessToken || "";
  }
  return { uid: user.uid, idToken, projectId, databaseId };
}

export async function cancelMyBooking(bookingId) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !ctx.auth.currentUser) throw new Error("Sign in required.");
  const { fsMod, db } = ctx;
  const bookingRef = fsMod.doc(db, "bookings", bookingId);
  const existingSnap = await fsMod.getDoc(bookingRef).catch(() => null);
  const existing = existingSnap?.exists() ? existingSnap.data() : null;
  const derivedCategoryId = existing
    ? resolveBookingCategoryId(existing.serviceType, existing.categoryId)
    : "";
  const candidateSlotKey = existing?.slotKey ||
    (existing?.preferredDate
      ? buildCategorySlotKey(derivedCategoryId, existing.preferredDate, existing.preferredTime || "11:30 AM")
      : "");

  if (candidateSlotKey && typeof fsMod.runTransaction === "function") {
    const slotRef = fsMod.doc(db, "bookedSlots", candidateSlotKey);
    await fsMod.runTransaction(db, async (tx) => {
      const slotSnap = await tx.get(slotRef);
      tx.update(bookingRef, {
        status: "Cancelled",
        slotStatus: "Cancelled",
        updatedAt: fsMod.serverTimestamp()
      });
      if (slotSnap.exists()) {
        const sData = slotSnap.data();
        if (sData?.status === "reserved" && sData?.bookingId === bookingId) {
          tx.delete(slotRef);
        }
      }
    });
    return;
  }

  await fsMod.updateDoc(bookingRef, {
    status: "Cancelled",
    slotStatus: "Cancelled",
    updatedAt: fsMod.serverTimestamp()
  });
}

export async function fetchMyModels(uid) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !uid) return [];
  const { fsMod, db } = ctx;
  const q = fsMod.query(
    fsMod.collection(db, "models"),
    fsMod.where("userId", "==", uid)
  );
  const snap = await fsMod.getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

export async function submitModelRegistration(payload) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) throw new Error(CLOUD_UNAVAILABLE_MESSAGE);
  const user = ctx.auth.currentUser;
  if (!user) throw new Error("Please sign in first to apply as an 18+ model.");

  const check = validateModelSelfRegistration(payload, { isEdit: false });
  if (!check.valid) {
    throw new Error(check.errors[0] || "Please check all required registration fields.");
  }

  const c = check.cleaned;
  const { fsMod, db } = ctx;
  const docPayload = {
    userId: user.uid,
    fullName: c.fullName,
    age: c.age,
    gender: c.gender,
    city: c.city,
    phoneNumber: c.phoneNumber,
    skills: c.skills,
    portfolioUrls: c.portfolioUrls,
    photoConsent: c.photoConsent,
    isDisabled: false,
    consentGiven: true,
    status: "pending",
    adminNotes: "",
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  };

  if (c.dateOfBirth) docPayload.dateOfBirth = c.dateOfBirth;
  if (c.state) docPayload.state = c.state;
  if (Number.isInteger(c.heightCm)) docPayload.heightCm = c.heightCm;
  if (c.languages) docPayload.languages = c.languages;
  if (c.experienceLevel) docPayload.experienceLevel = c.experienceLevel;
  if (c.bio) docPayload.bio = c.bio;
  if (c.contactEmail) docPayload.contactEmail = c.contactEmail;
  if (c.introVideoUrl) docPayload.introVideoUrl = c.introVideoUrl;
  if (c.portfolioPhotos.length > 0) docPayload.portfolioPhotos = c.portfolioPhotos;

  const ref = await fsMod.addDoc(fsMod.collection(db, "models"), docPayload);
  triggerSparkEmailRelay("new_model_application", ref.id).catch(() => {});
  return ref.id;
}

export async function updateMyModelProfile(modelId, payload) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) throw new Error(CLOUD_UNAVAILABLE_MESSAGE);
  const user = ctx.auth.currentUser;
  if (!user) throw new Error("Please sign in first to edit your model profile.");

  const check = validateModelSelfRegistration(payload, { isEdit: true });
  if (!check.valid) {
    throw new Error(check.errors[0] || "Please check your profile details.");
  }

  const c = check.cleaned;
  const { fsMod, db } = ctx;
  const updatePayload = {
    fullName: c.fullName,
    gender: c.gender,
    dateOfBirth: c.dateOfBirth,
    age: c.age,
    city: c.city,
    state: c.state,
    skills: c.skills,
    languages: c.languages,
    experienceLevel: c.experienceLevel,
    bio: c.bio,
    portfolioUrls: c.portfolioUrls,
    portfolioPhotos: sanitizePortfolioPhotoList(c.portfolioPhotos),
    introVideoUrl: c.introVideoUrl,
    contactEmail: c.contactEmail,
    phoneNumber: c.phoneNumber,
    photoConsent: c.photoConsent,
    updatedAt: fsMod.serverTimestamp()
  };
  if (Number.isInteger(c.heightCm)) {
    updatePayload.heightCm = c.heightCm;
  }

  await fsMod.updateDoc(fsMod.doc(db, "models", modelId), updatePayload);
}

export async function fetchMyNotifications(uid) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !uid) return [];
  const { fsMod, db } = ctx;
  try {
    const snap = await fsMod.getDocs(fsMod.collection(db, "users", uid, "notifications"));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch {
    return [];
  }
}

export async function markMyNotificationRead(uid, notificationId) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !uid || !notificationId) return;
  const { fsMod, db } = ctx;
  await fsMod.updateDoc(fsMod.doc(db, "users", uid, "notifications", notificationId), {
    isRead: true,
    updatedAt: fsMod.serverTimestamp()
  });
}

export async function markAllMyNotificationsRead(uid, notificationIds = null) {
  const ctx = await initFirebaseClient();
  const cleanUid = String(uid || "").trim();
  if (!ctx.ready || !cleanUid) return 0;
  const { fsMod, db } = ctx;
  const colRef = fsMod.collection(db, "users", cleanUid, "notifications");

  const idSet = new Set(
    (Array.isArray(notificationIds) ? notificationIds : [])
      .map((x) => String(x || "").trim())
      .filter(Boolean)
  );

  // Also fetch any unread notification docs directly from Firestore if caller passed no IDs
  if (!idSet.size) {
    const snap = await fsMod.getDocs(colRef);
    for (const d of snap.docs) {
      if (d.data()?.isRead !== true) {
        idSet.add(d.id);
      }
    }
  }

  const ids = [...idSet];
  if (!ids.length) return 0;

  const BATCH_LIMIT = 450;
  for (let i = 0; i < ids.length; i += BATCH_LIMIT) {
    const chunk = ids.slice(i, i + BATCH_LIMIT);
    const batch = fsMod.writeBatch(db);
    for (const notifId of chunk) {
      batch.update(fsMod.doc(db, "users", cleanUid, "notifications", notifId), {
        isRead: true,
        updatedAt: fsMod.serverTimestamp()
      });
    }
    await batch.commit();
  }
  return ids.length;
}

export async function subscribeMyNotifications(uid, { onNotifications, onError } = {}) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !uid) return () => {};
  const { fsMod, db } = ctx;
  const colRef = fsMod.collection(db, "users", uid, "notifications");
  return fsMod.onSnapshot(
    colRef,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      onNotifications?.(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function submitGalleryUpload(payload, autoApprove = false) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) throw new Error(CLOUD_UNAVAILABLE_MESSAGE);
  const user = ctx.auth.currentUser;
  if (!user) throw new Error("Please sign in first to submit gallery artwork.");

  const title = String(payload.title || "").trim();
  const mediaUrl = String(payload.mediaUrl || "").trim();
  const rawThumb = String(payload.thumbnailUrl || "").trim();
  const thumbnailUrl = rawThumb || (mediaUrl.length <= 200000 ? mediaUrl : "");

  if (!title || title.length > 120) {
    throw new Error("Please enter an artwork title (1–120 characters).");
  }
  if (!mediaUrl || mediaUrl.length > 850000) {
    throw new Error("Please provide a valid image or compressed photo (within free cloud limit).");
  }
  if (thumbnailUrl.length > 200000) {
    throw new Error("Thumbnail exceeds the cloud size limit.");
  }

  const cleanMeta = payload.metadata && typeof payload.metadata === "object"
    ? {
        camera: String(payload.metadata.camera || "").trim().slice(0, 100),
        lens: String(payload.metadata.lens || "").trim().slice(0, 100),
        aperture: String(payload.metadata.aperture || "").trim().slice(0, 32),
        shutterSpeed: String(payload.metadata.shutterSpeed || "").trim().slice(0, 32),
        iso: String(payload.metadata.iso || "").trim().slice(0, 32),
        dateTaken: String(payload.metadata.dateTaken || "").trim().slice(0, 40)
      }
    : null;
  const hasMeta = Boolean(
    cleanMeta &&
      (cleanMeta.camera ||
        cleanMeta.lens ||
        cleanMeta.aperture ||
        cleanMeta.shutterSpeed ||
        cleanMeta.iso ||
        cleanMeta.dateTaken)
  );

  const { fsMod, db } = ctx;
  const docData = {
    userId: user.uid,
    title,
    category: payload.category || "Fashion",
    mediaType: payload.mediaType || "photo",
    mediaUrl,
    thumbnailUrl,
    isDemo: false,
    status: autoApprove ? "approved" : "pending",
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  };
  if (hasMeta) {
    docData.metadata = cleanMeta;
  }

  const ref = await fsMod.addDoc(fsMod.collection(db, "gallery"), docData);
  return ref.id;
}

/**
 * Uploads an image file/blob to Firebase Storage using uploadBytesResumable so real-time
 * byte transfer snapshots update the dropzone progress bar live.
 */
export async function uploadGalleryImageToStorage(
  fileOrBlob,
  { originalName = "", onProgress = null, storageAdapter = null } = {}
) {
  if (!fileOrBlob) {
    throw new Error("No image file provided for Firebase Storage upload.");
  }

  let adapter = storageAdapter;
  let uid = "member";

  if (!adapter) {
    const ctx = await initFirebaseClient();
    if (!ctx.ready) {
      throw new Error(CLOUD_UNAVAILABLE_MESSAGE);
    }
    const user = ctx.auth.currentUser;
    if (!user) {
      throw new Error("Please sign in first to upload artwork to Firebase Storage.");
    }
    uid = user.uid;
    const storageMod = await loadFirebaseStorageModule();
    const storage = storageMod.getStorage(ctx.app);
    adapter = {
      ref: (path) => storageMod.ref(storage, path),
      uploadBytesResumable: (storageRef, data, metadata) =>
        storageMod.uploadBytesResumable(storageRef, data, metadata),
      getDownloadURL: (storageRef) => storageMod.getDownloadURL(storageRef)
    };
  } else if (adapter.uid) {
    uid = adapter.uid;
  }

  const fileName = originalName || fileOrBlob.name || "studio-photo.jpg";
  const storagePath = buildStorageObjectPath(uid, fileName);
  const storageRef = adapter.ref(storagePath);
  const contentType = fileOrBlob.type || "image/jpeg";
  const totalFallback = Number(fileOrBlob.size || 0);

  if (typeof onProgress === "function") {
    onProgress({
      percent: 0,
      bytesTransferred: 0,
      totalBytes: totalFallback,
      state: "running"
    });
  }

  const uploadTask = adapter.uploadBytesResumable(storageRef, fileOrBlob, { contentType });

  return new Promise((resolve, reject) => {
    uploadTask.on(
      "state_changed",
      (snapshot) => {
        const transferred = Number(snapshot?.bytesTransferred || 0);
        const total = Number(snapshot?.totalBytes || totalFallback || 0);
        const percent = computeUploadProgress(transferred, total);
        if (typeof onProgress === "function") {
          onProgress({
            percent,
            bytesTransferred: transferred,
            totalBytes: total,
            state: snapshot?.state || "running"
          });
        }
      },
      (error) => {
        reject(error);
      },
      async () => {
        try {
          const targetRef = uploadTask?.snapshot?.ref || storageRef;
          const downloadUrl = await adapter.getDownloadURL(targetRef);
          const finalTotal = Number(uploadTask?.snapshot?.totalBytes || totalFallback || 0);
          if (typeof onProgress === "function") {
            onProgress({
              percent: 100,
              bytesTransferred: finalTotal,
              totalBytes: finalTotal,
              state: "success"
            });
          }
          resolve({
            downloadUrl,
            storagePath,
            bytesTransferred: finalTotal,
            totalBytes: finalTotal
          });
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

export async function fetchAnnouncements() {
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !ctx.auth.currentUser) return [];
  const { fsMod, db } = ctx;
  const snap = await fsMod.getDocs(fsMod.collection(db, "announcements"));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

export async function fetchServiceReviews() {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) return [];
  const { fsMod, db } = ctx;
  const snap = await fsMod.getDocs(fsMod.collection(db, "reviews"));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

export async function submitCatalogReview({ packageId, serviceType, rating, comment }) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) throw new Error(CLOUD_UNAVAILABLE_MESSAGE);
  const user = ctx.auth.currentUser;
  if (!user) throw new Error("Please sign in first to post a star rating and comment.");

  const cleanComment = String(comment ?? "").trim();
  const numRating = Number(rating);
  if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
    throw new Error("Please select a star rating between 1 and 5.");
  }
  if (cleanComment.length < 5 || cleanComment.length > 1000) {
    throw new Error("Comment must be between 5 and 1000 characters.");
  }

  const cleanPackageId = String(packageId ?? "").trim();
  const bookingId = `catalog_${cleanPackageId}`;
  const reviewId = `${user.uid}_${bookingId}`;
  const { fsMod, db } = ctx;
  const reviewRef = fsMod.doc(db, "reviews", reviewId);
  const existing = await fsMod.getDoc(reviewRef);
  const reviewerName = (user.displayName || user.email?.split("@")[0] || "Studio Member").trim().slice(0, 100);
  const safeServiceType = String(serviceType || "Studio Session").trim().slice(0, 100);

  if (!existing.exists()) {
    await fsMod.setDoc(reviewRef, {
      userId: user.uid,
      bookingId,
      reviewerName: reviewerName.length >= 2 ? reviewerName : "Studio Member",
      reviewerAvatarUrl: user.photoURL || "",
      serviceType: safeServiceType,
      rating: numRating,
      comment: cleanComment,
      createdAt: fsMod.serverTimestamp(),
      updatedAt: fsMod.serverTimestamp()
    });
  } else {
    await fsMod.updateDoc(reviewRef, {
      rating: numRating,
      comment: cleanComment,
      reviewerName: reviewerName.length >= 2 ? reviewerName : "Studio Member",
      reviewerAvatarUrl: user.photoURL || "",
      updatedAt: fsMod.serverTimestamp()
    });
  }
  return reviewId;
}

// --- PUBLIC MODEL ROSTER & COMPANY / EVENT ORGANIZER BOOKINGS ---

export async function fetchPublicApprovedModels() {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) return [];
  const { fsMod, db } = ctx;
  const snap = await fsMod.getDocs(fsMod.collection(db, "publicModels"));
  return snap.docs
    .map((d) => {
      const data = d.data() || {};
      const clean = sanitizePublicModelProfile({ ...data, id: d.id, modelId: data.modelId || d.id });
      return clean ? { ...clean, _sortTs: data.updatedAt?.seconds || data.createdAt?.seconds || 0 } : null;
    })
    .filter(Boolean)
    .sort((a, b) => (b._sortTs || 0) - (a._sortTs || 0))
    .map(({ _sortTs, ...clean }) => clean);
}

export async function fetchMyCompanyProfile(uid) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !uid) return null;
  const { fsMod, db } = ctx;
  const snap = await fsMod.getDoc(fsMod.doc(db, "companies", uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveCompanyRegistration(payload) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) throw new Error(CLOUD_UNAVAILABLE_MESSAGE);
  const user = ctx.auth.currentUser;
  if (!user) throw new Error("Please sign in first to register your company or organizer profile.");

  const { fsMod, db } = ctx;
  const companyRef = fsMod.doc(db, "companies", user.uid);
  const existing = await fsMod.getDoc(companyRef);
  const baseFields = {
    companyName: String(payload.companyName || "").trim(),
    organizationType: String(payload.organizationType || "Company").trim(),
    contactPerson: String(payload.contactPerson || "").trim(),
    mobileNumber: String(payload.mobileNumber || "").trim(),
    email: String(payload.email || "").trim().toLowerCase(),
    address: String(payload.address || "").trim(),
    updatedAt: fsMod.serverTimestamp()
  };

  if (existing.exists()) {
    await fsMod.updateDoc(companyRef, baseFields);
  } else {
    await fsMod.setDoc(companyRef, {
      userId: user.uid,
      ...baseFields,
      createdAt: fsMod.serverTimestamp()
    });
  }
  return user.uid;
}

export async function fetchMyCompanyBookings(uid) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !uid) return [];
  const { fsMod, db } = ctx;
  const q = fsMod.query(
    fsMod.collection(db, "companyBookings"),
    fsMod.where("userId", "==", uid)
  );
  const snap = await fsMod.getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

export async function submitCompanyModelBooking(payload) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) throw new Error(CLOUD_UNAVAILABLE_MESSAGE);
  const user = ctx.auth.currentUser;
  if (!user) throw new Error("Please sign in first to submit a model requirement booking.");

  const { fsMod, db } = ctx;
  const docData = {
    userId: user.uid,
    companyName: String(payload.companyName || "").trim(),
    organizationType: String(payload.organizationType || "Company").trim(),
    contactPerson: String(payload.contactPerson || "").trim(),
    mobileNumber: String(payload.mobileNumber || "").trim(),
    email: String(payload.email || "").trim().toLowerCase(),
    address: String(payload.address || "").trim(),
    modelRequirement: String(payload.modelRequirement || "").trim(),
    modelsCount: Number.parseInt(String(payload.modelsCount ?? "1"), 10),
    eventType: String(payload.eventType || "").trim(),
    eventDate: String(payload.eventDate || "").trim(),
    eventLocation: String(payload.eventLocation || "").trim(),
    budget: String(payload.budget || "").trim(),
    detailedRequirements: String(payload.detailedRequirements || "").trim(),
    requestedModelIds: Array.isArray(payload.requestedModelIds) ? payload.requestedModelIds.slice(0, 20) : [],
    requestedModelNames: Array.isArray(payload.requestedModelNames) ? payload.requestedModelNames.slice(0, 20) : [],
    status: "Pending",
    adminNotes: "",
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  };

  if (payload.requestKind && ["Model Shoot Booking", "Casting Inquiry", "Audition Request"].includes(payload.requestKind)) {
    docData.requestKind = payload.requestKind;
  }
  if (payload.creatorCategory) {
    docData.creatorCategory = String(payload.creatorCategory).trim().slice(0, 80);
  }

  const ref = await fsMod.addDoc(fsMod.collection(db, "companyBookings"), docData);
  // Keep registered company profile in sync best-effort
  saveCompanyRegistration(payload).catch(() => {});
  triggerSparkEmailRelay("creator_booking_created", ref.id).catch(() => {});
  return ref.id;
}

export const CREATORS_COLLECTION = "creators";

export async function fetchCreatorProfile(uid) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !uid) return null;
  const { fsMod, db } = ctx;
  try {
    const primarySnap = await fsMod.getDoc(fsMod.doc(db, CREATORS_COLLECTION, uid));
    if (primarySnap.exists()) {
      return { id: primarySnap.id, ...primarySnap.data() };
    }
    const legacySnap = await fsMod.getDoc(fsMod.doc(db, "contentCreators", uid));
    return legacySnap.exists() ? { id: legacySnap.id, ...legacySnap.data() } : null;
  } catch {
    return null;
  }
}

export async function upsertCreatorProfile(payload = {}, { isAuthBootstrap = false } = {}) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready) throw new Error(CLOUD_UNAVAILABLE_MESSAGE);
  const user = ctx.auth.currentUser;
  if (!user) throw new Error("Please sign in first to save your Content Creator profile.");

  const { fsMod, db } = ctx;
  const creatorRef = fsMod.doc(db, CREATORS_COLLECTION, user.uid);
  const existing = await fsMod.getDoc(creatorRef);

  if (isAuthBootstrap && existing.exists()) {
    return { id: existing.id, ...existing.data() };
  }

  const resolvedFullName = String(payload.fullName || user.displayName || "").trim() ||
    String(user.email || "Creator").split("@")[0].slice(0, 100);
  const resolvedEmail = String(payload.email || user.email || "").trim().toLowerCase();
  const baseFields = {
    fullName: resolvedFullName,
    creatorName: String(payload.creatorName || "").trim(),
    city: String(payload.city || "").trim(),
    state: String(payload.state || "").trim(),
    email: resolvedEmail,
    mobileNumber: String(payload.mobileNumber || "").trim(),
    contentCategory: String(payload.contentCategory || (isAuthBootstrap ? "YouTube" : "YouTube")).trim(),
    experience: String(payload.experience || (isAuthBootstrap ? "1-2 Years" : "1-2 Years")).trim(),
    portfolioLinks: Array.isArray(payload.portfolioLinks) ? payload.portfolioLinks.slice(0, 6) : [],
    profilePhotoUrl: String(payload.profilePhotoUrl || "").trim(),
    profileCompleted: typeof payload.profileCompleted === "boolean" ? payload.profileCompleted : !isAuthBootstrap,
    ...(payload.authProvider ? { authProvider: String(payload.authProvider).trim().slice(0, 40) } : {}),
    updatedAt: fsMod.serverTimestamp()
  };

  if (existing.exists()) {
    await fsMod.updateDoc(creatorRef, baseFields);
  } else {
    await fsMod.setDoc(creatorRef, {
      userId: user.uid,
      ...baseFields,
      accountStatus: "active",
      createdAt: fsMod.serverTimestamp()
    });
  }
  if (!isAuthBootstrap && baseFields.profileCompleted) {
    triggerSparkEmailRelay("creator_registered", user.uid).catch(() => {});
  }
  return {
    id: user.uid,
    userId: user.uid,
    ...baseFields,
    accountStatus: existing.exists() ? (existing.data()?.accountStatus || "active") : "active"
  };
}

export async function deleteMyCreatorProfile() {
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !ctx.auth.currentUser) throw new Error("Sign in required.");
  const { fsMod, db } = ctx;
  await fsMod.deleteDoc(fsMod.doc(db, CREATORS_COLLECTION, ctx.auth.currentUser.uid));
  return ctx.auth.currentUser.uid;
}

export async function fetchMyContentCreatorProfile(uid) {
  return fetchCreatorProfile(uid);
}

export async function saveContentCreatorProfile(payload) {
  const saved = await upsertCreatorProfile(payload, { isAuthBootstrap: false });
  return saved?.id || saved?.userId || "";
}

export async function cancelMyCompanyBooking(requestId) {
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !ctx.auth.currentUser) throw new Error("Sign in required.");
  const { fsMod, db } = ctx;
  await fsMod.updateDoc(fsMod.doc(db, "companyBookings", requestId), {
    status: "Cancelled",
    updatedAt: fsMod.serverTimestamp()
  });
}

// --- ADMIN-ONLY OPERATIONS (Enforced both client-side and server-side by firestore.rules) ---

function requireAuthorizedAdmin(ctx) {
  if (!ctx?.ready || !ctx?.auth?.currentUser) {
    throw new Error("Admin sign-in required.");
  }
  if (!isAuthorizedAdminUser(ctx.auth.currentUser)) {
    throw new Error("Access denied: authorized Studio Admin Gmail account required.");
  }
  return ctx.auth.currentUser;
}

async function verifyAuthorizedAdminToken(adminUser) {
  if (!isAuthorizedAdminUser(adminUser) || !String(adminUser.uid || "").trim()) {
    const err = new Error("Access denied: verified chanderstudio0@gmail.com Admin sign-in is required.");
    err.code = "auth/admin-token-unverified";
    throw err;
  }

  if (typeof adminUser.getIdTokenResult === "function") {
    let tokenResult = null;
    try {
      tokenResult = await adminUser.getIdTokenResult(true);
    } catch {
      try {
        tokenResult = await adminUser.getIdTokenResult(false);
      } catch {
        tokenResult = null;
      }
    }
    if (!validateAdminTokenClaims(tokenResult?.claims, adminUser.uid)) {
      const err = new Error(
        "Admin Firebase Auth token is not verified for chanderstudio0@gmail.com (email_verified claim missing or mismatched). Please sign out and sign in again with Google using chanderstudio0@gmail.com."
      );
      err.code = "auth/admin-token-unverified";
      throw err;
    }
    return {
      uid: adminUser.uid,
      email: String(tokenResult.claims.email).trim().toLowerCase()
    };
  }

  return {
    uid: adminUser.uid,
    email: String(adminUser.email || STUDIO_CONTACT.adminEmail).trim().toLowerCase()
  };
}

export async function adminFetchDashboardData() {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const [
    bookingsSnap,
    modelsSnap,
    gallerySnap,
    announcementsSnap,
    companiesSnap,
    companyBookingsSnap,
    creatorsSnap,
    legacyContentCreatorsSnap
  ] = await Promise.all([
    fsMod.getDocs(fsMod.collection(db, "bookings")),
    fsMod.getDocs(fsMod.collection(db, "models")),
    fsMod.getDocs(fsMod.collection(db, "gallery")),
    fsMod.getDocs(fsMod.collection(db, "announcements")),
    fsMod.getDocs(fsMod.collection(db, "companies")),
    fsMod.getDocs(fsMod.collection(db, "companyBookings")),
    fsMod.getDocs(fsMod.collection(db, CREATORS_COLLECTION)).catch(() => ({ docs: [] })),
    fsMod.getDocs(fsMod.collection(db, "contentCreators")).catch(() => ({ docs: [] }))
  ]);
  const mapSorted = (snap) =>
    (snap?.docs || [])
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

  const mergedCreatorsMap = new Map();
  for (const item of mapSorted(legacyContentCreatorsSnap)) {
    mergedCreatorsMap.set(item.id, item);
  }
  for (const item of mapSorted(creatorsSnap)) {
    mergedCreatorsMap.set(item.id, item);
  }
  const mergedCreators = Array.from(mergedCreatorsMap.values()).sort(
    (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
  );

  return {
    bookings: mapSorted(bookingsSnap),
    models: mapSorted(modelsSnap),
    gallery: mapSorted(gallerySnap),
    announcements: mapSorted(announcementsSnap),
    companies: mapSorted(companiesSnap),
    companyBookings: mapSorted(companyBookingsSnap),
    contentCreators: mergedCreators
  };
}

export async function adminUpdateBookingStatus(bookingId, status, { slotStatusOverride = "" } = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const bookingRef = fsMod.doc(db, "bookings", bookingId);
  const existingSnap = await fsMod.getDoc(bookingRef).catch(() => null);
  const existingData = existingSnap?.exists() ? existingSnap.data() : null;

  if (existingData && isWeddingAlbumOrderRecord(existingData) && !slotStatusOverride) {
    return adminUpdateWeddingAlbumOrderStatus(bookingId, status);
  }

  const categoryId = existingData
    ? resolveBookingCategoryId(existingData.serviceType, existingData.categoryId)
    : "";
  const categoryLabel = categoryId ? getBookingCategoryLabel(categoryId, "en") : "";
  const cleanDate = String(existingData?.preferredDate || "").trim();
  const cleanTime = String(existingData?.preferredTime || "11:30 AM").trim() || "11:30 AM";
  const slotKey = existingData?.slotKey ||
    (cleanDate && categoryId ? buildCategorySlotKey(categoryId, cleanDate, cleanTime) : "");
  const parsedKey = parseSlotKeyMeta(slotKey, categoryId);

  const normalizedStatus = String(status || "Pending").trim();
  const isCancelledOrRejected = normalizedStatus === "Cancelled" || normalizedStatus === "Rejected";
  const nextSlotStatus = slotStatusOverride
    ? slotStatusOverride
    : isCancelledOrRejected
    ? "Cancelled"
    : "Booked";

  const shouldOccupySlot = !isCancelledOrRejected && nextSlotStatus === "Booked";

  if (slotKey && shouldOccupySlot) {
    const slotRef = fsMod.doc(db, "bookedSlots", slotKey);
    const slotSnap = await fsMod.getDoc(slotRef).catch(() => null);
    if (slotSnap?.exists()) {
      const existingSlot = slotSnap.data();
      if (existingSlot?.bookingId && existingSlot.bookingId !== bookingId) {
        throw new Error("Another confirmed booking already occupies this category slot. Free that slot first before confirming.");
      }
    }
  }

  const updatePayload = {
    status: normalizedStatus,
    slotStatus: nextSlotStatus,
    ...(categoryId && !existingData?.categoryId ? { categoryId, categoryLabel } : {}),
    ...(slotKey && !existingData?.slotKey ? { slotKey } : {}),
    updatedAt: fsMod.serverTimestamp()
  };

  await fsMod.updateDoc(bookingRef, updatePayload);

  if (slotKey && cleanDate) {
    const slotRef = fsMod.doc(db, "bookedSlots", slotKey);
    try {
      if (!shouldOccupySlot || !isActiveBlockingBookingStatus(normalizedStatus)) {
        const slotSnap = await fsMod.getDoc(slotRef).catch(() => null);
        if (slotSnap?.exists()) {
          const sData = slotSnap.data();
          if (!sData?.bookingId || sData.bookingId === bookingId) {
            await fsMod.deleteDoc(slotRef);
          }
        }
        // Clean up legacy unscoped slot doc if this booking originally created one
        const legacyKey = buildStudioSlotKey(cleanDate, cleanTime);
        if (legacyKey && legacyKey !== slotKey) {
          const legacyRef = fsMod.doc(db, "bookedSlots", legacyKey);
          const legacySnap = await fsMod.getDoc(legacyRef).catch(() => null);
          if (legacySnap?.exists() && legacySnap.data()?.bookingId === bookingId) {
            await fsMod.deleteDoc(legacyRef);
          }
        }
      } else {
        const slotDoc = {
          slotKey,
          ...(parsedKey?.isCategoryScoped && categoryId ? { categoryId } : {}),
          date: cleanDate,
          slotCode: normalizeStudioSlotCode(cleanTime),
          preferredTime: cleanTime.slice(0, 60),
          status: normalizedStatus === "Confirmed" || normalizedStatus === "Approved" ? "confirmed" : "reserved",
          bookingId,
          createdAt: existingData?.createdAt || fsMod.serverTimestamp(),
          updatedAt: fsMod.serverTimestamp()
        };
        await fsMod.setDoc(slotRef, slotDoc);
      }
    } catch {
      // Non-blocking slot sync cleanup
    }
  }
  triggerSparkEmailRelay("booking_status_changed", bookingId).catch(() => {});
}

export async function adminMarkBookingSlotStatus(bookingId, marking) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const cleanMarking = String(marking || "").trim();
  if (!["Booked", "Available", "Cancelled"].includes(cleanMarking)) {
    throw new Error("Invalid slot marking status.");
  }
  const bookingRef = fsMod.doc(db, "bookings", bookingId);
  const snap = await fsMod.getDoc(bookingRef);
  if (!snap.exists()) throw new Error("Booking record not found.");
  const current = snap.data();

  if (cleanMarking === "Booked") {
    const nextBookingStatus = current.status === "Completed" ? "Completed" : "Confirmed";
    await adminUpdateBookingStatus(bookingId, nextBookingStatus, { slotStatusOverride: "Booked" });
    return;
  }
  if (cleanMarking === "Cancelled") {
    await adminUpdateBookingStatus(bookingId, "Cancelled", { slotStatusOverride: "Cancelled" });
    return;
  }
  // Marking slot Available preserves booking record & history while freeing the calendar slot
  const nextBookingStatus = current.status === "Completed" ? "Completed" : "Pending";
  await adminUpdateBookingStatus(bookingId, nextBookingStatus, { slotStatusOverride: "Available" });
}

export async function adminToggleCategorySlotAvailability({
  categoryId,
  date,
  preferredTime,
  markBooked,
  rawSlotDocId = ""
} = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const cleanCategoryId = resolveBookingCategoryId("", categoryId);
  const cleanDate = String(date || "").trim();
  const cleanTime = String(preferredTime || "11:30 AM").trim() || "11:30 AM";
  const slotKey = buildCategorySlotKey(cleanCategoryId, cleanDate, cleanTime);
  if (!slotKey) throw new Error("Invalid category, date, or time slot.");

  const targetRef = fsMod.doc(db, "bookedSlots", slotKey);
  if (markBooked) {
    const existing = await fsMod.getDoc(targetRef).catch(() => null);
    if (existing?.exists()) {
      throw new Error("This category slot is already marked Booked.");
    }
    await fsMod.setDoc(targetRef, {
      slotKey,
      categoryId: cleanCategoryId,
      date: cleanDate,
      slotCode: normalizeStudioSlotCode(cleanTime),
      preferredTime: cleanTime.slice(0, 60),
      status: "confirmed",
      createdAt: fsMod.serverTimestamp(),
      updatedAt: fsMod.serverTimestamp()
    });
    return { slotKey, status: "Booked" };
  }

  // Mark slot Available: remove both the category slot lock and any referenced legacy slot doc
  await fsMod.deleteDoc(targetRef).catch(() => {});
  const extraDocId = String(rawSlotDocId || "").trim();
  if (extraDocId && extraDocId !== slotKey) {
    await fsMod.deleteDoc(fsMod.doc(db, "bookedSlots", extraDocId)).catch(() => {});
  }
  return { slotKey, status: "Available" };
}

export async function adminAutoCompleteExpiredBookings(bookingIds = []) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const ids = [...new Set((Array.isArray(bookingIds) ? bookingIds : []).filter(Boolean))];
  if (!ids.length) {
    return { succeededIds: [], failedIds: [] };
  }
  const { fsMod, db } = ctx;
  const results = await Promise.allSettled(
    ids.map((id) =>
      fsMod.updateDoc(fsMod.doc(db, "bookings", id), {
        status: "Completed",
        updatedAt: fsMod.serverTimestamp()
      })
    )
  );
  const succeededIds = [];
  const failedIds = [];
  results.forEach((res, idx) => {
    if (res.status === "fulfilled") succeededIds.push(ids[idx]);
    else failedIds.push(ids[idx]);
  });
  return { succeededIds, failedIds };
}

export async function adminSubscribeBookingsRealtime({ onBookings, onError } = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  return fsMod.onSnapshot(
    fsMod.collection(db, "bookings"),
    (snap) => {
      const bookings = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      if (typeof onBookings === "function") {
        onBookings(bookings);
      }
    },
    (err) => {
      if (typeof onError === "function") {
        onError(err);
      }
    }
  );
}

export async function adminDeleteBooking(bookingId) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const bookingRef = fsMod.doc(db, "bookings", bookingId);
  const existingSnap = await fsMod.getDoc(bookingRef).catch(() => null);
  const existingData = existingSnap?.exists() ? existingSnap.data() : null;
  await fsMod.deleteDoc(bookingRef);
  if (existingData?.preferredDate) {
    const derivedCat = resolveBookingCategoryId(existingData.serviceType, existingData.categoryId);
    const catSlotKey = existingData.slotKey || buildCategorySlotKey(derivedCat, existingData.preferredDate, existingData.preferredTime || "11:30 AM");
    if (catSlotKey) {
      await fsMod.deleteDoc(fsMod.doc(db, "bookedSlots", catSlotKey)).catch(() => {});
    }
    const legacySlotKey = buildStudioSlotKey(existingData.preferredDate, existingData.preferredTime || "11:30 AM");
    if (legacySlotKey && legacySlotKey !== catSlotKey) {
      await fsMod.deleteDoc(fsMod.doc(db, "bookedSlots", legacySlotKey)).catch(() => {});
    }
  }
}

async function writeModelStatusNotification(ctx, { modelId, modelData, status, adminNotes, isDisabled }) {
  const notif = buildModelNotificationPayload({
    modelId,
    userId: modelData?.userId,
    fullName: modelData?.fullName,
    status,
    adminNotes,
    isDisabled
  });
  if (!notif) return;
  try {
    const { fsMod, db } = ctx;
    const notifId = `model_${modelId}_${Date.now()}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
    await fsMod.setDoc(fsMod.doc(db, "users", notif.userId, "notifications", notifId), {
      ...notif,
      createdAt: fsMod.serverTimestamp(),
      updatedAt: fsMod.serverTimestamp()
    });
  } catch (err) {
    console.warn("Model notification dispatch skipped:", err?.message || err);
  }
}

async function syncPublicModelCatalogDoc(ctx, modelId, { status, isDisabled = false, modelData = null } = {}) {
  const { fsMod, db } = ctx;
  const publicRef = fsMod.doc(db, "publicModels", modelId);
  if (status === "approved" && !isDisabled && modelData) {
    const clean = sanitizePublicModelProfile({
      ...modelData,
      id: modelId,
      modelId,
      status: "approved",
      isOfficialRoster: true,
      isDisabled: false
    });
    if (clean) {
      const publicDoc = {
        modelId: clean.modelId,
        fullName: clean.fullName,
        gender: clean.gender,
        city: clean.city,
        state: clean.state,
        languages: clean.languages,
        experienceLevel: clean.experienceLevel,
        skills: clean.skills,
        bio: clean.bio,
        portfolioUrl: clean.portfolioUrl,
        portfolioPhotos: clean.photoConsent ? clean.portfolioPhotos : [],
        introVideoUrl: clean.introVideoUrl,
        portfolioAvailable: Boolean(clean.hasPortfolio),
        photoConsent: Boolean(clean.photoConsent),
        avatarUrl: clean.photoConsent && clean.portfolioPhotos.length === 0 ? clean.avatarUrl : "",
        category: clean.category,
        isOfficialRoster: true,
        createdAt: fsMod.serverTimestamp(),
        updatedAt: fsMod.serverTimestamp()
      };
      if (Number.isInteger(clean.age) && clean.age >= 18 && clean.age <= 100) {
        publicDoc.age = clean.age;
      }
      if (Number.isInteger(clean.heightCm) && clean.heightCm >= 120 && clean.heightCm <= 230) {
        publicDoc.heightCm = clean.heightCm;
      }
      await fsMod.setDoc(publicRef, publicDoc);
    }
  } else {
    try {
      await fsMod.deleteDoc(publicRef);
    } catch {
      // Public showcase card may not exist yet
    }
  }
}

export async function adminUpdateModelStatus(modelId, status, adminNotes = "", modelData = null) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const nextDisabled = status === "approved" ? false : Boolean(modelData?.isDisabled);
  await fsMod.updateDoc(fsMod.doc(db, "models", modelId), {
    status,
    isDisabled: nextDisabled,
    adminNotes: String(adminNotes || "").trim(),
    updatedAt: fsMod.serverTimestamp()
  });

  // Sync privacy-safe public portfolio card (strictly excluding phoneNumber/email/dateOfBirth/userId/adminNotes)
  await syncPublicModelCatalogDoc(ctx, modelId, { status, isDisabled: nextDisabled, modelData });
  await writeModelStatusNotification(ctx, {
    modelId,
    modelData,
    status,
    adminNotes,
    isDisabled: nextDisabled
  });
  if (status === "approved" || status === "rejected") {
    triggerSparkEmailRelay("model_status_changed", modelId).catch(() => {});
  }
}

export async function adminSetModelDisabled(modelId, isDisabled, adminNotes = "", modelData = null) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const disabledFlag = Boolean(isDisabled);
  const currentStatus = String(modelData?.status || "pending").toLowerCase();
  await fsMod.updateDoc(fsMod.doc(db, "models", modelId), {
    isDisabled: disabledFlag,
    adminNotes: String(adminNotes || "").trim(),
    updatedAt: fsMod.serverTimestamp()
  });
  await syncPublicModelCatalogDoc(ctx, modelId, {
    status: currentStatus,
    isDisabled: disabledFlag,
    modelData
  });
  await writeModelStatusNotification(ctx, {
    modelId,
    modelData,
    status: currentStatus,
    adminNotes,
    isDisabled: disabledFlag
  });
}

export async function adminDeleteModelProfile(modelId) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  try {
    await fsMod.deleteDoc(fsMod.doc(db, "publicModels", modelId));
  } catch {
    // Public catalog entry may not exist
  }
  await fsMod.deleteDoc(fsMod.doc(db, "models", modelId));
}

export async function adminUpdateCompanyBookingStatus(requestId, status, adminNotes = "") {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  await fsMod.updateDoc(fsMod.doc(db, "companyBookings", requestId), {
    status,
    adminNotes: String(adminNotes || "").trim(),
    updatedAt: fsMod.serverTimestamp()
  });
  triggerSparkEmailRelay("creator_booking_status_changed", requestId).catch(() => {});
}

export async function adminDeleteCompanyBooking(requestId) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  await fsMod.deleteDoc(fsMod.doc(db, "companyBookings", requestId));
}

export async function adminUpdateGalleryStatus(itemId, status) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  await fsMod.updateDoc(fsMod.doc(db, "gallery", itemId), {
    status,
    updatedAt: fsMod.serverTimestamp()
  });
}

export async function adminDeleteGalleryItem(itemId) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  await fsMod.deleteDoc(fsMod.doc(db, "gallery", itemId));
}

export async function adminPublishAnnouncement({ title, message, category, priority }) {
  const ctx = await initFirebaseClient();
  const user = requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const id = `ann_${Date.now()}`;
  await fsMod.setDoc(fsMod.doc(db, "announcements", id), {
    authorId: user.uid,
    authorName: user.displayName || STUDIO_CONTACT.studioName,
    title: title.trim(),
    message: message.trim(),
    category: category || "Studio Update",
    priority: priority || "normal",
    targetTopic: "studio_announcements",
    actionRoute: "home",
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  });
}

export async function adminRequestTestEmail({
  templateType = "booking",
  recordId = "",
  recordSnapshot = {},
  isSample = true,
  templateOverrides = {},
  subject = ""
} = {}) {
  const ctx = await initFirebaseClient();
  const user = requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const safeType = ["booking", "model", "company"].includes(templateType) ? templateType : "booking";
  const recipientEmail = String(STUDIO_CONTACT.adminEmail || "chanderstudio0@gmail.com").trim().toLowerCase();
  const safeSubject = String(subject || `[TEST] ${safeType} notification`).trim().slice(0, 200);
  const testId = `emailtest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  await fsMod.setDoc(fsMod.doc(db, "adminEmailTests", testId), {
    requestedByUid: user.uid,
    requestedByEmail: String(user.email || recipientEmail).trim().toLowerCase(),
    recipientEmail,
    templateType: safeType,
    recordId: String(recordId || "").trim().slice(0, 128),
    isSample: Boolean(isSample),
    recordSnapshot: recordSnapshot && typeof recordSnapshot === "object" ? recordSnapshot : {},
    templateOverrides: templateOverrides && typeof templateOverrides === "object" ? templateOverrides : {},
    subject: safeSubject,
    status: "queued",
    createdAt: fsMod.serverTimestamp()
  });

  return { testId, recipientEmail, subject: safeSubject };
}

export async function adminSubscribeTestEmailStatus(testId, { onUpdate, onError } = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  if (!testId) return () => {};
  const { fsMod, db } = ctx;
  return fsMod.onSnapshot(
    fsMod.doc(db, "adminEmailTests", testId),
    (snap) => {
      if (!snap.exists()) return;
      if (typeof onUpdate === "function") {
        onUpdate({ id: snap.id, ...snap.data() });
      }
    },
    (err) => {
      if (typeof onError === "function") {
        onError(err);
      }
    }
  );
}

// --- CONFIGURABLE WEDDING PACKAGE TIERS (Public read, Admin-only write on Spark Free Plan) ---

export async function fetchWeddingPackageConfigs() {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) return [];
  const { fsMod, db } = ctx;
  try {
    const snap = await fsMod.getDocs(fsMod.collection(db, "servicePackages"));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((doc) => WEDDING_TIER_IDS.includes(String(doc.tierId || doc.id || "").trim()));
  } catch {
    return [];
  }
}

export async function adminSaveWeddingPackageConfig(tierId, payload) {
  const ctx = await initFirebaseClient();
  const user = requireAuthorizedAdmin(ctx);
  const check = validateWeddingTierConfig(tierId, payload);
  if (!check.valid) {
    throw new Error(check.errors[0] || "Invalid wedding package configuration.");
  }
  const c = check.cleaned;
  const { fsMod, db } = ctx;
  const docData = {
    tierId: c.tierId,
    tierNameEn: c.tierNameEn,
    tierNameHi: c.tierNameHi,
    priceInr: c.priceInr,
    durationEn: c.durationEn,
    turnaroundEn: c.turnaroundEn,
    includedServices: c.includedServices,
    updatedByEmail: String(user.email || STUDIO_CONTACT.adminEmail).trim().toLowerCase(),
    updatedAt: fsMod.serverTimestamp()
  };
  await fsMod.setDoc(fsMod.doc(db, "servicePackages", c.tierId), docData);
  return { id: c.tierId, ...c };
}

export async function adminResetWeddingPackageConfig(tierId) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const cleanId = String(tierId || "").trim();
  if (!WEDDING_TIER_IDS.includes(cleanId)) {
    throw new Error("Invalid wedding package tier.");
  }
  const { fsMod, db } = ctx;
  try {
    await fsMod.deleteDoc(fsMod.doc(db, "servicePackages", cleanId));
  } catch {
    // Default tier already active if no override doc exists
  }
  return cleanId;
}

// --- ADMIN AUTOMATED EMAIL NOTIFICATION SETTINGS & LIVE ALERT LOG ---

const LOCKED_ADMIN_ALERT_EMAIL = String(STUDIO_CONTACT.adminEmail || "chanderstudio0@gmail.com")
  .trim()
  .toLowerCase();

export async function adminSubscribeModelsRealtime({ onModels, onError } = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  return fsMod.onSnapshot(
    fsMod.collection(db, "models"),
    (snap) => {
      const models = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      if (typeof onModels === "function") {
        onModels(models);
      }
    },
    (err) => {
      if (typeof onError === "function") {
        onError(err);
      }
    }
  );
}

export async function adminFetchEmailAlertSettings() {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  try {
    const snap = await fsMod.getDoc(fsMod.doc(db, "studioConfig", "emailAlerts"));
    if (!snap.exists()) {
      return {
        bookingAlertsEnabled: true,
        modelAlertsEnabled: true,
        companyAlertsEnabled: true,
        browserAlertsEnabled: true,
        recipientEmail: LOCKED_ADMIN_ALERT_EMAIL
      };
    }
    const data = snap.data() || {};
    return {
      bookingAlertsEnabled: data.bookingAlertsEnabled !== false,
      modelAlertsEnabled: data.modelAlertsEnabled !== false,
      companyAlertsEnabled: data.companyAlertsEnabled !== false,
      browserAlertsEnabled: data.browserAlertsEnabled !== false,
      recipientEmail: LOCKED_ADMIN_ALERT_EMAIL
    };
  } catch {
    return {
      bookingAlertsEnabled: true,
      modelAlertsEnabled: true,
      companyAlertsEnabled: true,
      browserAlertsEnabled: true,
      recipientEmail: LOCKED_ADMIN_ALERT_EMAIL
    };
  }
}

export async function adminSaveEmailAlertSettings(settings = {}) {
  const ctx = await initFirebaseClient();
  const user = requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const clean = {
    bookingAlertsEnabled: settings.bookingAlertsEnabled !== false,
    modelAlertsEnabled: settings.modelAlertsEnabled !== false,
    companyAlertsEnabled: settings.companyAlertsEnabled !== false,
    browserAlertsEnabled: settings.browserAlertsEnabled !== false,
    recipientEmail: LOCKED_ADMIN_ALERT_EMAIL,
    updatedByEmail: String(user.email || LOCKED_ADMIN_ALERT_EMAIL).trim().toLowerCase(),
    updatedAt: fsMod.serverTimestamp()
  };
  await fsMod.setDoc(fsMod.doc(db, "studioConfig", "emailAlerts"), clean);
  return {
    bookingAlertsEnabled: clean.bookingAlertsEnabled,
    modelAlertsEnabled: clean.modelAlertsEnabled,
    companyAlertsEnabled: clean.companyAlertsEnabled,
    browserAlertsEnabled: clean.browserAlertsEnabled,
    recipientEmail: LOCKED_ADMIN_ALERT_EMAIL
  };
}

export async function adminFetchEmailAlerts(limitCount = 60) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  try {
    const snap = await fsMod.getDocs(fsMod.collection(db, "adminEmailAlerts"));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || b.updatedAt?.seconds || 0) - (a.createdAt?.seconds || a.updatedAt?.seconds || 0))
      .slice(0, Math.max(1, limitCount));
  } catch {
    return [];
  }
}

export async function adminSubscribeEmailAlertsRealtime({ onAlerts, onError, limitCount = 60 } = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  return fsMod.onSnapshot(
    fsMod.collection(db, "adminEmailAlerts"),
    (snap) => {
      const alerts = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || b.updatedAt?.seconds || 0) - (a.createdAt?.seconds || a.updatedAt?.seconds || 0))
        .slice(0, Math.max(1, limitCount));
      if (typeof onAlerts === "function") {
        onAlerts(alerts);
      }
    },
    (err) => {
      if (typeof onError === "function") {
        onError(err);
      }
    }
  );
}

export async function adminLogEmailAlert(record = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const allowedAlertTypes = [
    "booking",
    "model",
    "company",
    "creator",
    "hiring",
    "outsourcing",
    "payment",
    "test"
  ];
  const safeType = allowedAlertTypes.includes(record.type) ? record.type : "booking";
  const safeRecordId =
    String(record.recordId || `${safeType}_${Date.now()}`)
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 128) || `${safeType}_item`;
  const alertId =
    String(record.id || `${safeType}_${safeRecordId}_${Date.now()}`)
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 120) || `alert_${Date.now()}`;
  const docData = {
    type: safeType,
    recordId: safeRecordId,
    recipientEmail: LOCKED_ADMIN_ALERT_EMAIL,
    subject: String(record.subject || "Studio Admin Alert").trim().slice(0, 200),
    summary: String(record.summary || "").trim().slice(0, 500),
    status: ["queued", "sent", "failed", "skipped", "acknowledged"].includes(record.status)
      ? record.status
      : "queued",
    source: ["cloud-function", "dashboard-live", "manual-resend", "apps-script-relay"].includes(record.source)
      ? record.source
      : "dashboard-live",
    messageId: String(record.messageId || "").trim().slice(0, 200),
    errorMessage: String(record.errorMessage || "").trim().slice(0, 300),
    isRead: Boolean(record.isRead),
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  };
  await fsMod.setDoc(fsMod.doc(db, "adminEmailAlerts", alertId), docData);
  return { id: alertId, ...docData };
}

export async function adminMarkEmailAlertRead(alertId) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const cleanId = String(alertId || "").trim();
  if (!cleanId) return;
  const { fsMod, db } = ctx;
  await fsMod.updateDoc(fsMod.doc(db, "adminEmailAlerts", cleanId), {
    isRead: true,
    updatedAt: fsMod.serverTimestamp()
  });
}

export async function adminMarkAllEmailAlertsRead(alertIds = null) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const idSet = new Set(
    (Array.isArray(alertIds) ? alertIds : []).map((x) => String(x || "").trim()).filter(Boolean)
  );
  if (!idSet.size) {
    const snap = await fsMod.getDocs(fsMod.collection(db, "adminEmailAlerts"));
    for (const d of snap.docs) {
      if (d.data()?.isRead !== true) {
        idSet.add(d.id);
      }
    }
  }
  const ids = [...idSet];
  if (!ids.length) return 0;
  const BATCH_LIMIT = 450;
  for (let i = 0; i < ids.length; i += BATCH_LIMIT) {
    const chunk = ids.slice(i, i + BATCH_LIMIT);
    const batch = fsMod.writeBatch(db);
    for (const id of chunk) {
      batch.update(fsMod.doc(db, "adminEmailAlerts", id), {
        isRead: true,
        updatedAt: fsMod.serverTimestamp()
      });
    }
    await batch.commit();
  }
  return ids.length;
}

// ============================================================================
// PROFESSIONAL NETWORK, HIRING, OUTSOURCING & PRIVATE CHAT FIRESTORE LAYER
// ============================================================================

import {
  validateProfessionalRegistration,
  sanitizePublicProfessionalProfile,
  validateHiringRequest,
  evaluateCustomerProposalAction,
  validateOutsourcingRequest
} from "./pro-network.js";
import { buildChatThreadId, validatePrivateChatMessage } from "./private-chat.js";

export async function fetchApprovedPublicProfessionals() {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) return [];
  const { fsMod, db } = ctx;
  try {
    const snap = await fsMod.getDocs(fsMod.collection(db, "publicProfessionals"));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch {
    return [];
  }
}

export async function submitProfessionalRegistration(payload) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) throw new Error("Sign in required.");
  const check = validateProfessionalRegistration(payload);
  if (!check.valid) throw new Error(check.errors[0] || "Invalid professional registration.");
  const { fsMod, db, auth } = ctx;
  const uid = auth.currentUser.uid;
  const existingQ = fsMod.query(
    fsMod.collection(db, "professionals"),
    fsMod.where("userId", "==", uid)
  );
  const existingSnap = await fsMod.getDocs(existingQ);
  const hasActive = existingSnap.docs.some((d) => {
    const st = String(d.data()?.status || "").toLowerCase();
    return st === "pending" || st === "approved";
  });
  if (hasActive) {
    throw new Error("You already have an active professional registration. Duplicate submissions are not allowed.");
  }
  const proId = `pro_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const docData = {
    userId: uid,
    ...check.clean,
    status: "pending",
    adminNotes: "",
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  };
  await fsMod.setDoc(fsMod.doc(db, "professionals", proId), docData);
  return proId;
}

export async function fetchMyProfessionalProfiles(uid) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx) || !uid) return [];
  const { fsMod, db } = ctx;
  try {
    const q = fsMod.query(fsMod.collection(db, "professionals"), fsMod.where("userId", "==", uid));
    const snap = await fsMod.getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch {
    return [];
  }
}

export async function submitHiringRequest(payload) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) throw new Error("Sign in required.");
  const check = validateHiringRequest(payload);
  if (!check.valid) throw new Error(check.errors[0] || "Invalid hiring request.");
  const { fsMod, db, auth } = ctx;
  const reqId = `hire_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await fsMod.setDoc(fsMod.doc(db, "professionalHiringRequests", reqId), {
    userId: auth.currentUser.uid,
    ...check.clean,
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  });
  triggerSparkEmailRelay("professional_hiring_created", reqId).catch(() => {});
  return reqId;
}

export async function fetchMyHiringRequests(uid) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx) || !uid) return [];
  const { fsMod, db } = ctx;
  try {
    const q = fsMod.query(fsMod.collection(db, "professionalHiringRequests"), fsMod.where("userId", "==", uid));
    const snap = await fsMod.getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch {
    return [];
  }
}

export async function fetchAssignedJobsForProfessional(uid) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx) || !uid) return [];
  const { fsMod, db } = ctx;
  try {
    const [hireSnap, outSnap] = await Promise.all([
      fsMod.getDocs(
        fsMod.query(
          fsMod.collection(db, "professionalHiringRequests"),
          fsMod.where("assignedProfessionalUid", "==", uid),
          fsMod.where("status", "in", ["Confirmed", "Assigned", "In Progress", "Completed"])
        )
      ),
      fsMod.getDocs(
        fsMod.query(
          fsMod.collection(db, "outsourcingRequests"),
          fsMod.where("assignedProfessionalUid", "==", uid),
          fsMod.where("status", "in", ["Approved", "Assigned", "In Progress", "Completed"])
        )
      )
    ]);
    const hires = hireSnap.docs.map((d) => ({ id: d.id, _assignmentKind: "hiring", ...d.data() }));
    const outs = outSnap.docs.map((d) => ({ id: d.id, _assignmentKind: "outsourcing", ...d.data() }));
    return [...hires, ...outs].sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0));
  } catch {
    return [];
  }
}

export async function respondToHiringProposal({ request, action, note = "" } = {}) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) throw new Error("Sign in required.");
  const uid = ctx.auth.currentUser.uid;
  const evalRes = evaluateCustomerProposalAction({ request, action, userId: uid, note });
  if (!evalRes.allowed) throw new Error(evalRes.error);
  const { fsMod, db } = ctx;
  await fsMod.updateDoc(fsMod.doc(db, "professionalHiringRequests", request.id), {
    ...evalRes.patch,
    updatedAt: fsMod.serverTimestamp()
  });
  return evalRes.patch;
}

export async function cancelMyHiringRequest(requestId) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) throw new Error("Sign in required.");
  const { fsMod, db } = ctx;
  await fsMod.updateDoc(fsMod.doc(db, "professionalHiringRequests", requestId), {
    status: "Cancelled",
    updatedAt: fsMod.serverTimestamp()
  });
}

export async function submitOutsourcingRequest(payload) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) throw new Error("Sign in required.");
  const check = validateOutsourcingRequest(payload);
  if (!check.valid) throw new Error(check.errors[0] || "Invalid outsourcing request.");
  const { fsMod, db, auth } = ctx;
  const outId = `out_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await fsMod.setDoc(fsMod.doc(db, "outsourcingRequests", outId), {
    userId: auth.currentUser.uid,
    ...check.clean,
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  });
  triggerSparkEmailRelay("outsourcing_request_created", outId).catch(() => {});
  return outId;
}

export async function fetchMyOutsourcingRequests(uid) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx) || !uid) return [];
  const { fsMod, db } = ctx;
  try {
    const q = fsMod.query(fsMod.collection(db, "outsourcingRequests"), fsMod.where("userId", "==", uid));
    const snap = await fsMod.getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch {
    return [];
  }
}

export async function cancelMyOutsourcingRequest(requestId) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) throw new Error("Sign in required.");
  const { fsMod, db } = ctx;
  await fsMod.updateDoc(fsMod.doc(db, "outsourcingRequests", requestId), {
    status: "Cancelled",
    updatedAt: fsMod.serverTimestamp()
  });
}

// --- ADMIN PROFESSIONAL NETWORK OPERATIONS ---

async function syncPublicProfessionalDoc(ctx, professionalId, { status, proData = null } = {}) {
  const { fsMod, db } = ctx;
  const pubRef = fsMod.doc(db, "publicProfessionals", professionalId);
  if (status === "approved" && proData) {
    const clean = sanitizePublicProfessionalProfile({ ...proData, id: professionalId, status: "approved" });
    if (clean) {
      await fsMod.setDoc(pubRef, {
        ...clean,
        createdAt: fsMod.serverTimestamp(),
        updatedAt: fsMod.serverTimestamp()
      });
    }
  } else {
    try {
      await fsMod.deleteDoc(pubRef);
    } catch {
      // Directory doc may not exist yet
    }
  }
}

export async function adminFetchProfessionalNetworkData() {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const [prosSnap, hiresSnap, outsSnap, blockedSnap] = await Promise.all([
    fsMod.getDocs(fsMod.collection(db, "professionals")),
    fsMod.getDocs(fsMod.collection(db, "professionalHiringRequests")),
    fsMod.getDocs(fsMod.collection(db, "outsourcingRequests")),
    fsMod.getDocs(fsMod.collection(db, "chatBlockedUsers"))
  ]);
  const mapSorted = (snap) =>
    snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || b.updatedAt?.seconds || 0) - (a.createdAt?.seconds || a.updatedAt?.seconds || 0));
  const blockedMap = {};
  blockedSnap.docs.forEach((d) => {
    blockedMap[d.id] = { id: d.id, ...d.data() };
  });
  return {
    professionals: mapSorted(prosSnap),
    hiringRequests: mapSorted(hiresSnap),
    outsourcingRequests: mapSorted(outsSnap),
    blockedMap
  };
}

export async function adminUpdateProfessionalStatus(professionalId, status, adminNotes = "", proData = null) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const safeStatus = ["pending", "approved", "rejected", "suspended"].includes(status) ? status : "pending";
  const { fsMod, db } = ctx;
  await fsMod.updateDoc(fsMod.doc(db, "professionals", professionalId), {
    status: safeStatus,
    adminNotes: String(adminNotes || "").trim().slice(0, 1000),
    updatedAt: fsMod.serverTimestamp()
  });
  await syncPublicProfessionalDoc(ctx, professionalId, { status: safeStatus, proData });
}

export async function adminProposeProfessionalForHiring({ requestId, professional, proposalMessage = "", adminNotes = "" } = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  if (!requestId || !professional || String(professional.status || "").toLowerCase() !== "approved") {
    throw new Error("Select an approved professional to propose for this booking.");
  }
  const { fsMod, db } = ctx;
  await fsMod.updateDoc(fsMod.doc(db, "professionalHiringRequests", requestId), {
    assignedProfessionalId: String(professional.id || ""),
    assignedProfessionalUid: String(professional.userId || ""),
    assignedProfessionalName: String(professional.fullName || "").slice(0, 100),
    assignedProfessionalCategory: String(professional.category || "").slice(0, 60),
    proposalMessage: String(proposalMessage || "").trim().slice(0, 1000),
    adminNotes: String(adminNotes || "").trim().slice(0, 1000),
    customerAcceptance: "pending",
    customerResponseNote: "",
    status: "Assignment Proposed",
    updatedAt: fsMod.serverTimestamp()
  });
}

export async function adminUpdateHiringRequestStatus({ requestId, status, adminNotes } = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const patch = {
    status: String(status || "Pending Admin Review"),
    updatedAt: fsMod.serverTimestamp()
  };
  if (typeof adminNotes === "string") {
    patch.adminNotes = adminNotes.trim().slice(0, 1000);
  }
  await fsMod.updateDoc(fsMod.doc(db, "professionalHiringRequests", requestId), patch);
}

export async function adminUpdateOutsourcingRequest({ requestId, status, professional = null, adminNotes } = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const patch = {
    status: String(status || "Pending Admin Review"),
    updatedAt: fsMod.serverTimestamp()
  };
  if (professional && String(professional.status || "").toLowerCase() === "approved") {
    patch.assignedProfessionalId = String(professional.id || "");
    patch.assignedProfessionalUid = String(professional.userId || "");
    patch.assignedProfessionalName = String(professional.fullName || "").slice(0, 100);
  }
  if (typeof adminNotes === "string") {
    patch.adminNotes = adminNotes.trim().slice(0, 1000);
  }
  await fsMod.updateDoc(fsMod.doc(db, "outsourcingRequests", requestId), patch);
}

// --- PRIVATE CHAT & MODERATION FIRESTORE HELPERS ---

export async function fetchMyChatBlockStatus(uid) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx) || !uid) return { isBlocked: false, reason: "" };
  const { fsMod, db } = ctx;
  try {
    const snap = await fsMod.getDoc(fsMod.doc(db, "chatBlockedUsers", uid));
    if (!snap.exists()) return { isBlocked: false, reason: "" };
    const data = snap.data() || {};
    return { isBlocked: data.isBlocked === true, reason: String(data.reason || "") };
  } catch {
    return { isBlocked: false, reason: "" };
  }
}

export async function adminSetChatUserBlocked({ userId, isBlocked, reason = "" } = {}) {
  const ctx = await initFirebaseClient();
  const adminUser = requireAuthorizedAdmin(ctx);
  if (!userId) throw new Error("User ID required.");
  const { fsMod, db } = ctx;
  await fsMod.setDoc(fsMod.doc(db, "chatBlockedUsers", userId), {
    userId,
    isBlocked: Boolean(isBlocked),
    reason: String(reason || (isBlocked ? "Messaging suspended by Studio Admin." : "")).trim().slice(0, 300),
    updatedByEmail: String(adminUser.email || LOCKED_ADMIN_ALERT_EMAIL).trim().toLowerCase(),
    updatedAt: fsMod.serverTimestamp()
  });
}

export async function openOrCreatePrivateChatThread({
  participantUid,
  participantName,
  participantEmail = "",
  participantRole = "customer",
  contextType = "general",
  contextId = "studio",
  contextLabel = "Studio Support"
} = {}) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) throw new Error("Sign in required.");
  const { fsMod, db, auth } = ctx;
  const uid = participantUid || auth.currentUser.uid;
  const chatId = buildChatThreadId({ participantUid: uid, contextType, contextId });
  const chatRef = fsMod.doc(db, "privateChats", chatId);
  const existing = await fsMod.getDoc(chatRef);
  if (!existing.exists()) {
    await fsMod.setDoc(chatRef, {
      participantUid: uid,
      participantName: String(participantName || auth.currentUser.displayName || auth.currentUser.email || "Member").trim().slice(0, 100),
      participantEmail: String(participantEmail || auth.currentUser.email || "").trim().toLowerCase().slice(0, 128),
      participantRole: participantRole === "professional" ? "professional" : "customer",
      contextType: ["hiring", "professional", "outsourcing", "general"].includes(contextType) ? contextType : "general",
      contextId: String(contextId || "studio").trim().slice(0, 128),
      contextLabel: String(contextLabel || "Studio Support").trim().slice(0, 160),
      lastMessageText: "",
      lastSenderRole: participantRole === "professional" ? "professional" : "customer",
      unreadByAdmin: 0,
      unreadByUser: 0,
      createdAt: fsMod.serverTimestamp(),
      updatedAt: fsMod.serverTimestamp()
    });
  }
  return chatId;
}

export async function sendPrivateChatMessage({ chatId, text = "", imageAttachment = "", senderRole = "customer" } = {}) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) throw new Error("Sign in required.");
  const check = validatePrivateChatMessage({ text, imageAttachment });
  if (!check.valid) throw new Error(check.error);
  const { fsMod, db, auth } = ctx;
  const user = auth.currentUser;
  const isAdminSender = senderRole === "admin" && isAuthorizedAdminUser(user);
  const effectiveRole = isAdminSender ? "admin" : senderRole === "professional" ? "professional" : "customer";
  const senderName = isAdminSender
    ? "STAR ARTIST STUDIO Admin"
    : String(user.displayName || user.email || "Studio Member").trim().slice(0, 100);
  const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const msgPayload = {
    chatId,
    senderUid: user.uid,
    senderName,
    senderRole: effectiveRole,
    text: check.clean.text,
    imageAttachment: check.clean.imageAttachment,
    isRead: false,
    createdAt: fsMod.serverTimestamp()
  };

  await fsMod.setDoc(fsMod.doc(db, "privateChats", chatId, "messages", msgId), msgPayload);

  // Read current thread counters so we increment safely without relying on FieldValue.increment in rules
  const chatRef = fsMod.doc(db, "privateChats", chatId);
  const snap = await fsMod.getDoc(chatRef);
  const cur = snap.exists() ? snap.data() || {} : {};
  const previewText = check.clean.text || "📷 Photo attachment";
  await fsMod.updateDoc(chatRef, {
    lastMessageText: previewText.slice(0, 500),
    lastMessageAt: fsMod.serverTimestamp(),
    lastSenderRole: effectiveRole,
    unreadByAdmin: isAdminSender ? 0 : Math.min(9999, Number(cur.unreadByAdmin || 0) + 1),
    unreadByUser: isAdminSender ? Math.min(9999, Number(cur.unreadByUser || 0) + 1) : 0,
    updatedAt: fsMod.serverTimestamp()
  });

  return msgId;
}

export async function markPrivateChatRead(chatId, { asAdmin = false } = {}) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx) || !chatId) return;
  const { fsMod, db } = ctx;
  const patch = asAdmin
    ? { unreadByAdmin: 0, updatedAt: fsMod.serverTimestamp() }
    : { unreadByUser: 0, updatedAt: fsMod.serverTimestamp() };
  try {
    await fsMod.updateDoc(fsMod.doc(db, "privateChats", chatId), patch);
  } catch {
    // Ignore if already read or blocked
  }
}

export async function markPrivateChatMessagesRead({
  chatId,
  messageIds = [],
  asAdmin = false,
  readerRole = "customer"
} = {}) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx) || !chatId) return 0;
  const uniqueIds = [...new Set((Array.isArray(messageIds) ? messageIds : []).map((id) => String(id || "").trim()).filter(Boolean))].slice(0, 50);
  if (!uniqueIds.length) return 0;

  if (asAdmin) {
    requireAuthorizedAdmin(ctx);
  }
  const { fsMod, db, auth } = ctx;
  const effectiveReaderRole = asAdmin
    ? "admin"
    : readerRole === "professional"
    ? "professional"
    : "customer";
  const receiptPatch = {
    isRead: true,
    readAt: fsMod.serverTimestamp(),
    readByUid: auth.currentUser.uid,
    readByRole: effectiveReaderRole
  };

  try {
    if (typeof fsMod.writeBatch === "function") {
      const batch = fsMod.writeBatch(db);
      for (const msgId of uniqueIds) {
        batch.update(fsMod.doc(db, "privateChats", chatId, "messages", msgId), receiptPatch);
      }
      await batch.commit();
      return uniqueIds.length;
    }
    await Promise.allSettled(
      uniqueIds.map((msgId) =>
        fsMod.updateDoc(fsMod.doc(db, "privateChats", chatId, "messages", msgId), receiptPatch)
      )
    );
    return uniqueIds.length;
  } catch {
    return 0;
  }
}

export async function subscribeMyPrivateChats(uid, { onThreads, onError } = {}) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx) || !uid) return () => {};
  const { fsMod, db } = ctx;
  const q = fsMod.query(fsMod.collection(db, "privateChats"), fsMod.where("participantUid", "==", uid));
  return fsMod.onSnapshot(
    q,
    (snap) => {
      const threads = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.lastMessageAt?.seconds || b.updatedAt?.seconds || 0) - (a.lastMessageAt?.seconds || a.updatedAt?.seconds || 0));
      if (typeof onThreads === "function") onThreads(threads);
    },
    (err) => {
      if (typeof onError === "function") onError(err);
    }
  );
}

export async function adminSubscribePrivateChats({ onThreads, onError } = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  return fsMod.onSnapshot(
    fsMod.collection(db, "privateChats"),
    (snap) => {
      const threads = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.lastMessageAt?.seconds || b.updatedAt?.seconds || 0) - (a.lastMessageAt?.seconds || a.updatedAt?.seconds || 0));
      if (typeof onThreads === "function") onThreads(threads);
    },
    (err) => {
      if (typeof onError === "function") onError(err);
    }
  );
}

export async function subscribePrivateChatMessages(chatId, { onMessages, onError } = {}) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx) || !chatId) return () => {};
  const { fsMod, db } = ctx;
  return fsMod.onSnapshot(
    fsMod.collection(db, "privateChats", chatId, "messages"),
    (snap) => {
      const msgs = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
      if (typeof onMessages === "function") onMessages(msgs);
    },
    (err) => {
      if (typeof onError === "function") onError(err);
    }
  );
}

// ============================================================================
// STRICT CUSTOMER PRIVATE BOOKING PORTAL (UID-LOCKED QUERIES & ADMIN ASSIGNMENTS)
// ============================================================================

export async function fetchMyUserProfile(uid) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) return null;
  const authUid = ctx.auth.currentUser.uid;
  if (uid && uid !== authUid) return null;
  const { fsMod, db } = ctx;
  const snap = await fsMod.getDoc(fsMod.doc(db, "users", authUid));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

export async function fetchMyCustomerCatalogs(uid) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) return [];
  const authUid = ctx.auth.currentUser.uid;
  if (uid && uid !== authUid) return [];
  const { fsMod, db } = ctx;
  const q = fsMod.query(
    fsMod.collection(db, "customerCatalogs"),
    fsMod.where("customerUid", "==", authUid)
  );
  const snap = await fsMod.getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((d) => d.customerUid === authUid)
    .sort((a, b) => (b.updatedAt?.seconds || b.createdAt?.seconds || 0) - (a.updatedAt?.seconds || a.createdAt?.seconds || 0));
}

export async function fetchMyCustomerSlots(uid) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) return [];
  const authUid = ctx.auth.currentUser.uid;
  if (uid && uid !== authUid) return [];
  const { fsMod, db } = ctx;
  const q = fsMod.query(
    fsMod.collection(db, "customerSlots"),
    fsMod.where("customerUid", "==", authUid)
  );
  const snap = await fsMod.getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((d) => d.customerUid === authUid)
    .sort((a, b) => (b.updatedAt?.seconds || b.createdAt?.seconds || 0) - (a.updatedAt?.seconds || a.createdAt?.seconds || 0));
}

export async function adminFetchCustomerPortalData() {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const [catSnap, slotSnap] = await Promise.all([
    fsMod.getDocs(fsMod.collection(db, "customerCatalogs")),
    fsMod.getDocs(fsMod.collection(db, "customerSlots"))
  ]);
  const sortDesc = (snap) =>
    snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.updatedAt?.seconds || b.createdAt?.seconds || 0) - (a.updatedAt?.seconds || a.createdAt?.seconds || 0));
  return {
    catalogs: sortDesc(catSnap),
    slots: sortDesc(slotSnap)
  };
}

export async function adminAssignCustomerCatalog(payload) {
  const ctx = await initFirebaseClient();
  const adminUser = requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const catalogId = `cat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await fsMod.setDoc(fsMod.doc(db, "customerCatalogs", catalogId), {
    customerUid: String(payload.customerUid || "").trim(),
    bookingId: String(payload.bookingId || "").trim().slice(0, 128),
    title: String(payload.title || "").trim().slice(0, 140),
    description: String(payload.description || "").trim().slice(0, 1000),
    category: String(payload.category || "Private Selection").trim().slice(0, 80),
    items: Array.isArray(payload.items) ? payload.items.slice(0, 50) : [],
    coverImageUrl: String(payload.coverImageUrl || "").trim().slice(0, 180000),
    sharedByAdminEmail: String(adminUser.email || STUDIO_CONTACT.adminEmail).trim().toLowerCase(),
    status: "active",
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  });
  return catalogId;
}

export async function adminDeleteCustomerCatalog(catalogId) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  await fsMod.deleteDoc(fsMod.doc(db, "customerCatalogs", catalogId));
}

export async function adminAssignCustomerSlot(payload) {
  const ctx = await initFirebaseClient();
  const adminUser = requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const slotId = `slot_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await fsMod.setDoc(fsMod.doc(db, "customerSlots", slotId), {
    customerUid: String(payload.customerUid || "").trim(),
    bookingId: String(payload.bookingId || "").trim().slice(0, 128),
    eventTitle: String(payload.eventTitle || "").trim().slice(0, 140),
    eventDate: String(payload.eventDate || "").trim().slice(0, 50),
    eventTime: String(payload.eventTime || "").trim().slice(0, 50),
    slotLabel: String(payload.slotLabel || "").trim().slice(0, 120),
    location: String(payload.location || "Star Artist Studio, Talwara Khurd").trim().slice(0, 200),
    approvalStatus: ["Pending", "Approved", "Rejected", "Confirmed"].includes(payload.approvalStatus)
      ? payload.approvalStatus
      : "Pending",
    customerNote: String(payload.customerNote || "").trim().slice(0, 500),
    assignedByAdminEmail: String(adminUser.email || STUDIO_CONTACT.adminEmail).trim().toLowerCase(),
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  });
  return slotId;
}

export async function adminUpdateCustomerSlotStatus(slotId, approvalStatus) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const safeStatus = ["Pending", "Approved", "Rejected", "Confirmed"].includes(approvalStatus)
    ? approvalStatus
    : "Pending";
  await fsMod.updateDoc(fsMod.doc(db, "customerSlots", slotId), {
    approvalStatus: safeStatus,
    updatedAt: fsMod.serverTimestamp()
  });
}

export async function adminDeleteCustomerSlot(slotId) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  await fsMod.deleteDoc(fsMod.doc(db, "customerSlots", slotId));
}

// ============================================================================
// UPI ADVANCE PAYMENT & WEDDING BOOKING PAYMENT SYSTEM
// ============================================================================

export async function fetchPaymentSettings({ throwOnError = false } = {}) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) return { ...DEFAULT_PAYMENT_CONFIG };
  const { fsMod, db } = ctx;
  try {
    const snap = await fsMod.getDoc(fsMod.doc(db, "paymentConfig", "paymentSettings"));
    if (!snap.exists()) return { ...DEFAULT_PAYMENT_CONFIG };
    return { ...DEFAULT_PAYMENT_CONFIG, ...snap.data() };
  } catch (err) {
    if (throwOnError) throw err;
    return { ...DEFAULT_PAYMENT_CONFIG };
  }
}

export async function adminSavePaymentSettings(input = {}) {
  const ctx = await initFirebaseClient();
  const adminUser = requireAuthorizedAdmin(ctx);
  const verifiedAdmin = await verifyAuthorizedAdminToken(adminUser);
  const check = validateAdminPaymentConfigPayload(input);
  if (!check.valid) throw new Error(check.error);
  if (check.clean.qrImageDataUrl) {
    if (String(check.clean.upiId || "").trim().toLowerCase() !== OFFICIAL_STUDIO_UPI_ID.toLowerCase()) {
      throw new Error(`Official Studio UPI ID must remain "${OFFICIAL_STUDIO_UPI_ID}".`);
    }
    if (typeof document !== "undefined" && typeof Image !== "undefined") {
      const qrDecodeCheck = await verifyQrCode(check.clean.qrImageDataUrl);
      if (!qrDecodeCheck.valid) {
        throw new Error(qrDecodeCheck.error);
      }
    }
  }
  const { fsMod, db } = ctx;
  const updatedByEmail = verifiedAdmin.email;
  const payload = {
    ...check.clean,
    updatedByEmail,
    updatedAt: fsMod.serverTimestamp()
  };

  try {
    await fsMod.setDoc(fsMod.doc(db, "paymentConfig", "paymentSettings"), payload);
  } catch (err) {
    const code = String(err?.code || "").toLowerCase();
    const rawMsg = String(err?.message || "");
    if (code.includes("permission-denied") || /missing or insufficient permissions/i.test(rawMsg)) {
      const permErr = new Error(
        "Permission denied while saving QR to Firestore (paymentConfig/paymentSettings). Confirm you are signed in with verified chanderstudio0@gmail.com and that the latest firestore.rules are deployed to Firebase."
      );
      permErr.code = "permission-denied";
      throw permErr;
    }
    throw err;
  }

  return {
    ...DEFAULT_PAYMENT_CONFIG,
    ...check.clean,
    updatedByEmail
  };
}

export async function fetchMyBookingPayments(uid) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) return [];
  const authUid = ctx.auth.currentUser.uid;
  const targetUid = String(uid || authUid).trim();
  if (!targetUid || (targetUid !== authUid && !isAuthorizedAdminUser(ctx.auth.currentUser))) {
    return [];
  }
  const { fsMod, db } = ctx;
  try {
    const q = fsMod.query(
      fsMod.collection(db, "bookingPayments"),
      fsMod.where("customerUid", "==", targetUid)
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((p) => p.customerUid === targetUid)
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch {
    return [];
  }
}

function getFirestoreTimestampMs(val) {
  if (!val) return 0;
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "string") {
    const ms = Date.parse(val);
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof val === "object") {
    if (typeof val.toMillis === "function") return val.toMillis();
    if (typeof val.seconds === "number") return val.seconds * 1000;
  }
  return 0;
}

/**
 * Fetches all past UPI payment records for the authenticated customer from Firestore
 * (`bookingPayments` strictly scoped to `customerUid == authUid`), and safely enriches
 * records containing a UTR with any matching `paymentTransactions/{utrKey}` lock metadata
 * (strictly respecting Firestore rules where customers may only read their own UID docs).
 */
export async function fetchMyUpiPaymentHistory(uid) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) {
    return [];
  }
  const authUid = ctx.auth.currentUser.uid;
  const targetUid = String(uid || authUid).trim();
  if (!targetUid || (targetUid !== authUid && !isAuthorizedAdminUser(ctx.auth.currentUser))) {
    return [];
  }

  const { fsMod, db } = ctx;
  const q = fsMod.query(
    fsMod.collection(db, "bookingPayments"),
    fsMod.where("customerUid", "==", targetUid)
  );
  const snap = await fsMod.getDocs(q);
  const owned = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((p) => String(p.customerUid || "").trim() === targetUid);

  const enriched = await Promise.all(
    owned.map(async (payment) => {
      const canonicalUtr = normalizeUtrKey(payment.utrKey || payment.utrNumber || "");
      if (!canonicalUtr || canonicalUtr.length < 6) {
        return payment;
      }
      try {
        const txSnap = await fsMod.getDoc(fsMod.doc(db, "paymentTransactions", canonicalUtr));
        if (txSnap.exists()) {
          const txData = txSnap.data() || {};
          if (String(txData.customerUid || "").trim() === targetUid) {
            return {
              ...payment,
              utrNumber: payment.utrNumber || txData.utrNumber || canonicalUtr,
              utrKey: payment.utrKey || canonicalUtr,
              transactionAmount: Number(txData.amount || 0),
              transactionStatus: txData.status || "",
              transactionCreatedAt: txData.createdAt || null
            };
          }
        }
      } catch {
        // Non-fatal: paymentTransactions doc may not exist for legacy or unsubmitted records
      }
      return payment;
    })
  );

  return enriched.sort((a, b) => {
    const aMs = Math.max(
      getFirestoreTimestampMs(a.submittedAt),
      getFirestoreTimestampMs(a.verifiedAt),
      getFirestoreTimestampMs(a.transactionCreatedAt),
      getFirestoreTimestampMs(a.updatedAt),
      getFirestoreTimestampMs(a.createdAt)
    );
    const bMs = Math.max(
      getFirestoreTimestampMs(b.submittedAt),
      getFirestoreTimestampMs(b.verifiedAt),
      getFirestoreTimestampMs(b.transactionCreatedAt),
      getFirestoreTimestampMs(b.updatedAt),
      getFirestoreTimestampMs(b.createdAt)
    );
    return bMs - aMs;
  });
}

export async function createModelAdvancePaymentRequest(payload = {}) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) throw new Error("Please sign in first to request a model booking.");
  const check = validateModelAdvanceRequestPayload(payload);
  if (!check.valid) throw new Error(check.error);

  const { fsMod, db, auth } = ctx;
  const user = auth.currentUser;
  const paymentId = `pay_model_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();
  const c = check.clean;
  const linkedBookingId = String(payload.bookingId || "").trim().slice(0, 128);

  await fsMod.setDoc(fsMod.doc(db, "bookingPayments", paymentId), {
    customerUid: user.uid,
    customerName: c.customerName,
    customerContact: c.customerContact,
    bookingId: linkedBookingId,
    paymentCategory: "model_advance",
    modelId: c.modelId,
    modelName: c.modelName,
    serviceType: c.serviceType,
    eventType: "Model Booking",
    shootDate: c.shootDate,
    shootTime: c.shootTime,
    eventLocation: c.eventLocation || "Star Artist Studio (Talwara Khurd)",
    eventDetails: c.eventDetails,
    totalPrice: 0,
    chargeMode: "percentage",
    chargeValue: 0,
    requiredAdvance: 0,
    paidAmount: 0,
    remainingBalance: 0,
    priceSetByAdmin: false,
    paymentStatus: "Payment Pending",
    bookingStatus: "Payment Pending",
    utrNumber: "",
    utrKey: "",
    screenshotDataUrl: "",
    verifiedAmount: 0,
    verifiedByAdminEmail: "",
    rejectionReason: "",
    refundAmount: 0,
    refundReason: "",
    refundStatus: "",
    refundReference: "",
    adminNotes: "",
    history: [
      {
        action: "Model Booking Requested",
        status: "Payment Pending",
        note: `Model: ${c.modelName} (${c.serviceType}) on ${c.shootDate} ${c.shootTime}`,
        at: nowIso
      }
    ],
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  });

  return paymentId;
}

export async function createWeddingBookingPaymentRequest(payload = {}) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) throw new Error("Please sign in first to submit a wedding/event booking.");
  const check = validateWeddingPaymentRequestPayload(payload);
  if (!check.valid) throw new Error(check.error);

  const { fsMod, db, auth } = ctx;
  const user = auth.currentUser;
  const paymentId = `pay_wed_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();
  const c = check.clean;
  const linkedBookingId = String(payload.bookingId || "").trim().slice(0, 128);
  const explicitServiceType = String(payload.serviceType || c.serviceType || c.eventType || "").trim().slice(0, 120);

  await fsMod.setDoc(fsMod.doc(db, "bookingPayments", paymentId), {
    customerUid: user.uid,
    customerName: c.customerName,
    customerContact: c.customerContact,
    bookingId: linkedBookingId,
    paymentCategory: "wedding_booking",
    modelId: "",
    modelName: "",
    serviceType: explicitServiceType,
    eventType: c.eventType,
    shootDate: c.shootDate,
    shootTime: c.shootTime,
    eventLocation: c.eventLocation,
    eventDetails: c.eventDetails,
    totalPrice: 0,
    chargeMode: "percentage",
    chargeValue: 0,
    requiredAdvance: 0,
    paidAmount: 0,
    remainingBalance: 0,
    priceSetByAdmin: false,
    paymentStatus: "Payment Pending",
    bookingStatus: "Pending Admin Pricing",
    utrNumber: "",
    utrKey: "",
    screenshotDataUrl: "",
    verifiedAmount: 0,
    verifiedByAdminEmail: "",
    rejectionReason: "",
    refundAmount: 0,
    refundReason: "",
    refundStatus: "",
    refundReference: "",
    adminNotes: "",
    history: [
      {
        action: "Wedding / Event Submitted",
        status: "Payment Pending",
        note: `${c.eventType} at ${c.eventLocation} on ${c.shootDate}`,
        at: nowIso
      }
    ],
    createdAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  });

  return paymentId;
}

/**
 * Links an already-created Book Shoot record (`bookings/{bookingId}`) to a strictly zero-trust
 * `bookingPayments/{paymentId}` record (`Payment Pending`, `priceSetByAdmin: false`, `totalPrice: 0`).
 * Never auto-verifies payments; Admin manually confirms pricing and verifies UTR submissions.
 */
export async function createLinkedShootBookingPaymentRequest({
  bookingId = "",
  categoryId = "",
  serviceType = "",
  clientName = "",
  contactNumber = "",
  preferredDate = "",
  preferredTime = "11:30 AM",
  location = "Studio (Talwara Khurd)",
  notes = ""
} = {}) {
  const cleanService = String(serviceType || "").trim();
  const resolvedCat = cleanService
    ? resolveBookingCategoryId(cleanService)
    : resolveBookingCategoryId("", categoryId);
  const catLabel = getBookingCategoryLabel(resolvedCat, "en");

  if (resolvedCat === "modeling") {
    return createModelAdvancePaymentRequest({
      bookingId,
      customerName: clientName,
      customerContact: contactNumber,
      modelId: "studio_roster_model",
      modelName: "Studio Modeling Shoot",
      serviceType: cleanService || catLabel,
      shootDate: preferredDate,
      shootTime: preferredTime,
      eventLocation: location || "Studio (Talwara Khurd)",
      eventDetails: notes
    });
  }

  return createWeddingBookingPaymentRequest({
    bookingId,
    customerName: clientName,
    customerContact: contactNumber,
    eventType: cleanService || catLabel,
    serviceType: cleanService || catLabel,
    shootDate: preferredDate,
    shootTime: preferredTime,
    eventLocation: location || "Studio (Talwara Khurd)",
    eventDetails: notes
  });
}

export async function submitCustomerPaymentUtr({ paymentId, utrNumber, screenshotDataUrl = "" } = {}) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) throw new Error("Sign in required.");
  const utrCheck = validateUtrReference(utrNumber);
  if (!utrCheck.valid) throw new Error(utrCheck.error);
  const cleanShot = String(screenshotDataUrl || "").trim();
  if (cleanShot && !isAllowedPaymentImageSrc(cleanShot)) {
    throw new Error("Payment screenshot must be a compressed JPG/PNG/WebP image under 180KB.");
  }

  const { fsMod, db, auth } = ctx;
  const uid = auth.currentUser.uid;
  const canonicalKey = utrCheck.canonicalKey || normalizeUtrKey(utrCheck.clean);

  // Fast check against this customer's own existing payment records (including legacy records without utrClaims)
  try {
    const ownQuery = fsMod.query(
      fsMod.collection(db, "bookingPayments"),
      fsMod.where("customerUid", "==", uid)
    );
    const ownSnap = await fsMod.getDocs(ownQuery);
    const hasOwnDuplicate = ownSnap.docs.some((d) => {
      const data = d.data() || {};
      const existingKey = normalizeUtrKey(data.utrKey || data.utrNumber || "");
      return existingKey.length >= 6 && existingKey === canonicalKey;
    });
    if (hasOwnDuplicate) {
      throw createDuplicateUtrError({
        utrKey: canonicalKey,
        utrNumber: utrCheck.clean
      });
    }
  } catch (preErr) {
    if (preErr?.message === DUPLICATE_UTR_ERROR_MESSAGE || preErr?.isDuplicateUtr) throw preErr;
  }

  const paymentRef = fsMod.doc(db, "bookingPayments", paymentId);
  const claimRef = fsMod.doc(db, "utrClaims", canonicalKey);

  // Atomic Firestore Transaction via checkAndClaimPaymentTransactionUtr (uses fsMod.runTransaction):
  // atomically checks & claims paymentTransactions/{canonicalKey}, claims utrClaims/{canonicalKey},
  // and updates bookingPayments/{paymentId} in a single atomic commit.
  await checkAndClaimPaymentTransactionUtr({
    db,
    fsMod: {
      doc: fsMod.doc,
      runTransaction: fsMod.runTransaction,
      serverTimestamp: fsMod.serverTimestamp
    },
    utrNumber: utrCheck.clean,
    paymentId: String(paymentId),
    customerUid: uid,
    throwOnDuplicate: true,
    beforeClaim: async (tx) => {
      const snap = await tx.get(paymentRef);
      if (!snap.exists()) throw new Error("Payment record not found.");
      const existing = snap.data() || {};
      if (existing.customerUid !== uid) {
        throw new Error("Unauthorized access to another customer's payment record.");
      }
      if (
        !existing.priceSetByAdmin ||
        Number(existing.requiredAdvance || 0) <= 0 ||
        Number(existing.remainingBalance || 0) <= 0
      ) {
        throw new Error("Admin must finalize the booking price and required advance before UTR submission.");
      }
      if (!["Payment Pending", "Payment Rejected", "Partially Paid"].includes(existing.paymentStatus)) {
        throw new Error("UTR submission is not available for the current payment status.");
      }
      if (normalizeUtrKey(existing.utrKey || existing.utrNumber || "") === canonicalKey) {
        throw createDuplicateUtrError({
          utrKey: canonicalKey,
          utrNumber: utrCheck.clean
        });
      }
      return existing;
    },
    afterClaim: async (tx, { beforeResult }) => {
      const existing = beforeResult || {};
      tx.set(claimRef, {
        utrKey: canonicalKey,
        utrDisplay: utrCheck.clean,
        paymentId: String(paymentId),
        claimedByUid: uid,
        status: "active",
        createdAt: fsMod.serverTimestamp()
      });

      tx.update(paymentRef, {
        utrNumber: utrCheck.clean,
        utrKey: canonicalKey,
        screenshotDataUrl: cleanShot || existing.screenshotDataUrl || "",
        paymentStatus: "Submitted for Verification",
        submittedAt: fsMod.serverTimestamp(),
        updatedAt: fsMod.serverTimestamp()
      });
    }
  });
  triggerSparkEmailRelay("payment_submitted", String(paymentId)).catch(() => {});
}

export async function requestCustomerPaymentRefund({ paymentId, refundReason = "" } = {}) {
  const ctx = await initFirebaseClient();
  if (!hasVerifiedMemberAuth(ctx)) throw new Error("Sign in required.");
  const cleanReason = String(refundReason || "").trim().slice(0, 500);
  if (cleanReason.length < 4) {
    throw new Error("Please enter a brief reason for your refund request.");
  }

  const { fsMod, db, auth } = ctx;
  const ref = fsMod.doc(db, "bookingPayments", paymentId);
  const snap = await fsMod.getDoc(ref);
  if (!snap.exists()) throw new Error("Payment record not found.");
  const existing = snap.data() || {};
  if (existing.customerUid !== auth.currentUser.uid) {
    throw new Error("Unauthorized access.");
  }

  await fsMod.updateDoc(ref, {
    paymentStatus: "Refund Requested",
    refundStatus: "Requested",
    refundReason: cleanReason,
    refundRequestedAt: fsMod.serverTimestamp(),
    updatedAt: fsMod.serverTimestamp()
  });
}

export async function adminFetchAllBookingPayments() {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const snap = await fsMod.getDocs(fsMod.collection(db, "bookingPayments"));
  const items = await Promise.all(
    snap.docs.map(async (d) => {
      const base = { id: d.id, ...d.data() };
      try {
        const privSnap = await fsMod.getDoc(fsMod.doc(db, "bookingPayments", d.id, "adminPrivate", "notes"));
        if (privSnap.exists()) {
          base.adminNotes = String(privSnap.data()?.note || "");
        }
      } catch {
        // Non-blocking private note lookup
      }
      return base;
    })
  );
  return items.sort(
    (a, b) => (b.updatedAt?.seconds || b.createdAt?.seconds || 0) - (a.updatedAt?.seconds || a.createdAt?.seconds || 0)
  );
}

export async function adminSubscribeAllBookingPaymentsRealtime({ onPayments, onError } = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  return fsMod.onSnapshot(
    fsMod.collection(db, "bookingPayments"),
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort(
          (a, b) =>
            (b.updatedAt?.seconds || b.createdAt?.seconds || 0) -
            (a.updatedAt?.seconds || a.createdAt?.seconds || 0)
        );
      if (typeof onPayments === "function") {
        onPayments(items);
      }
    },
    (err) => {
      if (typeof onError === "function") {
        onError(err);
      }
    }
  );
}

export async function adminSetBookingPaymentPricing({ paymentId, totalPrice, chargeMode = "percentage", chargeValue = 25 } = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const ref = fsMod.doc(db, "bookingPayments", paymentId);
  const snap = await fsMod.getDoc(ref);
  if (!snap.exists()) throw new Error("Payment record not found.");
  const existing = snap.data() || {};
  const calc = calculateAdvanceAndBalance({
    totalPrice,
    mode: chargeMode,
    value: chargeValue,
    paidAmount: existing.paidAmount || 0
  });
  if (calc.totalPrice <= 0) throw new Error("Total price must be greater than ₹0.");

  const prevHistory = Array.isArray(existing.history) ? existing.history.slice(-29) : [];
  prevHistory.push({
    action: "Admin Pricing Set",
    status: existing.paymentStatus || "Payment Pending",
    note: `Total ₹${calc.totalPrice}, Required Advance ₹${calc.requiredAdvance}, Remaining ₹${calc.remainingBalance}`,
    at: new Date().toISOString()
  });

  await fsMod.updateDoc(ref, {
    totalPrice: calc.totalPrice,
    chargeMode: calc.chargeMode,
    chargeValue: calc.chargeValue,
    requiredAdvance: calc.requiredAdvance,
    remainingBalance: calc.remainingBalance,
    priceSetByAdmin: true,
    bookingStatus: existing.bookingStatus === "Pending Admin Pricing" ? "Payment Pending" : existing.bookingStatus || "Payment Pending",
    history: prevHistory,
    updatedAt: fsMod.serverTimestamp()
  });
}

export async function adminVerifyBookingPayment({ paymentId, verifiedAmount, confirmBooking = true, adminNotes = "" } = {}) {
  const ctx = await initFirebaseClient();
  const adminUser = requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const ref = fsMod.doc(db, "bookingPayments", paymentId);
  const snap = await fsMod.getDoc(ref);
  if (!snap.exists()) throw new Error("Payment record not found.");
  const existing = snap.data() || {};

  const transition = computeVerifiedPaymentTransition(existing, { verifiedAmount, confirmBooking });
  if (!transition.valid) throw new Error(transition.error);

  const prevHistory = Array.isArray(existing.history) ? existing.history.slice(-29) : [];
  prevHistory.push({
    action: "Payment Verified by Admin",
    status: transition.paymentStatus,
    note: `Verified ₹${transition.verifiedAmount} (Paid: ₹${transition.paidAmount}, Remaining: ₹${transition.remainingBalance})${confirmBooking ? " • Booking Confirmed" : ""}`,
    at: new Date().toISOString()
  });

  const cleanAdminNotes = String(adminNotes || "").trim().slice(0, 1000);
  const adminEmail = String(adminUser.email || STUDIO_CONTACT.adminEmail).trim().toLowerCase();

  await fsMod.updateDoc(ref, {
    paidAmount: transition.paidAmount,
    verifiedAmount: transition.verifiedAmount,
    remainingBalance: transition.remainingBalance,
    paymentStatus: transition.paymentStatus,
    bookingStatus: transition.bookingStatus,
    verifiedAt: fsMod.serverTimestamp(),
    verifiedByAdminEmail: adminEmail,
    rejectionReason: "",
    adminNotes: "",
    history: prevHistory,
    updatedAt: fsMod.serverTimestamp()
  });

  if (cleanAdminNotes) {
    await fsMod.setDoc(fsMod.doc(db, "bookingPayments", paymentId, "adminPrivate", "notes"), {
      note: cleanAdminNotes,
      updatedByEmail: adminEmail,
      updatedAt: fsMod.serverTimestamp()
    });
  }
  triggerSparkEmailRelay("payment_status_changed", String(paymentId)).catch(() => {});
}

export async function adminRejectBookingPayment({ paymentId, rejectionReason = "" } = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const ref = fsMod.doc(db, "bookingPayments", paymentId);
  const snap = await fsMod.getDoc(ref);
  if (!snap.exists()) throw new Error("Payment record not found.");
  const existing = snap.data() || {};
  const cleanReason = String(rejectionReason || "UTR / bank transaction could not be verified.").trim().slice(0, 500);

  const prevHistory = Array.isArray(existing.history) ? existing.history.slice(-29) : [];
  prevHistory.push({
    action: "Payment Rejected by Admin",
    status: "Payment Rejected",
    note: cleanReason,
    at: new Date().toISOString()
  });

  await fsMod.updateDoc(ref, {
    paymentStatus: "Payment Rejected",
    rejectionReason: cleanReason,
    history: prevHistory,
    updatedAt: fsMod.serverTimestamp()
  });
  triggerSparkEmailRelay("payment_status_changed", String(paymentId)).catch(() => {});
}

export async function adminProcessBookingPaymentRefund({ paymentId, refundAmount, refundReference = "" } = {}) {
  const ctx = await initFirebaseClient();
  requireAuthorizedAdmin(ctx);
  const { fsMod, db } = ctx;
  const ref = fsMod.doc(db, "bookingPayments", paymentId);
  const snap = await fsMod.getDoc(ref);
  if (!snap.exists()) throw new Error("Payment record not found.");
  const existing = snap.data() || {};
  const cleanRefundAmt = Math.max(0, Math.round(Number(refundAmount) || 0));
  if (cleanRefundAmt <= 0) throw new Error("Enter a valid refund amount greater than ₹0.");
  const cleanRef = String(refundReference || "").trim().slice(0, 80);

  const prevHistory = Array.isArray(existing.history) ? existing.history.slice(-29) : [];
  prevHistory.push({
    action: "Refund Processed by Admin",
    status: "Refund Processed",
    note: `Refunded ₹${cleanRefundAmt}${cleanRef ? ` • Ref: ${cleanRef}` : ""}`,
    at: new Date().toISOString()
  });

  await fsMod.updateDoc(ref, {
    paymentStatus: "Refund Processed",
    refundStatus: "Processed",
    refundAmount: cleanRefundAmt,
    refundReference: cleanRef,
    refundProcessedAt: fsMod.serverTimestamp(),
    history: prevHistory,
    updatedAt: fsMod.serverTimestamp()
  });
}

// ============================================================================
// SPARK-FREE (₹0) GOOGLE APPS SCRIPT GMAIL EMAIL RELAY (ALL 7 ALERT CATEGORIES)
// ============================================================================
let sparkRelayConfigCache = { value: null, fetchedAt: 0 };

export async function fetchSparkEmailRelayConfig({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && sparkRelayConfigCache.value && now - sparkRelayConfigCache.fetchedAt < 60_000) {
    return sparkRelayConfigCache.value;
  }
  const ctx = await initFirebaseClient();
  if (!ctx.ready || !ctx.auth?.currentUser) {
    return { ...DEFAULT_SPARK_EMAIL_RELAY_CONFIG };
  }
  const { fsMod, db } = ctx;
  try {
    const snap = await fsMod.getDoc(fsMod.doc(db, "studioConfig", "emailRelay"));
    const normalized = snap.exists()
      ? normalizeSparkEmailRelayConfig(snap.data())
      : { ...DEFAULT_SPARK_EMAIL_RELAY_CONFIG };
    sparkRelayConfigCache = { value: normalized, fetchedAt: now };
    return normalized;
  } catch {
    return { ...DEFAULT_SPARK_EMAIL_RELAY_CONFIG };
  }
}

export async function adminSaveSparkEmailRelayConfig(payload = {}) {
  const ctx = await initFirebaseClient();
  const adminUser = requireAuthorizedAdmin(ctx);
  const rawUrl = String(payload.relayUrl || "").trim();
  if (!isValidAppsScriptRelayUrl(rawUrl)) {
    throw new Error("Relay URL must be a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).");
  }
  const clean = normalizeSparkEmailRelayConfig({ ...payload, relayUrl: rawUrl });
  const { fsMod, db } = ctx;
  await fsMod.setDoc(fsMod.doc(db, "studioConfig", "emailRelay"), {
    enabled: clean.enabled,
    relayUrl: clean.relayUrl,
    notifyAdminOnNew: clean.notifyAdminOnNew,
    notifyCreatorOnReg: clean.notifyCreatorOnReg,
    notifyModelStatus: clean.notifyModelStatus,
    notifyWeddingBooking: clean.notifyWeddingBooking,
    notifyProHiring: clean.notifyProHiring,
    notifyPayments: clean.notifyPayments,
    notifyCreatorBookingStatus: clean.notifyCreatorBookingStatus,
    updatedByEmail: String(adminUser.email || STUDIO_CONTACT.adminEmail).trim().toLowerCase(),
    updatedAt: fsMod.serverTimestamp()
  });
  sparkRelayConfigCache = { value: clean, fetchedAt: Date.now() };
  return clean;
}

export async function triggerSparkEmailRelay(eventType, docId = "") {
  try {
    const ctx = await initFirebaseClient();
    const user = ctx.auth?.currentUser;
    if (!ctx.ready || !user) {
      return { ok: false, sent: false, skipped: true, reason: "not_signed_in" };
    }
    const relayConfig = await fetchSparkEmailRelayConfig();
    if (!relayConfig.enabled || !relayConfig.relayUrl) {
      return { ok: false, sent: false, skipped: true, reason: "relay_not_configured" };
    }
    const idToken = await user.getIdToken(false);
    return await dispatchSparkEmailEvent({
      relayConfig,
      eventType,
      docId,
      idToken
    });
  } catch (err) {
    return { ok: false, sent: false, reason: "client_error", message: String(err?.message || err || "") };
  }
}

export async function adminSendSparkRelayTestEmail() {
  const ctx = await initFirebaseClient();
  const adminUser = requireAuthorizedAdmin(ctx);
  const relayConfig = await fetchSparkEmailRelayConfig({ forceRefresh: true });
  if (!relayConfig.enabled || !relayConfig.relayUrl) {
    throw new Error("Please enter your Google Apps Script Web App URL and enable the relay first.");
  }
  const idToken = await adminUser.getIdToken(true);
  const result = await dispatchSparkEmailEvent({
    relayConfig,
    eventType: "admin_test_email",
    docId: "admin_test",
    idToken
  });
  if (result?.ok && result?.sent) {
    await adminLogEmailAlert({
      type: "test",
      recordId: `relay_test_${Date.now()}`,
      subject: "Spark-Free Gmail Relay Test Email",
      summary: `Live test sent to ${STUDIO_CONTACT.adminEmail} (Remaining quota: ${result.remainingDailyQuota ?? "n/a"})`,
      recipientEmail: STUDIO_CONTACT.adminEmail,
      status: "sent",
      source: "apps-script-relay",
      isRead: true
    }).catch(() => {});
  }
  return result;
}






