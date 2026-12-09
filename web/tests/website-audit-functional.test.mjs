import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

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
  assert.match(swJs, /const CACHE_VERSION = "star-artist-pwa-v10[5-9]"/, "sw.js CACHE_VERSION must be v105+");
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

