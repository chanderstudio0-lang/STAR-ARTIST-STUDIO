import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "..");
const WEB_DIR = path.join(ROOT, "web");

const indexHtml = fs.readFileSync(path.join(WEB_DIR, "index.html"), "utf8");
const stylesCss = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");
const swJs = fs.readFileSync(path.join(WEB_DIR, "sw.js"), "utf8");
const appJs = fs.readFileSync(path.join(WEB_DIR, "js", "app.js"), "utf8");
const firebaseJs = fs.readFileSync(path.join(WEB_DIR, "js", "firebase.js"), "utf8");
const firestoreRules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf8");

function collectJsFiles(dir, prefix = "/js") {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      out.push(...collectJsFiles(path.join(dir, entry.name), `${prefix}/${entry.name}`));
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      out.push(`${prefix}/${entry.name}`);
    }
  }
  return out.sort();
}

test("1. Home Page, Navigation, Notifications & Service Worker precache integrity", () => {
  // Every data-route attribute in index.html must resolve to a valid view section or auth route
  const authRoutes = new Set(["login", "signup", "reset"]);
  const routeMatches = [...indexHtml.matchAll(/data-route="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(routeMatches.length >= 20, "index.html must expose navigation routes");
  for (const route of new Set(routeMatches)) {
    if (authRoutes.has(route)) continue;
    assert.ok(
      indexHtml.includes(`id="view-${route}"`),
      `Route "${route}" must have a matching #view-${route} section in web/index.html`
    );
  }

  // Logo, Header, About Us, Notifications, Maps link, Mobile Bottom Nav & Responsive CSS
  for (const requiredId of [
    "headerNotificationsBtn",
    "headerNotificationsBadge",
    "headerAboutUsLink",
    "authActionBtn",
    "openMapsLink",
    "view-notifications",
    "notifMarkAllReadBtn"
  ]) {
    assert.ok(indexHtml.includes(`id="${requiredId}"`), `Missing required header/home element #${requiredId}`);
  }
  assert.ok(appJs.includes('document.getElementById("openMapsLink")?.setAttribute("href"'), "openMapsLink href must be wired");
  assert.ok(stylesCss.includes("@media (min-width: 900px)") && stylesCss.includes("@media (max-width: 640px)"), "Mobile & PC media queries must exist");

  // Service worker must precache EVERY JS file in web/js/ and web/js/modules/ and be bumped to v105+
  assert.match(swJs, /const CACHE_VERSION = "star-artist-pwa-v(10[5-9]|1[1-9]\d|[2-9]\d{2,})"/, "sw.js CACHE_VERSION must be v105+");
  const allJsUrls = collectJsFiles(path.join(WEB_DIR, "js"));
  for (const jsUrl of allJsUrls) {
    assert.ok(swJs.includes(`"${jsUrl}"`), `sw.js APP_SHELL_URLS must include ${jsUrl}`);
  }
});

test("2. Model Registration 18+ form, validation, double-submit guard & Firestore schema parity", async () => {
  for (const id of [
    "modelForm",
    "modelName",
    "modelGender",
    "modelAge",
    "modelCity",
    "modelPhone",
    "modelSkills",
    "modelPortfolioPhotosInput",
    "modelPhotoConsent",
    "modelConsent",
    "myModelsList"
  ]) {
    assert.ok(indexHtml.includes(`id="${id}"`), `Missing model registration element #${id}`);
  }

  const modelPortal = await import("../js/model-portal.js");
  const validRes = modelPortal.validateModelSelfRegistration(
    {
      fullName: "Aarav Sharma",
      gender: "Male",
      age: "22",
      city: "Sirsa",
      state: "Haryana",
      heightCm: "178",
      phoneNumber: "+919812890081",
      skills: "Modeling, Acting",
      portfolioUrls: "https://instagram.com/aarav_model",
      photoConsent: true,
      consentGiven: true
    },
    { isEdit: false }
  );
  assert.equal(validRes.valid, true, "Valid 18+ model payload must pass validation");
  assert.equal(validRes.cleaned.age, 22);

  const underageRes = modelPortal.validateModelSelfRegistration(
    {
      fullName: "Minor User",
      age: "16",
      city: "Sirsa",
      phoneNumber: "9812890081",
      consentGiven: true
    },
    { isEdit: false }
  );
  assert.equal(underageRes.valid, false, "Under-18 applicant must be blocked");

  assert.ok(appJs.includes("let isSubmittingModelForm = false;"), "modelForm must guard against double-submit");
  assert.ok(firebaseJs.includes('status: "pending"') && firebaseJs.includes("consentGiven: true"), "submitModelRegistration must match isValidModel");
  assert.ok(firestoreRules.includes("data.age is int && data.age >= 18 && data.age <= 100"), "Firestore rules must enforce 18+ age");
});

test("3. Photo Gallery, Catalog & Admin Gallery management sync + error handling", () => {
  for (const id of [
    "view-catalog",
    "catalogGrid",
    "catalogSearchInput",
    "view-gallery",
    "galleryGrid",
    "galleryUploadForm",
    "galleryImageFile",
    "galleryTitle",
    "submitGalleryBtn",
    "lightboxModal"
  ]) {
    assert.ok(indexHtml.includes(`id="${id}"`), `Missing gallery/catalog element #${id}`);
  }

  // Admin gallery Approve/Reject/Delete must use closest(), try/catch, and call both loadAdminConsole & refreshCloudData
  const galApproveBlock = appJs.slice(appJs.indexOf('closest("[data-adm-gal-id]")'), appJs.indexOf('closest("[data-adm-gal-del]")'));
  assert.ok(galApproveBlock.includes("adminUpdateGalleryStatus"), "Admin gallery update handler must call adminUpdateGalleryStatus");
  assert.ok(galApproveBlock.includes("try {") && galApproveBlock.includes("catch (galErr)"), "Admin gallery update must handle errors");
  assert.ok(galApproveBlock.includes("await loadAdminConsole()") && galApproveBlock.includes("await refreshCloudData()"), "Admin gallery update must refresh both Admin and public Gallery");

  const galDelStart = appJs.indexOf('closest("[data-adm-gal-del]")');
  const galDelBlock = appJs.slice(galDelStart, galDelStart + 600);
  assert.ok(galDelBlock.includes("adminDeleteGalleryItem"), "Admin gallery delete handler must call adminDeleteGalleryItem");
  assert.ok(galDelBlock.includes("try {") && galDelBlock.includes("catch (galDelErr)"), "Admin gallery delete must handle errors");
  assert.ok(galDelBlock.includes("await loadAdminConsole()") && galDelBlock.includes("await refreshCloudData()"), "Admin gallery delete must refresh both Admin and public Gallery");
});

test("4. Shoot Booking System form, slot conflict check, double-submit guard & Admin management", () => {
  for (const id of [
    "bookingForm",
    "bookingName",
    "bookingPhone",
    "bookingService",
    "bookingDate",
    "bookingTime",
    "bookingLocation",
    "bookingNotes",
    "bookingSlotCalendar",
    "myBookingsList"
  ]) {
    assert.ok(indexHtml.includes(`id="${id}"`), `Missing booking element #${id}`);
  }

  assert.ok(appJs.includes("let isSubmittingBooking = false;"), "bookingForm must guard against double-submit");
  assert.ok(appJs.includes("hasCategorySlotConflict"), "bookingForm must check category slot conflict");
  assert.ok(firebaseJs.includes("runTransaction(db"), "createShootBooking must atomically lock bookings + bookedSlots");

  const admBkStart = appJs.indexOf('const admBkStatusBtn = e.target.closest("[data-adm-bk-id]")');
  assert.ok(admBkStart > -1, "Admin booking handlers must use closest()");
  const admBkBlock = appJs.slice(admBkStart, admBkStart + 1100);
  assert.ok(admBkBlock.includes("adminUpdateBookingStatus") && admBkBlock.includes("adminDeleteBooking"));
  assert.ok(admBkBlock.includes("catch (bkErr)") && admBkBlock.includes("catch (delErr)"), "Admin booking update & delete must handle errors");
  assert.ok(admBkBlock.includes("await refreshCloudData()"), "Admin booking actions must refresh member/slot view");
});

test("5. Admin Dashboard keeps Verified Studio Admin box removed & preserves stats and safe gating", async () => {
  assert.ok(!indexHtml.includes('id="adminVerifiedBar"'), "Removed Verified Studio Admin box must stay removed");
  assert.ok(!indexHtml.includes('id="adminVerifiedEmailBadge"'), "Removed Admin Email badge must stay removed");
  assert.ok(!indexHtml.includes('id="adminSignOutBtn"'), "Removed inner Admin Sign Out button must stay removed");
  assert.ok(!stylesCss.includes(".admin-verified-bar"), "Removed .admin-verified-bar CSS must stay removed");

  for (const id of [
    "view-admin",
    "adminLockedPanel",
    "adminConsoleContent",
    "adminStatsGrid",
    "adminMonthlyAnalyticsCard",
    "adminTabBody"
  ]) {
    assert.ok(indexHtml.includes(`id="${id}"`), `Admin dashboard element #${id} must remain intact`);
  }
  assert.ok(appJs.includes("Total Bookings") && appJs.includes("18+ Models"), "Total Bookings & 18+ Models stats must remain intact");

  // syncAdminUiVisibility must work without throwing when #adminVerifiedEmailBadge is absent from DOM
  const adminGuard = await import("../js/admin-guard.js");
  const makeEl = () => ({
    hidden: true,
    innerHTML: "",
    textContent: "",
    classList: { toggle() {} },
    setAttribute() {}
  });
  const elements = {
    desktopAdminNavBtn: makeEl(),
    openAdminConsoleQuickBtn: makeEl(),
    mobileAdminNavBtn: makeEl(),
    "view-admin": makeEl(),
    adminLockedPanel: makeEl(),
    adminConsoleContent: makeEl()
  };
  const fakeDoc = { getElementById: (id) => elements[id] || null };
  assert.doesNotThrow(() => {
    adminGuard.syncAdminUiVisibility(fakeDoc, { isAdmin: true, adminEmail: "chanderstudio0@gmail.com" });
    adminGuard.syncAdminUiVisibility(fakeDoc, { isAdmin: false, adminEmail: "" });
  });
});

test("6. UPI Payment & QR Settings preserve 9812890081@ybl and hydrate/reset QR state across re-login", async () => {
  const paymentMod = await import("../js/payment-system.js");
  assert.equal(paymentMod.OFFICIAL_STUDIO_UPI_ID, "9812890081@ybl", "Official UPI ID must remain untouched");
  assert.equal(paymentMod.DEFAULT_PAYMENT_CONFIG.upiId, "9812890081@ybl");
  assert.ok(indexHtml.includes("9812890081@ybl"), "index.html must preserve official Studio UPI ID");
  assert.ok(
    firestoreRules.includes("function isValidPaymentSettingsConfig(data, configId)") &&
      firestoreRules.includes("isValidPaymentImageDataUrl(data.qrImageDataUrl)"),
    "Firestore rules must validate paymentSettings QR image and UPI format"
  );

  // Re-login hydration & sign-out reset in app.js
  assert.ok(
    appJs.includes('state.adminQrUploadState = {\n        status: hasSavedQr ? "saved" : "idle"'),
    "loadAdminConsole must hydrate adminQrUploadState from Firestore paymentConfig.qrImageDataUrl on re-login"
  );
  assert.ok(
    appJs.includes('state.adminQrUploadState = { status: "idle", previewDataUrl: "", fileName: "", error: "", approxKb: 0 };'),
    "clearProtectedStudioViews must reset adminQrUploadState on sign-out"
  );

  // Saved QR renders visibly in Admin Payment Settings form after re-login
  const sampleDataUrl = "data:image/png;base64," + "A".repeat(120);
  const html = paymentMod.renderAdminPaymentDashboardHtml({
    paymentConfig: {
      ...paymentMod.DEFAULT_PAYMENT_CONFIG,
      qrImageDataUrl: sampleDataUrl,
      qrVerified: true,
      enabled: true
    },
    payments: [],
    lang: "en",
    qrUploadState: { status: "saved", previewDataUrl: "", fileName: "", error: "", approxKb: 1 }
  });
  assert.ok(html.includes(sampleDataUrl), "Saved Firestore QR image must be visible in Admin UPI settings preview");
  assert.ok(html.includes("(~1 KB)"), "Hydrated approxKb badge must render on Admin re-login");
  assert.ok(html.includes("9812890081@ybl"), "Official Studio UPI ID must be displayed in Admin UPI settings");
});

test("7. Firebase Auth, Firestore Security Rules & Spark Free Plan configuration remain intact", () => {
  const fbConfig = JSON.parse(fs.readFileSync(path.join(WEB_DIR, "firebase-config.json"), "utf8"));
  assert.equal(fbConfig.projectId, "gen-lang-client-0548683163");
  assert.equal(fbConfig.databaseId, "ai-studio-android-stararti-4ffde0d6-02fd-4194-8e31-3359a6b9588b");

  assert.ok(firestoreRules.includes("request.auth.token.firebase.sign_in_provider != 'anonymous'"), "Anonymous auth must stay blocked");
  assert.ok(firestoreRules.includes("request.auth.token.email.lower() == 'chanderstudio0@gmail.com'"), "Admin rule must stay locked to verified Studio Admin email");
  assert.ok(
    firestoreRules.includes("allow create, update: if isAdmin() && isValidPaymentSettingsConfig(incoming(), configId);"),
    "paymentConfig writes must stay strictly Admin-only"
  );
});

test("8. Admin Dashboard mobile responsive cards, metric buttons, and tab rail are enforced without re-adding Verified Admin box", () => {
  const stylesCss = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");
  assert.ok(!indexHtml.includes("adminVerifiedBar"), "Removed Verified Studio Admin box must stay absent");
  assert.ok(!stylesCss.includes(".admin-verified-bar"), "Removed Verified Studio Admin CSS must stay absent");
  assert.ok(stylesCss.includes("#adminStatsGrid > .studio-card:last-child:nth-child(odd)"), "Odd Admin stat card must span full width cleanly on mobile");
  assert.ok(stylesCss.includes("#view-admin .model-growth-controls") && stylesCss.includes("flex-wrap: wrap;"), "Admin analytics metric controls must wrap on mobile");
  assert.ok(stylesCss.includes("#view-admin .filter-bar") && stylesCss.includes("overflow-x: auto;"), "Admin 16-tab filter bar must scroll cleanly on mobile");
  assert.ok(stylesCss.includes("#view-admin .booking-tracker-actions button") && stylesCss.includes("min-height: 44px;"), "Admin tracker buttons must meet mobile tap height");
});

test("9. Firebase Hosting config merges recaptchaSiteKey for App Check and booking categoryId resolves from selected service", async () => {
  const fbMod = await import(pathToFileURL(path.join(WEB_DIR, "js/firebase.js")).href);
  const fakeFetch = async (url) => {
    if (url === "/__/firebase/init.json") {
      return {
        ok: true,
        headers: new Map([["content-type", "application/json"]]),
        json: async () => ({
          apiKey: "AIzaSyTestKey123",
          appId: "1:634443186065:web:1fed1386efeed679c12430",
          projectId: "gen-lang-client-0548683163",
          authDomain: "gen-lang-client-0548683163.firebaseapp.com"
        })
      };
    }
    if (url === "/firebase-config.json") {
      return {
        ok: true,
        headers: new Map([["content-type", "application/json"]]),
        json: async () => ({
          apiKey: "AIzaSyTestKey123",
          appId: "1:634443186065:web:1fed1386efeed679c12430",
          projectId: "gen-lang-client-0548683163",
          databaseId: "ai-studio-android-stararti-4ffde0d6-02fd-4194-8e31-3359a6b9588b",
          recaptchaSiteKey: "6LdcuxIuAAAAAFFkythFhXqxayQbDfaQ3_ycSiST"
        })
      };
    }
    return { ok: false };
  };

  const resolved = await fbMod.resolveFirebaseWebConfig({
    fetchImpl: fakeFetch,
    hostname: "gen-lang-client-0548683163.web.app"
  });
  assert.equal(resolved.configSource, "firebase-hosting");
  assert.equal(resolved.recaptchaSiteKey, "6LdcuxIuAAAAAFFkythFhXqxayQbDfaQ3_ycSiST");
  assert.equal(resolved.databaseId, "ai-studio-android-stararti-4ffde0d6-02fd-4194-8e31-3359a6b9588b");

  // Service-first categoryId resolution must prevent stale wedding tab state from misclassifying other services
  assert.ok(
    appJs.includes("const selectedCategoryId = selectedServiceType\n      ? resolveBookingCategoryId(selectedServiceType)"),
    "bookingForm submit must derive categoryId from selectedServiceType first"
  );
  assert.ok(
    firebaseJs.includes("const categoryId = cleanService\n    ? resolveBookingCategoryId(cleanService)"),
    "createShootBooking must derive categoryId from cleanService first"
  );
});

test("10. Book Shoot connects cleanly to Official UPI Payment Flow (9812890081@ybl) without auto-verifying payments", async () => {
  const paymentMod = await import(pathToFileURL(path.join(WEB_DIR, "js/payment-system.js")).href);

  const wedElig = paymentMod.resolveShootBookingPaymentEligibility("wedding", "Premium Wedding Package");
  assert.equal(wedElig.autoCreateRequest, true);
  assert.equal(wedElig.paymentCategory, "wedding_booking");

  const modelElig = paymentMod.resolveShootBookingPaymentEligibility("modeling", "Modeling (Portfolio & Comp-Card Shoot) - Pro");
  assert.equal(modelElig.autoCreateRequest, true);
  assert.equal(modelElig.paymentCategory, "model_advance");

  const djElig = paymentMod.resolveShootBookingPaymentEligibility("entertainment_dj", "Entertainment: DJ Booking");
  assert.equal(djElig.eligible, true);
  assert.equal(djElig.autoCreateRequest, false);

  const sampleQr = "data:image/png;base64," + "A".repeat(140);
  const handoffHtml = paymentMod.renderBookingPaymentHandoffHtml({
    booking: {
      id: "bk_test_pay_1",
      userId: "cust_1",
      serviceType: "Premium Wedding Package",
      preferredDate: "2026-08-20",
      preferredTime: "11:30 AM"
    },
    payment: {
      id: "pay_wed_1",
      bookingId: "bk_test_pay_1",
      paymentStatus: "Payment Pending",
      bookingStatus: "Pending Admin Pricing",
      priceSetByAdmin: false,
      totalPrice: 0,
      requiredAdvance: 0,
      remainingBalance: 0
    },
    paymentConfig: {
      ...paymentMod.DEFAULT_PAYMENT_CONFIG,
      enabled: true,
      qrVerified: true,
      qrImageDataUrl: sampleQr
    },
    lang: "en"
  });

  assert.ok(handoffHtml.includes("9812890081@ybl"), "Booking handoff must display official Studio UPI ID");
  assert.ok(handoffHtml.includes(sampleQr), "Booking handoff must display Admin-verified official UPI QR");
  assert.ok(handoffHtml.includes("Payment Pending"), "Initial linked payment status must remain Payment Pending");
  assert.ok(!handoffHtml.includes("Payment Verified"), "Unverified booking must NEVER be marked Payment Verified");
  assert.ok(indexHtml.includes('id="bookingPaymentHandoff"'), "index.html must mount bookingPaymentHandoff container");
  assert.ok(firebaseJs.includes("export async function createLinkedShootBookingPaymentRequest"), "firebase.js must export createLinkedShootBookingPaymentRequest");
});

test("11. Content Creator Dashboard 5 tab buttons use readable Black & Gold theme contrast and mobile responsive styling", () => {
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");
  for (const btnId of [
    "creatorTabBtnProfile",
    "creatorTabBtnModels",
    "creatorTabBtnBooking",
    "creatorTabBtnRequests",
    "creatorTabBtnContact"
  ]) {
    assert.ok(indexHtml.includes(`id="${btnId}"`), `Creator dashboard tab button ${btnId} must remain intact`);
  }
  assert.ok(stylesCssText.includes(".creator-tabs-bar"), "styles.css must style .creator-tabs-bar container");
  assert.ok(stylesCssText.includes(".creator-tab-btn {"), "styles.css must style .creator-tab-btn buttons");
  assert.ok(stylesCssText.includes("background: #141414;") && stylesCssText.includes("color: #f6e79d;"), "Creator tab buttons must use dark Black & Gold high-contrast styling instead of browser-default white");
  assert.ok(stylesCssText.includes(".creator-tab-btn:hover"), "Creator tab buttons must define hover state");
  assert.ok(stylesCssText.includes(".creator-tab-btn.active"), "Creator tab buttons must define active state");
  assert.ok(stylesCssText.includes(".creator-tabs-bar > .creator-tab-btn:last-child:nth-child(odd)"), "5th Creator tab button must span cleanly on 2-column mobile layout");
});

test("12. Payment transaction history and payment lists include one-tap UTR copy buttons with copied feedback", async () => {
  const paymentMod = await import("../js/payment-system.js");
  const samplePayment = {
    id: "pay_utr_copy_1",
    customerUid: "uid_copy_1",
    customerName: "Aarav Mehta",
    paymentCategory: "wedding_booking",
    serviceType: "Wedding Photography",
    eventType: "Wedding Photography",
    shootDate: "2026-12-28",
    totalPrice: 20000,
    requiredAdvance: 5000,
    paidAmount: 5000,
    remainingBalance: 15000,
    priceSetByAdmin: true,
    paymentStatus: "Payment Verified",
    bookingStatus: "Confirmed",
    utrNumber: "412345678901",
    utrKey: "412345678901"
  };

  const historyHtml = paymentMod.renderCustomerPaymentHistoryHtml({
    payments: [samplePayment],
    currentUserUid: "uid_copy_1",
    lang: "en"
  });
  const portalPaymentsHtml = paymentMod.renderCustomerPaymentsPortalHtml({
    payments: [samplePayment],
    currentUserUid: "uid_copy_1",
    recentUtrSuccess: { paymentId: "pay_utr_copy_1", utrNumber: "412345678901" },
    lang: "en"
  });
  const adminPaymentsHtml = paymentMod.renderAdminPaymentDashboardHtml({
    payments: [samplePayment, { ...samplePayment, id: "pay_utr_copy_2" }],
    lang: "en"
  });
  const payNowReceiptHtml = paymentMod.renderPortalPayNowModalBodyHtml({
    payments: [samplePayment],
    currentUserUid: "uid_copy_1",
    successReceipt: {
      bookingTitle: "Wedding Photography",
      utrNumber: "412345678901",
      payableAmount: 5000,
      paymentStatus: "Submitted for Verification"
    },
    lang: "en"
  });

  assert.ok(historyHtml.includes('data-copy-history-utr="412345678901"'), "Payment history list must include one-tap UTR copy button");
  assert.ok(portalPaymentsHtml.includes('data-copy-history-utr="412345678901"'), "Customer payments list and confirmation banner must include one-tap UTR copy button");
  assert.ok(portalPaymentsHtml.includes("utr-saved-confirm-code-wrap"), "UTR saved confirmation banner must include inline copy button wrapper");
  assert.ok(adminPaymentsHtml.includes('data-copy-history-utr="412345678901"'), "Admin payments list and duplicate alert must include one-tap UTR copy button");
  assert.ok(payNowReceiptHtml.includes('data-copy-history-utr="412345678901"'), "Pay Now success receipt must include one-tap UTR copy button");
  assert.ok(appJs.includes('copyHistoryUtrBtn.classList.add("is-copied")'), "app.js must provide visual Copied feedback on one-tap UTR copy");
  assert.ok(appJs.includes("copyHistoryUtrBtn._copyResetTimer"), "app.js must guard rapid double-taps on one-tap UTR copy button");
});

test("13. Portal QR Scanner modal includes 3-step visual positioning tutorial overlay with EN/HI i18n and interactive controls", () => {
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");
  const i18nJsText = fs.readFileSync(path.join(WEB_DIR, "js/i18n.js"), "utf8");

  assert.ok(indexHtml.includes('id="portalQrTutorialToggleBtn"'), "Scanner header must include Guide trigger button");
  assert.ok(indexHtml.includes('id="portalQrTutorialOverlay"'), "Scanner modal must include visual tutorial overlay");
  assert.ok(indexHtml.includes('id="portalQrTutorialStep0"'), "Tutorial must include Step 1 (Frame positioning)");
  assert.ok(indexHtml.includes('id="portalQrTutorialStep1"'), "Tutorial must include Step 2 (15-25 cm distance & Auto-Zoom)");
  assert.ok(indexHtml.includes('id="portalQrTutorialStep2"'), "Tutorial must include Step 3 (Glare & instant auto-detection)");
  assert.ok(indexHtml.includes('id="portalQrTutorialPrevBtn"') && indexHtml.includes('id="portalQrTutorialNextBtn"') && indexHtml.includes('id="portalQrTutorialSkipBtn"'), "Tutorial must provide Back, Next/Start Scanning, and Skip buttons");
  assert.ok(i18nJsText.includes("portalScanQrTutorialTitle:") && i18nJsText.includes("स्टूडियो QR कोड सही कैसे रखें"), "i18n.js must provide EN and HI strings for the QR tutorial");
  assert.ok(appJs.includes("function openPortalQrTutorialOverlay") && appJs.includes("function setPortalQrTutorialStep") && appJs.includes("function closePortalQrTutorialOverlay"), "app.js must wire tutorial step navigation and persistence");
  assert.ok(stylesCssText.includes("#portalQrScannerModal .portal-qr-tutorial-overlay") && stylesCssText.includes("@keyframes portalQrTutScanSweep"), "styles.css must style and animate the visual QR tutorial overlay");
});

test("14. Floating quick actions menu enables instant jumps between Booking, Portal, and Casting from any view", () => {
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");
  const i18nJsText = fs.readFileSync(path.join(WEB_DIR, "js/i18n.js"), "utf8");

  assert.ok(indexHtml.includes('id="floatingQuickActionsMenu"'), "index.html must mount #floatingQuickActionsMenu");
  assert.ok(indexHtml.includes('id="quickActionsFabBtn"'), "Floating menu must include accessible FAB trigger");
  assert.ok(indexHtml.includes('id="quickActionBookingBtn"') && indexHtml.includes('data-route="booking"'), "Floating menu must include Booking jump action");
  assert.ok(indexHtml.includes('id="quickActionPortalBtn"') && indexHtml.includes('data-route="portal"'), "Floating menu must include Portal jump action");
  assert.ok(indexHtml.includes('id="quickActionCastingBtn"') && indexHtml.includes('data-route="models"'), "Floating menu must include Casting jump action");
  assert.ok(indexHtml.includes('id="quickActionGalleryBtn"') && indexHtml.includes('data-route="gallery"'), "Floating menu must include Gallery jump action");
  assert.ok(
    i18nJsText.includes("quickActionsBookingLabel:") &&
      i18nJsText.includes("quickActionsGalleryLabel:") &&
      i18nJsText.includes("कास्टिंग 18+") &&
      i18nJsText.includes("गैलरी"),
    "i18n.js must provide EN and HI labels for Booking, Portal, Casting, and Gallery"
  );
  assert.ok(
    appJs.includes("function setFloatingQuickActionsOpen") &&
      appJs.includes("function toggleFloatingQuickActionsMenu") &&
      appJs.includes("function closeFloatingQuickActionsMenu"),
    "app.js must wire quick actions open, toggle, and close behavior"
  );
  assert.ok(stylesCssText.includes("body.auth-gate-active .floating-quick-actions"), "Floating quick actions menu must remain hidden on the auth gate");
  assert.ok(stylesCssText.includes(".floating-quick-actions.is-open .quick-actions-list") && stylesCssText.includes('[data-theme="light"] .quick-action-pill'), "styles.css must style dark, light, and expanded states");
});

test("15. Professional directory search bar filters profiles across name, city, skills, gear, and multi-token queries with clear button", async () => {
  const proMod = await import("../js/pro-network.js");
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");
  const samplePros = [
    {
      id: "pro_1",
      fullName: "Aarav Verma",
      category: "Photographer",
      city: "Sirsa",
      state: "Haryana",
      skills: "Candid Wedding, Portrait",
      equipmentDetails: "Sony A7 IV, 85mm f/1.4",
      workingLocations: "Sirsa, Hisar",
      shortIntro: "Luxury bridal storyteller",
      availabilityStatus: "Available",
      yearsExperience: 6
    },
    {
      id: "pro_2",
      fullName: "Kabir Gill",
      category: "Drone Operator",
      city: "Chandigarh",
      state: "Punjab",
      skills: "Aerial 4K, FPV",
      equipmentDetails: "DJI Mavic 3 Pro Cine",
      workingLocations: "Chandigarh, Mohali",
      shortIntro: "Licensed DGCA drone pilot",
      availabilityStatus: "Limited Availability",
      yearsExperience: 4
    }
  ];

  const byGear = proMod.renderApprovedProfessionalsDirectoryHtml({
    professionals: samplePros,
    searchQuery: "mavic"
  });
  assert.ok(byGear.includes("Kabir Gill") && !byGear.includes("Aarav Verma"), "Search must match equipmentDetails (gear)");
  assert.ok(byGear.includes("Showing <strong>1</strong> of <strong>2</strong> profiles"), "Filtered directory must show live result count");
  assert.ok(byGear.includes('data-pro-dir-clear="true"'), "Filtered directory must render reset button");

  const multiToken = proMod.renderApprovedProfessionalsDirectoryHtml({
    professionals: samplePros,
    searchQuery: "sirsa sony"
  });
  assert.ok(multiToken.includes("Aarav Verma") && !multiToken.includes("Kabir Gill"), "Multi-token search must match across city and gear");

  const emptyWithClear = proMod.renderApprovedProfessionalsDirectoryHtml({
    professionals: samplePros,
    searchQuery: "nonexistent_term_xyz"
  });
  assert.ok(emptyWithClear.includes('data-pro-dir-clear="true"'), "Empty search result must provide one-tap clear search & filters button");

  assert.ok(indexHtml.includes('id="proDirSearchInput"') && indexHtml.includes('id="proDirSearchClearBtn"'), "index.html must include search input and clear button");
  assert.ok(appJs.includes('getElementById("proDirSearchClearBtn")') && appJs.includes('data-pro-dir-clear'), "app.js must wire clear button and directory reset handler");
  assert.ok(stylesCssText.includes(".pro-dir-search-wrap") && stylesCssText.includes(".pro-dir-results-meta"), "styles.css must style the search bar wrapper and result counter");
});

test("16. #catalogGrid includes real-time search bar with clear button, live result counter, multi-token filtering, and professional profile matching", async () => {
  const shareMod = await import("../js/gallery-share.js");
  const dataMod = await import("../js/data.js");
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");

  assert.ok(indexHtml.includes('class="catalog-search-bar"') && indexHtml.includes('id="catalogSearchInput"') && indexHtml.includes('id="catalogSearchClearBtn"'), "index.html must wrap #catalogSearchInput with icon and clear button");
  assert.ok(indexHtml.includes('id="catalogResultsBar"') && indexHtml.includes('id="catalogResetFiltersBtn"'), "index.html must render live results bar directly above #catalogGrid");
  assert.ok(appJs.includes("function filterCatalogMatchingProfessionals") && appJs.includes("function renderCatalogMatchingProfessionalsHtml"), "app.js must filter and surface matching verified professional profiles inside #catalogGrid");
  assert.ok(appJs.includes('getElementById("catalogSearchClearBtn")') && appJs.includes('getElementById("catalogResetFiltersBtn")') && appJs.includes('data-catalog-open-pro'), "app.js must wire real-time clear, reset, and professional profile jump handlers");
  assert.ok(stylesCssText.includes(".catalog-search-bar") && stylesCssText.includes(".catalog-results-meta") && stylesCssText.includes(".catalog-pro-match-card"), "styles.css must style the catalog search bar, results meta bar, and professional match cards");

  const multiCounts = shareMod.countCatalogByCategory(dataMod.STUDIO_SERVICES, "wedding 4k");
  assert.ok(multiCounts.all >= 1, "Multi-token catalog search must match packages across title, summary, and tiers");
});

test("17. #catalogGrid profile cards include smooth hover zoom, shadow lift, light-theme shadow, and reduced-motion support", () => {
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");
  assert.ok(
    stylesCssText.includes("#catalogGrid > .studio-card:not(.catalog-empty-card):hover") &&
      stylesCssText.includes("transform: translateY(-8px) scale(1.028);") &&
      stylesCssText.includes("transform: scale(1.08);"),
    "styles.css must apply smooth hover lift/zoom and cover image zoom to #catalogGrid cards"
  );
  assert.ok(
    stylesCssText.includes('[data-theme="light"] #catalogGrid > .studio-card:not(.catalog-empty-card):hover'),
    "styles.css must provide light-theme shadow lift styling for #catalogGrid cards"
  );
  assert.ok(
    stylesCssText.includes("@media (prefers-reduced-motion: reduce)"),
    "styles.css must respect prefers-reduced-motion for #catalogGrid card animations"
  );
});

test("18. .floating-quick-actions menu includes staggered spring entrance, scale-up animations, FAB pop, and reduced-motion rules", () => {
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");
  assert.ok(
    stylesCssText.includes("@keyframes quickActionPillSpringIn") &&
      stylesCssText.includes("@keyframes quickActionsFabSpringPop") &&
      stylesCssText.includes("@keyframes quickActionsIconSpinIn"),
    "styles.css must define spring entrance and FAB pop keyframes for .floating-quick-actions"
  );
  assert.ok(
    stylesCssText.includes("cubic-bezier(0.34, 1.56, 0.64, 1)") &&
      stylesCssText.includes(".floating-quick-actions.is-open .quick-action-pill:nth-last-child(4)"),
    "styles.css must apply spring easing and bottom-to-top staggered delays across all 4 quick action pills"
  );
});

test("19. .floating-quick-actions pulses menu icon and badge when unread notifications arrive and clears when read", async () => {
  const indexHtml = fs.readFileSync(path.join(WEB_DIR, "index.html"), "utf8");
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");
  const { syncHeaderNotificationBadge } = await import(
    pathToFileURL(path.join(WEB_DIR, "js/notifications.js")).href
  );

  assert.ok(
    indexHtml.includes('id="quickActionsUnreadDot"') &&
      indexHtml.includes('class="quick-actions-unread-dot hidden"'),
    "index.html must include #quickActionsUnreadDot inside #quickActionsFabBtn"
  );
  assert.ok(
    stylesCssText.includes("@keyframes quickActionsUnreadHaloPulse") &&
      stylesCssText.includes("@keyframes quickActionsIconUnreadPulse") &&
      stylesCssText.includes("@keyframes quickActionsUnreadDotPulse") &&
      stylesCssText.includes(".floating-quick-actions.has-unread-notifications:not(.is-open) .quick-actions-fab-icon.is-open-icon") &&
      stylesCssText.includes('[data-theme="light"] .floating-quick-actions.has-unread-notifications:not(.is-open) .quick-actions-fab::after'),
    "styles.css must define unread halo/icon/dot pulse keyframes, active unread rules, and light theme overrides"
  );

  const makeMockEl = () => {
    const classes = new Set();
    const attrs = new Map();
    return {
      textContent: "",
      hidden: false,
      classList: {
        toggle(cls, force) {
          if (force) classes.add(cls);
          else classes.delete(cls);
        },
        contains(cls) {
          return classes.has(cls);
        }
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        return attrs.get(k) ?? null;
      },
      removeAttribute(k) {
        attrs.delete(k);
      }
    };
  };

  const els = {
    headerNotificationsBtn: makeMockEl(),
    headerNotificationsBadge: makeMockEl(),
    floatingQuickActionsMenu: makeMockEl(),
    quickActionsFabBtn: makeMockEl(),
    quickActionsUnreadDot: makeMockEl()
  };
  const mockDoc = { getElementById: (id) => els[id] || null };

  // Unread notifications arrive
  syncHeaderNotificationBadge(mockDoc, {
    notifications: [
      { id: "n1", isRead: false },
      { id: "n2", isRead: false },
      { id: "n3", isRead: true }
    ],
    isAuthenticated: true,
    activeRoute: "home"
  });
  assert.equal(els.floatingQuickActionsMenu.classList.contains("has-unread-notifications"), true);
  assert.equal(els.floatingQuickActionsMenu.getAttribute("data-unread-count"), "2");
  assert.equal(els.floatingQuickActionsMenu.getAttribute("data-unread-arrived"), "true");
  assert.equal(els.quickActionsFabBtn.classList.contains("has-unread-notifications"), true);
  assert.equal(els.quickActionsUnreadDot.classList.contains("hidden"), false);
  assert.equal(els.quickActionsUnreadDot.textContent, "2");

  // All notifications marked read
  syncHeaderNotificationBadge(mockDoc, {
    notifications: [
      { id: "n1", isRead: true },
      { id: "n2", isRead: true }
    ],
    isAuthenticated: true,
    activeRoute: "notifications"
  });
  assert.equal(els.floatingQuickActionsMenu.classList.contains("has-unread-notifications"), false);
  assert.equal(els.floatingQuickActionsMenu.getAttribute("data-unread-count"), "0");
  assert.equal(els.floatingQuickActionsMenu.getAttribute("data-unread-arrived"), null);
  assert.equal(els.quickActionsFabBtn.classList.contains("has-unread-notifications"), false);
  assert.equal(els.quickActionsUnreadDot.classList.contains("hidden"), true);
  assert.equal(els.quickActionsUnreadDot.textContent, "");
});

test("20. .floating-quick-actions items trigger click highlight flash and smooth scroll-to-highlight on target destination", () => {
  const appJsText = fs.readFileSync(path.join(WEB_DIR, "js/app.js"), "utf8");
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");

  assert.ok(
    appJsText.includes("function triggerQuickActionScrollHighlight(route)") &&
      appJsText.includes('routeBtn.classList.add("is-selected-flash")') &&
      appJsText.includes("sectionEl.scrollIntoView({ behavior: scrollBehavior, block: \"start\" })") &&
      appJsText.includes('highlightTarget.classList.add("quick-jump-scroll-highlight")'),
    "app.js must flash clicked quick-action pill, smoothly scroll to destination view, and apply .quick-jump-scroll-highlight"
  );
  assert.ok(
    stylesCssText.includes("@keyframes quickActionPillSelectFlash") &&
      stylesCssText.includes(".quick-action-pill.is-selected-flash") &&
      stylesCssText.includes("@keyframes quickJumpSectionHighlight") &&
      stylesCssText.includes(".quick-jump-scroll-highlight") &&
      stylesCssText.includes('[data-theme="light"] .quick-jump-scroll-highlight'),
    "styles.css must define click flash, scroll-to-highlight keyframes, light theme overrides, and reduced-motion rules"
  );
});

test("21. .floating-quick-actions FAB performs smooth icon cross-rotation and bidirectional toggle scale pulse", () => {
  const indexHtml = fs.readFileSync(path.join(WEB_DIR, "index.html"), "utf8");
  const appJsText = fs.readFileSync(path.join(WEB_DIR, "js/app.js"), "utf8");
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");

  assert.ok(
    indexHtml.includes('class="quick-actions-fab-icon-stack"'),
    "index.html must wrap FAB open/close icons in .quick-actions-fab-icon-stack for smooth cross-rotation"
  );
  assert.ok(
    appJsText.includes('fabBtn.classList.add("is-toggling-pulse")') &&
      appJsText.includes('fabBtn.classList.remove("is-toggling-pulse")'),
    "app.js must trigger .is-toggling-pulse on #quickActionsFabBtn whenever toggled open or closed"
  );
  assert.ok(
    stylesCssText.includes("@keyframes quickActionsFabTogglePulse") &&
      stylesCssText.includes("@keyframes quickActionsFabToggleRing") &&
      stylesCssText.includes(".quick-actions-fab.is-toggling-pulse") &&
      stylesCssText.includes(".quick-actions-fab.is-toggling-pulse::after") &&
      stylesCssText.includes(".floating-quick-actions.is-open .quick-actions-fab-icon-stack") &&
      !stylesCssText.includes(".floating-quick-actions.is-open .quick-actions-fab:not(.is-toggling-pulse)") &&
      stylesCssText.includes("transform: rotate(135deg) scale(0.5);") &&
      stylesCssText.includes("transform: rotate(-135deg) scale(0.5);"),
    "styles.css must define bidirectional toggle scale pulse, synchronized halo ring, smooth icon-stack rotation without double-bounce conflicts, and 135deg icon cross-rotation transitions"
  );
});

test("22. .floating-quick-actions menu items include staggered slide-in animation and hover scale effect", () => {
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");

  assert.ok(
    stylesCssText.includes("@keyframes quickActionPillSlideIn") &&
      stylesCssText.includes("animation: quickActionPillSlideIn 0.44s cubic-bezier(0.34, 1.56, 0.64, 1) backwards;") &&
      stylesCssText.includes("animation-delay: 0.03s;") &&
      stylesCssText.includes("animation-delay: 0.21s;"),
    "styles.css must define staggered bottom-to-top slide-in keyframes and delays for quick action pills"
  );
  assert.ok(
    stylesCssText.includes("transform: translate3d(-6px, -1px, 0) scale(1.055);") &&
      stylesCssText.includes(".quick-action-pill:hover .quick-action-icon") &&
      stylesCssText.includes("transform: scale(1.12);"),
    "styles.css must apply smooth hover scale effects to quick action menu items and their icons"
  );
});

test("23. Movable Lightning (⚡) floating button supports touch/mouse drag, localStorage save, safe mobile bottom-nav clearance, orientation re-clamp, and reset-to-default", async () => {
  const indexHtml = fs.readFileSync(path.join(WEB_DIR, "index.html"), "utf8");
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");
  const i18nText = fs.readFileSync(path.join(WEB_DIR, "js/i18n.js"), "utf8");
  const dragMod = await import(
    pathToFileURL(path.join(WEB_DIR, "js/quick-actions-drag.js")).href
  );

  // 1. Markup, i18n, and CSS safeguards
  assert.ok(
    indexHtml.includes('id="quickActionResetPosBtn"') &&
      indexHtml.includes('data-quick-action-reset="true"'),
    "index.html must include #quickActionResetPosBtn inside #quickActionsList"
  );
  assert.ok(
    i18nText.includes("quickActionsResetPosLabel:") &&
      i18nText.includes("quickActionsPosResetToast:"),
    "i18n.js must include EN/HI labels for Reset Position"
  );
  assert.ok(
    stylesCssText.includes("touch-action: none;") &&
      stylesCssText.includes(".quick-actions-fab.is-dragging") &&
      stylesCssText.includes(".floating-quick-actions.align-left .quick-actions-list") &&
      stylesCssText.includes(".floating-quick-actions.expand-down .quick-actions-list") &&
      stylesCssText.includes("bottom: calc(214px + env(safe-area-inset-bottom, 0px));"),
    "styles.css must include touch-safe drag styles, edge-aware menu flips, and mobile bottom-nav clearance"
  );

  // 2. Mobile 3-row bottom-nav clearance (Models 18+, Book Shoot, EN/HI, Studio Light, Admin never covered)
  const mobileMetrics = {
    viewportWidth: 390,
    viewportHeight: 844,
    fabWidth: 52,
    fabHeight: 52,
    bottomNavHeight: 204,
    topHeaderHeight: 72
  };
  const mobileDefault = dragMod.computeDefaultQuickActionsPosition(mobileMetrics);
  const bottomNavTop = mobileMetrics.viewportHeight - mobileMetrics.bottomNavHeight;
  assert.ok(
    mobileDefault.top + mobileMetrics.fabHeight <= bottomNavTop - 10,
    `Default mobile ⚡ button bottom (${mobileDefault.top + mobileMetrics.fabHeight}) must stay cleanly above bottom-nav top (${bottomNavTop})`
  );

  // 3. Clamping keeps button strictly inside screen bounds even for extreme out-of-bounds drag coordinates
  const clampedOffTopLeft = dragMod.clampQuickActionsPosition({ left: -250, top: -150 }, mobileMetrics);
  assert.ok(clampedOffTopLeft.left >= dragMod.QUICK_ACTIONS_EDGE_MARGIN_PX);
  assert.ok(clampedOffTopLeft.top >= mobileMetrics.topHeaderHeight);

  const clampedOffBottomRight = dragMod.clampQuickActionsPosition({ left: 9999, top: 9999 }, mobileMetrics);
  assert.ok(clampedOffBottomRight.left + mobileMetrics.fabWidth <= mobileMetrics.viewportWidth - dragMod.QUICK_ACTIONS_EDGE_MARGIN_PX);
  assert.ok(clampedOffBottomRight.top + mobileMetrics.fabHeight <= bottomNavTop - 10);

  // 4. Smart menu edge-flipping
  const topLeftPlacement = dragMod.resolveQuickActionsMenuPlacement({
    left: 16,
    top: 90,
    fabWidth: 52,
    fabHeight: 52,
    viewportWidth: 390,
    viewportHeight: 844
  });
  assert.equal(topLeftPlacement.alignLeft, true);
  assert.equal(topLeftPlacement.expandDown, true);

  // 5. Device-local localStorage save/restore + orientation change re-clamping + Reset Position
  const memStore = new Map();
  const mockStorage = {
    getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => memStore.set(k, String(v)),
    removeItem: (k) => memStore.delete(k)
  };
  const saved = dragMod.saveQuickActionsPosition(mockStorage, { left: 24, top: 120 }, mobileMetrics);
  assert.ok(saved && saved.left === 24 && saved.top === 120);
  const loaded = dragMod.loadSavedQuickActionsPosition(mockStorage);
  assert.equal(loaded.left, 24);

  // Simulate rotating phone to landscape (844x390)
  const landscapeMetrics = {
    viewportWidth: 844,
    viewportHeight: 390,
    fabWidth: 52,
    fabHeight: 52,
    bottomNavHeight: 110,
    topHeaderHeight: 60
  };
  const rotatedPos = dragMod.resolveSavedQuickActionsPosition(loaded, landscapeMetrics);
  assert.ok(rotatedPos.left >= dragMod.QUICK_ACTIONS_EDGE_MARGIN_PX && rotatedPos.left <= landscapeMetrics.viewportWidth - 52);
  assert.ok(rotatedPos.top >= dragMod.QUICK_ACTIONS_EDGE_MARGIN_PX && rotatedPos.top <= landscapeMetrics.viewportHeight - 52);

  // Full DOM drag + reset integration test
  const makeDomEl = () => {
    const classes = new Set();
    const attrs = new Map();
    const listeners = new Map();
    const style = { left: "", top: "", right: "", bottom: "" };
    return {
      style,
      hidden: false,
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        toggle: (c, force) => (force ? classes.add(c) : classes.delete(c)),
        contains: (c) => classes.has(c)
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) ?? null,
      addEventListener: (ev, fn) => {
        const list = listeners.get(ev) || [];
        list.push(fn);
        listeners.set(ev, list);
      },
      dispatch: (ev, payload = {}) => {
        for (const fn of listeners.get(ev) || []) {
          fn({ preventDefault() {}, stopImmediatePropagation() {}, ...payload });
        }
      },
      getBoundingClientRect: () => ({
        left: parseFloat(style.left) || 324,
        top: parseFloat(style.top) || 570,
        width: 52,
        height: 52
      })
    };
  };

  const containerEl = makeDomEl();
  const fabEl = makeDomEl();
  const resetEl = makeDomEl();
  resetEl.classList.add("hidden");
  resetEl.hidden = true;

  const bottomNavEl = { getBoundingClientRect: () => ({ height: 204, width: 390, bottom: 844 }) };
  const topHeaderEl = { getBoundingClientRect: () => ({ height: 72, width: 390, bottom: 72 }) };

  const winListeners = new Map();
  const mockWin = {
    innerWidth: 390,
    innerHeight: 844,
    PointerEvent: function MockPointerEvent() {},
    getComputedStyle: () => ({ display: "grid", visibility: "visible" }),
    addEventListener: (ev, fn) => winListeners.set(ev, fn),
    setTimeout: (fn) => fn(),
    requestAnimationFrame: (fn) => fn()
  };
  const mockDoc = {
    getElementById: (id) =>
      id === "floatingQuickActionsMenu"
        ? containerEl
        : id === "quickActionsFabBtn"
        ? fabEl
        : id === "quickActionResetPosBtn"
        ? resetEl
        : null,
    querySelector: (sel) => (sel === ".bottom-nav" ? bottomNavEl : sel === ".topbar" ? topHeaderEl : null)
  };

  const freshStore = new Map();
  const deviceStorage = {
    getItem: (k) => (freshStore.has(k) ? freshStore.get(k) : null),
    setItem: (k, v) => freshStore.set(k, String(v)),
    removeItem: (k) => freshStore.delete(k)
  };
  let dragStartedCount = 0;
  let resetNotifiedCount = 0;

  const ctrl = dragMod.initDraggableQuickActions({
    win: mockWin,
    doc: mockDoc,
    storage: deviceStorage,
    onDragStart: () => { dragStartedCount += 1; },
    onPositionReset: () => { resetNotifiedCount += 1; }
  });

  // Initially at safe default above bottom-nav, reset hidden
  assert.equal(ctrl.hasCustomPosition(), false);
  assert.equal(resetEl.hidden, true);
  assert.ok(parseFloat(containerEl.style.top) + 52 <= 844 - 204 - 10);

  // Drag finger from bottom-right up to top-left
  fabEl.dispatch("pointerdown", { clientX: 340, clientY: 590, pointerId: 1, button: 0 });
  fabEl.dispatch("pointermove", { clientX: 50, clientY: 160, pointerId: 1 });
  fabEl.dispatch("pointerup", { clientX: 50, clientY: 160, pointerId: 1 });

  assert.equal(dragStartedCount, 1);
  assert.equal(ctrl.hasCustomPosition(), true);
  assert.equal(resetEl.hidden, false);
  assert.equal(containerEl.classList.contains("align-left"), true);
  assert.equal(containerEl.classList.contains("expand-down"), true);
  assert.ok(deviceStorage.getItem(dragMod.QUICK_ACTIONS_STORAGE_KEY), "Position must be persisted in device localStorage");

  // Reset Position restores safe default & clears localStorage
  ctrl.resetToDefaultPosition({ announce: true });
  assert.equal(resetNotifiedCount, 1);
  assert.equal(ctrl.hasCustomPosition(), false);
  assert.equal(resetEl.hidden, true);
  assert.equal(deviceStorage.getItem(dragMod.QUICK_ACTIONS_STORAGE_KEY), null);
});

test("24. Admin Dashboard removes SECURITY-RULE ENFORCED CONSOLE and Authorized Admin Console headings and extra top space while preserving all stats and controls", () => {
  const indexHtml = fs.readFileSync(path.join(WEB_DIR, "index.html"), "utf8");
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");

  assert.equal(
    indexHtml.includes("SECURITY-RULE ENFORCED CONSOLE"),
    false,
    "index.html must not contain SECURITY-RULE ENFORCED CONSOLE eyebrow"
  );
  assert.equal(
    indexHtml.includes("Authorized Admin Console"),
    false,
    "index.html must not contain Authorized Admin Console heading"
  );
  assert.equal(
    indexHtml.includes('data-i18n="adminHeading"'),
    false,
    "index.html must not render adminHeading element inside #view-admin"
  );

  // Verify all Admin Dashboard statistics and core panels remain intact
  for (const requiredId of [
    "view-admin",
    "adminLockedPanel",
    "adminConsoleContent",
    "adminStatsGrid",
    "adminBookingTrackerCard",
    "adminModelGrowthCard",
    "adminPaymentTrendsCard",
    "adminMonthlyAnalyticsCard",
    "adminTabBody"
  ]) {
    assert.ok(
      indexHtml.includes(`id="${requiredId}"`),
      `Admin Dashboard must preserve #${requiredId}`
    );
  }

  assert.ok(
    stylesCssText.includes("#view-admin {\n  padding-top: 8px;\n}") &&
      stylesCssText.includes("#view-admin #adminStatsGrid {\n  margin-top: 0;\n}"),
    "styles.css must remove extra top spacing above #adminStatsGrid"
  );
});

test("25. .floating-quick-actions FAB includes smooth hover scale pulse animation and subtle floating glow aura", () => {
  const stylesCssText = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");

  assert.ok(
    stylesCssText.includes("@keyframes quickActionsFabHoverFloatGlow") &&
      stylesCssText.includes("@keyframes quickActionsFabHoverAura") &&
      stylesCssText.includes(".quick-actions-fab::before") &&
      stylesCssText.includes(".floating-quick-actions .quick-actions-fab:not(.is-toggling-pulse):not(.is-dragging):hover") &&
      stylesCssText.includes(".floating-quick-actions .quick-actions-fab:not(.is-dragging):hover::before") &&
      stylesCssText.includes('[data-theme="light"] .quick-actions-fab::before'),
    "styles.css must define hover scale pulse, subtle floating glow aura, non-conflicting hover selectors, and light-theme contrast override"
  );
});

test("26. Wedding Video Shoot Only & Premium Wedding Album Collection calculator, frozen orders, and Option A Admin controls", async () => {
  const albumMod = await import("../js/wedding-album.js");

  // 1. Wedding Video Shoot Only default config & Admin local storage controls
  const memStore = (() => {
    const map = new Map();
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k)
    };
  })();

  const defVideo = albumMod.loadWeddingVideoOnlyConfig(memStore);
  assert.equal(defVideo.priceInr, 12000);
  assert.equal(defVideo.available, true);
  const videoCardHtml = albumMod.renderWeddingVideoOnlyCardHtml({ config: defVideo, lang: "hi" });
  assert.ok(videoCardHtml.includes("₹12,000"));
  assert.ok(videoCardHtml.includes("Photography") && videoCardHtml.includes("Photo Album"));

  const updatedVideo = albumMod.saveWeddingVideoOnlyConfig({ priceInr: 14500, available: false }, memStore);
  assert.equal(updatedVideo.priceInr, 14500);
  assert.equal(updatedVideo.available, false);
  const resetVideo = albumMod.resetWeddingVideoOnlyConfig(memStore);
  assert.equal(resetVideo.priceInr, 12000);
  assert.equal(resetVideo.available, true);

  // 2. Exact 4-size Price Matrix verification
  const expectedMatrix = {
    "12x18": {
      papers: { glossy: 200, matte: 200, silky_matt: 250, hd_ntr: 250, luster: 300, velvet: 300, metallic: 350, embossed: 400 },
      covers: { normal: 750, leather: 1000, crystal: 1250, acrylic: 1500, designer: 1750, luxury: 2250 },
      boxes: { normal: 500, premium: 750, luxury: 1000 }
    },
    "12x24": {
      papers: { glossy: 250, matte: 300, silky_matt: 300, hd_ntr: 350, luster: 400, velvet: 400, metallic: 450, embossed: 550 },
      covers: { normal: 1000, leather: 1350, crystal: 1700, acrylic: 2000, designer: 2350, luxury: 3000 },
      boxes: { normal: 700, premium: 1000, luxury: 1350 }
    },
    "14x18": {
      papers: { glossy: 250, matte: 250, silky_matt: 300, hd_ntr: 300, luster: 350, velvet: 350, metallic: 400, embossed: 450 },
      covers: { normal: 900, leather: 1200, crystal: 1500, acrylic: 1750, designer: 2050, luxury: 2650 },
      boxes: { normal: 600, premium: 900, luxury: 1200 }
    },
    "12x36": {
      papers: { glossy: 350, matte: 400, silky_matt: 450, hd_ntr: 500, luster: 550, velvet: 600, metallic: 700, embossed: 800 },
      covers: { normal: 1500, leather: 2000, crystal: 2500, acrylic: 3000, designer: 3500, luxury: 4500 },
      boxes: { normal: 1000, premium: 1500, luxury: 2000 }
    }
  };
  assert.deepEqual(albumMod.cloneWeddingAlbumPricing(), expectedMatrix);

  // 3. Exact user example: 12x18, 20 Glossy = 4000 + Leather 1000 + Premium Box 750 = ₹5,750
  const exampleCalc = albumMod.calculateWeddingAlbumPrice({
    sizeId: "12x18",
    paperId: "glossy",
    sheets: 20,
    coverId: "leather",
    boxId: "premium"
  });
  assert.equal(exampleCalc.paperTotal, 4000);
  assert.equal(exampleCalc.coverPrice, 1000);
  assert.equal(exampleCalc.boxPrice, 750);
  assert.equal(exampleCalc.finalTotal, 5750);
  assert.equal(exampleCalc.extraChargesExcluded, true);

  // Verify Designing, GST, Delivery shown separately & NOT auto-added
  const designerHtml = albumMod.renderWeddingAlbumDesignerHtml({
    selection: { sizeId: "12x18", paperId: "glossy", sheets: 20, coverId: "leather", boxId: "premium" },
    lang: "hi"
  });
  assert.ok(designerHtml.includes("STAR ARTIST STUDIO – Premium Wedding Album Collection"));
  assert.ok(designerHtml.includes("₹5,750"));
  assert.ok(designerHtml.includes("GST") && designerHtml.includes("डिज़ाइनिंग"));

  // 4. Standalone & Linked Album Orders stay within unmodified firestore.rules limits
  const standalone = albumMod.buildWeddingAlbumOrderBookingPayload({
    customerName: "Rajesh Sharma",
    phoneNumber: "+91 9812890081",
    weddingDate: "2026-12-20",
    sizeId: "12x18",
    paperId: "glossy",
    sheets: 20,
    coverId: "leather",
    boxId: "premium",
    orderDate: "2026-12-14"
  });
  assert.equal(standalone.bookingDoc.categoryId, "wedding");
  assert.equal(standalone.bookingDoc.status, "Pending");
  assert.ok(standalone.bookingDoc.serviceType.length <= 100);
  assert.ok(standalone.bookingDoc.notes.length <= 1000);
  assert.equal(standalone.orderSummary.finalTotal, 5750);

  const linked = albumMod.buildWeddingAlbumOrderBookingPayload({
    customerName: "Priya Verma",
    phoneNumber: "+91 9812800001",
    weddingDate: "2026-12-22",
    sizeId: "12x36",
    paperId: "embossed",
    sheets: 10,
    coverId: "luxury",
    boxId: "luxury",
    linkedBookingId: "bk_wedding_001",
    linkedBookingSummary: "Premium Wedding Package (2026-12-22)",
    orderDate: "2026-12-14"
  });
  assert.equal(linked.orderSummary.finalTotal, 10 * 800 + 4500 + 2000); // 14,500
  assert.equal(linked.orderSummary.linkedBookingId, "bk_wedding_001");

  // 5. Updating Admin Price List NEVER changes old saved order's frozen finalTotal
  const editedPricing = albumMod.cloneWeddingAlbumPricing();
  editedPricing["12x18"].papers.glossy = 999;
  albumMod.saveWeddingAlbumPricing(editedPricing, memStore);
  const parsedOldOrder = albumMod.parseWeddingAlbumOrderRecord({
    id: "ord_old_1",
    userId: "u1",
    ...standalone.bookingDoc
  });
  assert.equal(parsedOldOrder.finalTotal, 5750, "Old album order price must remain frozen after Admin price updates");

  // 6. All 6 Admin statuses round-trip cleanly with valid Firestore bookings.status mapping & ZERO delete button
  const validFirestoreStatuses = new Set(["Pending", "Approved", "Rejected", "Confirmed", "Completed", "Cancelled"]);
  let rollingNotes = standalone.bookingDoc.notes;
  for (const st of albumMod.ALBUM_ORDER_STATUSES) {
    const mapped = albumMod.mapAlbumStatusToBookingStatus(st);
    assert.ok(validFirestoreStatuses.has(mapped), `Mapped status ${mapped} must be allowed by unmodified firestore.rules`);
    rollingNotes = albumMod.updateAlbumOrderStatusInNotes(rollingNotes, st);
    const parsed = albumMod.parseWeddingAlbumOrderRecord({
      id: "ord_old_1",
      userId: "u1",
      ...standalone.bookingDoc,
      status: mapped,
      notes: rollingNotes
    });
    assert.equal(parsed.orderStatus, st);
    assert.equal(parsed.finalTotal, 5750, "Updating order status must never alter frozen price");
  }

  const adminTabHtml = albumMod.renderAdminAlbumOrdersTabHtml({
    orders: [parsedOldOrder],
    lang: "hi"
  });
  assert.ok(!adminTabHtml.includes("btn-danger"), "Admin Album Orders tab must NOT include any Delete button");
  assert.ok(adminTabHtml.includes("Delivered") && adminTabHtml.includes("In Progress"));
});

test("27. All 6 Wedding Album Order Statuses persist independently across reload in Customer & Admin Dashboards", async () => {
  const albumMod = await import("../js/wedding-album.js");
  const portalMod = await import("../js/customer-portal.js");
  const catMod = await import("../js/category-bookings.js");

  const expectedSix = [
    "Pending",
    "Confirmed",
    "In Progress",
    "Completed",
    "Delivered",
    "Cancelled"
  ];
  assert.deepEqual([...albumMod.ALBUM_ORDER_STATUSES], expectedSix);

  // Verify 6 completely distinct CSS badge classes (Delivered != Completed, In Progress != Confirmed)
  const badgeClasses = expectedSix.map((st) => albumMod.getAlbumOrderStatusBadgeClass(st));
  assert.equal(new Set(badgeClasses).size, 6, "All 6 Album Order statuses must have 6 distinct badge classes");
  assert.equal(albumMod.getAlbumOrderStatusBadgeClass("In Progress"), "status-in-progress");
  assert.equal(albumMod.getAlbumOrderStatusBadgeClass("Delivered"), "status-delivered");

  const portalClasses = expectedSix.map((st) => portalMod.getApprovalStatusBadgeClass(st));
  assert.equal(new Set(portalClasses).size, 6, "Customer Portal must assign 6 distinct status pill classes");
  assert.equal(portalMod.getApprovalStatusBadgeClass("In Progress"), "portal-status-in-progress");
  assert.equal(portalMod.getApprovalStatusBadgeClass("Delivered"), "portal-status-delivered");

  const baseOrder = albumMod.buildWeddingAlbumOrderBookingPayload({
    customerName: "Anil Kumar",
    phoneNumber: "+91 9812800099",
    weddingDate: "2026-12-28",
    sizeId: "12x18",
    paperId: "glossy",
    sheets: 20,
    coverId: "leather",
    boxId: "premium",
    orderDate: "2026-12-14"
  });

  // Simulate saving each of the 6 statuses, reloading from Firestore JSON, and rendering BOTH dashboards
  let savedNotes = baseOrder.bookingDoc.notes;
  for (const targetStatus of expectedSix) {
    savedNotes = albumMod.updateAlbumOrderStatusInNotes(savedNotes, targetStatus);
    const firestoreEnvelopeStatus = albumMod.mapAlbumStatusToBookingStatus(targetStatus);
    const reloadedBookingDoc = JSON.parse(
      JSON.stringify({
        id: "album_6state_test",
        userId: "cust_6state",
        ...baseOrder.bookingDoc,
        status: firestoreEnvelopeStatus,
        notes: savedNotes
      })
    );

    // 1. Reloaded parsed order status matches targetStatus EXACTLY
    const reloadedOrder = albumMod.parseWeddingAlbumOrderRecord(reloadedBookingDoc);
    assert.equal(reloadedOrder.orderStatus, targetStatus, `Reloaded status must stay '${targetStatus}'`);
    assert.equal(reloadedOrder.finalTotal, 5750, "Frozen price must remain unchanged across status updates");

    // 2. Customer Dashboard: My Wedding Album Orders section
    const custAlbumHtml = albumMod.renderCustomerAlbumOrdersHtml({
      orders: [reloadedOrder],
      lang: "en"
    });
    assert.ok(custAlbumHtml.includes(targetStatus), `Customer Album Orders must show '${targetStatus}'`);
    assert.ok(
      custAlbumHtml.includes(albumMod.getAlbumOrderStatusBadgeClass(targetStatus)),
      `Customer Album Orders must use distinct badge class for '${targetStatus}'`
    );

    // 3. Customer Portal: My Bookings, Approval Status, My Slot, Booking Status tabs
    for (const tab of ["my-bookings", "approval-status", "my-slot", "booking-status"]) {
      const portalHtml = portalMod.renderCustomerPortalHtml({
        user: { uid: "cust_6state", displayName: "Anil Kumar", email: "anil@example.com" },
        activeTab: tab,
        bookings: [reloadedBookingDoc],
        lang: "en"
      });
      assert.ok(
        portalHtml.includes(targetStatus),
        `Customer Portal tab '${tab}' must show exact status '${targetStatus}'`
      );
      if (targetStatus === "In Progress") {
        assert.ok(
          portalHtml.includes("portal-status-in-progress") || portalHtml.includes("status-in-progress"),
          `Customer Portal tab '${tab}' must not collapse 'In Progress' into 'Confirmed'`
        );
      }
      if (targetStatus === "Delivered") {
        assert.ok(
          portalHtml.includes("portal-status-delivered") || portalHtml.includes("status-delivered"),
          `Customer Portal tab '${tab}' must not collapse 'Delivered' into 'Completed'`
        );
      }
    }

    // 4. Admin Dashboard: Wedding Album Orders tab & Category Bookings tab
    const adminAlbumHtml = albumMod.renderAdminAlbumOrdersTabHtml({
      orders: [reloadedOrder],
      lang: "en"
    });
    assert.ok(
      adminAlbumHtml.includes(`<option value="${targetStatus}" selected>`),
      `Admin Album Orders dropdown must pre-select '${targetStatus}' after reload`
    );
    assert.ok(
      adminAlbumHtml.includes(albumMod.getAlbumOrderStatusBadgeClass(targetStatus)),
      `Admin Album Orders badge must use distinct class for '${targetStatus}'`
    );

    const adminCatHtml = catMod.renderAdminCategoryBookingsSectionHtml({
      bookings: [reloadedBookingDoc],
      activeCategoryId: "wedding",
      lang: "en"
    });
    assert.ok(
      adminCatHtml.includes(`data-album-order-status="${targetStatus}"`),
      `Admin Category Bookings card must show exact independent status '${targetStatus}'`
    );
    assert.ok(
      adminCatHtml.includes(`<option value="${targetStatus}" selected>`),
      `Admin Category Bookings card must provide 6-status selector pre-selected to '${targetStatus}'`
    );
    assert.ok(!adminCatHtml.includes("data-adm-bk-del"), "Admin Category Bookings must NOT show Delete for Album Orders");
  }
});

test("28. STAR ARTIST STUDIO Wedding Album Catalogue renders Black & Gold Poster, exact 4-Size Paper/Cover/Box Price List, and links Order Now to existing Calculator", async () => {
  const catMod = await import("../js/wedding-album-catalogue.js");
  const albumMod = await import("../js/wedding-album.js");
  const indexHtml = fs.readFileSync(path.join(WEB_DIR, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(WEB_DIR, "js/app.js"), "utf8");
  const stylesCss = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");
  const swJs = fs.readFileSync(path.join(WEB_DIR, "sw.js"), "utf8");

  // 1. Structured data covers all 4 sizes with 8 papers, 6 covers, 3 boxes
  const data = catMod.buildWeddingAlbumCatalogueData();
  assert.equal(data.length, 4);
  for (const item of data) {
    assert.equal(item.papers.length, 8, `${item.sizeId} must list all 8 paper qualities`);
    assert.equal(item.covers.length, 6, `${item.sizeId} must list all 6 album covers`);
    assert.equal(item.boxes.length, 3, `${item.sizeId} must list all 3 album boxes`);
  }

  // Spot-check exact Studio prices across all 4 sizes
  const byId = Object.fromEntries(data.map((d) => [d.sizeId, d]));
  assert.equal(byId["12x18"].papers.find((p) => p.id === "glossy").price, 200);
  assert.equal(byId["12x18"].covers.find((c) => c.id === "luxury").price, 2250);
  assert.equal(byId["12x18"].boxes.find((b) => b.id === "luxury").price, 1000);

  assert.equal(byId["12x24"].papers.find((p) => p.id === "embossed").price, 550);
  assert.equal(byId["12x24"].covers.find((c) => c.id === "acrylic").price, 2000);
  assert.equal(byId["12x24"].boxes.find((b) => b.id === "luxury").price, 1350);

  assert.equal(byId["14x18"].papers.find((p) => p.id === "metallic").price, 400);
  assert.equal(byId["14x18"].covers.find((c) => c.id === "designer").price, 2050);
  assert.equal(byId["14x18"].boxes.find((b) => b.id === "premium").price, 900);

  assert.equal(byId["12x36"].papers.find((p) => p.id === "embossed").price, 800);
  assert.equal(byId["12x36"].covers.find((c) => c.id === "luxury").price, 4500);
  assert.equal(byId["12x36"].boxes.find((b) => b.id === "luxury").price, 2000);

  // 2. Full HTML Poster + all 4 Size Cards + Order Now buttons (EN & HI)
  const htmlEn = catMod.renderWeddingAlbumCatalogueHtml({ lang: "en" });
  assert.ok(htmlEn.includes('data-testid="wedding-album-catalogue-poster"'));
  assert.ok(htmlEn.includes("STAR ARTIST STUDIO"));
  assert.ok(htmlEn.includes("Premium Wedding Album Collection"));
  assert.ok(htmlEn.includes("Designing, GST, and Delivery Charges"));
  for (const sz of albumMod.ALBUM_SIZES) {
    assert.ok(htmlEn.includes(`data-catalogue-size-card="${sz.id}"`), `Missing size card ${sz.id}`);
    assert.ok(htmlEn.includes(`data-catalogue-order-now="${sz.id}"`), `Missing Order Now button for ${sz.id}`);
  }

  // 3. Single-size filter shows ONLY the chosen size card
  const html12x36 = catMod.renderWeddingAlbumCatalogueHtml({ activeSizeId: "12x36", lang: "hi" });
  assert.ok(html12x36.includes('data-catalogue-size-card="12x36"'));
  assert.ok(!html12x36.includes('data-catalogue-size-card="12x18"'));
  assert.ok(html12x36.includes("₹800") && html12x36.includes("₹4,500") && html12x36.includes("₹2,000"));

  // 4. Wiring in index.html, app.js, styles.css, and sw.js without removing existing Catalog sections
  assert.ok(indexHtml.includes('id="catalogWeddingVideoOnlyHost"'));
  assert.ok(indexHtml.includes('id="catalogWeddingAlbumCatalogueHost"'));
  assert.ok(indexHtml.includes('id="catalogGrid"'));
  assert.ok(appJs.includes('e.target.closest("[data-catalogue-order-now]")'));
  assert.ok(appJs.includes("state.albumDesignerSelection.sizeId = chosenSizeId"));
  assert.ok(stylesCss.includes(".album-catalogue-poster") && stylesCss.includes(".album-cat-size-card"));
  assert.ok(swJs.includes('"/js/wedding-album-catalogue.js"'));
});

test("29. Admin Payment Mode Controls, Search, Refund Queue & Official 9812890081@ybl Preservation", async () => {
  const paymentMod = await import("../js/payment-system.js");
  const i18nMod = await import("../js/i18n.js");
  const t = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  assert.equal(paymentMod.OFFICIAL_STUDIO_UPI_ID, "9812890081@ybl");

  const sampleConfig = {
    ...paymentMod.DEFAULT_PAYMENT_CONFIG,
    enabled: true,
    qrVerified: true,
    qrImageDataUrl: "data:image/png;base64," + "A".repeat(120),
    modelAdvanceMode: "percentage",
    modelAdvanceValue: 50,
    weddingChargeMode: "fixed",
    weddingChargeValue: 5000
  };
  const modeSummary = paymentMod.resolveActivePaymentModesSummary(sampleConfig);
  assert.equal(modeSummary.upiId, "9812890081@ybl");
  assert.equal(modeSummary.isEnabled, true);
  assert.equal(modeSummary.qrVerified, true);
  assert.equal(modeSummary.modelAdvanceValue, 50);
  assert.equal(modeSummary.weddingChargeMode, "fixed");
  assert.equal(modeSummary.weddingChargeValue, 5000);

  const samplePayments = [
    {
      id: "pay_utr_1",
      customerName: "Riya Verma",
      customerContact: "9812800011",
      serviceType: "Bridal Shoot",
      paymentCategory: "wedding_booking",
      paymentStatus: "Submitted for Verification",
      bookingStatus: "Confirmed",
      utrNumber: "429018273645",
      totalPrice: 25000,
      requiredAdvance: 10000,
      paidAmount: 0,
      remainingBalance: 25000
    },
    {
      id: "pay_ref_2",
      customerName: "Aman Gill",
      customerContact: "9812800022",
      serviceType: "Modeling Comp-Card",
      paymentCategory: "model_advance",
      paymentStatus: "Refund Requested",
      bookingStatus: "Cancelled",
      refundReason: "Date rescheduled by family",
      totalPrice: 8000,
      requiredAdvance: 2500,
      paidAmount: 2500,
      remainingBalance: 5500
    }
  ];

  // Search + Status filter
  assert.equal(paymentMod.filterAdminPayments(samplePayments, { filterStatus: "all", searchQuery: "429018" }).length, 1);
  assert.equal(paymentMod.filterAdminPayments(samplePayments, { filterStatus: "all", searchQuery: "aman" })[0].id, "pay_ref_2");
  assert.equal(paymentMod.filterAdminPayments(samplePayments, { filterStatus: "Refund Requested", searchQuery: "" }).length, 1);

  const html = paymentMod.renderAdminPaymentDashboardHtml({
    payments: samplePayments,
    paymentConfig: sampleConfig,
    filterStatus: "all",
    searchQuery: "",
    lang: "en",
    t
  });

  assert.ok(html.includes('id="adminPaymentModePanel"'), "Admin Payment Mode panel must render");
  assert.ok(html.includes('data-admin-payment-toggle-active="true"'), "Gateway Active/Pause toggle must render");
  assert.ok(html.includes('data-admin-pay-preset="pct-standard"'), "Quick advance presets must render");
  assert.ok(html.includes('id="adminPaymentSearchInput"'), "Admin Payment search input must render");
  assert.ok(html.includes(t("adminPaySummaryRefundQueue")), "Refund Requests KPI must render");
  assert.ok(html.includes("Date rescheduled by family"), "Refund reason must render inside payment card");
  assert.ok(html.includes("9812890081@ybl"), "Official Studio UPI ID must remain intact");
});

test("30. Notification Bell 1:1 Unread Sync, Live Booking/Model/Payment Alerts, Error/Retry UI & Readability CSS", async () => {
  const notifMod = await import("../js/notifications.js");
  const alertMod = await import("../js/admin-email-alerts.js");
  const i18nMod = await import("../js/i18n.js");
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const tHi = (k) => i18nMod.TRANSLATIONS.hi[k] || k;

  // 1. Live Admin alerts deduplicate against existing adminEmailAlerts and surface Booking, Model, Payment alerts
  const adminAlerts = [
    {
      id: "alert_bk_existing",
      type: "booking",
      recordId: "bk_1",
      subject: "Booking Alert: Neha",
      summary: "Fashion Shoot",
      status: "queued",
      isRead: false,
      createdAt: "2026-12-16T10:00:00.000Z"
    }
  ];
  const bookings = [
    { id: "bk_1", clientName: "Neha", serviceType: "Fashion Shoot", status: "Pending", createdAt: "2026-12-16T10:00:00.000Z" },
    { id: "bk_2", clientName: "Karan", serviceType: "Wedding Shoot", preferredDate: "2026-12-25", status: "Pending", createdAt: "2026-12-17T09:00:00.000Z" }
  ];
  const models = [
    { id: "mdl_1", fullName: "Simran Kaur", age: 21, city: "Sirsa", status: "pending", createdAt: "2026-12-17T11:00:00.000Z" }
  ];
  const payments = [
    { id: "pay_1", customerName: "Rohit", paymentStatus: "Submitted for Verification", utrNumber: "429018273645", serviceType: "Bridal Shoot", submittedAt: "2026-12-17T12:00:00.000Z" }
  ];

  const unified = notifMod.buildUnifiedNotifications({
    myNotifications: [
      { id: "un_1", title: "Slot Update", message: "Confirmed", isRead: true, createdAt: "2026-12-15T10:00:00.000Z" }
    ],
    adminEmailAlerts: adminAlerts,
    bookings,
    models,
    payments,
    acknowledgedAlertIds: [],
    isAdmin: true,
    lang: "en"
  });

  // Should contain un_1 (read) + alert_bk_existing + live_booking_bk_2 + live_model_mdl_1 + live_payment_pay_1 = 5 total, 4 unread
  assert.equal(unified.length, 5, "bk_1 must not duplicate alert_bk_existing");
  const badgeState = notifMod.computeNotificationBadgeState(unified, { isAuthenticated: true });
  assert.equal(badgeState.unreadCount, 4, "Bell unread badge count must match exact unified unread count 1:1");
  assert.equal(unified.find((x) => x.id === "live_payment_pay_1")?.targetAdminTab, "payments");
  assert.equal(unified.find((x) => x.id === "live_model_mdl_1")?.targetAdminTab, "models");
  assert.equal(unified.find((x) => x.id === "live_booking_bk_2")?.targetAdminTab, "bookings");

  // 2. Mark All as Read tracks user notifications, Firestore admin alerts, AND live_* IDs
  const liveAcked = [];
  const adminMarked = [];
  const markAllRes = await notifMod.markAllNotificationsInStore({
    uid: "admin_uid",
    myNotifications: [{ id: "un_unread", isRead: false }],
    adminEmailAlerts: adminAlerts,
    liveAdminAlerts: unified.filter((x) => x.source === "live_admin_alert"),
    isAdmin: true,
    markAllUserRead: async () => {},
    markAllAdminRead: async (ids) => adminMarked.push(...ids),
    onAcknowledgeLiveAlerts: async (ids) => liveAcked.push(...ids)
  });
  assert.equal(markAllRes.updatedCount, 5);
  assert.deepEqual(adminMarked, ["alert_bk_existing"]);
  assert.equal(liveAcked.length, 3);

  // 3. Notification Error Banner + Retry renders cleanly instead of misleading empty state
  const errHtml = notifMod.renderNotificationCenterHtml({
    notifications: [],
    filter: "all",
    error: "Permission or network error loading alerts",
    lang: "hi",
    t: tHi
  });
  assert.ok(errHtml.includes('data-notif-error="true"') && errHtml.includes('data-notif-retry="true"'));
  assert.ok(!errHtml.includes("notif-empty-state"), "Real error must NOT show false empty state");

  // Payment alert type supported in Admin Email Alerts
  const payAlert = alertMod.buildAdminEmailAlertRecord({ type: "payment", record: payments[0] });
  assert.equal(payAlert.type, "payment");
  assert.ok(payAlert.summary.includes("429018273645"));
  assert.ok(tEn("notifErrorTitle") && tHi("notifErrorTitle"));

  // Realtime bootstrap & typography / Light+Dark theme CSS
  assert.ok(firebaseJs.includes("export async function adminSubscribeAllBookingPaymentsRealtime"));
  assert.ok(appJs.includes("async function bootstrapAdminInboxAlertsOnSignIn()"));
  assert.ok(stylesCss.includes("--font-size-body: 0.95rem"), "Body typography scale must be crisp and legible");
  assert.ok(stylesCss.includes("Noto Sans Devanagari"), "Hindi Devanagari fallback font must be configured");
  for (const selector of [
    ".admin-payment-mode-card",
    ".admin-pay-search-wrap",
    ".notif-error-card",
    ".notif-type-pill.is-payment",
    '[data-theme="light"] .admin-payment-mode-card',
    '[data-theme="light"] .notif-error-card'
  ]) {
    assert.ok(stylesCss.includes(selector), `Missing CSS selector: ${selector}`);
  }
});

test("31. Phase 1 Home Page APK design parity, Category/Sort/Favorites/Expand Services, Quick Call/WhatsApp & Font Size preservation", async () => {
  const homeMod = await import(pathToFileURL(path.join(WEB_DIR, "js/home-services.js")).href);
  const dataMod = await import(pathToFileURL(path.join(WEB_DIR, "js/data.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(WEB_DIR, "js/i18n.js")).href);

  // 1. All 8 core Studio packages + 9th Complete Wedding Package preserved
  assert.equal(dataMod.STUDIO_SERVICES.length, 9);
  assert.ok(dataMod.STUDIO_SERVICES.some((s) => s.id === "pkg_wedding_collection"));

  // 2. Default collapsed view shows 3 featured packages with View All expand capability
  const collapsed = homeMod.filterAndSortHomeServices(dataMod.STUDIO_SERVICES, {
    category: "all",
    favoritesOnly: false,
    sortOrder: "featured",
    expanded: false
  });
  assert.equal(collapsed.visibleServices.length, 3);
  assert.equal(collapsed.totalCatalogCount, 9);
  assert.equal(collapsed.canExpandToggle, true);

  // 3. Expanded View All shows all 9 packages
  const expanded = homeMod.filterAndSortHomeServices(dataMod.STUDIO_SERVICES, {
    category: "all",
    favoritesOnly: false,
    sortOrder: "featured",
    expanded: true
  });
  assert.equal(expanded.visibleServices.length, 9);

  // 4. Category filter works for photography, modeling, production
  const prodOnly = homeMod.filterAndSortHomeServices(dataMod.STUDIO_SERVICES, {
    category: "production"
  });
  assert.ok(prodOnly.visibleServices.length >= 2);
  assert.ok(prodOnly.visibleServices.every((p) => p.category === "production"));

  // 5. Price sort Low -> High and High -> Low
  const asc = homeMod.filterAndSortHomeServices(dataMod.STUDIO_SERVICES, { sortOrder: "price_asc" });
  const desc = homeMod.filterAndSortHomeServices(dataMod.STUDIO_SERVICES, { sortOrder: "price_desc" });
  assert.ok(
    homeMod.getPackageLowestPriceInr(asc.visibleServices[0]) <=
      homeMod.getPackageLowestPriceInr(asc.visibleServices[asc.visibleServices.length - 1])
  );
  assert.ok(
    homeMod.getPackageLowestPriceInr(desc.visibleServices[0]) >=
      homeMod.getPackageLowestPriceInr(desc.visibleServices[desc.visibleServices.length - 1])
  );
  assert.equal(asc.visibleServices[0].id, "pkg_photo_portrait");

  // 6. Favorites toggle & filter
  let favs = homeMod.toggleFavoriteServiceId([], "pkg_photo_fashion");
  assert.deepEqual(favs, ["pkg_photo_fashion"]);
  const favFiltered = homeMod.filterAndSortHomeServices(dataMod.STUDIO_SERVICES, {
    favoritesOnly: true,
    favoriteIds: favs
  });
  assert.equal(favFiltered.visibleServices.length, 1);
  assert.equal(favFiltered.visibleServices[0].id, "pkg_photo_fashion");
  favs = homeMod.toggleFavoriteServiceId(favs, "pkg_photo_fashion");
  assert.deepEqual(favs, []);

  // 7. WhatsApp & Share payload generation
  const pkg = dataMod.STUDIO_SERVICES[0];
  const waUrl = homeMod.buildPackageWhatsAppUrl(pkg, pkg.tiers[0], "hi", dataMod.STUDIO_CONTACT.whatsappUrl);
  assert.ok(waUrl.startsWith("https://wa.me/919541024098?text="));
  const sharePayload = homeMod.buildPackageSharePayload(pkg, pkg.tiers[0], "en");
  assert.ok(sharePayload.title.includes(pkg.titleEn));

  // 8. Required Home Page DOM elements (Marquee, Quick Call/WhatsApp, Studio Intro, Shortcuts Grid, Services Toolbar, Expand button)
  for (const id of [
    "homeMarqueeBar",
    "homeQuickContactRow",
    "homeQuickCallBtn",
    "homeQuickWhatsappBtn",
    "homeStudioIntroCard",
    "homeFeatureShortcutsSection",
    "homeFeatureShortcutsGrid",
    "homeServicesSection",
    "homeServicesToolbar",
    "homeFeaturedServicesGrid",
    "homeServicesExpandBtn"
  ]) {
    assert.ok(indexHtml.includes(`id="${id}"`), `Missing Phase 1 Home element #${id}`);
  }
  assert.ok(indexHtml.includes("tel:+919812890081") && indexHtml.includes("https://wa.me/919541024098"));

  // 9. Preserve exact existing font-size / typography scale untouched + support both Black & Gold & Studio Light themes
  assert.ok(stylesCss.includes("--font-size-xs: 0.78rem;"));
  assert.ok(stylesCss.includes("--font-size-sm: 0.85rem;"));
  assert.ok(stylesCss.includes("--font-size-body: 0.95rem;"));
  assert.ok(stylesCss.includes(".home-marquee-bar") && stylesCss.includes("[data-theme=\"light\"] .home-marquee-bar"));
  assert.ok(stylesCss.includes(".home-shortcuts-grid") && stylesCss.includes("[data-theme=\"light\"] .home-shortcut-tile"));
  assert.ok(stylesCss.includes(".home-card-action-row") && stylesCss.includes(".home-fav-btn.is-favorited"));
  assert.ok(i18nMod.TRANSLATIONS.en.homeQuickCallBtn && i18nMod.TRANSLATIONS.hi.homeQuickCallBtn);
});

test("32. Phase 2 Service Catalog & Wedding Album Catalogue APK parity, 9 Quick Search Pills, Budget/Sort/Favorites, Highlights, Hindi Chips & 4-Size Album Pricing", async () => {
  const catalogMod = await import(pathToFileURL(path.join(WEB_DIR, "js/catalog-controls.js")).href);
  const dataMod = await import(pathToFileURL(path.join(WEB_DIR, "js/data.js")).href);
  const tierMod = await import(pathToFileURL(path.join(WEB_DIR, "js/tier-info.js")).href);
  const albumMod = await import(pathToFileURL(path.join(WEB_DIR, "js/wedding-album.js")).href);
  const catAlbumMod = await import(pathToFileURL(path.join(WEB_DIR, "js/wedding-album-catalogue.js")).href);
  const homeMod = await import(pathToFileURL(path.join(WEB_DIR, "js/home-services.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(WEB_DIR, "js/i18n.js")).href);

  // 1. All 9 STUDIO_SERVICES have Base Studio Inclusions (EN & HI) & localized Hindi tiers
  assert.equal(dataMod.STUDIO_SERVICES.length, 9);
  for (const pkg of dataMod.STUDIO_SERVICES) {
    assert.ok(Array.isArray(pkg.highlightsEn) && pkg.highlightsEn.length >= 3, `${pkg.id} missing highlightsEn`);
    assert.ok(Array.isArray(pkg.highlightsHi) && pkg.highlightsHi.length >= 3, `${pkg.id} missing highlightsHi`);
    for (const tr of pkg.tiers) {
      assert.ok(tr.durationHi && tr.turnaroundHi, `${pkg.id}/${tr.id} missing Hindi timing`);
      assert.ok(Array.isArray(tr.deliverablesHi) && tr.deliverablesHi.length >= 2, `${pkg.id}/${tr.id} missing deliverablesHi`);
    }
  }

  // 2. Catalog Header Stats (9 Offerings, ₹7,999+ Starting Price, 3 Tiers per Service)
  const statsEn = catalogMod.renderCatalogHeaderStatsHtml({ services: dataMod.STUDIO_SERVICES, lang: "en" });
  const statsHi = catalogMod.renderCatalogHeaderStatsHtml({ services: dataMod.STUDIO_SERVICES, lang: "hi" });
  assert.ok(statsEn.includes(">9<") && statsEn.includes("₹7,999+") && statsEn.includes("Tiers per Service"));
  assert.ok(statsHi.includes("शुरुआती दर") && statsHi.includes("सेवा पैकेज"));

  // 3. 9 Quick Search Pills matching APK + every pill returns at least 1 package
  assert.equal(catalogMod.CATALOG_QUICK_FILTERS.length, 9);
  for (const pill of catalogMod.CATALOG_QUICK_FILTERS) {
    const matched = catalogMod.filterAndSortCatalogPackages(dataMod.STUDIO_SERVICES, {
      searchQuery: pill.queryToken
    });
    assert.ok(matched.length >= 1, `Quick search pill "${pill.labelEn}" (${pill.queryToken}) returned 0 matches`);
  }

  // 4. Budget Bracket Filters (Under ₹15K, ₹15K-₹30K, ₹30K+)
  const under15k = catalogMod.filterAndSortCatalogPackages(dataMod.STUDIO_SERVICES, { budgetFilter: "under_15k" });
  const mid15to30k = catalogMod.filterAndSortCatalogPackages(dataMod.STUDIO_SERVICES, { budgetFilter: "15k_30k" });
  const above30k = catalogMod.filterAndSortCatalogPackages(dataMod.STUDIO_SERVICES, { budgetFilter: "above_30k" });
  assert.ok(under15k.length >= 3 && under15k.every((p) => homeMod.getPackageLowestPriceInr(p) <= 15000));
  assert.ok(mid15to30k.length >= 2 && mid15to30k.every((p) => {
    const pr = homeMod.getPackageLowestPriceInr(p);
    return pr > 15000 && pr <= 30000;
  }));
  assert.ok(above30k.length >= 2 && above30k.every((p) => homeMod.getPackageLowestPriceInr(p) > 30000));

  // 5. Price Sorting + Favorites filtering
  const sortedAsc = catalogMod.filterAndSortCatalogPackages(dataMod.STUDIO_SERVICES, { sortOrder: "price_asc" });
  const sortedDesc = catalogMod.filterAndSortCatalogPackages(dataMod.STUDIO_SERVICES, { sortOrder: "price_desc" });
  assert.equal(sortedAsc[0].id, "pkg_photo_portrait");
  assert.equal(sortedDesc[0].id, "pkg_video_music");
  const favOnly = catalogMod.filterAndSortCatalogPackages(dataMod.STUDIO_SERVICES, {
    favoritesOnly: true,
    favoriteIds: ["pkg_wedding_collection"]
  });
  assert.equal(favOnly.length, 1);
  assert.equal(favOnly[0].id, "pkg_wedding_collection");

  // 6. Tier buttons include tier price + Hindi deliverables render in Tier Info
  const pkg0 = dataMod.STUDIO_SERVICES[0];
  const tierHtmlHi = tierMod.renderCatalogTierSectionHtml({
    pkg: pkg0,
    activeTier: pkg0.tiers[1],
    isGuideExpanded: true,
    lang: "hi",
    t: (k) => i18nMod.TRANSLATIONS.hi[k] || k,
    escapeHtml: (s) => String(s ?? "")
  });
  assert.ok(tierHtmlHi.includes('class="tier-tab-price"') && tierHtmlHi.includes("₹21,999"));
  assert.ok(tierHtmlHi.includes("25 मैगज़ीन-ग्रेड मास्टर रीटच स्टिल्स"));

  // 7. Expandable Base Studio Inclusions block (collapsed vs expanded)
  const hlCollapsed = catalogMod.renderCatalogHighlightsBlockHtml({ pkg: pkg0, isExpanded: false, lang: "en" });
  const hlExpanded = catalogMod.renderCatalogHighlightsBlockHtml({ pkg: pkg0, isExpanded: true, lang: "hi" });
  assert.ok(hlCollapsed.includes("data-toggle-highlights") && !hlCollapsed.includes("data-highlights-list"));
  assert.ok(hlExpanded.includes("data-highlights-list") && hlExpanded.includes("4 कस्टम परिधान"));

  // 8. Wedding Video Shoot Only ₹12,000 + 4-Size Album Price Calculations + Hindi Quick Paper Chips + Compact Toggle
  const videoHtml = albumMod.renderWeddingVideoOnlyCardHtml({ lang: "hi" });
  assert.ok(videoHtml.includes("₹12,000") && videoHtml.includes("Photography शामिल नहीं होगी") && videoHtml.includes("data-book-wedding-video-only"));

  const c12x18 = albumMod.calculateWeddingAlbumPrice({ sizeId: "12x18", paperId: "glossy", sheets: 20, coverId: "leather", boxId: "premium" });
  assert.equal(c12x18.finalTotal, 200 * 20 + 1000 + 750);
  const c12x24 = albumMod.calculateWeddingAlbumPrice({ sizeId: "12x24", paperId: "embossed", sheets: 25, coverId: "acrylic", boxId: "luxury" });
  assert.equal(c12x24.finalTotal, 550 * 25 + 2000 + 1350);
  const c14x18 = albumMod.calculateWeddingAlbumPrice({ sizeId: "14x18", paperId: "metallic", sheets: 30, coverId: "designer", boxId: "premium" });
  assert.equal(c14x18.finalTotal, 400 * 30 + 2050 + 900);
  const c12x36 = albumMod.calculateWeddingAlbumPrice({ sizeId: "12x36", paperId: "embossed", sheets: 40, coverId: "luxury", boxId: "luxury" });
  assert.equal(c12x36.finalTotal, 800 * 40 + 4500 + 2000);

  const designerHiHtml = albumMod.renderWeddingAlbumDesignerHtml({ lang: "hi" });
  assert.ok(designerHiHtml.includes("ग्लॉसी (Glossy)"), "Quick paper chips must render Hindi labelHi when lang === hi");
  assert.ok(designerHiHtml.includes("लेदर कवर (Leather Cover)") && designerHiHtml.includes("प्रीमियम बॉक्स (Premium Box)"));

  const compactCatHtml = catAlbumMod.renderWeddingAlbumCatalogueHtml({ isCollapsed: true, lang: "hi" });
  assert.ok(compactCatHtml.includes('data-testid="wedding-album-compact-strip"') && compactCatHtml.includes('data-catalogue-collapse-toggle="true"'));
  assert.ok(!compactCatHtml.includes('data-testid="wedding-album-catalogue-grid"'));

  // 9. DOM hosts, i18n EN/HI parity, SW precache, preserved font sizes & both themes in CSS
  assert.ok(indexHtml.includes('id="catalogStatsStrip"') && indexHtml.includes('id="catalogQuickFiltersHost"') && indexHtml.includes('id="catalogBudgetSortHost"'));
  assert.equal(Object.keys(i18nMod.TRANSLATIONS.en).length, Object.keys(i18nMod.TRANSLATIONS.hi).length, "EN and HI translation keys must stay 1:1 matched");
  assert.ok(swJs.includes('"/js/catalog-controls.js"'));
  assert.match(swJs, /star-artist-pwa-v(12[4-9]|1[3-9]\d|[2-9]\d{2,})/);
  assert.ok(stylesCss.includes("--font-size-xs: 0.78rem;") && stylesCss.includes("--font-size-sm: 0.85rem;") && stylesCss.includes("--font-size-body: 0.95rem;"));
  assert.ok(stylesCss.includes(".catalog-horizontal-scroll") && stylesCss.includes('[data-theme="light"] .catalog-stat-pill'));
});

test("33. Phase 3 Remaining Pages Update — i18n parity, Gallery Search & Empty State, Quick-Jump Bars, Collapsible Notification Push Settings, Light Theme & Mobile Scrollable Rails, and Preservation", async () => {
  const i18nMod = await import(pathToFileURL(path.join(WEB_DIR, "js/i18n.js")).href);
  const stylesCss = fs.readFileSync(path.join(WEB_DIR, "styles.css"), "utf8");

  // 1. Booking, Models, Companies, Creators, Gallery, Pro Network, Admin, Notifications i18n bindings & EN===HI key parity
  const enKeys = Object.keys(i18nMod.TRANSLATIONS.en).sort();
  const hiKeys = Object.keys(i18nMod.TRANSLATIONS.hi).sort();
  assert.deepEqual(enKeys, hiKeys, "EN and HI keys must stay strictly 1:1 matched");
  for (const key of [
    "bookingEyebrow",
    "bookingCatSelectorTitle",
    "bookingTimeOpt1130",
    "modelsEyebrow",
    "modelJumpFormBtn",
    "modelJumpDashboardBtn",
    "companyStep1Jump",
    "companyStep2Jump",
    "companyStep3Jump",
    "galleryEyebrow",
    "gallerySearchPlaceholder",
    "galleryEmptyTitle",
    "proCatPhotographer",
    "adminStatBookings",
    "adminStatModels",
    "adminGalleryApproveBtn",
    "notifPushSettingsTitle",
    "notifPushStatusGranted"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN key ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI key ${key}`);
  }

  // 2. HTML UI enhancements mounted in remaining views
  for (const id of [
    "modelQuickJumpBar",
    "modelDashboardPanel",
    "companyStepJumpBar",
    "companyRegistrationCard",
    "gallerySearchBarWrap",
    "gallerySearchInput",
    "gallerySearchClearBtn",
    "galleryResultsMeta",
    "galleryResetFilterBtn",
    "notifPushSettingsDetails",
    "notifPushPermissionBadge",
    "notifPushPermissionStatus",
    "notifPushEnableBtn"
  ]) {
    assert.ok(indexHtml.includes(`id="${id}"`), `Missing Phase 3 HTML element #${id}`);
  }
  assert.ok(!indexHtml.includes('<details id="notifPushSettingsDetails" open'), "Notification Push settings must stay collapsed by default below inbox");

  // 3. Gallery search + empty state + quick-jump + localized admin gallery in app.js while preserving Test 5 literals
  assert.ok(appJs.includes("function filterGalleryVisibleItems()"));
  assert.ok(appJs.includes("function resetGalleryFilters()"));
  assert.ok(appJs.includes("function syncNotificationPushStatusUi()"));
  assert.ok(appJs.includes("Total Bookings") && appJs.includes("18+ Models"));
  assert.ok(appJs.includes('t("adminGalleryApproveBtn")') && appJs.includes('t("adminGalleryEmpty")'));

  // 4. Light Theme contrast & Mobile scrollable rails + bottom-nav safe clearance while preserving Typography Scale
  assert.ok(stylesCss.includes('[data-theme="light"] .btn-danger'));
  assert.ok(stylesCss.includes('[data-theme="light"] .portal-denied-banner'));
  assert.ok(stylesCss.includes('[data-theme="light"] .portal-private-lock'));
  assert.ok(stylesCss.includes(".quick-jump-bar") && stylesCss.includes(".gallery-search-toolbar"));
  assert.ok(stylesCss.includes(".notif-push-settings-card") && stylesCss.includes(".pro-network-tabs"));
  assert.ok(stylesCss.includes("padding-bottom: 164px;"));
  assert.ok(stylesCss.includes("--font-size-xs: 0.78rem;") && stylesCss.includes("--font-size-sm: 0.85rem;") && stylesCss.includes("--font-size-body: 0.95rem;"));

  // 5. Strict safety preservation: UPI ID, Admin bar removal, exact static wa.me count (5), SW v125
  assert.ok(indexHtml.includes("9812890081@ybl"));
  assert.ok(!indexHtml.includes("adminVerifiedBar") && !stylesCss.includes(".admin-verified-bar"));
  const waLinks = indexHtml.match(/href="https:\/\/wa\.me\/919541024098/g) || [];
  assert.equal(waLinks.length, 5, "Static WhatsApp anchor count in web/index.html must remain 5");
  assert.ok(swJs.includes('const CACHE_VERSION = "star-artist-pwa-v125";'));
});


