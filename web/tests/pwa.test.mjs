import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const rootDir = path.resolve(import.meta.dirname, "../..");
const webDir = path.join(rootDir, "web");

test("PWA manifest.webmanifest is valid and all referenced PNG icons exist", () => {
  const manifestPath = path.join(webDir, "manifest.webmanifest");
  assert.ok(fs.existsSync(manifestPath), "manifest.webmanifest must exist");

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.name, "STAR ARTIST STUDIO");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.background_color, "#0C0C0C");
  assert.equal(manifest.theme_color, "#0C0C0C");

  const sizes = manifest.icons.map((i) => i.sizes);
  assert.ok(sizes.includes("192x192"), "Must include 192x192 icon");
  assert.ok(sizes.includes("512x512"), "Must include 512x512 icon");
  assert.ok(
    manifest.icons.some((i) => String(i.purpose || "").includes("maskable")),
    "Must include maskable icon for Android adaptive Add to Home Screen"
  );

  for (const icon of manifest.icons) {
    const filePath = path.join(webDir, icon.src.replace(/^\//, ""));
    assert.ok(fs.existsSync(filePath), `Icon asset missing: ${icon.src}`);
    assert.ok(fs.statSync(filePath).size > 1000, `Icon asset empty: ${icon.src}`);
  }
});

test("Service Worker sw.js pre-caches only existing local assets and bypasses Firebase APIs", () => {
  const swText = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(swText.includes("firestore.googleapis.com"), "Must bypass Firestore traffic");
  assert.ok(swText.includes("identitytoolkit.googleapis.com"), "Must bypass Firebase Auth traffic");
  assert.ok(swText.includes("/__/"), "Must bypass Firebase Hosting auto-init endpoint");

  const urlMatch = swText.match(/const APP_SHELL_URLS = \[([\s\S]*?)\];/);
  assert.ok(urlMatch, "APP_SHELL_URLS must be defined");
  const urls = [...urlMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(urls.length >= 10, "App shell must cache HTML, JS, CSS, icons, and studio images");

  for (const url of urls) {
    if (url === "/") continue;
    const targetPath = path.join(webDir, url.replace(/^\//, ""));
    assert.ok(fs.existsSync(targetPath), `SW cached asset missing on disk: ${url}`);
  }
});

test("web/js/data.js preserves official Studio details, named Firestore DB, and catalog", async () => {
  const dataMod = await import(pathToFileURL(path.join(webDir, "js/data.js")).href);
  assert.equal(dataMod.STUDIO_CONTACT.studioName, "STAR ARTIST STUDIO");
  assert.equal(dataMod.STUDIO_CONTACT.mobileNumber, "9812890081");
  assert.equal(dataMod.STUDIO_CONTACT.adminEmail, "chanderstudio0@gmail.com");
  assert.equal(
    dataMod.FIREBASE_PROJECT_DEFAULTS.databaseId,
    "ai-studio-android-stararti-4ffde0d6-02fd-4194-8e31-3359a6b9588b"
  );
  assert.equal(dataMod.STUDIO_SERVICES.length, 9);
});

test("web/js/i18n.js has matching English and Hindi keys", async () => {
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const enKeys = Object.keys(i18nMod.TRANSLATIONS.en).sort();
  const hiKeys = Object.keys(i18nMod.TRANSLATIONS.hi).sort();
  assert.deepEqual(enKeys, hiKeys, "EN and HI translation keys must match");
});

test("firebase.json preserves named Firestore database and configures free Hosting", () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(rootDir, "firebase.json"), "utf8"));
  assert.equal(
    cfg.firestore[0].database,
    "ai-studio-android-stararti-4ffde0d6-02fd-4194-8e31-3359a6b9588b"
  );
  assert.equal(cfg.hosting.public, "web");
});

test(".firebaserc maps default project to gen-lang-client-0548683163 and web/index.html exists", () => {
  const rcPath = path.join(rootDir, ".firebaserc");
  assert.ok(fs.existsSync(rcPath), ".firebaserc must exist");
  const rc = JSON.parse(fs.readFileSync(rcPath, "utf8"));
  assert.equal(rc.projects.default, "gen-lang-client-0548683163");

  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(html.includes('href="/manifest.webmanifest"'), "index.html must link manifest");
  assert.ok(html.includes('href="/styles.css"'), "index.html must link stylesheet");
  assert.ok(html.includes('src="/js/app.js"'), "index.html must load main app module");
  assert.ok(html.includes("mailto:chanderstudio0@gmail.com"), "index.html must link official studio email");
});

test("No hardcoded API keys inside web source files", () => {
  const filesToScan = [
    path.join(webDir, "index.html"),
    path.join(webDir, "sw.js"),
    path.join(webDir, "js/admin-models.js"),
    path.join(webDir, "js/app.js"),
    path.join(webDir, "js/booking-status.js"),
    path.join(webDir, "js/catalog-reviews.js"),
    path.join(webDir, "js/data.js"),
    path.join(webDir, "js/exif-reader.js"),
    path.join(webDir, "js/firebase.js"),
    path.join(webDir, "js/gallery-share.js"),
    path.join(webDir, "js/i18n.js"),
    path.join(webDir, "js/image-upload.js"),
    path.join(webDir, "js/lazy-images.js"),
    path.join(webDir, "js/newsletter.js"),
    path.join(webDir, "js/offline-sync.js"),
    path.join(webDir, "js/testimonials.js"),
    path.join(webDir, "js/tier-info.js"),
    path.join(webDir, "js/wedding-packages.js")
  ];
  for (const file of filesToScan) {
    const content = fs.readFileSync(file, "utf8");
    assert.ok(!/AIza[0-9A-Za-z_-]{20,}/.test(content), `Found hardcoded API key in ${file}`);
  }
});

test("Booking status badges support Confirmed, Pending, Completed, and Cancelled with accessible markup & CSS", async () => {
  const statusMod = await import(pathToFileURL(path.join(webDir, "js/booking-status.js")).href);
  const sample = [
    { id: "1", status: "Confirmed" },
    { id: "2", status: "Pending" },
    { id: "3", status: "Completed" },
    { id: "4", status: "Cancelled" },
    { id: "5", status: "" }
  ];

  assert.equal(statusMod.normalizeBookingStatus("confirmed"), "Confirmed");
  assert.equal(statusMod.normalizeBookingStatus("PENDING"), "Pending");
  assert.equal(statusMod.normalizeBookingStatus("completed"), "Completed");
  assert.equal(statusMod.normalizeBookingStatus("canceled"), "Cancelled");
  assert.equal(statusMod.normalizeBookingStatus(""), "Pending");

  const summary = statusMod.summarizeBookingStatuses(sample);
  assert.deepEqual(summary, {
    total: 5,
    confirmed: 1,
    pending: 2,
    completed: 1,
    cancelled: 1
  });

  assert.equal(statusMod.filterBookingsByStatus(sample, "completed").length, 1);
  assert.equal(statusMod.filterBookingsByStatus(sample, "all").length, 5);

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(html.includes('id="myBookingsStatusBar"'), "Booking view must include status filter bar");

  for (const status of ["Confirmed", "Pending", "Completed", "Cancelled"]) {
    const enMeta = statusMod.getBookingStatusMeta(status, "en");
    const hiMeta = statusMod.getBookingStatusMeta(status, "hi");
    const badgeHtml = statusMod.renderBookingStatusBadgeHtml(status, "en");
    assert.equal(enMeta.label, status);
    assert.ok(hiMeta.label.includes(status));
    assert.ok(badgeHtml.includes(`class="badge status-badge ${enMeta.cssClass}"`));
    assert.ok(badgeHtml.includes(`data-booking-status="${enMeta.key}"`));
    assert.ok(badgeHtml.includes("<svg"));
    assert.ok(css.includes(`.badge.${enMeta.cssClass}`), `CSS missing rule for .badge.${enMeta.cssClass}`);
    assert.ok(css.includes(`.booking-item-card.${enMeta.cardClass}`), `CSS missing card accent for ${enMeta.cardClass}`);
  }
});

test("Service catalog star rating & comment module validates, filters, summarizes, and renders accessible HTML + CSS", async () => {
  const reviewsMod = await import(pathToFileURL(path.join(webDir, "js/catalog-reviews.js")).href);
  const dataMod = await import(pathToFileURL(path.join(webDir, "js/data.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);

  const fashionPkg = dataMod.STUDIO_SERVICES.find((p) => p.id === "pkg_photo_fashion");
  assert.ok(fashionPkg, "pkg_photo_fashion must exist in catalog data");
  assert.equal(reviewsMod.catalogReviewBookingId(fashionPkg.id), "catalog_pkg_photo_fashion");

  // Validation rules match Firestore reviews constraints (1..5 rating, 5..1000 chars comment)
  assert.ok(reviewsMod.validateCatalogReview(0, "Great studio"), "Rating 0 must fail");
  assert.ok(reviewsMod.validateCatalogReview(5, "hi"), "Comment < 5 chars must fail");
  assert.equal(reviewsMod.validateCatalogReview(4, "Amazing editorial lighting!"), null);

  const sampleReviews = [
    {
      id: "u1_catalog_pkg_photo_fashion",
      userId: "u1",
      bookingId: "catalog_pkg_photo_fashion",
      reviewerName: "Aarav",
      serviceType: fashionPkg.recommendedServiceType,
      rating: 5,
      comment: "Crisp lighting and editorial direction!"
    },
    {
      id: "bk_99",
      userId: "u2",
      bookingId: "bk_99",
      reviewerName: "Meera",
      serviceType: `${fashionPkg.recommendedServiceType} - Pro`,
      rating: 4,
      comment: "Loved the backdrop and fast turnaround."
    },
    {
      id: "u3_catalog_pkg_video_music",
      userId: "u3",
      bookingId: "catalog_pkg_video_music",
      reviewerName: "Kabir",
      serviceType: "Music Video Production",
      rating: 5,
      comment: "Different package comment"
    }
  ];

  const matched = reviewsMod.filterReviewsForPackage(sampleReviews, fashionPkg);
  assert.equal(matched.length, 2);

  const summary = reviewsMod.summarizePackageReviews(matched);
  assert.equal(summary.count, 2);
  assert.equal(summary.formattedAverage, "4.5");

  const html = reviewsMod.renderCatalogFeedbackHtml({
    pkg: fashionPkg,
    reviews: sampleReviews,
    existingReview: matched[0],
    isExpanded: true,
    draftRating: 4,
    draftComment: "Superb studio session",
    lang: "en",
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k,
    interactive: true
  });

  assert.ok(html.includes('data-toggle-catalog-reviews="pkg_photo_fashion"'));
  assert.ok(html.includes('data-rate-pkg="pkg_photo_fashion"'));
  assert.ok(html.includes('data-rate-value="4"'));
  assert.ok(html.includes('data-review-comment="pkg_photo_fashion"'));
  assert.ok(html.includes('data-submit-catalog-review="pkg_photo_fashion"'));
  assert.ok(html.includes("4.5 (2)"));
  assert.ok(html.includes("Crisp lighting and editorial direction!"));
  assert.ok(html.includes("<svg"));

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".catalog-feedback-box",
    ".catalog-rating-pill",
    ".star-picker-btn",
    ".catalog-review-item",
    ".read-only-stars"
  ]) {
    assert.ok(css.includes(selector), `CSS missing rule for ${selector}`);
  }
});

test("Admin model verification & Official Studio Roster module enforces manual check, rejection notes, and filtering", async () => {
  const adminModelsMod = await import(pathToFileURL(path.join(webDir, "js/admin-models.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);

  const sampleModels = [
    {
      id: "m_pending",
      fullName: "Anya Kapoor",
      age: 22,
      gender: "Female",
      city: "Sirsa",
      phoneNumber: "9812890081",
      skills: "Runway, Editorial",
      portfolioUrls: "https://instagram.com/anya_model",
      consentGiven: true,
      status: "pending",
      adminNotes: ""
    },
    {
      id: "m_roster",
      fullName: "Kabir Gill",
      age: 25,
      gender: "Male",
      city: "Hisar",
      phoneNumber: "9541024098",
      skills: "Commercial",
      consentGiven: true,
      status: "approved",
      adminNotes: "Official Roster"
    },
    {
      id: "m_rejected",
      fullName: "Rohan Das",
      age: 19,
      gender: "Male",
      city: "Delhi",
      phoneNumber: "9988776655",
      skills: "Print",
      consentGiven: true,
      status: "rejected",
      adminNotes: "Incomplete portfolio"
    }
  ];

  const counts = adminModelsMod.summarizeModelApplications(sampleModels);
  assert.deepEqual(counts, { total: 3, pending: 1, roster: 1, rejected: 1 });

  assert.equal(adminModelsMod.filterModelApplications(sampleModels, "pending").length, 1);
  assert.equal(adminModelsMod.filterModelApplications(sampleModels, "approved")[0].id, "m_roster");
  assert.equal(adminModelsMod.filterModelApplications(sampleModels, "rejected")[0].id, "m_rejected");
  assert.equal(adminModelsMod.filterModelApplications(sampleModels, "all", "anya").length, 1);

  // Verification gate rules
  assert.ok(
    adminModelsMod.validateManualModelVerification({
      status: "approved",
      age: 22,
      consentGiven: true,
      checklistConfirmed: false,
      adminNotes: ""
    }),
    "Must block roster verification when manual checklist is unchecked"
  );
  assert.ok(
    adminModelsMod.validateManualModelVerification({
      status: "approved",
      age: 17,
      consentGiven: true,
      checklistConfirmed: true,
      adminNotes: ""
    }),
    "Must block under-18 applicant from roster"
  );
  assert.equal(
    adminModelsMod.validateManualModelVerification({
      status: "approved",
      age: 22,
      consentGiven: true,
      checklistConfirmed: true,
      adminNotes: "Verified for roster"
    }),
    null
  );
  assert.ok(
    adminModelsMod.validateManualModelVerification({
      status: "rejected",
      age: 22,
      consentGiven: true,
      checklistConfirmed: false,
      adminNotes: ""
    }),
    "Must require brief reason before rejecting"
  );
  assert.equal(
    adminModelsMod.validateManualModelVerification({
      status: "rejected",
      age: 22,
      consentGiven: true,
      checklistConfirmed: false,
      adminNotes: "Incomplete portfolio link"
    }),
    null
  );

  const html = adminModelsMod.renderAdminModelsSectionHtml({
    models: sampleModels,
    filter: "pending",
    searchQuery: "",
    drafts: {},
    lang: "en",
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k
  });

  assert.ok(html.includes('data-adm-model-filter="pending"'));
  assert.ok(html.includes('data-adm-model-filter="approved"'));
  assert.ok(html.includes('data-adm-model-check="m_pending"'));
  assert.ok(html.includes('data-adm-model-notes="m_pending"'));
  assert.ok(html.includes('data-adm-mdl-st="approved"'));
  assert.ok(html.includes('data-adm-mdl-st="rejected"'));
  assert.ok(html.includes("1 Official Roster"));

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".admin-verification-banner",
    ".admin-model-card",
    ".admin-checklist-row",
    ".roster-verified-banner"
  ]) {
    assert.ok(css.includes(selector), `CSS missing rule for ${selector}`);
  }
});

test("web/index.html <head> contains valid LocalBusiness JSON-LD structured data for Sirsa, Haryana", () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const headMatch = html.match(/<head>([\s\S]*?)<\/head>/i);
  assert.ok(headMatch, "index.html must have a <head> section");

  const ldMatch = headMatch[1].match(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  assert.ok(ldMatch, "<head> must include application/ld+json structured data");

  const jsonLd = JSON.parse(ldMatch[1]);
  assert.equal(jsonLd["@context"], "https://schema.org");
  assert.equal(jsonLd["@type"], "LocalBusiness");
  assert.equal(jsonLd.name, "STAR ARTIST STUDIO");
  assert.equal(jsonLd.email, "chanderstudio0@gmail.com");
  assert.equal(jsonLd.address.addressLocality, "Sirsa");
  assert.equal(jsonLd.address.addressRegion, "Haryana");
  assert.equal(jsonLd.address.postalCode, "125102");
  assert.equal(jsonLd.address.addressCountry, "IN");
});

test("Homepage Connect section includes Instagram, Facebook, and LinkedIn icons & external profile links", async () => {
  const dataMod = await import(pathToFileURL(path.join(webDir, "js/data.js")).href);
  assert.equal(dataMod.STUDIO_CONTACT.socialLinks.instagram, "https://www.instagram.com/starartiststudio");
  assert.equal(dataMod.STUDIO_CONTACT.socialLinks.facebook, "https://www.facebook.com/starartiststudio");
  assert.equal(dataMod.STUDIO_CONTACT.socialLinks.linkedin, "https://www.linkedin.com/company/star-artist-studio");

  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(html.includes('id="homeConnectSection"'), "Homepage must contain Connect section");
  assert.ok(html.includes('id="connectHeading"'), "Connect section must have heading");
  assert.ok(html.includes('href="https://www.instagram.com/starartiststudio"'), "Must link Instagram profile");
  assert.ok(html.includes('href="https://www.facebook.com/starartiststudio"'), "Must link Facebook profile");
  assert.ok(html.includes('href="https://www.linkedin.com/company/star-artist-studio"'), "Must link LinkedIn profile");
  assert.ok(html.includes('aria-label="Star Artist Studio on Instagram"'));
  assert.ok(html.includes('aria-label="Star Artist Studio on Facebook"'));
  assert.ok(html.includes('aria-label="Star Artist Studio on LinkedIn"'));

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".connect-section",
    ".social-connect-grid",
    ".social-link-btn",
    ".social-icon-badge.is-instagram",
    ".social-icon-badge.is-facebook",
    ".social-icon-badge.is-linkedin",
    "@keyframes socialBtnPulse",
    "@keyframes socialIconShake"
  ]) {
    assert.ok(css.includes(selector), `CSS missing Connect rule for ${selector}`);
  }
});

test("Service catalog tier-info module renders tooltips, info badges, and Essential/Pro/Flagship guide", async () => {
  const dataMod = await import(pathToFileURL(path.join(webDir, "js/data.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const tierMod = await import(pathToFileURL(path.join(webDir, "js/tier-info.js")).href);

  const pkg = dataMod.STUDIO_SERVICES[0];
  const proTier = pkg.tiers.find((t) => t.id === "pro") || pkg.tiers[0];
  const escape = (s) => String(s ?? "");

  const html = tierMod.renderCatalogTierSectionHtml({
    pkg,
    activeTier: proTier,
    isGuideExpanded: true,
    lang: "en",
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k,
    escapeHtml: escape
  });

  assert.ok(html.includes('data-tooltip="'), "Tier buttons must expose descriptive data-tooltip attributes");
  assert.ok(html.includes('data-active-tier-info="pkg_photo_fashion"'), "Must render active tier info badge");
  assert.ok(html.includes('data-tier-guide-pkg="pkg_photo_fashion"'), "Must render Tier Info toggle button");
  assert.ok(html.includes('data-tier-guide-panel="pkg_photo_fashion"'), "Must render expanded tier guide panel");
  assert.ok(html.includes("CORE SESSION"), "Essential info badge must appear");
  assert.ok(html.includes("MOST POPULAR"), "Pro info badge must appear");
  assert.ok(html.includes("FULL VIP"), "Flagship info badge must appear");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".tier-guide-toggle",
    ".tier-tab.has-tier-tooltip",
    ".tier-info-badge",
    ".tier-guide-panel"
  ]) {
    assert.ok(css.includes(selector), `CSS missing tier info rule for ${selector}`);
  }
});

test("Footer Newsletter section exists in index.html and captures workshop email subscriptions cleanly", async () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(html.includes('<footer id="siteFooter"'), "index.html must include semantic <footer>");
  assert.ok(html.includes('id="footerNewsletterSection"'), "Footer must contain Newsletter section");
  assert.ok(html.includes('id="newsletterHeading"'), "Newsletter section must have heading");
  assert.ok(html.includes('id="newsletterForm"'), "Newsletter section must include form");
  assert.ok(html.includes('id="newsletterFormFields"'), "Newsletter form must wrap inputs in #newsletterFormFields");
  assert.ok(html.includes('id="newsletterSuccessNotice"') && html.includes("Thank you for subscribing!"), "Newsletter must include Thank you for subscribing! notice");
  assert.ok(html.includes('id="newsletterEmail"') && html.includes('type="email"'), "Newsletter must include email input");
  assert.ok(html.includes('id="newsletterErrorMsg"') && html.includes('role="alert"'), "Newsletter must include accessible error display");
  assert.ok(html.includes('id="newsletterSubscribeBtn"') && html.includes("Subscribe"), "Newsletter must include Subscribe button");

  const newsletterMod = await import(pathToFileURL(path.join(webDir, "js/newsletter.js")).href);
  assert.ok(newsletterMod.EMAIL_REGEX instanceof RegExp, "Must export EMAIL_REGEX");

  // Real-time input validation states
  assert.equal(newsletterMod.evaluateNewsletterEmailInput("", "en", { allowEmpty: true }).state, "idle");
  assert.equal(newsletterMod.evaluateNewsletterEmailInput("", "en", { allowEmpty: false }).state, "invalid");
  assert.equal(newsletterMod.evaluateNewsletterEmailInput("artist", "en").state, "invalid");
  assert.equal(newsletterMod.evaluateNewsletterEmailInput("artist@", "en").state, "invalid");
  assert.equal(newsletterMod.evaluateNewsletterEmailInput("artist@domain", "en").state, "invalid");
  assert.equal(newsletterMod.evaluateNewsletterEmailInput("a b@domain.com", "en").state, "invalid");
  assert.equal(newsletterMod.evaluateNewsletterEmailInput("a..b@domain.com", "en").state, "invalid");

  const validEval = newsletterMod.evaluateNewsletterEmailInput("  Artist.Sirsa+26@Studio.IN ", "en");
  assert.equal(validEval.state, "valid");
  assert.equal(validEval.isValid, true);
  assert.equal(validEval.normalizedEmail, "artist.sirsa+26@studio.in");
  assert.equal(validEval.error, "");

  const hiInvalid = newsletterMod.evaluateNewsletterEmailInput("invalid-email", "hi");
  assert.equal(hiInvalid.state, "invalid");
  assert.ok(hiInvalid.error.length > 0);

  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, v)
  };

  const bad = newsletterMod.saveNewsletterSubscription({ email: "not-an-email", lang: "en", storage: mockStorage });
  assert.equal(bad.ok, false);
  assert.ok(bad.error, "Invalid email must return an error message");

  const first = newsletterMod.saveNewsletterSubscription({ email: "  Artist@Example.COM ", lang: "en", storage: mockStorage });
  assert.equal(first.ok, true);
  assert.equal(first.alreadySubscribed, false);
  assert.equal(first.entry.email, "artist@example.com");
  assert.equal(first.entry.interest, "studio_workshops");
  assert.equal(first.subscribers.length, 1);

  const duplicate = newsletterMod.saveNewsletterSubscription({ email: "artist@example.com", lang: "en", storage: mockStorage });
  assert.equal(duplicate.ok, true);
  assert.equal(duplicate.alreadySubscribed, true);
  assert.equal(duplicate.subscribers.length, 1);

  // Temporary success state replaces form inputs and restores after timer
  const makeFakeEl = (initialClasses = []) => {
    const set = new Set(initialClasses);
    return {
      textContent: "",
      classList: {
        add: (c) => set.add(c),
        remove: (c) => set.delete(c),
        contains: (c) => set.has(c)
      }
    };
  };
  const fieldsEl = makeFakeEl([]);
  const successEl = makeFakeEl(["hidden"]);
  const detailEl = makeFakeEl([]);
  let scheduledCb = null;
  let scheduledMs = 0;
  let restoredCalled = false;

  newsletterMod.showTemporaryNewsletterSuccess({
    fieldsEl,
    successEl,
    detailEl,
    detailText: "Workshop updates enabled (artist@example.com)",
    durationMs: 4000,
    scheduleTimeout: (cb, ms) => {
      scheduledCb = cb;
      scheduledMs = ms;
      return 101;
    },
    cancelTimeout: () => {},
    onRestore: () => {
      restoredCalled = true;
    }
  });

  assert.equal(fieldsEl.classList.contains("hidden"), true, "Form fields must be hidden during temporary success state");
  assert.equal(successEl.classList.contains("hidden"), false, "Success notice must be visible during temporary success state");
  assert.equal(detailEl.textContent, "Workshop updates enabled (artist@example.com)");
  assert.equal(scheduledMs, 4000);

  scheduledCb();
  assert.equal(successEl.classList.contains("hidden"), true, "Success notice must hide after timeout");
  assert.equal(fieldsEl.classList.contains("hidden"), false, "Form fields must reappear after timeout");
  assert.equal(restoredCalled, true, "onRestore callback must run after timeout");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".site-footer",
    ".newsletter-card",
    ".newsletter-input-row",
    ".newsletter-email-input.is-invalid",
    ".newsletter-email-input.is-valid",
    ".newsletter-error",
    ".newsletter-success-notice",
    ".newsletter-success-icon",
    ".newsletter-status"
  ]) {
    assert.ok(css.includes(selector), `CSS missing footer newsletter rule for ${selector}`);
  }
});

test("Lazy-load blur-up placeholder module covers all catalog and gallery images cleanly", async () => {
  const dataMod = await import(pathToFileURL(path.join(webDir, "js/data.js")).href);
  const lazyMod = await import(pathToFileURL(path.join(webDir, "js/lazy-images.js")).href);

  for (const pkg of dataMod.STUDIO_SERVICES) {
    assert.ok(pkg.imageUrl && pkg.imageUrl.startsWith("/images/"), `Service ${pkg.id} missing imageUrl`);
    const diskPath = path.join(webDir, pkg.imageUrl.replace(/^\//, ""));
    assert.ok(fs.existsSync(diskPath), `Service catalog image missing on disk: ${pkg.imageUrl}`);
  }

  const markup = lazyMod.renderLazyBlurImageHtml({
    src: "/images/gallery-fashion.jpg",
    alt: "High-Fashion Editorial",
    aspectClass: "is-catalog-cover"
  });
  assert.ok(markup.includes('class="blur-up-media is-catalog-cover"'));
  assert.ok(markup.includes('loading="lazy"'));
  assert.ok(markup.includes('decoding="async"'));
  assert.ok(markup.includes('data-src="/images/gallery-fashion.jpg"'));
  assert.ok(markup.includes('src="data:image/svg+xml;charset=utf-8,'));
  assert.ok(markup.includes("blur-up-shimmer"));

  const listeners = new Map();
  const classSet = new Set(["lazy-blur-img"]);
  const containerClassSet = new Set(["blur-up-media"]);
  const attrs = { src: "data:image/svg+xml;charset=utf-8,stub", "data-src": "/images/gallery-fashion.jpg" };
  const fakeContainer = {
    classList: { add: (c) => containerClassSet.add(c), has: (c) => containerClassSet.has(c) }
  };
  const fakeImg = {
    complete: false,
    naturalWidth: 0,
    getAttribute: (k) => attrs[k] ?? null,
    setAttribute: (k, v) => {
      attrs[k] = v;
    },
    removeAttribute: (k) => {
      delete attrs[k];
    },
    addEventListener: (ev, fn) => listeners.set(ev, fn),
    closest: () => fakeContainer,
    classList: { add: (c) => classSet.add(c), has: (c) => classSet.has(c) }
  };

  let observedImg = null;
  let unobserved = false;
  let capturedCallback = null;
  class FakeObserver {
    constructor(cb) {
      capturedCallback = cb;
    }
    observe(target) {
      observedImg = target;
    }
    unobserve() {
      unobserved = true;
    }
  }

  const count = lazyMod.initLazyBlurImages({ querySelectorAll: () => [fakeImg] }, FakeObserver);
  assert.equal(count, 1);
  assert.equal(observedImg, fakeImg);

  capturedCallback([{ isIntersecting: true, target: fakeImg }], new FakeObserver(() => {}));
  assert.equal(unobserved, true);
  assert.equal(attrs.src, "/images/gallery-fashion.jpg");
  listeners.get("load")?.();
  assert.equal(attrs["data-src"], undefined);
  assert.ok(classSet.has("is-loaded"), "Image must receive .is-loaded after load");
  assert.ok(containerClassSet.has("is-loaded"), "Container must receive .is-loaded after load");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [".blur-up-media", ".lazy-blur-img", ".lazy-blur-img.is-loaded", ".blur-up-shimmer"]) {
    assert.ok(css.includes(selector), `CSS missing blur-up rule for ${selector}`);
  }
});

test("Homepage testimonial carousel renders client and model feedback, wraps slides, and merges verified reviews", async () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(html.includes('id="homeTestimonialsSection"'), "Homepage must contain testimonial carousel section");
  assert.ok(html.includes('id="homeTestimonialCarousel"'), "Homepage must include testimonial carousel mount");
  assert.ok(html.includes('aria-roledescription="carousel"'), "Testimonial section must expose carousel landmark");

  const testiMod = await import(pathToFileURL(path.join(webDir, "js/testimonials.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);

  assert.ok(testiMod.STUDIO_TESTIMONIALS.length >= 4, "Must include multiple curated client & model testimonials");
  assert.ok(testiMod.STUDIO_TESTIMONIALS.some((x) => x.roleType === "model"), "Must include model testimonials");
  assert.ok(testiMod.STUDIO_TESTIMONIALS.some((x) => x.roleType === "client"), "Must include client testimonials");

  // Index wrapping both forward and backward
  assert.equal(testiMod.getNextSlideIndex(4, 5, 1), 0);
  assert.equal(testiMod.getNextSlideIndex(0, 5, -1), 4);
  assert.equal(testiMod.getNextSlideIndex(2, 5, 1), 3);

  // Merges positive 4-5 star live reviews and excludes low-rating/short noise
  const merged = testiMod.buildCarouselTestimonials(
    [
      {
        id: "rev_1",
        reviewerName: "Neha Sharma",
        serviceType: "Modeling (Portfolio & Comp-Card Shoot)",
        rating: 5,
        comment: "Incredible strobe setup and super supportive casting team!"
      },
      {
        id: "rev_low",
        reviewerName: "Skip",
        serviceType: "Portrait",
        rating: 2,
        comment: "Too short or low rating"
      }
    ],
    "en"
  );
  assert.equal(merged.length, testiMod.STUDIO_TESTIMONIALS.length + 1);
  assert.equal(merged[0].name, "Neha Sharma");
  assert.equal(merged[0].roleType, "model");

  const rendered = testiMod.renderTestimonialCarouselHtml({
    items: merged,
    activeIndex: 0,
    autoplay: true,
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k
  });
  assert.ok(rendered.includes("Neha Sharma"));
  assert.ok(rendered.includes("Incredible strobe setup and super supportive casting team!"));
  assert.ok(rendered.includes("data-testimonial-prev"));
  assert.ok(rendered.includes("data-testimonial-next"));
  assert.ok(rendered.includes('data-testimonial-dot="0"'));
  assert.ok(rendered.includes("data-testimonial-autoplay"));

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".testimonial-section",
    ".testimonial-slide",
    ".testimonial-quote",
    ".testimonial-nav-btn",
    ".testimonial-dot.active"
  ]) {
    assert.ok(css.includes(selector), `CSS missing testimonial rule for ${selector}`);
  }
});

test("Service Worker Background Sync API & offline booking queue validate, register sync tag, format Firestore REST docs, and flush cleanly", async () => {
  const swText = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(swText.includes('self.addEventListener("sync"'), "sw.js must listen for Background Sync 'sync' events");
  assert.ok(swText.includes('const BOOKING_SYNC_TAG = "star-artist-sync-bookings"'), "sw.js must define booking sync tag");
  assert.ok(swText.includes("star-artist-offline-sync-v1"), "sw.js must use shared IndexedDB offline sync database");
  assert.ok(swText.includes("pending_bookings"), "sw.js must read/write pending_bookings store");
  assert.ok(swText.includes("https://firestore.googleapis.com/v1/projects/"), "sw.js must push queued bookings to Firestore REST API");
  assert.ok(swText.includes("BOOKING_SYNC_COMPLETE"), "sw.js must notify clients after Background Sync completes");

  const offlineMod = await import(pathToFileURL(path.join(webDir, "js/offline-sync.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);

  // Validation mirrors firestore.rules isValidBooking()
  assert.ok(
    offlineMod.validateOfflineBookingPayload({
      clientName: "A",
      contactNumber: "9812890081",
      serviceType: "Editorial Portrait",
      preferredDate: "2026-12-01"
    }),
    "Name shorter than 2 chars must fail validation"
  );
  assert.ok(
    offlineMod.validateOfflineBookingPayload({
      clientName: "Priya Sharma",
      contactNumber: "12345",
      serviceType: "Editorial Portrait",
      preferredDate: "2026-12-01"
    }),
    "Phone shorter than 8 chars must fail validation"
  );
  assert.equal(
    offlineMod.validateOfflineBookingPayload({
      clientName: "Priya Sharma",
      contactNumber: "+91 9812890081",
      serviceType: "Cinematic Wedding Package - Pro",
      preferredDate: "2026-12-15",
      preferredTime: "11:30 AM",
      location: "Studio (Talwara Khurd)",
      notes: "Golden hour portraits"
    }),
    null
  );

  // Endpoint & Firestore REST v1 document formatting
  const endpoint = offlineMod.buildFirestoreBookingsEndpoint();
  assert.equal(
    endpoint,
    "https://firestore.googleapis.com/v1/projects/gen-lang-client-0548683163/databases/ai-studio-android-stararti-4ffde0d6-02fd-4194-8e31-3359a6b9588b/documents/bookings"
  );

  const record = offlineMod.createQueuedBookingRecord({
    payload: {
      clientName: "Priya Sharma",
      contactNumber: "+91 9812890081",
      serviceType: "Editorial Portrait - Pro",
      preferredDate: "2026-12-20",
      preferredTime: "04:30 PM",
      location: "Studio (Talwara Khurd)",
      notes: "Warm rim lighting"
    },
    userId: "uid_demo_123",
    authToken: "eyJ_mock_token"
  });

  const fsDoc = offlineMod.buildFirestoreBookingDocument(record, "2026-11-19T12:00:00.000Z");
  assert.equal(fsDoc.fields.userId.stringValue, "uid_demo_123");
  assert.equal(fsDoc.fields.status.stringValue, "Pending");
  assert.equal(fsDoc.fields.clientName.stringValue, "Priya Sharma");
  assert.equal(fsDoc.fields.createdAt.timestampValue, "2026-11-19T12:00:00.000Z");
  assert.equal(fsDoc.fields.updatedAt.timestampValue, "2026-11-19T12:00:00.000Z");

  // Offline error detection
  assert.equal(offlineMod.isLikelyOfflineError(null, false), true);
  assert.equal(offlineMod.isLikelyOfflineError(new Error("Failed to fetch"), true), true);
  assert.equal(offlineMod.isLikelyOfflineError({ code: "unavailable", message: "client is offline" }, true), true);
  assert.equal(offlineMod.isLikelyOfflineError(new Error("Permission denied"), true), false);

  // Background Sync API registration
  const registeredTags = [];
  const syncResult = await offlineMod.registerBookingBackgroundSync({
    ready: Promise.resolve({
      sync: {
        register: async (tag) => {
          registeredTags.push(tag);
        }
      }
    })
  });
  assert.deepEqual(syncResult, { registered: true, mode: "background-sync" });
  assert.deepEqual(registeredTags, [offlineMod.BOOKING_SYNC_TAG]);

  // Client fallback flush pushes queued booking and removes it from queue
  const pushed = [];
  const removed = [];
  const flushResult = await offlineMod.flushQueuedBookingsFromClient({
    queuedRecords: [record],
    isOnline: true,
    createBookingFn: async (payload) => {
      pushed.push(payload);
    },
    removeFn: async (id) => {
      removed.push(id);
    }
  });
  assert.equal(flushResult.syncedCount, 1);
  assert.equal(flushResult.remainingCount, 0);
  assert.equal(pushed.length, 1);
  assert.equal(pushed[0].clientName, "Priya Sharma");
  assert.deepEqual(removed, [record.id]);

  // Queue UI markup & CSS selectors
  const queueHtml = offlineMod.renderOfflineQueueHtml({
    queuedBookings: [record],
    isOnline: false,
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k,
    escapeHtml: (v) => String(v ?? "")
  });
  assert.ok(queueHtml.includes("offline-queue-panel"));
  assert.ok(queueHtml.includes("Editorial Portrait - Pro"));
  assert.ok(queueHtml.includes("data-remove-offline-booking"));

  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(html.includes('id="offlineBookingsQueueBox"'), "index.html must include offline bookings queue container");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [".offline-queue-panel", ".offline-queue-item", ".offline-sync-pill", ".offline-net-chip"]) {
    assert.ok(css.includes(selector), `CSS missing offline sync rule for ${selector}`);
  }
});

test("Filter-bar pill count badges and gallery lightbox Web Share API work cleanly", async () => {
  const dataMod = await import(pathToFileURL(path.join(webDir, "js/data.js")).href);
  const shareMod = await import(pathToFileURL(path.join(webDir, "js/gallery-share.js")).href);

  // 1. Catalog category count badges
  const allCounts = shareMod.countCatalogByCategory(dataMod.STUDIO_SERVICES, "");
  assert.equal(allCounts.all, dataMod.STUDIO_SERVICES.length);
  assert.equal(allCounts.photography + allCounts.modeling + allCounts.production, allCounts.all);
  assert.ok(allCounts.photography > 0);
  assert.ok(allCounts.modeling > 0);
  assert.ok(allCounts.production > 0);

  const bridalCounts = shareMod.countCatalogByCategory(dataMod.STUDIO_SERVICES, "bridal");
  assert.ok(bridalCounts.all >= 1 && bridalCounts.all < allCounts.all);

  // 2. Gallery category count badges
  const galCats = ["All", "Fashion", "Editorial", "Portrait", "Bridal", "Commercial", "Video Reel"];
  const galCounts = shareMod.countGalleryByCategory(dataMod.SHOWCASE_GALLERY_SEEDS, galCats);
  assert.equal(galCounts.All, dataMod.SHOWCASE_GALLERY_SEEDS.length);
  assert.ok(galCounts.Fashion >= 1);

  // 3. Lightbox Web Share API (link share, image file share, AbortError, and clipboard fallback)
  const sampleImg = dataMod.SHOWCASE_GALLERY_SEEDS[0];
  const payload = shareMod.buildGallerySharePayload(sampleImg, "https://gen-lang-client-0548683163.web.app/");
  assert.ok(payload.title.includes(sampleImg.title));
  assert.ok(payload.url.startsWith("https://gen-lang-client-0548683163.web.app/"));

  // Native Web Share link flow
  const sharedCalls = [];
  const linkRes = await shareMod.shareGalleryImage(sampleImg, {
    nav: {
      share: async (data) => {
        sharedCalls.push(data);
      }
    },
    baseUrl: "https://gen-lang-client-0548683163.web.app/"
  });
  assert.equal(linkRes.status, "shared-link");
  assert.equal(sharedCalls.length, 1);
  assert.equal(sharedCalls[0].title, payload.title);

  // Native Web Share Level 2 file attachment flow
  class MockFile {
    constructor(parts, name, opts) {
      this.parts = parts;
      this.name = name;
      this.type = opts?.type || "image/jpeg";
    }
  }
  const fileSharedCalls = [];
  const fileRes = await shareMod.shareGalleryImage(sampleImg, {
    nav: {
      canShare: (d) => Array.isArray(d?.files) && d.files.length === 1,
      share: async (data) => {
        fileSharedCalls.push(data);
      }
    },
    fetchImpl: async () => ({
      ok: true,
      blob: async () => ({ type: "image/jpeg" })
    }),
    FileCtor: MockFile,
    baseUrl: "https://gen-lang-client-0548683163.web.app/"
  });
  assert.equal(fileRes.status, "shared-file");
  assert.equal(fileSharedCalls.length, 1);
  assert.equal(fileSharedCalls[0].files.length, 1);

  // User cancels native share sheet (AbortError)
  const cancelRes = await shareMod.shareGalleryImage(sampleImg, {
    nav: {
      share: async () => {
        const err = new Error("Share canceled");
        err.name = "AbortError";
        throw err;
      }
    },
    baseUrl: "https://gen-lang-client-0548683163.web.app/"
  });
  assert.equal(cancelRes.status, "cancelled");

  // Desktop clipboard fallback when Web Share is unavailable
  let copiedText = "";
  const clipRes = await shareMod.shareGalleryImage(sampleImg, {
    nav: {
      clipboard: {
        writeText: async (txt) => {
          copiedText = txt;
        }
      }
    },
    baseUrl: "https://gen-lang-client-0548683163.web.app/"
  });
  assert.equal(clipRes.status, "copied");
  assert.ok(copiedText.includes(payload.url));

  // 4. Lightbox direct image Download (Blob Object URL & direct link fallback)
  const createdAnchors = [];
  const mockDoc = {
    body: {
      appendChild: () => {},
      removeChild: () => {}
    },
    createElement: (tag) => {
      const el = {
        tag,
        href: "",
        download: "",
        style: {},
        clicked: false,
        removed: false,
        click() {
          this.clicked = true;
        },
        remove() {
          this.removed = true;
        }
      };
      createdAnchors.push(el);
      return el;
    }
  };
  let revokedUrl = "";
  const blobDlRes = await shareMod.downloadGalleryImage(sampleImg, {
    doc: mockDoc,
    fetchImpl: async () => ({
      ok: true,
      blob: async () => ({ type: "image/jpeg" })
    }),
    urlApi: {
      createObjectURL: () => "blob:star-artist/mock-image",
      revokeObjectURL: (u) => {
        revokedUrl = u;
      }
    },
    baseUrl: "https://gen-lang-client-0548683163.web.app/"
  });
  assert.equal(blobDlRes.status, "downloaded-blob");
  assert.ok(blobDlRes.fileName.endsWith(".jpg"));
  assert.equal(createdAnchors[0].href, "blob:star-artist/mock-image");
  assert.equal(createdAnchors[0].download, blobDlRes.fileName);
  assert.equal(createdAnchors[0].clicked, true);
  assert.equal(createdAnchors[0].removed, true);

  // Fallback direct anchor download when fetch fails (e.g. third-party CORS)
  const fallbackDlRes = await shareMod.downloadGalleryImage(sampleImg, {
    doc: mockDoc,
    fetchImpl: async () => {
      throw new Error("CORS blocked");
    },
    urlApi: { createObjectURL: () => "" },
    baseUrl: "https://gen-lang-client-0548683163.web.app/"
  });
  assert.equal(fallbackDlRes.status, "downloaded-link");
  assert.equal(createdAnchors[1].clicked, true);
  assert.equal(createdAnchors[1].href, payload.imageUrl);
  assert.equal(typeof revokedUrl, "string");

  // HTML & CSS verification
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(html.includes('data-cat-count="all"'), "Catalog All filter must include count pill badge");
  assert.ok(html.includes('data-cat-count="photography"'), "Catalog Photography filter must include count pill badge");
  assert.ok(html.includes('data-admin-count="bookings"'), "Admin filter bar must include count pill badge");
  assert.ok(html.includes('id="lightboxDownloadBtn"'), "Gallery lightbox must include Download button");
  assert.ok(html.includes('id="lightboxShareBtn"'), "Gallery lightbox must include Share button");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".filter-count-badge",
    ".chip-btn.active .filter-count-badge",
    ".lightbox-footer",
    ".lightbox-actions",
    ".lightbox-action-btn",
    ".lightbox-share-btn"
  ]) {
    assert.ok(css.includes(selector), `CSS missing rule for ${selector}`);
  }
});

test("Direct device gallery image upload validates files, scales dimensions, enforces Firestore limits, and exposes UI markup", async () => {
  const uploadMod = await import(pathToFileURL(path.join(webDir, "js/image-upload.js")).href);

  // 1. File validation
  assert.equal(uploadMod.validateGalleryImageFile(null).ok, false);
  assert.equal(uploadMod.validateGalleryImageFile({ name: "doc.pdf", type: "application/pdf", size: 2048 }).ok, false);
  assert.equal(uploadMod.validateGalleryImageFile({ name: "empty.jpg", type: "image/jpeg", size: 0 }).ok, false);
  assert.equal(
    uploadMod.validateGalleryImageFile({
      name: "huge.png",
      type: "image/png",
      size: uploadMod.MAX_UPLOAD_FILE_BYTES + 10
    }).ok,
    false
  );
  assert.equal(uploadMod.validateGalleryImageFile({ name: "bridal_shot.jpg", type: "image/jpeg", size: 250000 }).ok, true);
  assert.equal(uploadMod.validateGalleryImageFile({ name: "lookbook.webp", type: "", size: 120000 }).ok, true);

  // 2. Proportional scaling without upscaling
  assert.deepEqual(uploadMod.computeScaledDimensions(2560, 1280, 1280), { width: 1280, height: 640 });
  assert.deepEqual(uploadMod.computeScaledDimensions(900, 600, 1280), { width: 900, height: 600 });
  assert.deepEqual(uploadMod.computeScaledDimensions(1000, 2000, 480), { width: 240, height: 480 });

  // 3. Title suggestion helper
  assert.equal(uploadMod.suggestTitleFromFileName("royal_bridal-portrait_01.JPG"), "royal bridal portrait 01");

  // 4. Submission validation mirrors firestore.rules isValidGallery()
  assert.ok(uploadMod.validateGallerySubmission({ title: "", mediaUrl: "https://example.com/a.jpg" }));
  assert.ok(uploadMod.validateGallerySubmission({ title: "Editorial Shoot", mediaUrl: "" }));
  assert.ok(uploadMod.validateGallerySubmission({ title: "Editorial Shoot", mediaUrl: "javascript:alert(1)" }));
  assert.ok(
    uploadMod.validateGallerySubmission({
      title: "Oversized Photo",
      mediaUrl: "data:image/jpeg;base64," + "A".repeat(uploadMod.FIRESTORE_MEDIA_URL_MAX + 1)
    })
  );
  assert.ok(
    uploadMod.validateGallerySubmission({
      title: "Oversized Thumb",
      mediaUrl: "data:image/jpeg;base64,AAAA",
      thumbnailUrl: "data:image/jpeg;base64," + "B".repeat(uploadMod.FIRESTORE_THUMB_URL_MAX + 1)
    })
  );
  assert.equal(
    uploadMod.validateGallerySubmission({
      title: "Royal Bridal Shoot",
      mediaUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/",
      thumbnailUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRg=="
    }),
    null
  );
  assert.equal(
    uploadMod.validateGallerySubmission({
      title: "Cinema Reel",
      mediaUrl: "https://example.com/reel.mp4"
    }),
    null
  );

  // 5. HTML & CSS verification
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(html.includes('id="galleryUploadDropzone"'), "index.html must include gallery upload dropzone");
  assert.ok(html.includes('id="galleryImageFile"') && html.includes('type="file"') && html.includes('accept="image/*"'), "index.html must include image file input");
  assert.ok(html.includes('id="galleryUploadPreviewBox"'), "index.html must include live image preview container");
  assert.ok(html.includes('id="clearGalleryImageBtn"'), "index.html must include remove photo button");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".gallery-upload-dropzone",
    ".gallery-upload-dropzone.is-dragover",
    ".gallery-upload-preview",
    ".gallery-upload-preview-img",
    ".gallery-upload-meta"
  ]) {
    assert.ok(css.includes(selector), `CSS missing image upload rule for ${selector}`);
  }
});

test("Gallery lightbox CSS filter presets preview styles and bake active filters into downloads", async () => {
  const shareMod = await import(pathToFileURL(path.join(webDir, "js/gallery-share.js")).href);
  const dataMod = await import(pathToFileURL(path.join(webDir, "js/data.js")).href);

  // 1. Presets include Original, Grayscale, Sepia, Vivid, Noir, Golden
  const presetIds = shareMod.LIGHTBOX_FILTER_PRESETS.map((p) => p.id);
  for (const id of ["original", "grayscale", "sepia", "vivid", "noir", "golden"]) {
    assert.ok(presetIds.includes(id), `Missing filter preset: ${id}`);
  }

  // 2. Apply CSS filter preset to an image element
  const attrs = {};
  const fakeImg = {
    style: { filter: "" },
    setAttribute: (k, v) => {
      attrs[k] = v;
    }
  };
  const vividPreset = shareMod.applyLightboxFilterToElement(fakeImg, "vivid");
  assert.equal(vividPreset.id, "vivid");
  assert.ok(fakeImg.style.filter.includes("saturate("));
  assert.equal(attrs["data-active-filter"], "vivid");

  // Unknown preset safely falls back to original
  const fallbackPreset = shareMod.applyLightboxFilterToElement(fakeImg, "unknown_style");
  assert.equal(fallbackPreset.id, "original");
  assert.equal(fakeImg.style.filter, "none");

  // 3. Filtered filename helper appends preset slug cleanly
  assert.equal(shareMod.buildFilteredFileName("editorial.jpg", "original"), "editorial.jpg");
  assert.equal(shareMod.buildFilteredFileName("editorial.jpg", "sepia"), "editorial-sepia.jpg");
  assert.equal(shareMod.buildFilteredFileName("bridal.png", "grayscale"), "bridal-grayscale.png");

  // 4. Filtered download renders through offscreen canvas with ctx.filter applied
  let appliedCanvasFilter = "";
  let drawnDims = null;
  const createdAnchors = [];
  const mockDoc = {
    body: { appendChild: () => {}, removeChild: () => {} },
    createElement: (tag) => {
      if (tag === "canvas") {
        return {
          width: 0,
          height: 0,
          getContext: () => ({
            set filter(val) {
              appliedCanvasFilter = val;
            },
            drawImage: (_img, _x, _y, w, h) => {
              drawnDims = { w, h };
            }
          }),
          toBlob: (cb, mime) => cb({ type: mime || "image/jpeg", filtered: true })
        };
      }
      const el = {
        tag,
        href: "",
        download: "",
        style: {},
        clicked: false,
        click() {
          this.clicked = true;
        },
        remove() {}
      };
      createdAnchors.push(el);
      return el;
    }
  };

  const sampleImg = dataMod.SHOWCASE_GALLERY_SEEDS[0];
  const dlResult = await shareMod.downloadGalleryImage(sampleImg, {
    doc: mockDoc,
    fetchImpl: async () => ({
      ok: true,
      blob: async () => ({ type: "image/jpeg" })
    }),
    urlApi: {
      createObjectURL: () => "blob:star-artist/filtered-sepia",
      revokeObjectURL: () => {}
    },
    loadImageFn: async () => ({ naturalWidth: 1200, naturalHeight: 800 }),
    filterPresetId: "sepia",
    baseUrl: "https://gen-lang-client-0548683163.web.app/"
  });

  assert.equal(dlResult.status, "downloaded-filtered");
  assert.equal(dlResult.filterId, "sepia");
  assert.ok(dlResult.fileName.endsWith("-sepia.jpg"));
  assert.ok(appliedCanvasFilter.includes("sepia("), "Canvas context must receive CSS sepia filter");
  assert.deepEqual(drawnDims, { w: 1200, h: 800 });
  assert.equal(createdAnchors[0].clicked, true);
  assert.equal(createdAnchors[0].download, dlResult.fileName);

  // 5. HTML & CSS verification
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(html.includes('id="lightboxFilterBar"'), "Lightbox must include #lightboxFilterBar");
  for (const id of ["original", "grayscale", "sepia", "vivid", "noir", "golden"]) {
    assert.ok(html.includes(`data-lightbox-filter="${id}"`), `Lightbox HTML missing preset button: ${id}`);
  }

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".lightbox-image",
    ".lightbox-filter-bar",
    ".lightbox-filter-btn",
    ".lightbox-filter-btn.active",
    ".lightbox-filter-swatch.is-grayscale",
    ".lightbox-filter-swatch.is-sepia",
    ".lightbox-filter-swatch.is-vivid"
  ]) {
    assert.ok(css.includes(selector), `CSS missing lightbox filter rule for ${selector}`);
  }
});

test("Gallery lightbox supports manual arrow cycling, keyboard shortcuts, and automatic slideshow timer", async () => {
  const shareMod = await import(pathToFileURL(path.join(webDir, "js/gallery-share.js")).href);
  const dataMod = await import(pathToFileURL(path.join(webDir, "js/data.js")).href);

  // 1. Visible gallery filtering
  const allItems = shareMod.getVisibleGalleryItems(dataMod.SHOWCASE_GALLERY_SEEDS, "All");
  assert.equal(allItems.length, dataMod.SHOWCASE_GALLERY_SEEDS.length);
  const fashionItems = shareMod.getVisibleGalleryItems(dataMod.SHOWCASE_GALLERY_SEEDS, "Fashion");
  assert.ok(fashionItems.length >= 1 && fashionItems.every((i) => i.category === "Fashion"));

  // 2. Manual slide index wrapping (forward & backward)
  assert.equal(shareMod.getNextLightboxIndex(0, 6, 1), 1);
  assert.equal(shareMod.getNextLightboxIndex(5, 6, 1), 0);
  assert.equal(shareMod.getNextLightboxIndex(0, 6, -1), 5);
  assert.equal(shareMod.getNextLightboxIndex(0, 1, 1), 0);
  assert.equal(shareMod.getNextLightboxIndex(0, 0, 1), -1);

  // 3. Slide counter formatting
  assert.equal(shareMod.formatLightboxSlideCounter(0, 6), "1 / 6");
  assert.equal(shareMod.formatLightboxSlideCounter(5, 6), "6 / 6");
  assert.equal(shareMod.formatLightboxSlideCounter(0, 0), "");

  // 4. Keyboard action mapping (ArrowLeft, ArrowRight, Space, Escape)
  assert.equal(shareMod.resolveLightboxKeyAction("ArrowLeft"), "prev");
  assert.equal(shareMod.resolveLightboxKeyAction("ArrowRight"), "next");
  assert.equal(shareMod.resolveLightboxKeyAction(" "), "toggle-play");
  assert.equal(shareMod.resolveLightboxKeyAction("Escape"), "close");
  assert.equal(shareMod.resolveLightboxKeyAction("Enter"), null);

  // 5. Automatic slideshow timer controller lifecycle (start, step, reset, toggle, stop)
  let activeCallback = null;
  let clearedCount = 0;
  let stepCount = 0;
  const stateChanges = [];
  let nextTimerId = 1;

  const ctrl = shareMod.createLightboxSlideshowController({
    intervalMs: 4000,
    onStep: () => {
      stepCount += 1;
    },
    onStateChange: (playing) => {
      stateChanges.push(playing);
    },
    setIntervalFn: (fn) => {
      activeCallback = fn;
      return nextTimerId++;
    },
    clearIntervalFn: () => {
      clearedCount += 1;
      activeCallback = null;
    }
  });

  assert.equal(ctrl.isPlaying(), false);
  assert.equal(ctrl.toggle(), true);
  assert.equal(ctrl.isPlaying(), true);
  assert.deepEqual(stateChanges, [true]);

  // Simulate two automatic ticks
  activeCallback();
  activeCallback();
  assert.equal(stepCount, 2);

  // Resetting timer after manual step clears old interval and restarts cleanly
  assert.equal(ctrl.reset(), true);
  assert.equal(clearedCount, 1);
  assert.equal(ctrl.isPlaying(), true);

  // Stopping cleans up timer and notifies state change
  assert.equal(ctrl.toggle(), false);
  assert.equal(ctrl.isPlaying(), false);
  assert.equal(clearedCount, 2);
  assert.deepEqual(stateChanges, [true, false]);

  // 6. HTML & CSS verification
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  for (const id of [
    'id="lightboxStage"',
    'id="lightboxPrevBtn"',
    'id="lightboxNextBtn"',
    'id="lightboxCounter"',
    'id="lightboxSlideshowBtn"'
  ]) {
    assert.ok(html.includes(id), `Lightbox HTML missing slideshow element: ${id}`);
  }

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".lightbox-stage",
    ".lightbox-nav-btn",
    ".lightbox-nav-btn.is-prev",
    ".lightbox-nav-btn.is-next",
    ".lightbox-counter-badge",
    ".lightbox-slideshow-bar",
    ".lightbox-slideshow-btn.is-playing"
  ]) {
    assert.ok(css.includes(selector), `CSS missing lightbox slideshow rule for ${selector}`);
  }
});

test("Gallery lightbox displays EXIF camera metadata (camera, lens, aperture, shutter, ISO, date taken)", async () => {
  const shareMod = await import(pathToFileURL(path.join(webDir, "js/gallery-share.js")).href);
  const dataMod = await import(pathToFileURL(path.join(webDir, "js/data.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);

  // 1. All studio showcase seeds carry rich portfolio EXIF metadata
  for (const seed of dataMod.SHOWCASE_GALLERY_SEEDS) {
    assert.ok(seed.metadata?.camera, `Seed ${seed.id} missing camera metadata`);
    assert.ok(seed.metadata?.aperture, `Seed ${seed.id} missing aperture metadata`);
    assert.ok(seed.metadata?.iso, `Seed ${seed.id} missing ISO metadata`);
    assert.ok(seed.metadata?.dateTaken, `Seed ${seed.id} missing dateTaken metadata`);
  }

  // 2. Date formatting handles ISO strings and Firestore Timestamp objects
  const isoFormatted = shareMod.formatCaptureDate("2026-10-14", "en");
  assert.ok(isoFormatted.includes("2026") && isoFormatted.includes("14"));
  const tsFormatted = shareMod.formatCaptureDate({ seconds: 1791979200 }, "en");
  assert.ok(tsFormatted.includes("2026"));

  // 3. Normalization adds f/ and ISO prefixes when raw numbers are supplied
  const normalized = shareMod.extractLightboxImageMetadata(
    {
      exif: {
        camera: "Nikon Z8",
        lens: "50mm f/1.8 S",
        aperture: "2.0",
        shutterSpeed: "1/320s",
        iso: 400
      },
      createdAt: { seconds: 1791979200 }
    },
    "en"
  );
  assert.equal(normalized.camera, "Nikon Z8");
  assert.equal(normalized.aperture, "f/2.0");
  assert.equal(normalized.iso, "ISO 400");
  assert.equal(normalized.shutterSpeed, "1/320s");
  assert.ok(normalized.dateTaken.includes("2026"));

  // 4. Rendered EXIF panel HTML includes all fields & fallback archive chip when empty
  const firstHtml = shareMod.renderLightboxMetadataHtml(dataMod.SHOWCASE_GALLERY_SEEDS[0], {
    lang: "en",
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k
  });
  for (const token of [
    'data-exif-field="camera"',
    'data-exif-field="aperture"',
    'data-exif-field="shutter"',
    'data-exif-field="iso"',
    'data-exif-field="date"',
    "Sony α7R V",
    "f/2.2",
    "ISO 100"
  ]) {
    assert.ok(firstHtml.includes(token), `Rendered EXIF HTML missing expected token: ${token}`);
  }

  const fallbackHtml = shareMod.renderLightboxMetadataHtml(
    { id: "user_1", title: "Client Upload", category: "Portrait" },
    {
      lang: "en",
      t: (k) => i18nMod.TRANSLATIONS.en[k] || k
    }
  );
  assert.ok(fallbackHtml.includes("Star Artist Studio Archive"));

  // 5. HTML & CSS verification
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(html.includes('id="lightboxExifPanel"'), "Lightbox must include #lightboxExifPanel container");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".lightbox-exif-panel",
    ".lightbox-exif-title",
    ".lightbox-exif-grid",
    ".lightbox-exif-chip",
    ".lightbox-exif-dt",
    ".lightbox-exif-dd"
  ]) {
    assert.ok(css.includes(selector), `CSS missing EXIF metadata rule for ${selector}`);
  }
});

test("Automated binary EXIF reader extracts Camera, Lens, Aperture, Shutter, ISO, and Date Taken from JPEG, PNG, and Data URLs", async () => {
  const exifMod = await import(pathToFileURL(path.join(webDir, "js/exif-reader.js")).href);
  const shareMod = await import(pathToFileURL(path.join(webDir, "js/gallery-share.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);

  // Helper to build a real binary TIFF EXIF block (supports both Intel 'II' little-endian and Motorola 'MM' big-endian)
  function buildTestTiffBlock(littleEndian) {
    const buf = new ArrayBuffer(512);
    const view = new DataView(buf);
    const bytes = new Uint8Array(buf);

    // TIFF Header
    view.setUint16(0, littleEndian ? 0x4949 : 0x4d4d, false);
    view.setUint16(2, 0x002a, littleEndian);
    view.setUint32(4, 8, littleEndian); // IFD0 starts at offset 8

    // Helper to append ASCII string / RATIONAL value at dataCursor
    let dataCursor = 200;
    const writeAscii = (str) => {
      const start = dataCursor;
      for (let i = 0; i < str.length; i++) {
        bytes[dataCursor++] = str.charCodeAt(i);
      }
      bytes[dataCursor++] = 0;
      return { offset: start, count: str.length + 1 };
    };
    const writeRational = (num, den) => {
      const start = dataCursor;
      view.setUint32(dataCursor, num, littleEndian);
      view.setUint32(dataCursor + 4, den, littleEndian);
      dataCursor += 8;
      return start;
    };

    const makeInfo = writeAscii("Canon");
    const modelInfo = writeAscii("Canon EOS R5");
    const lensInfo = writeAscii("RF50mm F1.2 L USM");
    const dateInfo = writeAscii("2026:11:18 16:45:00");
    const apertureOff = writeRational(18, 10); // f/1.8
    const shutterOff = writeRational(1, 250); // 1/250s

    // IFD0 at offset 8: 3 entries (Make, Model, ExifIFDPointer)
    const exifIfdOffset = 80;
    view.setUint16(8, 3, littleEndian);
    const writeEntry = (pos, tag, type, count, valOrOff) => {
      view.setUint16(pos, tag, littleEndian);
      view.setUint16(pos + 2, type, littleEndian);
      view.setUint32(pos + 4, count, littleEndian);
      if (type === 3 && count === 1) {
        view.setUint16(pos + 8, valOrOff, littleEndian);
      } else {
        view.setUint32(pos + 8, valOrOff, littleEndian);
      }
    };

    writeEntry(10, 0x010f, 2, makeInfo.count, makeInfo.offset);
    writeEntry(22, 0x0110, 2, modelInfo.count, modelInfo.offset);
    writeEntry(34, 0x8769, 4, 1, exifIfdOffset);
    view.setUint32(46, 0, littleEndian);

    // Exif Sub-IFD at offset 80: 5 entries (ExposureTime, FNumber, ISO, DateTimeOriginal, LensModel)
    view.setUint16(exifIfdOffset, 5, littleEndian);
    writeEntry(exifIfdOffset + 2, 0x829a, 5, 1, shutterOff);
    writeEntry(exifIfdOffset + 14, 0x829d, 5, 1, apertureOff);
    writeEntry(exifIfdOffset + 26, 0x8827, 3, 1, 400);
    writeEntry(exifIfdOffset + 38, 0x9003, 2, dateInfo.count, dateInfo.offset);
    writeEntry(exifIfdOffset + 50, 0xa434, 2, lensInfo.count, lensInfo.offset);
    view.setUint32(exifIfdOffset + 62, 0, littleEndian);

    return bytes.slice(0, dataCursor);
  }

  function wrapAsJpeg(tiffBytes) {
    const segLen = 2 + 6 + tiffBytes.length;
    const out = new Uint8Array(2 + 2 + segLen + 2);
    out[0] = 0xff;
    out[1] = 0xd8; // SOI
    out[2] = 0xff;
    out[3] = 0xe1; // APP1
    out[4] = (segLen >> 8) & 0xff;
    out[5] = segLen & 0xff;
    // "Exif\0\0"
    out[6] = 0x45;
    out[7] = 0x78;
    out[8] = 0x69;
    out[9] = 0x66;
    out[10] = 0x00;
    out[11] = 0x00;
    out.set(tiffBytes, 12);
    out[out.length - 2] = 0xff;
    out[out.length - 1] = 0xd9; // EOI
    return out;
  }

  function wrapAsPng(tiffBytes) {
    const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const out = new Uint8Array(sig.length + 12 + tiffBytes.length);
    out.set(sig, 0);
    const dv = new DataView(out.buffer);
    dv.setUint32(8, tiffBytes.length, false);
    // "eXIf"
    out[12] = 0x65;
    out[13] = 0x58;
    out[14] = 0x49;
    out[15] = 0x66;
    out.set(tiffBytes, 16);
    return out;
  }

  // 1. Little-Endian JPEG APP1 EXIF parsing
  const jpegLE = wrapAsJpeg(buildTestTiffBlock(true));
  const parsedLE = exifMod.parseExifFromArrayBuffer(jpegLE);
  assert.equal(parsedLE.hasExif, true);
  assert.equal(parsedLE.camera, "Canon EOS R5");
  assert.equal(parsedLE.lens, "RF50mm F1.2 L USM");
  assert.equal(parsedLE.aperture, "f/1.8");
  assert.equal(parsedLE.shutterSpeed, "1/250s");
  assert.equal(parsedLE.iso, "ISO 400");
  assert.equal(parsedLE.dateTaken, "2026-11-18");

  // 2. Big-Endian JPEG APP1 EXIF parsing
  const jpegBE = wrapAsJpeg(buildTestTiffBlock(false));
  const parsedBE = exifMod.parseExifFromArrayBuffer(jpegBE);
  assert.equal(parsedBE.hasExif, true);
  assert.equal(parsedBE.camera, "Canon EOS R5");
  assert.equal(parsedBE.aperture, "f/1.8");
  assert.equal(parsedBE.shutterSpeed, "1/250s");
  assert.equal(parsedBE.iso, "ISO 400");
  assert.equal(parsedBE.dateTaken, "2026-11-18");

  // 3. PNG eXIf chunk parsing
  const pngBytes = wrapAsPng(buildTestTiffBlock(true));
  const parsedPng = exifMod.parseExifFromArrayBuffer(pngBytes);
  assert.equal(parsedPng.hasExif, true);
  assert.equal(parsedPng.iso, "ISO 400");
  assert.equal(parsedPng.aperture, "f/1.8");

  // 4. Direct Data URL EXIF reading (used by lightbox auto-reader)
  const dataUrl = `data:image/jpeg;base64,${Buffer.from(jpegLE).toString("base64")}`;
  const parsedFromDataUrl = await exifMod.readExifFromImageUrl(dataUrl);
  assert.equal(parsedFromDataUrl.hasExif, true);
  assert.equal(parsedFromDataUrl.camera, "Canon EOS R5");
  assert.equal(parsedFromDataUrl.iso, "ISO 400");

  // 5. File reader helper (used before canvas compression during upload)
  const mockFile = {
    name: "studio_bridal.jpg",
    lastModified: Date.UTC(2026, 10, 19),
    slice: () => ({
      arrayBuffer: async () => jpegLE.buffer.slice(jpegLE.byteOffset, jpegLE.byteOffset + jpegLE.byteLength)
    })
  };
  const parsedFromFile = await exifMod.readExifFromFile(mockFile);
  assert.equal(parsedFromFile.camera, "Canon EOS R5");
  assert.equal(parsedFromFile.dateTaken, "2026-11-18");

  // 6. Non-EXIF buffer gracefully returns hasExif: false
  const nonExif = exifMod.parseExifFromArrayBuffer(new Uint8Array([0x00, 0x01, 0x02, 0x03]));
  assert.equal(nonExif.hasExif, false);

  // 7. Lightbox Auto-EXIF badge rendering & CSS verification
  const autoHtml = shareMod.renderLightboxMetadataHtml(
    { id: "uploaded_1", title: "Bridal Shot", metadata: parsedLE },
    {
      lang: "en",
      t: (k) => i18nMod.TRANSLATIONS.en[k] || k,
      autoExtracted: true
    }
  );
  assert.ok(autoHtml.includes("lightbox-exif-badge is-auto"));
  assert.ok(autoHtml.includes("Auto-EXIF"));
  assert.ok(autoHtml.includes("Canon EOS R5"));
  assert.ok(autoHtml.includes("ISO 400"));

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  assert.ok(css.includes(".lightbox-exif-badge"), "CSS missing .lightbox-exif-badge rule");
});

test("Gallery lightbox #lightboxImg supports mobile pinch-to-zoom, clamped pan, double-tap toggle, and zoom controls", async () => {
  const shareMod = await import(pathToFileURL(path.join(webDir, "js/gallery-share.js")).href);

  // 1. Touch distance & midpoint geometry
  const pA = { clientX: 100, clientY: 200 };
  const pB = { clientX: 160, clientY: 280 };
  assert.equal(shareMod.getTouchDistance(pA, pB), 100);
  assert.deepEqual(shareMod.getTouchMidpoint(pA, pB), { x: 130, y: 240 });

  // 2. Scale & pan clamping
  assert.equal(shareMod.clampZoomScale(0.4), shareMod.LIGHTBOX_MIN_ZOOM);
  assert.equal(shareMod.clampZoomScale(8.5), shareMod.LIGHTBOX_MAX_ZOOM);
  assert.equal(shareMod.clampZoomScale(2.5), 2.5);
  assert.deepEqual(shareMod.clampZoomPan(90, -50, 1.0, 400, 300), { x: 0, y: 0 });
  // At 2x in 400x300 container: maxX = 200, maxY = 150
  assert.deepEqual(shareMod.clampZoomPan(320, -240, 2.0, 400, 300), { x: 200, y: -150 });

  // 3. DOM transform application on #lightboxImg
  const attrs = {};
  const classes = new Set();
  const fakeImg = {
    style: { transform: "" },
    setAttribute: (k, v) => {
      attrs[k] = v;
    },
    classList: {
      toggle: (cls, force) => {
        if (force) classes.add(cls);
        else classes.delete(cls);
      }
    }
  };

  const zoomedSnap = shareMod.applyLightboxZoomTransform(fakeImg, { scale: 2.5, x: 42.5, y: -18 });
  assert.equal(zoomedSnap.isZoomed, true);
  assert.ok(fakeImg.style.transform.includes("translate3d(42.5px, -18.0px, 0)"));
  assert.ok(fakeImg.style.transform.includes("scale(2.500)"));
  assert.equal(attrs["data-zoom-scale"], "2.50");
  assert.equal(classes.has("is-zoomed"), true);

  const resetSnap = shareMod.applyLightboxZoomTransform(fakeImg, { scale: 1, x: 30, y: 20 });
  assert.equal(resetSnap.isZoomed, false);
  assert.equal(fakeImg.style.transform, "translate3d(0px, 0px, 0) scale(1)");
  assert.equal(attrs["data-zoom-scale"], "1.00");
  assert.equal(classes.has("is-zoomed"), false);

  // 4. Stateful pinch-to-zoom controller lifecycle (two-finger pinch, clamped pan, snap-reset, double-tap, +/- buttons)
  const history = [];
  const zoom = shareMod.createLightboxZoomController({
    onChange: (snap) => history.push(snap)
  });

  assert.equal(zoom.isZoomed(), false);
  assert.equal(zoom.startPan(100, 100), false, "Pan must remain disabled when unzoomed");

  // Start two-finger pinch at 100px separation -> spread to 250px (2.5x)
  zoom.startPinch({ clientX: 100, clientY: 200 }, { clientX: 200, clientY: 200 });
  const pinched = zoom.movePinch({ clientX: 25, clientY: 200 }, { clientX: 275, clientY: 200 }, 400, 300);
  assert.equal(pinched.scale, 2.5);
  assert.equal(pinched.isZoomed, true);

  // Single-finger pan while zoomed in, clamped to container bounds (at 2.5x in 400x300 -> maxX=300, maxY=225)
  assert.equal(zoom.startPan(150, 150), true);
  const panned = zoom.movePan(650, -300, 400, 300);
  assert.equal(panned.x, 300);
  assert.equal(panned.y, -225);
  zoom.endPan();

  // Pinching back down near 1x snaps cleanly to 1.0x centered on endPinch
  zoom.startPinch({ clientX: 0, clientY: 200 }, { clientX: 250, clientY: 200 });
  zoom.movePinch({ clientX: 75, clientY: 200 }, { clientX: 177, clientY: 200 }, 400, 300);
  const snapped = zoom.endPinch();
  assert.equal(snapped.scale, 1);
  assert.equal(snapped.x, 0);
  assert.equal(snapped.y, 0);
  assert.equal(snapped.isZoomed, false);

  // Double-tap toggles 1x -> 2.25x -> 1x
  const dtIn = zoom.toggleDoubleTap(400, 300);
  assert.equal(dtIn.scale, shareMod.LIGHTBOX_DOUBLE_TAP_ZOOM);
  assert.equal(dtIn.isZoomed, true);
  const dtOut = zoom.toggleDoubleTap(400, 300);
  assert.equal(dtOut.scale, 1);
  assert.equal(dtOut.isZoomed, false);

  // Stepper buttons zoomIn / zoomOut / reset
  assert.equal(zoom.zoomIn(400, 300).scale, 1.5);
  assert.equal(zoom.zoomIn(400, 300).scale, 2.0);
  assert.equal(zoom.zoomOut(400, 300).scale, 1.5);
  assert.equal(zoom.reset().scale, 1);
  assert.ok(history.length >= 6);

  // 5. HTML, JS wiring, and CSS verification
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  for (const token of [
    'id="lightboxImg"',
    'data-zoom-scale="1.00"',
    'id="lightboxZoomOutBtn"',
    'id="lightboxZoomResetBtn"',
    'id="lightboxZoomInBtn"'
  ]) {
    assert.ok(html.includes(token), `Lightbox HTML missing pinch-to-zoom token: ${token}`);
  }

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  for (const token of [
    "createLightboxZoomController",
    "applyLightboxZoomTransform",
    "startPinch",
    "movePinch",
    "toggleDoubleTap"
  ]) {
    assert.ok(appJs.includes(token), `app.js missing pinch-to-zoom wiring: ${token}`);
  }

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    "touch-action: none",
    ".lightbox-image.is-zoomed",
    ".lightbox-image.is-pinching",
    ".lightbox-zoom-controls",
    ".lightbox-zoom-btn",
    ".lightbox-zoom-level"
  ]) {
    assert.ok(css.includes(selector), `CSS missing pinch-to-zoom rule for ${selector}`);
  }
});

test("Gallery lightbox 'Download All' packages all active folder images into a valid single ZIP archive", async () => {
  const zipMod = await import(pathToFileURL(path.join(webDir, "js/zip-builder.js")).href);
  const shareMod = await import(pathToFileURL(path.join(webDir, "js/gallery-share.js")).href);

  // 1. Standard IEEE 802.3 CRC-32 check vector ("123456789" === 0xCBF43926)
  const checkBytes = new TextEncoder().encode("123456789");
  assert.equal(zipMod.crc32(checkBytes), 0xcbf43926);

  // 2. Path-traversal sanitization & case-insensitive deduplication
  assert.equal(zipMod.sanitizeZipEntryName("../../secret/bridal:01?.jpg"), "bridal01.jpg");
  const used = new Set();
  assert.equal(zipMod.makeUniqueZipEntryName("bridal.jpg", used), "bridal.jpg");
  assert.equal(zipMod.makeUniqueZipEntryName("Bridal.JPG", used), "Bridal-2.JPG");
  assert.equal(zipMod.makeUniqueZipEntryName("bridal.jpg", used), "bridal-3.jpg");

  // 3. Build ZIP directly and inspect PKZIP Local Headers, Central Directory, and EOCD
  const imgA = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x01, 0x02, 0xff, 0xd9]);
  const imgB = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const rawZip = zipMod.buildZipArchive([
    { name: "editorial.jpg", data: imgA },
    { name: "editorial.jpg", data: imgB }
  ]);
  const dv = new DataView(rawZip.buffer, rawZip.byteOffset, rawZip.byteLength);
  // Local header #1 signature
  assert.equal(dv.getUint32(0, true), 0x04034b50);
  // EOCD record at end (last 22 bytes)
  const eocdOffset = rawZip.byteLength - 22;
  assert.equal(dv.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(dv.getUint16(eocdOffset + 8, true), 2); // 2 entries on disk
  assert.equal(dv.getUint16(eocdOffset + 10, true), 2); // 2 total entries
  const cdOffset = dv.getUint32(eocdOffset + 16, true);
  assert.equal(dv.getUint32(cdOffset, true), 0x02014b50); // Central directory signature

  // 4. Folder filename formatting & Data URL decoding
  assert.equal(shareMod.buildFolderZipFileName("Bridal"), "star-artist-studio-bridal-gallery.zip");
  assert.equal(shareMod.buildFolderZipFileName("All"), "star-artist-studio-all-gallery.zip");
  const pngDataUrl = `data:image/png;base64,${Buffer.from(imgB).toString("base64")}`;
  const decoded = shareMod.decodeDataUrlToBytes(pngDataUrl);
  assert.equal(decoded.mime, "image/png");
  assert.deepEqual(Array.from(decoded.bytes), Array.from(imgB));

  // 5. End-to-end downloadGalleryFolderAsZip (HTTP fetch + Data URL + progress callback + anchor download)
  const createdAnchors = [];
  let createdBlob = null;
  const mockDoc = {
    body: { appendChild: () => {}, removeChild: () => {} },
    createElement: (tag) => {
      const el = {
        tag,
        href: "",
        download: "",
        style: {},
        clicked: false,
        click() {
          this.clicked = true;
        },
        remove() {}
      };
      createdAnchors.push(el);
      return el;
    }
  };
  class MockBlob {
    constructor(parts, opts) {
      this.parts = parts;
      this.type = opts?.type || "";
    }
  }
  const progressEvents = [];
  const folderItems = [
    { id: "g1", title: "Royal Bridal Portrait", category: "Bridal", mediaUrl: "/images/gallery-bridal.jpg" },
    { id: "g2", title: "Royal Bridal Portrait", category: "Bridal", mediaUrl: pngDataUrl }
  ];

  const zipRes = await shareMod.downloadGalleryFolderAsZip(folderItems, {
    folderName: "Bridal",
    doc: mockDoc,
    BlobCtor: MockBlob,
    fetchImpl: async () => ({
      ok: true,
      headers: { get: () => "image/jpeg" },
      arrayBuffer: async () => imgA.buffer
    }),
    urlApi: {
      createObjectURL: (blob) => {
        createdBlob = blob;
        return "blob:star-artist/bridal-gallery-zip";
      },
      revokeObjectURL: () => {}
    },
    baseUrl: "https://gen-lang-client-0548683163.web.app/",
    onProgress: (ev) => progressEvents.push(ev)
  });

  assert.equal(zipRes.status, "downloaded-zip");
  assert.equal(zipRes.count, 2);
  assert.equal(zipRes.total, 2);
  assert.equal(zipRes.failedCount, 0);
  assert.equal(zipRes.fileName, "star-artist-studio-bridal-gallery.zip");
  assert.equal(progressEvents.length, 2);
  assert.equal(createdBlob.type, "application/zip");
  assert.equal(createdAnchors[0].href, "blob:star-artist/bridal-gallery-zip");
  assert.equal(createdAnchors[0].download, "star-artist-studio-bridal-gallery.zip");
  assert.equal(createdAnchors[0].clicked, true);

  // Verify partial success when one remote item fails CORS/network
  const partialRes = await shareMod.downloadGalleryFolderAsZip(folderItems, {
    folderName: "Bridal",
    doc: mockDoc,
    BlobCtor: MockBlob,
    fetchImpl: async () => {
      throw new Error("CORS blocked");
    },
    urlApi: {
      createObjectURL: () => "blob:star-artist/partial-zip",
      revokeObjectURL: () => {}
    },
    baseUrl: "https://gen-lang-client-0548683163.web.app/"
  });
  assert.equal(partialRes.status, "downloaded-partial");
  assert.equal(partialRes.count, 1);
  assert.equal(partialRes.failedCount, 1);

  // 6. HTML, JS wiring, and CSS verification
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  for (const token of [
    'id="lightboxDownloadAllBtn"',
    'id="lightboxDownloadAllLabel"',
    'id="lightboxDownloadAllCount"'
  ]) {
    assert.ok(html.includes(token), `Lightbox HTML missing Download All ZIP token: ${token}`);
  }

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  assert.ok(appJs.includes("downloadGalleryFolderAsZip"), "app.js must wire downloadGalleryFolderAsZip");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".lightbox-download-all-btn",
    ".lightbox-download-all-btn.is-packing",
    ".lightbox-count-pill"
  ]) {
    assert.ok(css.includes(selector), `CSS missing Download All ZIP rule for ${selector}`);
  }
});

test("Gallery upload dropzone progress bar updates in real-time during Firebase Storage resumable uploads", async () => {
  const uploadMod = await import(pathToFileURL(path.join(webDir, "js/image-upload.js")).href);
  const firebaseMod = await import(pathToFileURL(path.join(webDir, "js/firebase.js")).href);

  // 1. Byte formatting & progress percentage math
  assert.equal(uploadMod.formatUploadBytes(0), "0 B");
  assert.equal(uploadMod.formatUploadBytes(512), "512 B");
  assert.equal(uploadMod.formatUploadBytes(196608), "192 KB");
  assert.equal(uploadMod.formatUploadBytes(2.5 * 1024 * 1024), "2.5 MB");
  assert.equal(uploadMod.computeUploadProgress(0, 0), 0);
  assert.equal(uploadMod.computeUploadProgress(150, 300), 50);
  assert.equal(uploadMod.computeUploadProgress(450, 300), 100);

  // 2. Sanitized Firebase Storage object path (no path traversal)
  const storagePath = uploadMod.buildStorageObjectPath("uid_123", "../../Bridal Shoot #1?.jpg", 1700000000000);
  assert.equal(storagePath, "gallery_uploads/uid_123/1700000000000-Bridal-Shoot-1-.jpg");

  // 3. Progress bar DOM controller updates width, ARIA attributes, byte text, and states
  const makeClassList = () => {
    const set = new Set(["hidden"]);
    return {
      set,
      toggle(cls, force) {
        if (force) set.add(cls);
        else set.delete(cls);
      }
    };
  };
  const dropzoneClasses = makeClassList();
  dropzoneClasses.set.delete("hidden");
  const wrapClasses = makeClassList();
  const barAttrs = {};
  const fillEl = { style: { width: "0%" } };
  const labelEl = { textContent: "" };
  const pctEl = { textContent: "" };
  const bytesEl = { textContent: "" };

  const ctrl = uploadMod.createUploadProgressController({
    dropzoneEl: { classList: dropzoneClasses },
    wrapEl: { classList: wrapClasses },
    barEl: { setAttribute: (k, v) => (barAttrs[k] = v) },
    fillEl,
    labelEl,
    pctEl,
    bytesEl
  });

  ctrl.update({
    percent: 42,
    bytesTransferred: 210 * 1024,
    totalBytes: 500 * 1024,
    label: "Uploading to Firebase Storage...",
    status: "uploading"
  });
  assert.equal(wrapClasses.set.has("hidden"), false);
  assert.equal(wrapClasses.set.has("is-uploading"), true);
  assert.equal(dropzoneClasses.set.has("is-uploading"), true);
  assert.equal(fillEl.style.width, "42%");
  assert.equal(barAttrs["aria-valuenow"], "42");
  assert.equal(pctEl.textContent, "42%");
  assert.equal(bytesEl.textContent, "210 KB / 500 KB");

  ctrl.complete("Upload complete!");
  assert.equal(fillEl.style.width, "100%");
  assert.equal(barAttrs["aria-valuenow"], "100");
  assert.equal(wrapClasses.set.has("is-complete"), true);
  assert.equal(dropzoneClasses.set.has("is-uploading"), false);

  // 4. Real-time Firebase Storage resumable upload streams state_changed snapshots into the progress bar
  const streamedEvents = [];
  const fakeFile = { name: "studio_bridal.jpg", type: "image/jpeg", size: 400000 };
  const mockStorageAdapter = {
    uid: "artist_42",
    ref: (p) => ({ fullPath: p }),
    uploadBytesResumable: (refObj) => ({
      snapshot: { ref: refObj, totalBytes: 400000 },
      on(_event, nextFn, _errFn, completeFn) {
        nextFn({ bytesTransferred: 100000, totalBytes: 400000, state: "running" });
        nextFn({ bytesTransferred: 280000, totalBytes: 400000, state: "running" });
        nextFn({ bytesTransferred: 400000, totalBytes: 400000, state: "running" });
        completeFn();
      }
    }),
    getDownloadURL: async (refObj) =>
      `https://firebasestorage.googleapis.com/v0/b/gen-lang-client-0548683163.appspot.com/o/${encodeURIComponent(refObj.fullPath)}?alt=media`
  };

  const uploadRes = await firebaseMod.uploadGalleryImageToStorage(fakeFile, {
    storageAdapter: mockStorageAdapter,
    onProgress: (ev) => {
      streamedEvents.push(ev.percent);
      ctrl.update({
        percent: ev.percent,
        bytesTransferred: ev.bytesTransferred,
        totalBytes: ev.totalBytes,
        label: "Uploading to Firebase Storage...",
        status: "uploading"
      });
    }
  });

  assert.deepEqual(streamedEvents, [0, 25, 70, 100, 100]);
  assert.ok(uploadRes.downloadUrl.startsWith("https://firebasestorage.googleapis.com/"));
  assert.ok(uploadRes.storagePath.startsWith("gallery_uploads/artist_42/"));
  assert.equal(fillEl.style.width, "100%");
  assert.equal(barAttrs["aria-valuenow"], "100");

  // 5. HTML, Service Worker bypass, JS wiring, and CSS verification
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  for (const token of [
    'id="galleryUploadDropzone"',
    'id="galleryUploadProgressWrap"',
    'id="galleryUploadProgressBar"',
    'role="progressbar"',
    'id="galleryUploadProgressFill"',
    'id="galleryUploadProgressPct"',
    'id="galleryUploadProgressBytes"'
  ]) {
    assert.ok(html.includes(token), `index.html missing upload progress bar token: ${token}`);
  }

  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(swJs.includes("firebasestorage.googleapis.com"), "sw.js must bypass firebasestorage.googleapis.com");

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  for (const token of ["createUploadProgressController", "uploadGalleryImageToStorage"]) {
    assert.ok(appJs.includes(token), `app.js missing upload progress wiring: ${token}`);
  }

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".gallery-upload-dropzone.is-uploading",
    ".gallery-upload-progress",
    ".gallery-upload-progress-track",
    ".gallery-upload-progress-fill",
    ".gallery-upload-progress.is-complete",
    ".gallery-upload-progress.is-error"
  ]) {
    assert.ok(css.includes(selector), `CSS missing upload progress rule for ${selector}`);
  }
});

test("Admin Dashboard is restricted exclusively to verified chanderstudio0@gmail.com, hidden from visitors, and protected against direct URL access", async () => {
  const guardMod = await import(pathToFileURL(path.join(webDir, "js/admin-guard.js")).href);

  // 1. Strict single-Gmail authorization check (case-insensitive, emailVerified required)
  assert.equal(guardMod.AUTHORIZED_ADMIN_EMAIL, "chanderstudio0@gmail.com");
  assert.equal(guardMod.isAuthorizedAdminUser(null), false);
  assert.equal(guardMod.isAuthorizedAdminUser(undefined), false);
  assert.equal(guardMod.isAuthorizedAdminUser({ email: "chanderstudio0@gmail.com", emailVerified: false }), false);
  assert.equal(guardMod.isAuthorizedAdminUser({ email: "visitor@gmail.com", emailVerified: true }), false);
  assert.equal(guardMod.isAuthorizedAdminUser({ email: "chanderstudio0@gmail.com.evil.com", emailVerified: true }), false);
  assert.equal(guardMod.isAuthorizedAdminUser({ email: "chanderstudio0@gmail.com", emailVerified: true }), true);
  assert.equal(guardMod.isAuthorizedAdminUser({ email: "  CHANDERSTUDIO0@GMAIL.COM  ", emailVerified: true }), true);

  // 2. Direct admin URL detection and route resolution for unauthorized vs authorized users
  const adminUrlAttempts = [
    { pathname: "/admin", hash: "", search: "" },
    { pathname: "/admin/", hash: "", search: "" },
    { pathname: "/admin/dashboard", hash: "", search: "" },
    { pathname: "/admin.html", hash: "", search: "" },
    { pathname: "/", hash: "#admin", search: "" },
    { pathname: "/", hash: "#/admin", search: "" },
    { pathname: "/", hash: "#admin/bookings", search: "" },
    { pathname: "/", hash: "", search: "?route=admin" },
    { pathname: "/", hash: "", search: "?page=admin" },
    { pathname: "/", hash: "", search: "?admin=1" }
  ];

  for (const loc of adminUrlAttempts) {
    assert.equal(guardMod.isAdminUrlAttempt(loc), true, `Expected admin attempt for ${JSON.stringify(loc)}`);
    assert.equal(guardMod.extractRequestedRoute(loc), "admin");

    const blocked = guardMod.resolveSafeRoute({ ...loc, isAdmin: false });
    assert.equal(blocked.route, "home");
    assert.equal(blocked.blockedAdminAttempt, true);
    assert.equal(blocked.shouldNormalizeUrl, true);

    const allowed = guardMod.resolveSafeRoute({ ...loc, isAdmin: true });
    assert.equal(allowed.route, "admin");
    assert.equal(allowed.blockedAdminAttempt, false);
  }

  // Non-admin public routes remain unaffected
  assert.equal(guardMod.isAdminUrlAttempt({ pathname: "/", hash: "#gallery", search: "" }), false);
  assert.deepEqual(guardMod.resolveSafeRoute({ requestedRoute: "gallery", isAdmin: false }), {
    route: "gallery",
    blockedAdminAttempt: false,
    shouldNormalizeUrl: false
  });

  // 3. DOM visibility sync hides all admin buttons/views and wipes sensitive DOM nodes when unauthorized
  const makeFakeEl = (id, initialText = "") => {
    const classes = new Set();
    const attrs = {};
    return {
      id,
      hidden: false,
      innerHTML: initialText,
      textContent: initialText,
      classList: {
        toggle: (cls, force) => {
          if (force) classes.add(cls);
          else classes.delete(cls);
        },
        has: (cls) => classes.has(cls)
      },
      setAttribute: (k, v) => {
        attrs[k] = v;
      },
      removeAttribute: (k) => {
        delete attrs[k];
      },
      attrs
    };
  };

  const els = {
    desktopAdminNavBtn: makeFakeEl("desktopAdminNavBtn"),
    openAdminConsoleQuickBtn: makeFakeEl("openAdminConsoleQuickBtn"),
    mobileAdminNavBtn: makeFakeEl("mobileAdminNavBtn"),
    "view-admin": makeFakeEl("view-admin"),
    adminLockedPanel: makeFakeEl("adminLockedPanel"),
    adminConsoleContent: makeFakeEl("adminConsoleContent"),
    adminStatsGrid: makeFakeEl("adminStatsGrid", "<div>Secret Stats</div>"),
    adminTabBody: makeFakeEl("adminTabBody", "<div>Client Phone Numbers</div>"),
    adminVerifiedEmailBadge: makeFakeEl("adminVerifiedEmailBadge", "chanderstudio0@gmail.com")
  };
  const fakeDoc = { getElementById: (id) => els[id] || null };

  // Unauthorized visitor: everything hidden & wiped
  guardMod.syncAdminUiVisibility(fakeDoc, { isAdmin: false, adminEmail: "" });
  for (const id of [
    "desktopAdminNavBtn",
    "openAdminConsoleQuickBtn",
    "mobileAdminNavBtn",
    "view-admin",
    "adminConsoleContent"
  ]) {
    assert.equal(els[id].hidden, true, `${id} must be hidden for visitors`);
    assert.equal(els[id].classList.has("hidden"), true, `${id} must have .hidden class for visitors`);
    assert.equal(els[id].attrs["aria-hidden"], "true", `${id} must have aria-hidden="true"`);
  }
  assert.equal(els.adminStatsGrid.innerHTML, "", "adminStatsGrid must be wiped on unauthorized state");
  assert.equal(els.adminTabBody.innerHTML, "", "adminTabBody must be wiped on unauthorized state");
  assert.equal(els.adminVerifiedEmailBadge.textContent, "");

  // Verified admin: admin navigation links and console content become visible (view-admin shown when navigated)
  guardMod.syncAdminUiVisibility(fakeDoc, { isAdmin: true, adminEmail: "chanderstudio0@gmail.com" });
  for (const id of [
    "desktopAdminNavBtn",
    "openAdminConsoleQuickBtn",
    "mobileAdminNavBtn",
    "adminConsoleContent"
  ]) {
    assert.equal(els[id].hidden, false, `${id} must be unhidden for verified admin`);
    assert.equal(els[id].classList.has("hidden"), false, `${id} must remove .hidden for verified admin`);
  }
  assert.equal(els.adminLockedPanel.hidden, true);
  assert.equal(els.adminVerifiedEmailBadge.textContent, "chanderstudio0@gmail.com");

  // 4. Static HTML ships with all admin controls & view hidden by default
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  for (const id of [
    "desktopAdminNavBtn",
    "openAdminConsoleQuickBtn",
    "mobileAdminNavBtn",
    "view-admin",
    "adminConsoleContent"
  ]) {
    const tagMatch = html.match(new RegExp(`<[^>]+id="${id}"[^>]*>`));
    assert.ok(tagMatch, `index.html missing #${id}`);
    assert.ok(/\bhidden\b/.test(tagMatch[0]), `#${id} must include HTML hidden attribute by default`);
    assert.ok(tagMatch[0].includes('aria-hidden="true"'), `#${id} must include aria-hidden="true" by default`);
  }

  // 5. Firebase client layer guards every admin action with requireAuthorizedAdmin
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  assert.ok(firebaseJs.includes("isAuthorizedAdminUser"), "firebase.js must enforce isAuthorizedAdminUser");
  assert.ok(firebaseJs.includes("requireAuthorizedAdmin"), "firebase.js must guard admin operations");
  assert.ok(!firebaseJs.includes('doc(ctx.db, "admins"'), "firebase.js must not allow /admins doc fallback");

  // 6. Firestore Security Rules strictly enforce verified chanderstudio0@gmail.com only
  const rulesPath = path.resolve(webDir, "..", "firestore.rules");
  const rules = fs.readFileSync(rulesPath, "utf8");
  assert.ok(
    rules.includes("request.auth.token.email.lower() == 'chanderstudio0@gmail.com'"),
    "firestore.rules must enforce chanderstudio0@gmail.com"
  );
  assert.ok(
    rules.includes("request.auth.token.email_verified == true"),
    "firestore.rules must require email_verified == true"
  );
  assert.ok(
    !rules.includes("exists(/databases/$(database)/documents/admins/$(request.auth.uid))"),
    "firestore.rules must not permit secondary /admins UID bypass"
  );

  // 7. Zero hardcoded admin passwords or secret keys in web frontend files
  const jsDir = path.join(webDir, "js");
  for (const fname of fs.readdirSync(jsDir).filter((f) => f.endsWith(".js"))) {
    const src = fs.readFileSync(path.join(jsDir, fname), "utf8");
    assert.equal(/adminPassword\s*[:=]\s*["'][^"']+["']/i.test(src), false, `Hardcoded admin password in ${fname}`);
    assert.equal(/-----BEGIN PRIVATE KEY-----/.test(src), false, `Private key found in ${fname}`);
  }
});

test("Admin Dashboard 'Model Growth' Recharts chart aggregates 30-day applications, computes outreach KPIs, mounts Area/Bar charts, and handles offline fallback", async () => {
  const growthMod = await import(pathToFileURL(path.join(webDir, "js/admin-model-growth.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);

  // 1. Date normalization across Firestore Timestamp, serialized seconds, ISO strings, and epoch ms
  const anchor = new Date("2026-11-21T12:00:00.000Z");
  assert.equal(growthMod.normalizeApplicationDate({ toDate: () => anchor }).toISOString(), anchor.toISOString());
  assert.equal(
    growthMod.normalizeApplicationDate({ seconds: Math.floor(anchor.getTime() / 1000), nanoseconds: 0 }).toISOString(),
    anchor.toISOString()
  );
  assert.equal(growthMod.normalizeApplicationDate("2026-11-20T09:30:00.000Z").getUTCDate(), 20);
  assert.equal(growthMod.normalizeApplicationDate("invalid-date"), null);

  // 2. 30-day daily series aggregation (ignores records older than 30 days)
  const sampleModels = [
    { id: "m1", status: "approved", createdAt: { toDate: () => new Date("2026-11-21T08:00:00.000Z") } },
    { id: "m2", status: "pending", createdAt: "2026-11-21T14:00:00.000Z" },
    { id: "m3", status: "approved", createdAt: "2026-11-21T19:00:00.000Z" },
    { id: "m4", status: "pending", createdAt: "2026-11-18T10:00:00.000Z" },
    { id: "m5", status: "rejected", createdAt: "2026-11-10T10:00:00.000Z" },
    { id: "m6", status: "approved", createdAt: "2026-11-09T10:00:00.000Z" },
    { id: "m_old", status: "approved", createdAt: "2026-09-01T10:00:00.000Z" }
  ];

  const series = growthMod.buildModelGrowthSeries(sampleModels, {
    days: 30,
    now: anchor,
    lang: "en",
    utc: true
  });
  assert.equal(series.length, 30, "Model Growth series must cover exactly 30 consecutive days");
  assert.equal(series[0].dateKey, "2026-10-23");
  assert.equal(series[29].dateKey, "2026-11-21");
  assert.equal(series[29].applications, 3);
  assert.equal(series[29].approved, 2);
  assert.equal(series[29].pending, 1);
  assert.equal(series[29].cumulative, 6, "30-day cumulative must exclude older model m_old");

  // 3. Outreach KPI summary (last 7 days = 4 vs prev 7 days = 2 => +100% up trend)
  const summary = growthMod.summarizeModelGrowth(series, sampleModels);
  assert.equal(summary.total30Days, 6);
  assert.equal(summary.approved30Days, 3);
  assert.equal(summary.last7Days, 4);
  assert.equal(summary.prev7Days, 2);
  assert.equal(summary.trendPercent, 100);
  assert.equal(summary.trendDirection, "up");
  assert.equal(summary.peakDay.dateKey, "2026-11-21");
  assert.equal(summary.peakDay.applications, 3);
  assert.equal(summary.dailyAverage, 0.2);
  assert.equal(summary.approvalRate30Days, 50);
  assert.equal(summary.allTimeTotal, 7);

  // 4. Recharts runtime mounting (AreaChart + BarChart), root reuse, and clean unmount
  const renderedTrees = [];
  let rootCreateCount = 0;
  let unmountCount = 0;
  const fakeReact = {
    createElement: (type, props, ...children) => ({
      type: typeof type === "function" ? type.name : type,
      props: props || {},
      children
    })
  };
  const fakeRecharts = {
    ResponsiveContainer: function ResponsiveContainer() {},
    AreaChart: function AreaChart() {},
    Area: function Area() {},
    BarChart: function BarChart() {},
    Bar: function Bar() {},
    CartesianGrid: function CartesianGrid() {},
    XAxis: function XAxis() {},
    YAxis: function YAxis() {},
    Tooltip: function Tooltip() {}
  };
  const fakeLoaders = {
    react: async () => fakeReact,
    reactDomClient: async () => ({
      createRoot: () => {
        rootCreateCount += 1;
        return {
          render: (tree) => renderedTrees.push(tree),
          unmount: () => {
            unmountCount += 1;
          }
        };
      }
    }),
    recharts: async () => fakeRecharts
  };

  const chartHost = { innerHTML: "" };
  const metricsEl = { innerHTML: "" };
  const statusEl = { textContent: "" };
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  const areaResult = await growthMod.mountModelGrowthChart(chartHost, {
    models: sampleModels,
    metricsEl,
    statusEl,
    chartType: "area",
    theme: "dark",
    lang: "en",
    now: anchor,
    t: tEn,
    loaders: fakeLoaders
  });
  assert.equal(areaResult.engine, "recharts");
  assert.equal(rootCreateCount, 1);
  assert.equal(renderedTrees[0].type, "ResponsiveContainer");
  assert.equal(renderedTrees[0].children[0].type, "AreaChart");
  assert.equal(renderedTrees[0].children[0].props.data.length, 30);
  assert.ok(metricsEl.innerHTML.includes("+100%"));
  assert.ok(statusEl.textContent.includes("Recharts"));

  // Switch to BarChart reuses the existing React root without remount leak
  const barResult = await growthMod.mountModelGrowthChart(chartHost, {
    models: sampleModels,
    metricsEl,
    statusEl,
    chartType: "bar",
    theme: "light",
    lang: "en",
    now: anchor,
    t: tEn,
    loaders: fakeLoaders
  });
  assert.equal(barResult.engine, "recharts");
  assert.equal(rootCreateCount, 1, "Existing React root must be reused on chart updates");
  assert.equal(renderedTrees[1].children[0].type, "BarChart");

  // Unmount on admin sign-out clears chart host cleanly
  growthMod.unmountModelGrowthChart(chartHost);
  assert.equal(unmountCount, 1);
  assert.equal(chartHost.innerHTML, "");

  // 5. Offline fallback renders accessible vector SVG when Recharts CDN is unreachable
  const offlineHost = { innerHTML: "" };
  const offlineStatus = { textContent: "" };
  const fallbackRes = await growthMod.mountModelGrowthChart(offlineHost, {
    models: sampleModels,
    statusEl: offlineStatus,
    now: anchor,
    t: tEn,
    loaders: {
      react: async () => {
        throw new Error("Offline");
      },
      reactDomClient: async () => {
        throw new Error("Offline");
      },
      recharts: async () => {
        throw new Error("Offline");
      }
    }
  });
  assert.equal(fallbackRes.engine, "svg-fallback");
  assert.ok(offlineHost.innerHTML.includes("<svg"));
  assert.ok(offlineHost.innerHTML.includes("model-growth-fallback-svg"));

  // 6. HTML, SW, JS wiring, and CSS checks
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  for (const token of [
    'id="adminModelGrowthCard"',
    'id="adminModelGrowthMetrics"',
    'id="adminModelGrowthChartMount"',
    'data-growth-chart-type="area"',
    'data-growth-chart-type="bar"'
  ]) {
    assert.ok(html.includes(token), `index.html missing Model Growth token: ${token}`);
  }
  assert.ok(
    html.indexOf('id="adminConsoleContent"') < html.indexOf('id="adminModelGrowthCard"'),
    "Model Growth card must live strictly inside the gated #adminConsoleContent container"
  );

  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(swJs.includes("/js/admin-model-growth.js"), "sw.js must pre-cache admin-model-growth.js");
  assert.ok(swJs.includes("esm.sh"), "sw.js must bypass esm.sh for Recharts ESM");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".model-growth-card",
    ".model-growth-kpis",
    ".model-growth-trend.is-up",
    ".model-growth-chart-host",
    ".model-growth-fallback-svg"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing Model Growth rule for ${selector}`);
  }
});

test("Admin Dashboard bookings CSV export formats RFC 4180 UTF-8 CSV, neutralizes spreadsheet formulas, and downloads cleanly", async () => {
  const csvMod = await import(pathToFileURL(path.join(webDir, "js/admin-bookings-export.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);

  // 1. RFC 4180 quoting & formula-injection neutralization
  assert.equal(csvMod.sanitizeCsvCell("Simple Name"), "Simple Name");
  assert.equal(csvMod.sanitizeCsvCell('Sirsa, "Haryana"'), '"Sirsa, ""Haryana"""');
  assert.equal(csvMod.sanitizeCsvCell("Line 1\nLine 2"), '"Line 1\nLine 2"');
  assert.equal(csvMod.sanitizeCsvCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(csvMod.sanitizeCsvCell("+91 9812890081"), "'+91 9812890081");
  assert.equal(csvMod.sanitizeCsvCell("@SUM(A1:A2)"), "'@SUM(A1:A2)");

  // 2. Date formatting & CSV build with UTF-8 BOM
  const sampleBookings = [
    {
      id: "bk_101",
      clientName: "Riya Sharma, Model",
      contactNumber: "+91 9812890081",
      serviceType: "High-Fashion Editorial - Pro",
      preferredDate: "2026-12-05",
      preferredTime: "10:00 AM",
      location: "Studio (Talwara Khurd, Sirsa)",
      status: "Confirmed",
      notes: 'Bring "Gold" backdrop\nTwo lighting setups',
      createdAt: { toDate: () => new Date("2026-11-21T09:15:00.000Z") }
    },
    {
      id: "bk_102",
      clientName: "=HYPERLINK(\"http://evil\",\"Click\")",
      contactNumber: "9876543210",
      serviceType: "Bridal Story",
      preferredDate: "2026-12-10",
      preferredTime: "04:00 PM",
      location: "Sirsa Palace",
      status: "Pending",
      notes: "",
      createdAt: "2026-11-20T14:30:00.000Z"
    }
  ];

  const csv = csvMod.buildBookingsCsv(sampleBookings);
  assert.ok(csv.startsWith("\uFEFFBooking ID,Client Name,Contact Number,Service Type,Preferred Date,Preferred Time,Location,Status,Notes,Created At\r\n"));
  assert.ok(csv.includes('"Riya Sharma, Model"'));
  assert.ok(csv.includes("'+91 9812890081"));
  assert.ok(csv.includes('"Bring ""Gold"" backdrop\nTwo lighting setups"'));
  assert.ok(csv.includes("2026-11-21 09:15 UTC"));
  assert.ok(csv.includes("\"'=HYPERLINK("), "Formula-starting cells must be neutralized with leading apostrophe");

  // 3. Empty bookings returns empty status without triggering download
  assert.deepEqual(csvMod.exportBookingsToCsv([]), {
    status: "empty",
    count: 0,
    fileName: "",
    csv: ""
  });

  // 4. End-to-end anchor download flow with Blob + URL.createObjectURL
  const anchors = [];
  let capturedBlob = null;
  const mockDoc = {
    body: { appendChild: () => {}, removeChild: () => {} },
    createElement: (tag) => {
      const el = {
        tag,
        href: "",
        download: "",
        style: {},
        clicked: false,
        click() {
          this.clicked = true;
        },
        remove() {}
      };
      anchors.push(el);
      return el;
    }
  };
  class MockBlob {
    constructor(parts, opts) {
      this.parts = parts;
      this.type = opts?.type || "";
    }
  }

  const res = csvMod.exportBookingsToCsv(sampleBookings, {
    doc: mockDoc,
    BlobCtor: MockBlob,
    urlApi: {
      createObjectURL: (blob) => {
        capturedBlob = blob;
        return "blob:star-artist/bookings-csv";
      },
      revokeObjectURL: () => {}
    },
    now: new Date("2026-11-21T05:16:00.000Z")
  });

  assert.equal(res.status, "exported");
  assert.equal(res.count, 2);
  assert.equal(res.fileName, "star-artist-studio-bookings-2026-11-21.csv");
  assert.equal(capturedBlob.type, "text/csv;charset=utf-8;");
  assert.equal(anchors[0].href, "blob:star-artist/bookings-csv");
  assert.equal(anchors[0].download, "star-artist-studio-bookings-2026-11-21.csv");
  assert.equal(anchors[0].clicked, true);

  // 5. Toolbar rendering (enabled with count > 0, disabled with count === 0)
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const enabledToolbar = csvMod.renderAdminBookingsToolbarHtml({ count: 2, t: tEn });
  assert.ok(enabledToolbar.includes('id="adminExportBookingsCsvBtn"'));
  assert.ok(enabledToolbar.includes("data-adm-export-bookings-csv"));
  assert.ok(enabledToolbar.includes("2 current booking(s)"));
  assert.equal(/\bdisabled\b/.test(enabledToolbar), false);

  const disabledToolbar = csvMod.renderAdminBookingsToolbarHtml({ count: 0, t: tEn });
  assert.ok(/\bdisabled\b/.test(disabledToolbar), "Export CSV button should be disabled when bookings list is empty");

  // 6. Wiring, SW pre-cache, and CSS verification
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  assert.ok(appJs.includes("exportBookingsToCsv"), "app.js must wire exportBookingsToCsv");
  assert.ok(appJs.includes("renderAdminBookingsToolbarHtml"), "app.js must render Admin Bookings CSV toolbar");
  assert.ok(appJs.includes("data-adm-export-bookings-csv"), "app.js must handle CSV export button clicks");

  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(swJs.includes("/js/admin-bookings-export.js"), "sw.js must pre-cache admin-bookings-export.js");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [".admin-bookings-toolbar", ".admin-export-csv-btn"]) {
    assert.ok(css.includes(selector), `styles.css missing CSV export rule for ${selector}`);
  }
});

test("Company / Event Organizer Registration & Model Requirement Booking System protects model privacy and integrates with Admin Dashboard", async () => {
  const companyMod = await import(pathToFileURL(path.join(webDir, "js/company-booking.js")).href);
  const guardMod = await import(pathToFileURL(path.join(webDir, "js/admin-guard.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // 1. Public route registration
  assert.ok(guardMod.PUBLIC_ROUTES.includes("companies"), "companies route must be publicly accessible");

  // 2. Model privacy sanitization strictly strips personal contact details & unsafe URLs
  const rawSensitiveModel = {
    id: "m_live_01",
    userId: "uid_secret_owner",
    fullName: "Kavya Arora",
    gender: "Female",
    city: "Sirsa, Haryana",
    phoneNumber: "+91 9812899999",
    mobileNumber: "9812899999",
    email: "kavya.private@gmail.com",
    address: "Private Home Street 42",
    adminNotes: "Internal casting note",
    skills: "Bridal, Runway, Print",
    portfolioUrls: "javascript:alert(1)",
    avatarUrl: "/images/model-portrait.jpg"
  };
  const sanitized = companyMod.sanitizePublicModelProfile(rawSensitiveModel);
  assert.ok(sanitized);
  assert.equal(sanitized.fullName, "Kavya Arora");
  assert.equal(sanitized.portfolioUrl, "", "Unsafe javascript: portfolio URL must be stripped");
  assert.equal("phoneNumber" in sanitized, false);
  assert.equal("mobileNumber" in sanitized, false);
  assert.equal("email" in sanitized, false);
  assert.equal("address" in sanitized, false);
  assert.equal("userId" in sanitized, false);
  assert.equal("adminNotes" in sanitized, false);

  // Merged roster + gender/search filtering
  const merged = companyMod.mergePublicModels([rawSensitiveModel]);
  assert.ok(merged.length >= 6);
  const females = companyMod.filterPublicModels(merged, { gender: "female" });
  assert.ok(females.every((m) => m.gender.toLowerCase() === "female"));
  const searchHits = companyMod.filterPublicModels(merged, { search: "Kavya" });
  assert.equal(searchHits.length, 1);

  // Rendered public cards NEVER expose private phone/email
  const publicCardsHtml = companyMod.renderPublicModelPortfolioCardsHtml({
    models: [rawSensitiveModel],
    selectedModelIds: ["m_live_01"],
    t: tEn
  });
  assert.ok(publicCardsHtml.includes("Kavya Arora"));
  assert.ok(publicCardsHtml.includes("Selected for Booking"));
  assert.equal(publicCardsHtml.includes("9812899999"), false, "Model phone number must NEVER appear in public portfolio HTML");
  assert.equal(publicCardsHtml.includes("kavya.private@gmail.com"), false, "Model email must NEVER appear in public portfolio HTML");

  // 3. Company registration & model requirement booking validation
  const badReg = companyMod.validateCompanyRegistration({
    companyName: "A",
    contactPerson: "",
    mobileNumber: "123",
    email: "bad-email",
    address: "No"
  });
  assert.equal(badReg.valid, false);
  assert.ok(badReg.errors.length >= 5);

  const goodReg = companyMod.validateCompanyRegistration({
    companyName: "Royal Heritage Events",
    organizationType: "Event Organizer",
    contactPerson: "Vikram Mehta",
    mobileNumber: "+91 9812890081",
    email: "Events@RoyalHeritage.in",
    address: "Sector 17, Chandigarh, India"
  });
  assert.equal(goodReg.valid, true);
  assert.equal(goodReg.cleaned.email, "events@royalheritage.in");

  // Verify all required dropdown options exist
  assert.deepEqual(companyMod.MODEL_REQUIREMENT_OPTIONS, [
    "Male Models",
    "Female Models",
    "Both",
    "Multiple Models"
  ]);
  assert.deepEqual(companyMod.EVENT_TYPE_OPTIONS, [
    "Fashion Show",
    "Wedding",
    "Music Video",
    "Advertisement",
    "Brand Promotion",
    "Photoshoot",
    "Other"
  ]);

  const goodBooking = companyMod.validateCompanyModelBooking({
    ...goodReg.cleaned,
    modelRequirement: "Both",
    modelsCount: "6",
    eventType: "Fashion Show",
    eventDate: "2026-12-28",
    eventLocation: "Sirsa Grand Palace",
    budget: "₹80,000",
    detailedRequirements: "Need 3 male and 3 female models for festive runway show.",
    requestedModelIds: ["m_live_01", "m_live_01"],
    requestedModelNames: ["Kavya Arora"]
  });
  assert.equal(goodBooking.valid, true);
  assert.equal(goodBooking.cleaned.modelsCount, 6);
  assert.deepEqual(goodBooking.cleaned.requestedModelIds, ["m_live_01"]);

  const badBooking = companyMod.validateCompanyModelBooking({
    ...goodReg.cleaned,
    modelRequirement: "InvalidOption",
    modelsCount: "0",
    eventType: "UnknownEvent",
    eventDate: "",
    eventLocation: "",
    budget: "",
    detailedRequirements: "short"
  });
  assert.equal(badBooking.valid, false);
  assert.ok(badBooking.errors.length >= 6);

  // 4. Admin Dashboard company request management rendering & XSS escaping
  const sampleReq = {
    id: "req_101",
    ...goodBooking.cleaned,
    companyName: "Royal <script>alert(1)</script> Events",
    status: "Pending",
    adminNotes: ""
  };
  const adminHtml = companyMod.renderAdminCompanyRequestsSectionHtml({
    requests: [sampleReq],
    companies: [goodReg.cleaned],
    filter: "all",
    searchQuery: "",
    drafts: {},
    t: tEn
  });
  assert.equal(adminHtml.includes("<script>"), false, "Admin company cards must escape HTML");
  assert.ok(adminHtml.includes("data-adm-comp-id=\"req_101\""));
  assert.ok(adminHtml.includes("data-adm-comp-st=\"Approved\""));
  assert.ok(adminHtml.includes("data-adm-comp-st=\"Contacted\""));
  assert.ok(adminHtml.includes("data-adm-comp-st=\"Rejected\""));
  assert.ok(adminHtml.includes("tel:+919812890081"));
  assert.ok(adminHtml.includes("mailto:events@royalheritage.in"));
  assert.ok(adminHtml.includes("Kavya Arora"));

  // 5. HTML, JS, SW, CSS, and Firestore Rules integration verification
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  for (const token of [
    'id="view-companies"',
    'id="companyRegistrationForm"',
    'id="publicModelsGrid"',
    'id="companyBookingForm"',
    'id="compBookRequirement"',
    'id="compBookCount"',
    'id="compBookEventType"',
    'id="selectedRequestedModelsBar"',
    'id="myCompanyBookingsList"',
    'data-admin-tab="companies"',
    'data-route="companies"'
  ]) {
    assert.ok(html.includes(token), `index.html missing Company Booking token: ${token}`);
  }

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  for (const token of [
    "renderPublicModels",
    "submitCompanyModelBooking",
    "saveCompanyRegistration",
    "adminUpdateCompanyBookingStatus",
    "renderAdminCompanyRequestsSectionHtml"
  ]) {
    assert.ok(appJs.includes(token), `app.js missing Company Booking wiring: ${token}`);
  }

  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  assert.ok(firebaseJs.includes('collection(db, "publicModels")'), "firebase.js must read publicModels");
  assert.ok(firebaseJs.includes('doc(db, "publicModels", modelId)'), "firebase.js must sync publicModels on model approval");
  assert.ok(firebaseJs.includes('collection(db, "companyBookings")'), "firebase.js must persist companyBookings");

  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(swJs.includes("/js/company-booking.js"), "sw.js must pre-cache company-booking.js");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".public-model-card",
    ".selected-model-chip",
    ".admin-company-meta-grid",
    ".company-privacy-banner"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing Company Booking rule: ${selector}`);
  }

  const rules = fs.readFileSync(path.join(webDir, "../firestore.rules"), "utf8");
  for (const token of [
    "function isValidPublicModel(data)",
    "data.keys().hasOnly([",
    "match /publicModels/{modelId}",
    "match /companies/{companyId}",
    "match /companyBookings/{requestId}"
  ]) {
    assert.ok(rules.includes(token), `firestore.rules missing rule: ${token}`);
  }
});

test("Admin Dashboard real-time booking status tracker auto-transitions past-date Confirmed bookings to Completed", async () => {
  const trackerMod = await import(pathToFileURL(path.join(webDir, "js/admin-booking-tracker.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // Reference clock: 2026-11-21 15:00 local time
  const now = new Date(2026, 10, 21, 15, 0, 0);
  assert.equal(trackerMod.getLocalDateKey(now), "2026-11-21");

  // 1. Date parsing & event date passing detection
  assert.equal(trackerMod.parseEventDate("2026-11-20").isDateOnly, true);
  assert.equal(trackerMod.parseEventDate("2026-02-31"), null, "Invalid calendar dates must return null");
  assert.equal(trackerMod.parseEventDate("not-a-date"), null);

  assert.equal(
    trackerMod.hasEventDatePassed({ preferredDate: "2026-11-20" }, now),
    true,
    "Yesterday's date-only event must be marked passed"
  );
  assert.equal(
    trackerMod.hasEventDatePassed({ preferredDate: "2026-11-21" }, now),
    false,
    "Today's date-only event must stay Confirmed until the day finishes"
  );
  assert.equal(
    trackerMod.hasEventDatePassed({ preferredDate: "2026-11-22" }, now),
    false,
    "Tomorrow's event must not be marked passed"
  );
  assert.equal(
    trackerMod.hasEventDatePassed({ preferredDate: new Date(2026, 10, 21, 10, 0, 0).toISOString() }, now),
    true,
    "Past ISO timestamp on same day must be marked passed"
  );
  assert.equal(
    trackerMod.hasEventDatePassed({ preferredDate: { seconds: Math.floor(new Date(2026, 10, 19, 12, 0, 0).getTime() / 1000) } }, now),
    true,
    "Past Firestore Timestamp object must be marked passed"
  );
  assert.equal(trackerMod.hasEventDatePassed({ preferredDate: "invalid" }, now), false);

  // 2. findDueConfirmedBookings & summarizeRealtimeBookingTracker
  const sampleBookings = [
    { id: "b_past_conf_1", clientName: "Aarav Kapoor", serviceType: "Bridal Shoot", preferredDate: "2026-11-18", status: "Confirmed" },
    { id: "b_past_conf_2", clientName: "Meera <script>alert(1)</script>", serviceType: "Runway Lookbook", preferredDate: "2026-11-20", status: "Confirmed" },
    { id: "b_today_conf", clientName: "Riya Sharma", serviceType: "Editorial", preferredDate: "2026-11-21", status: "Confirmed" },
    { id: "b_future_conf", clientName: "Kabir Gill", serviceType: "Music Video", preferredDate: "2026-11-26", status: "Confirmed" },
    { id: "b_past_pending", clientName: "Unconfirmed Client", serviceType: "Portfolio", preferredDate: "2026-11-15", status: "Pending" },
    { id: "b_past_cancelled", clientName: "Cancelled Client", serviceType: "Portfolio", preferredDate: "2026-11-12", status: "Cancelled" },
    { id: "b_done", clientName: "Completed Client", serviceType: "Commercial", preferredDate: "2026-11-10", status: "Completed" }
  ];

  const due = trackerMod.findDueConfirmedBookings(sampleBookings, now);
  assert.deepEqual(
    due.map((b) => b.id),
    ["b_past_conf_1", "b_past_conf_2"],
    "Only past-date Confirmed bookings should be selected for auto-completion"
  );

  const summary = trackerMod.summarizeRealtimeBookingTracker(sampleBookings, now);
  assert.equal(summary.confirmedUpcoming, 1);
  assert.equal(summary.confirmedToday, 1);
  assert.equal(summary.confirmedPastDue, 2);
  assert.equal(summary.completed, 1);
  assert.equal(summary.pending, 1);
  assert.equal(summary.cancelled, 1);

  // 3. Stateful controller: auto-complete, in-flight deduplication, pause/resume, clean stop()
  let liveBookings = sampleBookings.map((b) => ({ ...b }));
  let autoCompleteCalls = 0;
  let releasePendingWrite;
  const pendingWritePromise = new Promise((resolve) => {
    releasePendingWrite = resolve;
  });

  const controller = trackerMod.createRealtimeBookingTracker({
    getBookings: () => liveBookings,
    intervalMs: 0,
    nowProvider: () => now,
    onAutoComplete: async (dueList) => {
      autoCompleteCalls += 1;
      await pendingWritePromise;
      const ids = dueList.map((b) => b.id);
      liveBookings = liveBookings.map((b) => (ids.includes(b.id) ? { ...b, status: "Completed" } : b));
      return { succeededIds: ids, failedIds: [] };
    }
  });

  controller.start();
  controller.setLiveConnected(true);

  // Fire two concurrent evaluations while first write is still in flight
  const eval1 = controller.evaluateNow();
  const eval2 = controller.evaluateNow();
  releasePendingWrite();
  const [res1, res2] = await Promise.all([eval1, eval2]);

  assert.equal(autoCompleteCalls, 1, "Concurrent evaluations must deduplicate in-flight booking IDs");
  assert.deepEqual(
    res1.transitioned.map((b) => b.id),
    ["b_past_conf_1", "b_past_conf_2"]
  );
  assert.equal(res2.transitioned.length, 0);

  const snapAfter = controller.getSnapshot();
  assert.equal(snapAfter.totalAutoCompleted, 2);
  assert.equal(snapAfter.isLiveConnected, true);
  assert.equal(snapAfter.recentTransitions.length, 2);
  assert.equal(snapAfter.recentTransitions[0].fromStatus, "Confirmed");
  assert.equal(snapAfter.recentTransitions[0].toStatus, "Completed");

  // Pause auto-complete: automatic evaluateNow() is skipped unless force: true
  controller.setEnabled(false);
  liveBookings.push({
    id: "b_past_conf_3",
    clientName: "Late Sync Client",
    serviceType: "Fashion",
    preferredDate: "2026-11-19",
    status: "Confirmed"
  });
  const skippedRes = await controller.evaluateNow();
  assert.equal(skippedRes.skipped, true);
  assert.equal(autoCompleteCalls, 1);

  const forcedRes = await controller.evaluateNow({ force: true });
  assert.equal(forcedRes.skipped, false);
  assert.deepEqual(forcedRes.transitioned.map((b) => b.id), ["b_past_conf_3"]);
  assert.equal(autoCompleteCalls, 2);

  controller.stop();
  assert.equal(controller.getSnapshot().running, false);
  assert.equal(controller.getSnapshot().isLiveConnected, false);

  // 4. HTML rendering & XSS escaping
  const cardHtml = trackerMod.renderAdminBookingTrackerHtml({
    bookings: liveBookings,
    trackerState: { ...snapAfter, enabled: true, isLiveConnected: true },
    now,
    lang: "en",
    t: tEn
  });
  assert.equal(cardHtml.includes("<script>"), false, "Tracker feed must escape HTML/XSS payloads");
  assert.ok(cardHtml.includes("Confirmed → Completed"));
  assert.ok(cardHtml.includes("data-tracker-toggle"));
  assert.ok(cardHtml.includes("data-tracker-check-now"));
  assert.ok(cardHtml.includes("booking-tracker-live-pill is-live"));

  const chipDue = trackerMod.renderBookingTimelineChipHtml(sampleBookings[0], { now, lang: "en", t: tEn });
  const chipToday = trackerMod.renderBookingTimelineChipHtml(sampleBookings[2], { now, lang: "en", t: tEn });
  const chipUpcoming = trackerMod.renderBookingTimelineChipHtml(sampleBookings[3], { now, lang: "en", t: tEn });
  const chipCompleted = trackerMod.renderBookingTimelineChipHtml(sampleBookings[6], { now, lang: "en", t: tEn });
  assert.ok(chipDue.includes("tracker-timeline-chip is-passed"));
  assert.ok(chipToday.includes("tracker-timeline-chip is-today"));
  assert.ok(chipUpcoming.includes("In 5d"));
  assert.ok(chipCompleted.includes("tracker-timeline-chip is-completed"));

  // 5. Integration verification across HTML, Firebase, App, SW, and CSS
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(html.includes('id="adminBookingTrackerCard"'), "index.html missing #adminBookingTrackerCard");
  assert.ok(
    html.indexOf('id="adminConsoleContent"') < html.indexOf('id="adminBookingTrackerCard"'),
    "#adminBookingTrackerCard must remain gated inside #adminConsoleContent"
  );

  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  assert.ok(firebaseJs.includes("export async function adminAutoCompleteExpiredBookings"), "firebase.js missing adminAutoCompleteExpiredBookings");
  assert.ok(firebaseJs.includes("export async function adminSubscribeBookingsRealtime"), "firebase.js missing adminSubscribeBookingsRealtime");
  assert.ok(firebaseJs.includes("onSnapshot"), "firebase.js must subscribe to Firestore onSnapshot for real-time tracking");

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  for (const token of [
    "createRealtimeBookingTracker",
    "adminSubscribeBookingsRealtime",
    "adminAutoCompleteExpiredBookings",
    "renderAdminBookingTracker",
    "renderBookingTimelineChipHtml"
  ]) {
    assert.ok(appJs.includes(token), `app.js missing real-time tracker wiring: ${token}`);
  }

  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(swJs.includes("/js/admin-booking-tracker.js"), "sw.js must pre-cache /js/admin-booking-tracker.js");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".booking-tracker-card",
    ".booking-tracker-live-pill",
    ".booking-tracker-pulse-dot",
    ".tracker-timeline-chip"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing tracker rule: ${selector}`);
  }
});

test("Permanent shared Firebase Web configuration loads automatically on all mobile devices with zero localStorage setup prompts or private keys", async () => {
  const firebaseMod = await import(pathToFileURL(path.join(webDir, "js/firebase.js")).href);

  // 1. Central shared web/firebase-config.json exists, matches the studio project & named DB, and contains zero private service account keys
  const sharedCfgPath = path.join(webDir, "firebase-config.json");
  assert.ok(fs.existsSync(sharedCfgPath), "web/firebase-config.json must exist");
  const sharedCfgRaw = fs.readFileSync(sharedCfgPath, "utf8");
  assert.equal(sharedCfgRaw.includes("BEGIN PRIVATE KEY"), false, "Must never expose private service account keys");
  assert.equal(sharedCfgRaw.includes("private_key"), false, "Must never contain service account private_key");
  assert.equal(sharedCfgRaw.includes("client_email"), false, "Must never contain service account client_email");

  const sharedCfg = JSON.parse(sharedCfgRaw);
  assert.equal(sharedCfg.projectId, "gen-lang-client-0548683163");
  assert.equal(sharedCfg.databaseId, "ai-studio-android-stararti-4ffde0d6-02fd-4194-8e31-3359a6b9588b");
  assert.ok(String(sharedCfg.appId || "").startsWith("1:634443186065:web:"), "Shared config must specify Firebase Web App ID");
  assert.ok(String(sharedCfg.apiKey || "").length >= 20, "Shared config must specify public Web API Key");

  // 2. On Firebase Hosting, /__/firebase/init.json is preferred automatically and merges the studio's named Firestore databaseId
  const hostedRes = await firebaseMod.resolveFirebaseWebConfig({
    fetchImpl: async (url) => {
      if (url === "/__/firebase/init.json") {
        return {
          ok: true,
          headers: { get: () => "application/json" },
          json: async () => ({
            apiKey: sharedCfg.apiKey,
            appId: sharedCfg.appId,
            projectId: sharedCfg.projectId,
            authDomain: sharedCfg.authDomain,
            storageBucket: sharedCfg.storageBucket,
            messagingSenderId: sharedCfg.messagingSenderId
          })
        };
      }
      return { ok: false, headers: { get: () => "text/html" } };
    }
  });
  assert.equal(hostedRes.configSource, "firebase-hosting");
  assert.equal(hostedRes.projectId, "gen-lang-client-0548683163");
  assert.equal(hostedRes.databaseId, "ai-studio-android-stararti-4ffde0d6-02fd-4194-8e31-3359a6b9588b");

  // 3. Outside Firebase Hosting (when /__/firebase/init.json returns SPA HTML or 404), seamlessly falls back to /firebase-config.json
  const fallbackRes = await firebaseMod.resolveFirebaseWebConfig({
    fetchImpl: async (url) => {
      if (url === "/__/firebase/init.json") {
        return {
          ok: true,
          headers: { get: () => "text/html; charset=utf-8" },
          json: async () => {
            throw new Error("Unexpected HTML");
          }
        };
      }
      if (url === "/firebase-config.json") {
        return {
          ok: true,
          headers: { get: () => "application/json" },
          json: async () => sharedCfg
        };
      }
      return { ok: false, headers: { get: () => "" } };
    }
  });
  assert.equal(fallbackRes.configSource, "shared-config");
  assert.equal(fallbackRes.projectId, "gen-lang-client-0548683163");
  assert.equal(fallbackRes.appId, sharedCfg.appId);
  assert.equal(fallbackRes.databaseId, "ai-studio-android-stararti-4ffde0d6-02fd-4194-8e31-3359a6b9588b");

  // 4. Manual Firebase Setup UI & localStorage prompts are completely removed for normal visitors
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.equal(html.includes('id="openFirebaseSetupBtn"'), false, "Visitors must not see a Firebase Setup button");
  assert.equal(html.includes('id="firebaseSetupModal"'), false, "Visitors must not see a manual Firebase API key modal");
  assert.equal(html.includes('id="firebaseConfigForm"'), false, "Manual Firebase config form must be removed");

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  assert.equal(appJs.includes("firebaseSetupModal"), false, "app.js must not open firebaseSetupModal");
  assert.equal(appJs.includes("saveManualWebConfig"), false, "app.js must not prompt visitors to save config to localStorage");

  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  assert.equal(firebaseJs.includes("localStorage.setItem"), false, "firebase.js must not store Firebase config in localStorage");
  assert.ok(firebaseJs.includes("/firebase-config.json"), "firebase.js must load centralized /firebase-config.json");
  assert.ok(firebaseJs.includes("/__/firebase/init.json"), "firebase.js must auto-load Firebase Hosting init.json");
  assert.ok(firebaseJs.includes("signInWithRedirect"), "firebase.js must include mobile redirect sign-in fallback");

  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(swJs.includes('"/firebase-config.json"'), "sw.js must pre-cache /firebase-config.json for offline PWA support");
});

test("Production Firebase Hosting (.web.app / .firebaseapp.com) auto-loads /__/firebase/init.json, never shows setup popup, and prevents stale mobile caches", async () => {
  const firebaseMod = await import(pathToFileURL(path.join(webDir, "js/firebase.js")).href);

  // 1. Production domain classification (.web.app and .firebaseapp.com) vs local development preview
  assert.equal(firebaseMod.isFirebaseHostingProductionHost("gen-lang-client-0548683163.web.app"), true);
  assert.equal(firebaseMod.isFirebaseHostingProductionHost("gen-lang-client-0548683163.firebaseapp.com"), true);
  assert.equal(firebaseMod.isFirebaseHostingProductionHost("GEN-LANG-CLIENT-0548683163.WEB.APP"), true);
  assert.equal(firebaseMod.isFirebaseHostingProductionHost("localhost"), false);
  assert.equal(firebaseMod.isFirebaseHostingProductionHost("127.0.0.1"), false);

  assert.equal(firebaseMod.isLocalDevelopmentHost("localhost"), true);
  assert.equal(firebaseMod.isLocalDevelopmentHost("127.0.0.1"), true);
  assert.equal(firebaseMod.isLocalDevelopmentHost("::1"), true);
  assert.equal(firebaseMod.isLocalDevelopmentHost("gen-lang-client-0548683163.web.app"), false);
  assert.equal(firebaseMod.isLocalDevelopmentHost("gen-lang-client-0548683163.firebaseapp.com"), false);

  // 2. Manual setup is NEVER shown on production Firebase Hosting domains (even if offline/unready) or once connected
  assert.equal(
    firebaseMod.shouldShowManualFirebaseSetup({ hostname: "gen-lang-client-0548683163.web.app", firebaseReady: false }),
    false,
    "Production .web.app must NEVER show manual Firebase setup"
  );
  assert.equal(
    firebaseMod.shouldShowManualFirebaseSetup({ hostname: "gen-lang-client-0548683163.firebaseapp.com", firebaseReady: false }),
    false,
    "Production .firebaseapp.com must NEVER show manual Firebase setup"
  );
  assert.equal(
    firebaseMod.shouldShowManualFirebaseSetup({ hostname: "starartiststudio.in", firebaseReady: false }),
    false,
    "Custom visitor domains must NEVER show manual Firebase setup"
  );
  assert.equal(
    firebaseMod.shouldShowManualFirebaseSetup({ hostname: "localhost", firebaseReady: true }),
    false,
    "Local dev preview must hide manual setup once Firebase is connected"
  );
  assert.equal(
    firebaseMod.shouldShowManualFirebaseSetup({ hostname: "localhost", firebaseReady: false }),
    true,
    "Local dev preview may offer fallback manual setup ONLY when auto-config is unavailable"
  );

  // 3. saveLocalDevFirebaseConfig is a strict no-op on production domains
  const blockedProdSave = firebaseMod.saveLocalDevFirebaseConfig(
    { apiKey: "test-key-12345678901234567890", appId: "1:634443186065:web:1fed1386efeed679c12430" },
    { hostname: "gen-lang-client-0548683163.web.app" }
  );
  assert.equal(blockedProdSave, null, "Production domains must ignore manual local-dev config saves");

  // 4. Production .web.app retries /__/firebase/init.json once on transient mobile network blip and resolves automatically on a fresh session
  const sharedCfg = JSON.parse(fs.readFileSync(path.join(webDir, "firebase-config.json"), "utf8"));
  let initAttempts = 0;
  const prodRes = await firebaseMod.resolveFirebaseWebConfig({
    hostname: "gen-lang-client-0548683163.web.app",
    fetchImpl: async (url) => {
      if (url === "/__/firebase/init.json") {
        initAttempts += 1;
        if (initAttempts === 1) {
          throw new Error("Transient mobile network drop");
        }
        return {
          ok: true,
          headers: { get: () => "application/json; charset=utf-8" },
          json: async () => ({
            apiKey: sharedCfg.apiKey,
            appId: sharedCfg.appId,
            projectId: sharedCfg.projectId,
            authDomain: sharedCfg.authDomain,
            storageBucket: sharedCfg.storageBucket,
            messagingSenderId: sharedCfg.messagingSenderId
          })
        };
      }
      return { ok: false, headers: { get: () => "" } };
    }
  });
  assert.equal(initAttempts, 2, "Production Hosting should retry /__/firebase/init.json once on transient mobile drop");
  assert.equal(prodRes.configSource, "firebase-hosting");
  assert.equal(prodRes.projectId, "gen-lang-client-0548683163");
  assert.equal(prodRes.databaseId, "ai-studio-android-stararti-4ffde0d6-02fd-4194-8e31-3359a6b9588b");

  // 5. No stale "Firebase Web App is not configured" error messages remain in firebase.js
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  assert.equal(
    firebaseJs.includes("Firebase Web App is not configured"),
    false,
    "firebase.js must not show legacy unconfigured setup errors to visitors"
  );

  // 6. firebase.json prevents stale 1-hour caching of /, /index.html, /sw.js, /firebase-config.json, and /js/**
  const firebaseJson = JSON.parse(fs.readFileSync(path.join(rootDir, "firebase.json"), "utf8"));
  const headerMap = new Map(
    (firebaseJson.hosting?.headers || []).map((entry) => [
      entry.source,
      Object.fromEntries((entry.headers || []).map((h) => [h.key.toLowerCase(), h.value]))
    ])
  );
  for (const src of ["/", "/index.html", "/sw.js", "/firebase-config.json", "/js/**", "/styles.css"]) {
    const cc = headerMap.get(src)?.["cache-control"] || "";
    assert.ok(cc.includes("no-cache"), `firebase.json must set no-cache header on ${src}`);
  }

  // 7. Service Worker v32+ uses network-first for JS/CSS/HTML/config and app.js forces SW updateViaCache: none + controllerchange reload
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.match(swJs, /CACHE_VERSION = "star-artist-pwa-v(3[1-9]|[4-9]\d|\d{3,})"/, "sw.js must use v31+ cache version");
  assert.ok(swJs.includes("isFreshCodeAsset"), "sw.js must serve code & config network-first with cache fallback");

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  assert.ok(appJs.includes('updateViaCache: "none"'), "app.js must register sw.js with updateViaCache: none");
  assert.ok(appJs.includes("controllerchange"), "app.js must refresh once when an updated Service Worker takes control");
  assert.ok(appJs.includes("shouldShowManualFirebaseSetup"), "app.js must gate any local-dev setup behind shouldShowManualFirebaseSetup");
});

test("Admin Dashboard Email Preview mode renders branded booking, 18+ model, and company alerts safely inside a sandboxed preview", async () => {
  const previewMod = await import(pathToFileURL(path.join(webDir, "js/admin-email-preview.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const t = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // 1. Booking preview with live record + XSS injection attempt safely escaped
  const bookingPreview = previewMod.buildAdminEmailPreview({
    type: "booking",
    recordId: "bk_live_77",
    record: {
      id: "bk_live_77",
      clientName: "Rohan <img src=x onerror=alert(1)>",
      serviceType: "4K Music Video",
      preferredDate: "2026-12-25",
      preferredTime: "02:00 PM",
      contactNumber: "+91 9812890081",
      location: "Studio Floor Sirsa",
      status: "Pending",
      notes: "Need crane shot & <script>evil()</script>"
    },
    brandOverrides: {
      brandName: "STAR ARTIST LUXURY",
      accentColor: "#E5B842",
      bookingCtaLabel: "Approve Shoot Now"
    }
  });
  assert.equal(bookingPreview.type, "booking");
  assert.equal(bookingPreview.isSample, false);
  assert.equal(bookingPreview.to, "chanderstudio0@gmail.com");
  assert.ok(bookingPreview.subject.includes("4K Music Video"));
  assert.equal(bookingPreview.html.includes("<script>evil()</script>"), false, "HTML preview must escape script tags");
  assert.ok(bookingPreview.html.includes("&lt;script&gt;evil()&lt;/script&gt;"));
  assert.ok(bookingPreview.html.includes("STAR ARTIST LUXURY"));
  assert.ok(bookingPreview.html.includes("Approve Shoot Now"));
  assert.ok(bookingPreview.html.includes("#E5B842"));

  // 2. 18+ Model Application preview (sample + javascript: URL rejection)
  const modelPreview = previewMod.buildAdminEmailPreview({
    type: "model",
    record: {
      id: "mdl_test_1",
      fullName: "Kavya Verma",
      age: 23,
      gender: "Female",
      city: "Sirsa",
      phoneNumber: "+91 9812890081",
      skills: "Fashion Editorial, Bridal",
      portfolioUrls: "javascript:alert(1)",
      consentGiven: true,
      status: "pending"
    }
  });
  assert.equal(modelPreview.type, "model");
  assert.equal(modelPreview.statusBadgeLabel, "18+ VERIFIED");
  assert.ok(modelPreview.subject.includes("Kavya Verma"));
  assert.equal(modelPreview.html.includes('href="javascript:'), false, "Must strip dangerous javascript: portfolio URLs");

  // 3. Company Request preview (sample fallback)
  const companyPreview = previewMod.buildAdminEmailPreview({ type: "company" });
  assert.equal(companyPreview.type, "company");
  assert.equal(companyPreview.isSample, true);
  assert.ok(companyPreview.subject.includes("Royal Heritage Couture Events"));
  assert.ok(companyPreview.html.includes("CORPORATE BOOKING ALERT"));
  assert.ok(companyPreview.text.includes("Grand Courtyard Banquet, Sirsa"));

  // 4. Rendered Admin Email Preview section uses strictly sandboxed iframe (sandbox="")
  const renderedHtml = previewMod.renderAdminEmailPreviewSectionHtml({
    previewState: { type: "company", recordId: "__sample__", viewMode: "html", viewport: "mobile", overrides: {} },
    adminData: { bookings: [], models: [], companyBookings: [] },
    t
  });
  assert.ok(renderedHtml.includes('id="adminEmailPreviewPanel"'));
  assert.ok(renderedHtml.includes('id="adminEmailPreviewFrame"'));
  assert.ok(renderedHtml.includes('sandbox=""'), "Preview iframe must enforce empty sandbox attribute");
  assert.ok(renderedHtml.includes("is-mobile"), "Mobile viewport toggle must apply is-mobile class");

  // 5. Email Preview tab exists strictly inside #adminConsoleContent and sw.js pre-caches the module
  const indexHtml = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const adminContentIdx = indexHtml.indexOf('id="adminConsoleContent"');
  const emailTabIdx = indexHtml.indexOf('data-admin-tab="email-preview"');
  assert.ok(adminContentIdx > 0 && emailTabIdx > adminContentIdx, "Email Preview tab must live inside admin-only console");

  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(swJs.includes('"/js/admin-email-preview.js"'), "sw.js must pre-cache /js/admin-email-preview.js");
});

test("Gallery lightbox full-screen toggle uses browser Fullscreen API with vendor-prefix and viewport fallback support", async () => {
  const shareMod = await import(pathToFileURL(path.join(webDir, "js/gallery-share.js")).href);

  // 1. Keyboard shortcut F / f maps to toggle-fullscreen
  assert.equal(shareMod.resolveLightboxKeyAction("f"), "toggle-fullscreen");
  assert.equal(shareMod.resolveLightboxKeyAction("F"), "toggle-fullscreen");

  // 2. Native Fullscreen API enter, fullscreenchange sync, and exit flow
  const events = [];
  const fakeDoc = {
    fullscreenEnabled: true,
    fullscreenElement: null,
    async exitFullscreen() {
      this.fullscreenElement = null;
    }
  };
  let requestCalls = 0;
  const fakeTarget = {
    async requestFullscreen() {
      requestCalls += 1;
      fakeDoc.fullscreenElement = fakeTarget;
    }
  };

  assert.equal(shareMod.isFullscreenApiSupported(fakeTarget, fakeDoc), true);
  assert.equal(shareMod.getFullscreenElement(fakeDoc), null);

  const ctrl = shareMod.createLightboxFullscreenController({
    getTargetEl: () => fakeTarget,
    doc: fakeDoc,
    onStateChange: (snap) => events.push(snap)
  });

  const enterResult = await ctrl.toggle();
  assert.equal(requestCalls, 1, "toggle() must invoke element.requestFullscreen()");
  assert.equal(enterResult.active, true);
  assert.equal(enterResult.mode, "native");
  assert.equal(ctrl.isFullscreen(), true);
  assert.equal(ctrl.isNativeFullscreen(), true);

  // Simulate user exiting native fullscreen via browser Escape key (fullscreenchange)
  fakeDoc.fullscreenElement = null;
  const synced = ctrl.syncFromDocument();
  assert.equal(synced.active, false);
  assert.equal(ctrl.isFullscreen(), false);
  assert.equal(events[events.length - 1].isFullscreen, false);

  // Re-enter and exit programmatically via toggle()
  await ctrl.enter();
  assert.equal(ctrl.isNativeFullscreen(), true);
  const exitResult = await ctrl.toggle();
  assert.equal(exitResult.active, false);
  assert.equal(fakeDoc.fullscreenElement, null);

  // 3. Safari webkit vendor-prefix support
  const webkitDoc = {
    webkitFullscreenEnabled: true,
    webkitFullscreenElement: null,
    webkitExitFullscreen() {
      this.webkitFullscreenElement = null;
    }
  };
  const webkitTarget = {
    webkitRequestFullscreen() {
      webkitDoc.webkitFullscreenElement = webkitTarget;
    }
  };
  const webkitCtrl = shareMod.createLightboxFullscreenController({
    getTargetEl: () => webkitTarget,
    doc: webkitDoc
  });
  const webkitEnter = await webkitCtrl.enter();
  assert.equal(webkitEnter.active, true);
  assert.equal(webkitEnter.mode, "native");
  assert.equal(webkitCtrl.isNativeFullscreen(), true);
  await webkitCtrl.exit();
  assert.equal(webkitCtrl.isFullscreen(), false);

  // 4. Graceful CSS viewport fallback when Fullscreen API is unavailable (e.g., iOS Safari)
  const fallbackEvents = [];
  const fallbackCtrl = shareMod.createLightboxFullscreenController({
    getTargetEl: () => ({}),
    doc: { fullscreenEnabled: false, fullscreenElement: null },
    onStateChange: (snap) => fallbackEvents.push(snap)
  });
  const fbEnter = await fallbackCtrl.toggle();
  assert.equal(fbEnter.active, true);
  assert.equal(fbEnter.mode, "fallback");
  assert.equal(fallbackCtrl.isFullscreen(), true);
  assert.equal(fallbackCtrl.isNativeFullscreen(), false);
  const fbExit = await fallbackCtrl.toggle();
  assert.equal(fbExit.active, false);
  assert.equal(fallbackEvents.length, 2);

  // 5. HTML, CSS, and app.js integration assertions
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(html.includes('id="lightboxFullscreenBtn"'), "Lightbox must render #lightboxFullscreenBtn");
  assert.ok(html.includes('id="lightboxFullscreenEnterIcon"'), "Lightbox must include expand fullscreen icon");
  assert.ok(html.includes('id="lightboxFullscreenExitIcon"'), "Lightbox must include exit fullscreen icon");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const token of [
    ".lightbox-fullscreen-btn",
    "#lightboxModal.is-fullscreen",
    "#lightboxModal:fullscreen",
    "#lightboxModal:-webkit-full-screen",
    "#lightboxModal:fullscreen .lightbox-image"
  ]) {
    assert.ok(css.includes(token), `styles.css missing fullscreen lightbox rule: ${token}`);
  }

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  assert.ok(appJs.includes("createLightboxFullscreenController"), "app.js must wire createLightboxFullscreenController");
  assert.ok(appJs.includes('"fullscreenchange"'), "app.js must listen for fullscreenchange events");
  assert.ok(appJs.includes("lightboxFullscreen.exit()"), "app.js must exit fullscreen cleanly when closing lightbox");
});

test("Admin Dashboard CSV export button displays temporary loading animation and status text during download generation", async () => {
  const csvMod = await import(pathToFileURL(path.join(webDir, "js/admin-bookings-export.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const t = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // 1. Toolbar renders idle, processing (spinner + disabled + aria-busy), and done states
  const processingHtml = csvMod.renderAdminBookingsToolbarHtml({ count: 5, status: "processing", t });
  assert.ok(processingHtml.includes("is-loading"), "Processing state must apply is-loading class");
  assert.ok(processingHtml.includes('aria-busy="true"'), "Processing state must set aria-busy=true");
  assert.ok(processingHtml.includes("admin-export-csv-spinner"), "Processing state must render spinner element");
  assert.ok(processingHtml.includes("Generating CSV..."), "Processing state must show localized status text");
  assert.ok(processingHtml.includes("disabled"), "Button must be disabled while processing");

  const doneHtml = csvMod.renderAdminBookingsToolbarHtml({ count: 5, status: "done", t });
  assert.ok(doneHtml.includes("is-exported"), "Done state must apply is-exported class");
  assert.ok(doneHtml.includes("CSV Downloaded"), "Done state must show downloaded confirmation label");

  // 2. In-place button updater mutates attributes, classes, disabled state, and innerHTML cleanly
  const classes = new Set();
  const attrs = {};
  const fakeBtn = {
    disabled: false,
    innerHTML: "",
    setAttribute(k, v) {
      attrs[k] = v;
    },
    classList: {
      toggle(cls, force) {
        if (force) classes.add(cls);
        else classes.delete(cls);
      }
    }
  };
  csvMod.applyAdminCsvButtonState(fakeBtn, "processing", { count: 3, t });
  assert.equal(fakeBtn.disabled, true);
  assert.equal(attrs["aria-busy"], "true");
  assert.equal(attrs["data-export-status"], "processing");
  assert.equal(classes.has("is-loading"), true);
  assert.ok(fakeBtn.innerHTML.includes("admin-export-csv-spinner"));

  csvMod.applyAdminCsvButtonState(fakeBtn, "idle", { count: 3, t });
  assert.equal(fakeBtn.disabled, false);
  assert.equal(attrs["aria-busy"], "false");
  assert.equal(classes.has("is-loading"), false);
  assert.ok(fakeBtn.innerHTML.includes("Export CSV"));

  // 3. Async export runner transitions cleanly through processing -> done -> idle
  const transitions = [];
  const fakeLink = { href: "", download: "", style: {}, clicked: false, click() { this.clicked = true; }, remove() {} };
  const fakeDoc = { createElement: () => fakeLink, body: { appendChild() {}, removeChild() {} } };
  const result = await csvMod.runAdminBookingsCsvExport(
    [
      {
        id: "bk_1",
        clientName: "Aarav Sharma",
        contactNumber: "+91 9812890081",
        serviceType: "Royal Wedding Film",
        preferredDate: "2026-12-20",
        status: "Confirmed"
      }
    ],
    {
      onStateChange: (status) => transitions.push(status),
      minProcessingMs: 10,
      exportedHoldMs: 10,
      delayFn: async () => {},
      exportOptions: {
        doc: fakeDoc,
        BlobCtor: class FakeBlob { constructor(parts, opts) { this.parts = parts; this.opts = opts; } },
        urlApi: { createObjectURL: () => "blob:test-csv", revokeObjectURL: () => {} }
      }
    }
  );
  assert.equal(result.status, "exported");
  assert.equal(result.count, 1);
  assert.equal(fakeLink.clicked, true);
  assert.deepEqual(transitions, ["processing", "done", "idle"]);

  // 4. Empty booking list immediately reports empty without hanging in loading state
  const emptyTransitions = [];
  const emptyRes = await csvMod.runAdminBookingsCsvExport([], {
    onStateChange: (status) => emptyTransitions.push(status),
    delayFn: async () => {}
  });
  assert.equal(emptyRes.status, "empty");
  assert.deepEqual(emptyTransitions, ["idle"]);

  // 5. CSS animation & app.js wiring checks
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const token of [
    ".admin-export-csv-btn.is-loading",
    ".admin-export-csv-btn.is-exported",
    ".admin-export-csv-spinner",
    "@keyframes adminCsvSpin"
  ]) {
    assert.ok(css.includes(token), `styles.css missing CSV loading animation rule: ${token}`);
  }

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  assert.ok(appJs.includes("runAdminBookingsCsvExport"), "app.js must invoke runAdminBookingsCsvExport");
  assert.ok(appJs.includes("applyAdminCsvButtonState"), "app.js must update CSV button state in-place");
});

test("Admin Dashboard Email Preview 'Test Email Notification' builds admin-locked payload, renders live SMTP status banners, and enforces Firestore rules", async () => {
  const previewMod = await import(pathToFileURL(path.join(webDir, "js/admin-email-preview.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const t = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // 1. Test email request payload locks recipient to chanderstudio0@gmail.com and prefixes [TEST]
  const payload = previewMod.buildAdminTestEmailRequestPayload({
    type: "booking",
    record: {
      id: "bk_test_99",
      clientName: "Riya Malhotra",
      serviceType: "Luxury Bridal Shoot",
      preferredDate: "2026-12-20",
      createdAt: { seconds: 1791979200 }
    },
    brandOverrides: {
      brandName: "STAR ARTIST LUXURY",
      accentColor: "#E5C158",
      ignoredUnknownField: "should_not_pass"
    }
  });
  assert.equal(payload.templateType, "booking");
  assert.equal(payload.recipientEmail, "chanderstudio0@gmail.com");
  assert.equal(payload.isSample, false);
  assert.ok(payload.subject.startsWith("[TEST] "));
  assert.equal(payload.recordSnapshot.clientName, "Riya Malhotra");
  assert.equal("createdAt" in payload.recordSnapshot, false, "Non-serializable Firestore timestamps stripped from snapshot");
  assert.equal(payload.templateOverrides.brandName, "STAR ARTIST LUXURY");
  assert.equal("ignoredUnknownField" in payload.templateOverrides, false);

  // 2. Rendered Email Preview panel includes Send Test Email button and live status states
  const idleHtml = previewMod.renderAdminEmailPreviewSectionHtml({
    previewState: { type: "model", recordId: "__sample__", viewMode: "html", viewport: "desktop", overrides: {} },
    adminData: {},
    t
  });
  assert.ok(idleHtml.includes('id="emailPreviewSendTestBtn"'));
  assert.ok(idleHtml.includes("data-email-preview-send-test"));
  assert.ok(idleHtml.includes("Send Test Email"));

  const sendingHtml = previewMod.renderAdminEmailPreviewSectionHtml({
    previewState: {
      type: "booking",
      testSend: { status: "queued", recipient: "chanderstudio0@gmail.com" }
    },
    adminData: {},
    t
  });
  assert.ok(sendingHtml.includes('aria-busy="true"'));
  assert.ok(sendingHtml.includes('data-test-email-status="queued"'));
  assert.ok(sendingHtml.includes("Sending Test..."));

  const sentBanner = previewMod.renderAdminTestEmailStatusHtml(
    { status: "sent", recipient: "chanderstudio0@gmail.com", smtpHost: "smtp.gmail.com", smtpPort: 465, messageId: "msg_42" },
    { t }
  );
  assert.ok(sentBanner.includes('data-test-email-status="sent"'));
  assert.ok(sentBanner.includes("SMTP: smtp.gmail.com:465"));
  assert.ok(sentBanner.includes("ID: msg_42"));

  const failBanner = previewMod.renderAdminTestEmailStatusHtml(
    { status: "failed", error: "535 Authentication failed" },
    { t }
  );
  assert.ok(failBanner.includes('data-test-email-status="failed"'));
  assert.ok(failBanner.includes("535 Authentication failed"));

  const awaitingBanner = previewMod.renderAdminTestEmailStatusHtml(
    { status: "awaiting_worker", recipient: "chanderstudio0@gmail.com" },
    { t }
  );
  assert.ok(awaitingBanner.includes('data-test-email-status="awaiting_worker"'));

  // 3. Firestore security rules strictly lock adminEmailTests/{testId} to isAdmin() & chanderstudio0@gmail.com
  const rules = fs.readFileSync(path.join(rootDir, "firestore.rules"), "utf8");
  assert.ok(rules.includes("function isValidAdminEmailTest(data)"));
  assert.ok(rules.includes("match /adminEmailTests/{testId}"));
  assert.ok(rules.includes("data.recipientEmail.lower() == 'chanderstudio0@gmail.com'"));

  // 4. firebase.js & app.js integration checks
  const fbJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  assert.ok(fbJs.includes("export async function adminRequestTestEmail"));
  assert.ok(fbJs.includes("export async function adminSubscribeTestEmailStatus"));

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  assert.ok(appJs.includes("data-email-preview-send-test"));
  assert.ok(appJs.includes("adminRequestTestEmail"));
  assert.ok(appJs.includes("adminSubscribeTestEmailStatus"));
});

test("Casting & Model Discovery Platform supports all 7 filters, enforces Admin-approved & photo-consent privacy, and renders View Profile, Casting Inquiry & Shoot Booking", async () => {
  const discoveryMod = await import(pathToFileURL(path.join(webDir, "js/model-discovery.js")).href);
  const companyMod = await import(pathToFileURL(path.join(webDir, "js/company-booking.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const t = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // 1. Admin-approved enforcement: pending, rejected, and non-roster models are strictly excluded
  const unapprovedPending = {
    id: "m_pending",
    fullName: "Pending Applicant",
    gender: "Female",
    age: 22,
    city: "Sirsa, Haryana",
    status: "pending",
    phoneNumber: "+91 9999900001",
    skills: "Acting, Modeling"
  };
  const unapprovedRejected = {
    id: "m_rejected",
    fullName: "Rejected Applicant",
    gender: "Male",
    age: 25,
    city: "Delhi",
    status: "rejected",
    isOfficialRoster: false,
    skills: "Dancing"
  };
  assert.equal(companyMod.sanitizePublicModelProfile(unapprovedPending), null, "Pending models must never appear publicly");
  assert.equal(companyMod.sanitizePublicModelProfile(unapprovedRejected), null, "Rejected models must never appear publicly");

  // 2. Approved model WITH photoConsent: false hides photo and strips private fields
  const noPhotoConsentModel = {
    id: "m_private_photo",
    fullName: "Neha Verma",
    gender: "Female",
    age: 24,
    city: "Jaipur, Rajasthan",
    state: "Rajasthan",
    heightCm: 168,
    experienceLevel: "3-5 Years",
    skills: "Acting, Singing, Classical Vocals",
    portfolioUrl: "https://example.com/neha-portfolio",
    avatarUrl: "/images/model-portrait.jpg",
    photoConsent: false,
    status: "approved",
    isOfficialRoster: true,
    phoneNumber: "+91 9876543210",
    email: "neha.secret@example.com",
    address: "Secret Lane 99",
    userId: "uid_neha_private",
    adminNotes: "Internal Admin Review Only"
  };
  const cleanNoPhoto = companyMod.sanitizePublicModelProfile(noPhotoConsentModel);
  assert.ok(cleanNoPhoto);
  assert.equal(cleanNoPhoto.photoConsent, false);
  assert.equal(cleanNoPhoto.avatarUrl, "", "avatarUrl must be cleared when photoConsent is false");
  assert.equal(cleanNoPhoto.state, "Rajasthan");
  assert.equal(cleanNoPhoto.cityName, "Jaipur");
  assert.equal(cleanNoPhoto.age, 24);
  assert.equal(cleanNoPhoto.heightCm, 168);
  assert.equal(cleanNoPhoto.hasPortfolio, true);
  assert.equal("phoneNumber" in cleanNoPhoto, false);
  assert.equal("email" in cleanNoPhoto, false);
  assert.equal("address" in cleanNoPhoto, false);
  assert.equal("userId" in cleanNoPhoto, false);
  assert.equal("adminNotes" in cleanNoPhoto, false);

  const merged = companyMod.mergePublicModels([unapprovedPending, unapprovedRejected, noPhotoConsentModel]);
  assert.equal(merged.some((m) => m.id === "m_pending"), false);
  assert.equal(merged.some((m) => m.id === "m_rejected"), false);
  assert.equal(merged.some((m) => m.id === "m_private_photo"), true);

  // 3. Test all 7 advanced filters individually and combined
  // Filter 1: Gender (Male / Female)
  const males = companyMod.filterPublicModels(merged, { gender: "male" });
  const females = companyMod.filterPublicModels(merged, { gender: "female" });
  assert.ok(males.length >= 2 && males.every((m) => m.gender === "Male"));
  assert.ok(females.length >= 3 && females.every((m) => m.gender === "Female"));

  // Filter 2: Age range
  const ageFiltered = companyMod.filterPublicModels(merged, { minAge: 24, maxAge: 27 });
  assert.ok(ageFiltered.length >= 2 && ageFiltered.every((m) => m.age >= 24 && m.age <= 27));

  // Filter 3: City and State
  const rajasthanModels = companyMod.filterPublicModels(merged, { state: "Rajasthan", city: "Jaipur" });
  assert.equal(rajasthanModels.length, 1);
  assert.equal(rajasthanModels[0].fullName, "Neha Verma");

  const haryanaModels = companyMod.filterPublicModels(merged, { state: "Haryana" });
  assert.ok(haryanaModels.length >= 2 && haryanaModels.every((m) => m.state === "Haryana"));

  // Filter 4: Height range
  const tallModels = companyMod.filterPublicModels(merged, { minHeightCm: 180, maxHeightCm: 190 });
  assert.ok(tallModels.length >= 2 && tallModels.every((m) => m.heightCm >= 180 && m.heightCm <= 190));

  // Filter 5: Skills (Acting, Dancing, Modeling, Singing)
  assert.deepEqual(discoveryMod.CASTING_SKILL_OPTIONS, ["Acting", "Dancing", "Modeling", "Singing"]);
  const actingAndSinging = companyMod.filterPublicModels(merged, { skills: ["Acting", "Singing"] });
  assert.ok(actingAndSinging.some((m) => m.id === "m_private_photo"));
  const dancingModels = companyMod.filterPublicModels(merged, { skills: ["Dancing"] });
  assert.ok(dancingModels.length >= 2);
  const modelingModels = companyMod.filterPublicModels(merged, { skills: ["Modeling"] });
  assert.ok(modelingModels.length >= 3);

  // Filter 6: Experience
  const experiencedModels = companyMod.filterPublicModels(merged, { experience: "5+ Years" });
  assert.ok(experiencedModels.length >= 1 && experiencedModels.every((m) => m.experienceLevel === "5+ Years"));
  const fresherModels = companyMod.filterPublicModels(merged, { experience: "Fresher" });
  assert.ok(fresherModels.length >= 1 && fresherModels.every((m) => m.experienceLevel === "Fresher"));

  // Filter 7: Portfolio availability
  const portfolioModels = companyMod.filterPublicModels(merged, { portfolioOnly: true });
  assert.ok(portfolioModels.length >= 1 && portfolioModels.length < merged.length);
  assert.ok(portfolioModels.every((m) => m.hasPortfolio === true));

  // Active filter counter
  assert.equal(
    discoveryMod.countActiveDiscoveryFilters({
      gender: "female",
      state: "Rajasthan",
      city: "Jaipur",
      minAge: "21",
      maxAge: "28",
      minHeightCm: "165",
      skills: ["Acting", "Singing"],
      experience: "3-5 Years",
      portfolioOnly: true
    }),
    9
  );

  // 4. Card HTML & View Profile Modal HTML enforce photoConsent, hide private details, and render all 3 buttons
  const noPhotoCardHtml = companyMod.renderPublicModelPortfolioCardsHtml({
    models: [cleanNoPhoto],
    selectedModelIds: [],
    t
  });
  assert.ok(noPhotoCardHtml.includes("model-photo-consent-placeholder"), "Photo hidden placeholder must render when photoConsent is false");
  assert.equal(noPhotoCardHtml.includes("<img "), false, "No <img> tag should render when photoConsent is false");
  assert.ok(noPhotoCardHtml.includes("data-view-model-profile="), "View Profile button required on model cards");
  assert.ok(noPhotoCardHtml.includes("data-casting-inquiry-model-id="), "Casting Inquiry button required on model cards");
  assert.ok(noPhotoCardHtml.includes("data-shoot-booking-model-id="), "Shoot Booking button required on model cards");
  assert.equal(noPhotoCardHtml.includes("9876543210"), false);
  assert.equal(noPhotoCardHtml.includes("neha.secret@example.com"), false);
  assert.equal(noPhotoCardHtml.includes("Secret Lane 99"), false);

  const profileModalHtml = discoveryMod.renderModelProfileModalHtml(cleanNoPhoto, { isSelected: false, t });
  assert.ok(profileModalHtml.includes("Neha Verma"));
  assert.ok(profileModalHtml.includes("168 cm"));
  assert.ok(profileModalHtml.includes("model-photo-consent-placeholder"));
  assert.ok(profileModalHtml.includes("data-casting-inquiry-model-id="));
  assert.ok(profileModalHtml.includes("data-shoot-booking-model-id="));
  assert.equal(profileModalHtml.includes("9876543210"), false);
  assert.equal(profileModalHtml.includes("neha.secret@example.com"), false);

  // Consented model DOES render portrait image
  const consentedModel = merged.find((m) => m.photoConsent === true && m.avatarUrl);
  assert.ok(consentedModel);
  const consentedCardHtml = companyMod.renderPublicModelPortfolioCardsHtml({
    models: [consentedModel],
    selectedModelIds: [],
    t
  });
  assert.ok(consentedCardHtml.includes("<img "), "Consented model must display photo");

  // 5. Verified Content Creator & Production House organization types supported
  assert.ok(companyMod.ORGANIZATION_TYPES.includes("Production House"));
  assert.ok(companyMod.ORGANIZATION_TYPES.includes("Verified Content Creator"));

  // 6. Verify HTML, Firestore Rules, and Service Worker integration
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  for (const id of [
    'id="castingDiscoveryPanel"',
    'id="castingStateSelect"',
    'id="castingCityInput"',
    'id="castingMinAge"',
    'id="castingMaxAge"',
    'id="castingMinHeightSelect"',
    'id="castingMaxHeightSelect"',
    'id="castingExperienceSelect"',
    'id="castingPortfolioOnlyCheckbox"',
    'id="castingResetFiltersBtn"',
    'id="modelProfileModal"',
    'id="modelPhotoConsent"',
    'value="Verified Content Creator"'
  ]) {
    assert.ok(html.includes(id), `index.html missing Casting Discovery control: ${id}`);
  }

  const rules = fs.readFileSync(path.join(rootDir, "firestore.rules"), "utf8");
  assert.ok(rules.includes("'photoConsent' in data"));
  assert.ok(rules.includes("'portfolioAvailable' in data"));
  assert.ok(rules.includes("'Verified Content Creator'"));

  const sw = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(sw.includes('"/js/model-discovery.js"'), "sw.js must pre-cache /js/model-discovery.js");
});

test("Model Self-Registration, Model Dashboard editing & approval notifications, Admin Disable/Remove, and Request Audition enforce privacy on Spark Free Plan", async () => {
  const portalMod = await import(pathToFileURL(path.join(webDir, "js/model-portal.js")).href);
  const companyMod = await import(pathToFileURL(path.join(webDir, "js/company-booking.js")).href);
  const discoveryMod = await import(pathToFileURL(path.join(webDir, "js/model-discovery.js")).href);
  const adminModelsMod = await import(pathToFileURL(path.join(webDir, "js/admin-models.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const t = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // 1. Date of Birth calculation & strict 18+ self-registration validation
  const refDate = new Date("2026-11-23T00:00:00Z");
  assert.equal(portalMod.calculateAgeFromDob("2002-05-15", refDate), 24);
  assert.equal(portalMod.calculateAgeFromDob("2012-01-01", refDate), 14);
  assert.equal(portalMod.calculateAgeFromDob("invalid-date", refDate), null);

  const underageRes = portalMod.validateModelSelfRegistration({
    fullName: "Minor Test",
    gender: "Female",
    dateOfBirth: "2012-01-01",
    age: "14",
    city: "Sirsa",
    phoneNumber: "+91 9812800001",
    consentGiven: true
  });
  assert.equal(underageRes.valid, false, "Applicants under 18 must be rejected");

  const fakePhoto1 = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/";
  const fakePhoto2 = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAE/";
  const fakePhoto3 = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAF/";
  const fakePhoto4 = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAG/";
  const fakePhoto5 = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAH/";

  const validReg = portalMod.validateModelSelfRegistration({
    fullName: "Aanya Gill",
    gender: "Female",
    dateOfBirth: "2001-08-12",
    age: "25",
    city: "Chandigarh",
    state: "Chandigarh",
    heightCm: "172",
    skills: "Acting, Dancing, Modeling",
    languages: "Hindi, English, Punjabi",
    experienceLevel: "3-5 Years",
    bio: "Editorial fashion model and music video lead artist.",
    portfolioPhotos: [fakePhoto1, fakePhoto2, fakePhoto3, fakePhoto4, fakePhoto5, "javascript:alert(1)"],
    introVideoUrl: "https://youtu.be/demoIntro123",
    portfolioUrls: "https://instagram.com/aanyademo",
    contactEmail: "Aanya.Private@example.com",
    phoneNumber: "+91 9812877777",
    photoConsent: true,
    consentGiven: true
  });
  assert.equal(validReg.valid, true, `Valid registration failed: ${validReg.errors.join("; ")}`);
  assert.equal(validReg.cleaned.portfolioPhotos.length, 4, "Spark-free photo cap must enforce max 4 photos and strip javascript: URLs");
  assert.equal(validReg.cleaned.contactEmail, "aanya.private@example.com");
  assert.equal(validReg.cleaned.languages, "Hindi, English, Punjabi");

  // 2. Public sanitization strips private DOB, contactEmail, and phoneNumber, and blocks disabled profiles
  const approvedWithPrivate = {
    id: "mdl_aanya_01",
    ...validReg.cleaned,
    status: "approved",
    isOfficialRoster: true,
    isDisabled: false
  };
  const publicSafe = companyMod.sanitizePublicModelProfile(approvedWithPrivate);
  assert.ok(publicSafe);
  assert.equal("dateOfBirth" in publicSafe, false, "DOB must NEVER appear in public catalog");
  assert.equal("contactEmail" in publicSafe, false, "Contact email must NEVER appear in public catalog");
  assert.equal("phoneNumber" in publicSafe, false, "Phone number must NEVER appear in public catalog");
  assert.equal(publicSafe.portfolioPhotos.length, 4, "Consented portfolio photos should appear in public profile");
  assert.equal(publicSafe.languages, "Hindi, English, Punjabi");
  assert.equal(publicSafe.introVideoUrl, "https://youtu.be/demoIntro123");

  const disabledProfile = companyMod.sanitizePublicModelProfile({
    ...approvedWithPrivate,
    isDisabled: true
  });
  assert.equal(disabledProfile, null, "Disabled profiles must be hidden from public catalog");

  // 3. View Profile modal renders multi-photo thumbnails, languages, intro video, and Request Audition button without leaking private fields
  const modalHtml = discoveryMod.renderModelProfileModalHtml(publicSafe, { isSelected: false, t });
  assert.ok(modalHtml.includes("data-profile-photo-src="), "Multi-photo thumbnail switcher must render");
  assert.ok(modalHtml.includes("Hindi, English, Punjabi"));
  assert.ok(modalHtml.includes("https://youtu.be/demoIntro123"));
  assert.ok(modalHtml.includes("data-audition-request-model-id="), "Request Audition button must render in profile modal");
  assert.equal(modalHtml.includes("9812877777"), false);
  assert.equal(modalHtml.includes("aanya.private@example.com"), false);
  assert.equal(modalHtml.includes("2001-08-12"), false);

  // 4. Model Dashboard renders sign-in prompt when logged out, and notifications + Edit Profile & Photos when logged in
  const signedOutDash = portalMod.renderModelDashboardHtml({ user: null, t });
  assert.ok(signedOutDash.includes('data-open-auth-modal="true"'));

  const approvalNotif = portalMod.buildModelNotificationPayload({
    modelId: "mdl_aanya_01",
    userId: "uid_aanya",
    fullName: "Aanya Gill",
    status: "approved",
    adminNotes: "Approved for Official Roster"
  });
  assert.equal(approvalNotif.status, "Approved");
  assert.equal(approvalNotif.channelType, "model_status");

  const loggedInDash = portalMod.renderModelDashboardHtml({
    user: { uid: "uid_aanya", email: "aanya.private@example.com" },
    models: [approvedWithPrivate],
    notifications: [{ id: "notif_1", ...approvalNotif }],
    editingModelId: "mdl_aanya_01",
    editDraftPhotos: [fakePhoto1, fakePhoto2],
    t
  });
  assert.ok(loggedInDash.includes("Congratulations! Model Profile Approved"));
  assert.ok(loggedInDash.includes('data-mark-model-notif-read="notif_1"'));
  assert.ok(loggedInDash.includes('data-model-edit-form="mdl_aanya_01"'));
  assert.ok(loggedInDash.includes('data-edit-portfolio-photos-input="mdl_aanya_01"'));

  // 5. Admin Dashboard Model Review displays uploaded photos, DOB, email, and Disable / Remove actions
  const adminModelsHtml = adminModelsMod.renderAdminModelsSectionHtml({
    models: [approvedWithPrivate],
    filter: "approved",
    t
  });
  assert.ok(adminModelsHtml.includes("admin-model-photo-strip"), "Admin must see uploaded portfolio photos");
  assert.ok(adminModelsHtml.includes("aanya.private@example.com"), "Admin must be able to review contact email");
  assert.ok(adminModelsHtml.includes("2001-08-12"), "Admin must be able to verify DOB");
  assert.ok(adminModelsHtml.includes('data-adm-mdl-disable="mdl_aanya_01"'), "Admin must have Disable Profile control");
  assert.ok(adminModelsHtml.includes('data-adm-mdl-delete="mdl_aanya_01"'), "Admin must have Remove Profile control");

  // 6. Verify HTML inputs, Firestore security rules, and Service Worker pre-caching
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  for (const token of [
    'id="modelDob"',
    'id="modelLanguages"',
    'id="modelContactEmail"',
    'id="modelPortfolioPhotosInput"',
    'id="modelIntroVideoUrl"',
    'id="modelRegPortfolioPreview"'
  ]) {
    assert.ok(html.includes(token), `index.html missing self-registration field: ${token}`);
  }

  const rules = fs.readFileSync(path.join(rootDir, "firestore.rules"), "utf8");
  assert.ok(rules.includes("'dateOfBirth' in data"));
  assert.ok(rules.includes("'portfolioPhotos' in data"));
  assert.ok(rules.includes("function isValidPortfolioPhotoItem(item)"));
  assert.ok(rules.includes("item.size() <= 150000"), "Firestore rules must enforce <= 150,000 bytes per portfolio photo");
  assert.ok(rules.includes("function isValidPortfolioPhotosList(photos)"));
  assert.ok(rules.includes("isValidPortfolioPhotosList(data.portfolioPhotos)"));
  assert.ok(rules.includes("data.photoConsent == true"), "publicModels rule must block photos when photoConsent is false");
  assert.ok(rules.includes("incoming().status == existing().status"), "Models must never self-approve via Firestore update");
  assert.ok(rules.includes("'Approved', 'Rejected', 'Disabled'"), "Model approval notifications must be allowed in Firestore rules");

  // 7. Worst-case 4-photo Firestore document size audit (4 x 150,000-byte JPEG Data URLs + max metadata < 1 MiB)
  const prefix = "data:image/jpeg;base64,";
  const maxPhoto = (ch) => prefix + ch.repeat(portalMod.MAX_PORTFOLIO_PHOTO_CHARS - prefix.length);
  const worstCaseModelDoc = {
    userId: "u".repeat(128),
    fullName: "A".repeat(100),
    dateOfBirth: "2000-01-01",
    age: 26,
    gender: "Female",
    city: "C".repeat(100),
    state: "S".repeat(60),
    heightCm: 175,
    languages: "L".repeat(300),
    experienceLevel: "5+ Years",
    bio: "B".repeat(500),
    contactEmail: "model@example.com".padEnd(128, "a"),
    phoneNumber: "+919812890081",
    skills: "K".repeat(1000),
    portfolioUrls: "https://example.com/" + "p".repeat(1980),
    introVideoUrl: "https://youtu.be/" + "v".repeat(1983),
    adminNotes: "N".repeat(1000),
    portfolioPhotos: [maxPhoto("A"), maxPhoto("B"), maxPhoto("C"), maxPhoto("D")],
    photoConsent: true,
    isDisabled: false,
    consentGiven: true,
    status: "approved"
  };
  const worstCaseBytes = portalMod.estimateFirestoreModelDocBytes(worstCaseModelDoc);
  assert.ok(
    worstCaseBytes < portalMod.MAX_MODEL_DOC_BYTES && worstCaseBytes < portalMod.FIRESTORE_DOC_LIMIT_BYTES,
    `Worst-case 4-photo Firestore model doc (${worstCaseBytes} bytes) must stay strictly below 1 MiB (${portalMod.FIRESTORE_DOC_LIMIT_BYTES} bytes)`
  );

  // Verify firebase.js never duplicates portfolioPhotos[0] into avatarUrl on publicModels writes
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  assert.ok(
    firebaseJs.includes("avatarUrl: clean.photoConsent && clean.portfolioPhotos.length === 0 ? clean.avatarUrl : \"\""),
    "publicModels write must not duplicate portfolioPhotos[0] into avatarUrl"
  );

  const sw = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(sw.includes('"/js/model-portal.js"'), "sw.js must pre-cache /js/model-portal.js");
});

test("Service catalog, booking system, and Admin Dashboard support configurable Basic, Premium, and Luxury Wedding Packages", async () => {
  const weddingMod = await import(pathToFileURL(path.join(webDir, "js/wedding-packages.js")).href);
  const dataMod = await import(pathToFileURL(path.join(webDir, "js/data.js")).href);
  const tierInfoMod = await import(pathToFileURL(path.join(webDir, "js/tier-info.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // 1. Verify all 3 wedding tiers exist in STUDIO_SERVICES and TIER_META
  const weddingPkg = dataMod.STUDIO_SERVICES.find((p) => p.id === weddingMod.WEDDING_PACKAGE_ID);
  assert.ok(weddingPkg, "STUDIO_SERVICES must include pkg_wedding_collection");
  assert.equal(weddingPkg.isWeddingCollection, true);
  assert.equal(weddingPkg.category, "photography");
  assert.deepEqual(
    weddingPkg.tiers.map((t) => t.id),
    ["wedding_basic", "wedding_premium", "wedding_luxury"]
  );
  assert.deepEqual(
    weddingPkg.tiers.map((t) => t.tierNameEn),
    ["Basic Wedding Package", "Premium Wedding Package", "Luxury Wedding Package"]
  );
  for (const tierId of weddingMod.WEDDING_TIER_IDS) {
    const enMeta = tierInfoMod.getTierInfoMeta(tierId, "en");
    const hiMeta = tierInfoMod.getTierInfoMeta(tierId, "hi");
    assert.notEqual(enMeta.badge, "STUDIO TIER", `getTierInfoMeta(${tierId}, en) must return dedicated wedding badge`);
    assert.ok(enMeta.summary.length > 10, `getTierInfoMeta(${tierId}, en) must include EN summary`);
    assert.ok(hiMeta.summary.length > 10, `getTierInfoMeta(${tierId}, hi) must include HI summary`);
  }

  // 2. Canonical booking values & currency formatting
  assert.equal(weddingMod.formatInrCurrency(45000), "₹45,000");
  assert.equal(weddingMod.formatInrCurrency(145000), "₹1,45,000");
  assert.equal(weddingMod.formatInrCurrency(1250000), "₹12,50,000");
  assert.equal(
    weddingMod.getServiceTierBookingValue(weddingPkg, weddingPkg.tiers[0]),
    "Basic Wedding Package"
  );
  assert.equal(
    weddingMod.getServiceTierBookingValue(weddingPkg, weddingPkg.tiers[1]),
    "Premium Wedding Package"
  );
  assert.equal(
    weddingMod.getServiceTierBookingValue(weddingPkg, weddingPkg.tiers[2]),
    "Luxury Wedding Package"
  );
  const bridalPkg = dataMod.STUDIO_SERVICES.find((p) => p.id === "pkg_photo_bridal");
  assert.equal(
    weddingMod.getServiceTierBookingValue(bridalPkg, bridalPkg.tiers[0]),
    `${bridalPkg.recommendedServiceType} - ${bridalPkg.tiers[0].tierNameEn}`
  );

  // 3. Admin config validation (price bounds, included services normalization, invalid tier rejection)
  const invalidTier = weddingMod.validateWeddingTierConfig("unknown_tier", {
    priceInr: 50000,
    durationEn: "1 Day",
    turnaroundEn: "7 Days",
    includedServices: "Coverage"
  });
  assert.equal(invalidTier.valid, false);

  const invalidPayload = weddingMod.validateWeddingTierConfig("wedding_basic", {
    priceInr: 500,
    durationEn: "",
    turnaroundEn: "",
    includedServices: "   \n  "
  });
  assert.equal(invalidPayload.valid, false);
  assert.ok(invalidPayload.errors.length >= 4);

  const validUpdate = weddingMod.validateWeddingTierConfig("wedding_premium", {
    priceInr: "92,500",
    durationEn: "2-Day Grand Events + Sangeet",
    turnaroundEn: "4 Days Express",
    includedServices: "• Candid + Traditional Photography\n- 4K Cinema Highlight Film\n✓ Drone Baraat Coverage\n\n"
  });
  assert.equal(validUpdate.valid, true);
  assert.equal(validUpdate.cleaned.priceInr, 92500);
  assert.equal(validUpdate.cleaned.priceFormatted, "₹92,500");
  assert.deepEqual(validUpdate.cleaned.includedServices, [
    "Candid + Traditional Photography",
    "4K Cinema Highlight Film",
    "Drone Baraat Coverage"
  ]);

  // 4. Merging Firestore Admin overrides updates live catalog without mutating default STUDIO_SERVICES
  const mergedServices = weddingMod.mergeWeddingTierConfigs(dataMod.STUDIO_SERVICES, [
    {
      tierId: "wedding_basic",
      priceInr: 39000,
      durationEn: "1-Day Ceremony (Custom)",
      turnaroundEn: "5 Days",
      includedServices: ["Custom Full Day Coverage", "200 Graded Photos"]
    },
    {
      tierId: "wedding_luxury",
      priceInr: 175000,
      durationEn: "4-Day Destination Palace",
      turnaroundEn: "24 Hours Sneak Peek",
      includedServices: ["Pre-Wedding Film", "Same-Day Edit", "2 Italian Albums"]
    }
  ]);
  const mergedWedding = mergedServices.find((p) => p.id === weddingMod.WEDDING_PACKAGE_ID);
  assert.equal(mergedWedding.startingPriceInr, 39000);
  assert.equal(mergedWedding.priceFormatted, "₹39,000");
  assert.equal(mergedWedding.tiers[0].priceInr, 39000);
  assert.equal(mergedWedding.tiers[0].isCustomized, true);
  assert.deepEqual(mergedWedding.tiers[0].deliverablesEn, ["Custom Full Day Coverage", "200 Graded Photos"]);
  assert.equal(mergedWedding.tiers[1].isCustomized, false);
  assert.equal(mergedWedding.tiers[2].priceFormatted, "₹1,75,000");
  // Ensure defaults remain unmutated
  assert.equal(weddingPkg.startingPriceInr, 45000);
  assert.equal(weddingPkg.tiers[0].priceInr, 45000);

  // 5. Booking summary card & Admin Dashboard configurator rendering (with XSS escaping)
  const foundLuxury = weddingMod.findWeddingTierByBookingValue(mergedServices, "Luxury Wedding Package");
  assert.ok(foundLuxury);
  assert.equal(foundLuxury.priceInr, 175000);

  const summaryHtml = weddingMod.renderBookingWeddingSummaryHtml(
    { ...foundLuxury, deliverablesEn: ["<b>Same-Day Edit</b>", "2 Italian Albums"] },
    { lang: "en", t: tEn }
  );
  assert.ok(summaryHtml.includes("Luxury Wedding Package"));
  assert.ok(summaryHtml.includes("₹1,75,000"));
  assert.equal(summaryHtml.includes("<b>Same-Day Edit</b>"), false, "Booking summary must escape HTML");
  assert.ok(summaryHtml.includes("&lt;b&gt;Same-Day Edit&lt;/b&gt;"));

  const adminHtml = weddingMod.renderAdminWeddingPackagesSectionHtml({
    services: mergedServices,
    savingTierId: "wedding_basic",
    t: tEn
  });
  for (const token of [
    'data-admin-wedding-form="wedding_basic"',
    'data-admin-wedding-form="wedding_premium"',
    'data-admin-wedding-form="wedding_luxury"',
    'data-admin-wedding-price-input="wedding_premium"',
    'data-admin-wedding-save="wedding_luxury"',
    'data-admin-wedding-reset="wedding_basic"',
    "Basic Wedding Package",
    "Premium Wedding Package",
    "Luxury Wedding Package",
    "₹39,000",
    "₹85,000",
    "₹1,75,000"
  ]) {
    assert.ok(adminHtml.includes(token), `Admin Wedding Packages HTML missing token: ${token}`);
  }

  // 6. Verify HTML, app.js, firebase.js, styles.css, sw.js, and Admin-only Firestore rules wiring
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(html.includes('id="bookingWeddingSummary"'), "index.html must include #bookingWeddingSummary");
  assert.ok(html.includes('data-admin-tab="wedding-packages"'), "index.html must include Wedding Packages admin tab");
  assert.ok(html.includes('data-admin-count="wedding-packages"'), "index.html must include Wedding Packages count badge");

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  for (const token of [
    "getEffectiveStudioServices",
    "renderBookingWeddingSummary",
    "renderAdminWeddingPackagesSectionHtml",
    "fetchWeddingPackageConfigs",
    "adminSaveWeddingPackageConfig",
    "adminResetWeddingPackageConfig",
    "data-admin-wedding-form",
    "data-admin-wedding-reset"
  ]) {
    assert.ok(appJs.includes(token), `app.js missing wedding package wiring: ${token}`);
  }

  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  for (const token of [
    'collection(db, "servicePackages")',
    'doc(db, "servicePackages", c.tierId)',
    'doc(db, "servicePackages", cleanId)',
    "fetchWeddingPackageConfigs",
    "adminSaveWeddingPackageConfig",
    "adminResetWeddingPackageConfig"
  ]) {
    assert.ok(firebaseJs.includes(token), `firebase.js missing wedding package Firestore token: ${token}`);
  }

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".booking-wedding-summary-card",
    ".booking-wedding-price",
    ".admin-wedding-tiers-grid",
    ".admin-wedding-tier-card",
    ".admin-wedding-live-price"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing wedding package rule: ${selector}`);
  }

  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(swJs.includes('"/js/wedding-packages.js"'), "sw.js must pre-cache /js/wedding-packages.js");

  const rules = fs.readFileSync(path.join(rootDir, "firestore.rules"), "utf8");
  for (const token of [
    "function isValidServicePackageConfig(data, packageId)",
    "packageId in ['wedding_basic', 'wedding_premium', 'wedding_luxury']",
    "match /servicePackages/{packageId}",
    "allow create, update: if isAdmin() && isValidServicePackageConfig(incoming(), packageId);",
    "allow delete: if isAdmin();"
  ]) {
    assert.ok(rules.includes(token), `firestore.rules missing servicePackages rule: ${token}`);
  }
});

test("Wedding booking form dynamically calculates total price with user-selected add-ons (Drone Shoot, Cinematic Video, etc.)", async () => {
  const weddingMod = await import(pathToFileURL(path.join(webDir, "js/wedding-packages.js")).href);
  const dataMod = await import(pathToFileURL(path.join(webDir, "js/data.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // 1. Curated add-ons list includes Drone Shoot & Cinematic Video with valid INR prices
  const drone = weddingMod.getWeddingAddonById("drone_shoot");
  const cinematic = weddingMod.getWeddingAddonById("cinematic_video");
  assert.ok(drone && drone.nameEn === "Drone Shoot" && drone.priceInr === 12000);
  assert.ok(cinematic && cinematic.nameEn === "Cinematic Video" && cinematic.priceInr === 18000);
  assert.ok(weddingMod.WEDDING_BOOKING_ADDONS.length >= 6);

  // 2. Dynamic total calculation across base tiers, deduplication, invalid IDs, and custom Admin prices
  const weddingPkg = dataMod.STUDIO_SERVICES.find((p) => p.id === weddingMod.WEDDING_PACKAGE_ID);
  const basicTier = weddingPkg.tiers[0]; // ₹45,000
  const premiumTier = weddingPkg.tiers[1]; // ₹85,000

  const baseOnly = weddingMod.calculateWeddingBookingTotal(basicTier, []);
  assert.equal(baseOnly.basePriceInr, 45000);
  assert.equal(baseOnly.addonsTotalInr, 0);
  assert.equal(baseOnly.addonsCount, 0);
  assert.equal(baseOnly.totalPriceInr, 45000);
  assert.equal(baseOnly.totalPriceFormatted, "₹45,000");

  const withAddons = weddingMod.calculateWeddingBookingTotal(basicTier, [
    "drone_shoot",
    "cinematic_video",
    "drone_shoot", // duplicate must be ignored
    "non_existent_addon" // invalid ID must be ignored
  ]);
  assert.equal(withAddons.basePriceInr, 45000);
  assert.equal(withAddons.addonsCount, 2);
  assert.equal(withAddons.addonsTotalInr, 30000);
  assert.equal(withAddons.addonsTotalFormatted, "₹30,000");
  assert.equal(withAddons.totalPriceInr, 75000);
  assert.equal(withAddons.totalPriceFormatted, "₹75,000");

  // Works dynamically with Admin-configured custom wedding package prices
  const customPremium = { ...premiumTier, priceInr: 92500, priceFormatted: "₹92,500" };
  const customTotal = weddingMod.calculateWeddingBookingTotal(customPremium, [
    "drone_shoot",
    "same_day_edit",
    "extra_luxury_album"
  ]);
  assert.equal(customTotal.totalPriceInr, 92500 + 12000 + 10000 + 8500);
  assert.equal(customTotal.totalPriceFormatted, "₹1,23,000");

  // 3. Rendered wedding booking summary HTML includes interactive checkboxes and live total breakdown
  const summaryHtml = weddingMod.renderBookingWeddingSummaryHtml(basicTier, {
    selectedAddonIds: ["drone_shoot", "cinematic_video"],
    lang: "en",
    t: tEn
  });
  for (const token of [
    'data-wedding-addon-id="drone_shoot"',
    'data-wedding-addon-id="cinematic_video"',
    "Drone Shoot",
    "Cinematic Video",
    'id="bookingWeddingTotalBox"',
    'id="bookingWeddingGrandTotal"',
    'data-wedding-grand-total="75000"',
    "₹75,000",
    "+₹30,000",
    "(2 selected)"
  ]) {
    assert.ok(summaryHtml.includes(token), `Wedding booking summary HTML missing token: ${token}`);
  }

  // 4. Live in-place DOM total updater recalculates values & highlights selected add-on cards
  const baseEl = { textContent: "" };
  const addonsTotalEl = { textContent: "" };
  const addonsCountEl = { textContent: "" };
  const grandAttrs = {};
  const grandTotalEl = {
    textContent: "",
    setAttribute: (k, v) => {
      grandAttrs[k] = v;
    }
  };
  const makeAddonCard = (id) => {
    const classes = new Set();
    return {
      getAttribute: (k) => (k === "data-wedding-addon-card" ? id : null),
      classList: {
        toggle: (cls, force) => {
          if (force) classes.add(cls);
          else classes.delete(cls);
        },
        has: (cls) => classes.has(cls)
      }
    };
  };
  const droneCard = makeAddonCard("drone_shoot");
  const cinematicCard = makeAddonCard("cinematic_video");
  const fakeContainer = {
    querySelector: (sel) => {
      if (sel === "[data-wedding-base-price]") return baseEl;
      if (sel === "[data-wedding-addons-total]") return addonsTotalEl;
      if (sel === "[data-wedding-addons-count]") return addonsCountEl;
      if (sel === "[data-wedding-grand-total]") return grandTotalEl;
      return null;
    },
    querySelectorAll: (sel) => (sel === "[data-wedding-addon-card]" ? [droneCard, cinematicCard] : [])
  };

  const domResult = weddingMod.updateBookingWeddingTotalDom(fakeContainer, basicTier, ["drone_shoot"], {
    t: tEn
  });
  assert.equal(domResult.totalPriceInr, 57000);
  assert.equal(baseEl.textContent, "₹45,000");
  assert.equal(addonsTotalEl.textContent, "+₹12,000");
  assert.equal(addonsCountEl.textContent, "(1 selected)");
  assert.equal(grandTotalEl.textContent, "₹57,000");
  assert.equal(grandAttrs["data-wedding-grand-total"], "57000");
  assert.equal(droneCard.classList.has("is-selected"), true);
  assert.equal(cinematicCard.classList.has("is-selected"), false);

  // Unchecking all add-ons restores exact base package price
  const resetResult = weddingMod.updateBookingWeddingTotalDom(fakeContainer, basicTier, [], { t: tEn });
  assert.equal(resetResult.totalPriceInr, 45000);
  assert.equal(addonsTotalEl.textContent, "₹0");
  assert.equal(addonsCountEl.textContent, "(None selected)");
  assert.equal(grandTotalEl.textContent, "₹45,000");
  assert.equal(droneCard.classList.has("is-selected"), false);

  // 5. Booking notes pricing summary builder respects Firestore's 1000-char limit & prevents duplication
  const noteWithQuote = weddingMod.buildWeddingBookingNotesWithPricing("Venue in Sirsa", withAddons);
  assert.ok(noteWithQuote.includes("Venue in Sirsa"));
  assert.ok(noteWithQuote.includes("[Wedding Quote]"));
  assert.ok(noteWithQuote.includes("Drone Shoot (+₹12,000)"));
  assert.ok(noteWithQuote.includes("Cinematic Video (+₹18,000)"));
  assert.ok(noteWithQuote.includes("Estimated Total: ₹75,000"));
  assert.ok(noteWithQuote.length <= 1000);

  const longNoteWithQuote = weddingMod.buildWeddingBookingNotesWithPricing("X".repeat(1200), withAddons);
  assert.ok(longNoteWithQuote.length <= 1000, "Formatted wedding booking notes must never exceed 1000 chars");
  assert.ok(longNoteWithQuote.includes("Estimated Total: ₹75,000"));

  // 6. Verify app.js & styles.css wiring
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  for (const token of [
    "WEDDING_BOOKING_ADDONS",
    "selectedWeddingAddonIds",
    "calculateWeddingBookingTotal",
    "updateBookingWeddingTotalDom",
    "buildWeddingBookingNotesWithPricing",
    'input[data-wedding-addon-id]'
  ]) {
    assert.ok(appJs.includes(token), `app.js missing wedding add-on calculator wiring: ${token}`);
  }

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".booking-wedding-addons-grid",
    ".booking-wedding-addon-item",
    ".booking-wedding-addon-item.is-selected",
    ".booking-wedding-total-box",
    ".booking-wedding-grand-total"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing wedding add-on calculator rule: ${selector}`);
  }
});

test("STAR ARTIST STUDIO Golden Logo branding icons are properly sized 1:1 across favicon, PWA manifests, Apple Touch, Service Worker, and Android app", () => {
  const readPngDimensions = (filePath) => {
    const buf = fs.readFileSync(filePath);
    assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", `Invalid PNG header: ${filePath}`);
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
  };

  // 1. Verify favicon.ico exists with valid ICO header (00 00 01 00) and multi-size frames
  const icoPath = path.join(webDir, "favicon.ico");
  assert.ok(fs.existsSync(icoPath), "web/favicon.ico must exist");
  const icoBuf = fs.readFileSync(icoPath);
  assert.equal(icoBuf.readUInt16LE(0), 0, "ICO reserved header must be 0");
  assert.equal(icoBuf.readUInt16LE(2), 1, "ICO type must be 1 (icon)");
  assert.ok(icoBuf.readUInt16LE(4) >= 3, "favicon.ico should bundle 16x16, 32x32, and 48x48 frames");

  // 2. Verify all canonical square 1:1 PNG web/PWA/Apple Touch icons and dedicated website header logo have exact dimensions
  const expectedWebIcons = [
    ["favicon.png", 32],
    ["icons/brand-logo-white-v45.png", 256],
    ["icons/favicon-16x16.png", 16],
    ["icons/favicon-32x32.png", 32],
    ["icons/favicon-48x48.png", 48],
    ["icons/apple-touch-icon.png", 180],
    ["icons/icon-192.png", 192],
    ["icons/icon-maskable-192.png", 192],
    ["icons/icon-512.png", 512],
    ["icons/icon-maskable-512.png", 512]
  ];
  for (const [relPath, expectedSize] of expectedWebIcons) {
    const dims = readPngDimensions(path.join(webDir, relPath));
    assert.equal(dims.width, expectedSize, `${relPath} width must be ${expectedSize}`);
    assert.equal(dims.height, expectedSize, `${relPath} height must be ${expectedSize}`);
  }
  // If root-level duplicate apple-touch-icon.png exists on disk, validate its dimensions too
  const rootAppleTouchPath = path.join(webDir, "apple-touch-icon.png");
  if (fs.existsSync(rootAppleTouchPath)) {
    const dims = readPngDimensions(rootAppleTouchPath);
    assert.equal(dims.width, 180, "apple-touch-icon.png width must be 180");
    assert.equal(dims.height, 180, "apple-touch-icon.png height must be 180");
  }

  // 3. Verify manifest.webmanifest and manifest.json stay synced with Black & Gold #0C0C0C theme
  const webmanifest = JSON.parse(fs.readFileSync(path.join(webDir, "manifest.webmanifest"), "utf8"));
  const manifestJson = JSON.parse(fs.readFileSync(path.join(webDir, "manifest.json"), "utf8"));
  assert.deepEqual(manifestJson, webmanifest, "manifest.json and manifest.webmanifest must stay in sync");
  assert.equal(webmanifest.background_color, "#0C0C0C");
  assert.equal(webmanifest.theme_color, "#0C0C0C");
  assert.ok(webmanifest.icons.some((i) => i.src === "/icons/icon-192.png" && i.purpose === "any"));
  assert.ok(webmanifest.icons.some((i) => i.src === "/icons/icon-maskable-192.png" && i.purpose === "maskable"));
  assert.ok(webmanifest.icons.some((i) => i.src === "/icons/icon-512.png" && i.purpose === "any"));
  assert.ok(webmanifest.icons.some((i) => i.src === "/icons/icon-maskable-512.png" && i.purpose === "maskable"));

  // 4. Verify index.html header logo, favicon, browser tab, Apple Touch, and PWA icon references are cache-busted
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  for (const token of [
    'src="/icons/brand-logo-white-v45.png"',
    'href="/favicon.ico?v=45"',
    'rel="shortcut icon"',
    'href="/icons/favicon-16x16.png?v=45"',
    'href="/icons/favicon-32x32.png?v=45"',
    'href="/icons/favicon-48x48.png?v=45"',
    'href="/icons/icon-192.png?v=45"',
    'href="/icons/icon-512.png?v=45"',
    'href="/icons/apple-touch-icon.png?v=45"'
  ]) {
    assert.ok(html.includes(token), `index.html missing icon reference: ${token}`);
  }

  // 5. Verify Service Worker cache version, network-reloaded install precaching, and firebase.json no-cache headers
  const swText = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.match(swText, /const CACHE_VERSION = "star-artist-pwa-v(4[5-9]|[5-9]\d|\d{3,})"/, "sw.js must bump CACHE_VERSION to v45+");
  const shellMatch = swText.match(/const APP_SHELL_URLS = \[([\s\S]*?)\];/);
  assert.ok(shellMatch, "sw.js must define APP_SHELL_URLS");
  const shellList = shellMatch[1];
  for (const asset of [
    '"/manifest.json"',
    '"/favicon.ico"',
    '"/favicon.png"',
    '"/icons/brand-logo-white-v45.png"',
    '"/icons/favicon-16x16.png"',
    '"/icons/favicon-32x32.png"',
    '"/icons/favicon-48x48.png"',
    '"/icons/apple-touch-icon.png"',
    '"/icons/icon-192.png"',
    '"/icons/icon-maskable-192.png"',
    '"/icons/icon-512.png"',
    '"/icons/icon-maskable-512.png"'
  ]) {
    assert.ok(shellList.includes(asset), `sw.js APP_SHELL_URLS missing icon/manifest cache entry: ${asset}`);
  }
  assert.equal(shellList.includes('"/apple-touch-icon.png"'), false, "sw.js APP_SHELL_URLS must not precache redundant root /apple-touch-icon.png");
  assert.ok(swText.includes('cache: "reload"'), "sw.js must bypass stale browser HTTP cache when precaching/fetching icons");
  assert.ok(swText.includes('url.pathname.startsWith("/icons/")'), "sw.js must refresh /icons/ assets cleanly");

  const firebaseJson = JSON.parse(fs.readFileSync(path.join(rootDir, "firebase.json"), "utf8"));
  const headerSources = (firebaseJson.hosting?.headers || []).map((h) => h.source);
  assert.ok(headerSources.includes("/icons/**"), "firebase.json must set no-cache headers for /icons/**");
  assert.ok(headerSources.includes("/favicon.ico"), "firebase.json must set no-cache headers for /favicon.ico");
  assert.ok(headerSources.includes("/favicon.png"), "firebase.json must set no-cache headers for /favicon.png");
  assert.ok(headerSources.includes("/apple-touch-icon.png"), "firebase.json must set no-cache headers for /apple-touch-icon.png");
  const rewrites = firebaseJson.hosting?.rewrites || [];
  assert.ok(
    rewrites.some((r) => r.source === "/favicon.png" && r.destination === "/icons/favicon-32x32.png"),
    "firebase.json must rewrite /favicon.png to /icons/favicon-32x32.png"
  );
  assert.ok(
    rewrites.some((r) => r.source === "/apple-touch-icon.png" && r.destination === "/icons/apple-touch-icon.png"),
    "firebase.json must rewrite /apple-touch-icon.png to /icons/apple-touch-icon.png"
  );

  // 6. Verify Android native adaptive icon & 5-density launcher PNGs
  const resDir = path.join(rootDir, "app/src/main/res");
  const bgXml = fs.readFileSync(path.join(resDir, "drawable/ic_launcher_background.xml"), "utf8");
  const fgXml = fs.readFileSync(path.join(resDir, "drawable/ic_launcher_foreground.xml"), "utf8");
  assert.ok(bgXml.includes("#FFFFFF"), "Android ic_launcher_background.xml must match pure white #FFFFFF background");
  assert.ok(fgXml.includes("@drawable/star_artist_logo_brand"), "Android ic_launcher_foreground.xml must use star_artist_logo_brand");
  const brandDims = readPngDimensions(path.join(resDir, "drawable/star_artist_logo_brand.png"));
  assert.equal(brandDims.width, 512);
  assert.equal(brandDims.height, 512);

  for (const [density, size] of [
    ["mdpi", 48],
    ["hdpi", 72],
    ["xhdpi", 96],
    ["xxhdpi", 144],
    ["xxxhdpi", 192]
  ]) {
    const dir = path.join(resDir, `mipmap-${density}`);
    const sq = readPngDimensions(path.join(dir, "ic_launcher.png"));
    const rd = readPngDimensions(path.join(dir, "ic_launcher_round.png"));
    assert.equal(sq.width, size);
    assert.equal(sq.height, size);
    assert.equal(rd.width, size);
    assert.equal(rd.height, size);
    assert.equal(fs.existsSync(path.join(dir, "ic_launcher.webp")), false);
    assert.equal(fs.existsSync(path.join(dir, "ic_launcher_round.webp")), false);
  }
});

test("Admin Dashboard Models tab displays Recharts PieChart for Model Experience Level distribution (Fresher vs. Experienced) with offline fallback", async () => {
  const expMod = await import(pathToFileURL(path.join(webDir, "js/admin-model-experience.js")).href);
  const adminModelsMod = await import(pathToFileURL(path.join(webDir, "js/admin-models.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // 1. Classification accuracy for Fresher vs. Experienced strings
  assert.equal(expMod.classifyModelExperienceTier("Fresher"), "fresher");
  assert.equal(expMod.classifyModelExperienceTier("fresher"), "fresher");
  assert.equal(expMod.classifyModelExperienceTier("Beginner"), "fresher");
  assert.equal(expMod.classifyModelExperienceTier("0 Years"), "fresher");
  assert.equal(expMod.classifyModelExperienceTier(""), "fresher");
  assert.equal(expMod.classifyModelExperienceTier(null), "fresher");
  assert.equal(expMod.classifyModelExperienceTier("1-2 Years"), "experienced");
  assert.equal(expMod.classifyModelExperienceTier("3-5 Years"), "experienced");
  assert.equal(expMod.classifyModelExperienceTier("5+ Years"), "experienced");
  assert.equal(expMod.classifyModelExperienceTier("Experienced Runway Model"), "experienced");

  // 2. Distribution aggregation for both "all" and "approved" (Official Roster) scopes
  const sampleModels = [
    { id: "m1", fullName: "Aarav", status: "approved", experienceLevel: "Fresher" },
    { id: "m2", fullName: "Diya", status: "approved", experienceLevel: "1-2 Years" },
    { id: "m3", fullName: "Kabir", status: "approved", experienceLevel: "3-5 Years" },
    { id: "m4", fullName: "Riya", status: "approved", experienceLevel: "5+ Years" },
    { id: "m5", fullName: "Simran", status: "pending", experienceLevel: "Fresher" },
    { id: "m6", fullName: "Vikram", status: "approved", isDisabled: true, experienceLevel: "5+ Years" }
  ];

  const allDist = expMod.buildModelExperienceDistribution(sampleModels, { scope: "all", t: tEn });
  assert.equal(allDist.total, 6);
  assert.equal(allDist.fresherCount, 2);
  assert.equal(allDist.experiencedCount, 4);
  assert.equal(allDist.fresherPercent, 33.3);
  assert.equal(allDist.experiencedPercent, 66.7);
  assert.equal(allDist.fresherPercent + allDist.experiencedPercent, 100);
  assert.equal(allDist.breakdown["1-2 Years"], 1);
  assert.equal(allDist.breakdown["3-5 Years"], 1);
  assert.equal(allDist.breakdown["5+ Years"], 2);
  assert.equal(allDist.slices.length, 2);
  assert.deepEqual(
    allDist.slices.map((s) => ({ key: s.key, value: s.value })),
    [
      { key: "fresher", value: 2 },
      { key: "experienced", value: 4 }
    ]
  );

  const rosterDist = expMod.buildModelExperienceDistribution(sampleModels, { scope: "approved", t: tEn });
  assert.equal(rosterDist.total, 4, "Approved roster scope must exclude pending and disabled models");
  assert.equal(rosterDist.fresherCount, 1);
  assert.equal(rosterDist.experiencedCount, 3);
  assert.equal(rosterDist.fresherPercent, 25);
  assert.equal(rosterDist.experiencedPercent, 75);

  const emptyDist = expMod.buildModelExperienceDistribution([], { scope: "all", t: tEn });
  assert.equal(emptyDist.total, 0);
  assert.equal(emptyDist.fresherPercent, 0);
  assert.equal(emptyDist.experiencedPercent, 0);

  // 3. Recharts PieChart mounting, root reuse on update, and clean unmount with mocked runtime
  let createRootCalls = 0;
  let unmountCalls = 0;
  const renderedTrees = [];
  const fakeReact = {
    createElement(type, props, ...children) {
      return { type, props: props || {}, children };
    }
  };
  const fakeRecharts = {
    ResponsiveContainer: "ResponsiveContainer",
    PieChart: "PieChart",
    Pie: "Pie",
    Cell: "Cell",
    Tooltip: "Tooltip",
    Legend: "Legend"
  };
  const mockLoaders = {
    react: async () => fakeReact,
    reactDomClient: async () => ({
      createRoot() {
        createRootCalls += 1;
        return {
          render(tree) {
            renderedTrees.push(tree);
          },
          unmount() {
            unmountCalls += 1;
          }
        };
      }
    }),
    recharts: async () => fakeRecharts
  };

  const chartHost = { innerHTML: "" };
  const summaryHost = { innerHTML: "" };
  const statusHost = { textContent: "" };

  const mountRes = await expMod.mountModelExperienceChart(chartHost, {
    models: sampleModels,
    summaryEl: summaryHost,
    statusEl: statusHost,
    scope: "all",
    theme: "dark",
    t: tEn,
    loaders: mockLoaders
  });
  assert.equal(mountRes.engine, "recharts");
  assert.equal(createRootCalls, 1);
  assert.equal(renderedTrees.length, 1);
  assert.equal(renderedTrees[0].type, "ResponsiveContainer");
  const pieChartNode = renderedTrees[0].children[0];
  assert.equal(pieChartNode.type, "PieChart");
  const pieNode = pieChartNode.children.find((c) => c.type === "Pie");
  assert.ok(pieNode, "PieChart must render a Recharts Pie component");
  assert.equal(pieNode.props.dataKey, "value");
  assert.equal(pieNode.props.nameKey, "name");
  assert.equal(pieNode.children.length, 2, "Pie must render 2 Cell slices (Fresher & Experienced)");
  assert.equal(pieNode.children[0].type, "Cell");
  assert.equal(pieNode.children[1].type, "Cell");
  assert.ok(pieChartNode.children.some((c) => c.type === "Tooltip"), "PieChart must include interactive Tooltip");
  assert.ok(summaryHost.innerHTML.includes("33.3%"));
  assert.ok(summaryHost.innerHTML.includes("66.7%"));
  assert.ok(summaryHost.innerHTML.includes("1-2 Years"));
  assert.ok(statusHost.textContent.includes("Recharts"));

  // Re-mounting on the same host with scope="approved" reuses existing React root
  const updateRes = await expMod.mountModelExperienceChart(chartHost, {
    models: sampleModels,
    summaryEl: summaryHost,
    statusEl: statusHost,
    scope: "approved",
    theme: "light",
    t: tEn,
    loaders: mockLoaders
  });
  assert.equal(updateRes.engine, "recharts");
  assert.equal(createRootCalls, 1, "Existing React root should be reused when toggling scope or theme");
  assert.equal(renderedTrees.length, 2);
  assert.ok(summaryHost.innerHTML.includes("25%"));
  assert.ok(summaryHost.innerHTML.includes("75%"));

  // Clean unmount clears host & calls root.unmount()
  expMod.unmountModelExperienceChart(chartHost);
  assert.equal(unmountCalls, 1);
  assert.equal(chartHost.innerHTML, "");

  // 4. Offline / failed CDN load falls back cleanly to accessible SVG pie chart (including 0-model and 100%-single-slice edge cases)
  const failingLoaders = {
    react: async () => { throw new Error("Offline"); },
    reactDomClient: async () => { throw new Error("Offline"); },
    recharts: async () => { throw new Error("Offline"); }
  };
  const fallbackHost = { innerHTML: "" };
  const fallbackStatus = { textContent: "" };
  const fallbackRes = await expMod.mountModelExperienceChart(fallbackHost, {
    models: sampleModels,
    statusEl: fallbackStatus,
    scope: "all",
    theme: "dark",
    t: tEn,
    loaders: failingLoaders
  });
  assert.equal(fallbackRes.engine, "svg-fallback");
  assert.ok(fallbackHost.innerHTML.includes("<svg"));
  assert.ok(fallbackHost.innerHTML.includes("model-experience-fallback-svg"));
  assert.ok(fallbackHost.innerHTML.includes("<path"));
  assert.equal(fallbackHost.innerHTML.includes("NaN"), false);

  const singleSliceSvg = expMod.renderModelExperienceFallbackSvg(
    expMod.buildModelExperienceDistribution([{ status: "approved", experienceLevel: "Fresher" }], { t: tEn }),
    { theme: "dark" }
  );
  assert.ok(singleSliceSvg.includes("<circle"), "100% single-slice fallback SVG must draw a full circle");
  assert.equal(singleSliceSvg.includes("NaN"), false);

  const emptySvg = expMod.renderModelExperienceFallbackSvg(emptyDist, { theme: "light" });
  assert.ok(emptySvg.includes("<circle"), "Empty fallback SVG must draw a clean placeholder ring");
  assert.equal(emptySvg.includes("NaN"), false);

  // 5. Verify Admin Models tab HTML, app.js lifecycle wiring, styles.css, and sw.js precaching
  const adminModelsHtml = adminModelsMod.renderAdminModelsSectionHtml({
    models: sampleModels,
    filter: "all",
    experienceScope: "approved",
    t: tEn
  });
  for (const token of [
    'id="adminModelExperienceCard"',
    'id="adminModelExperienceChartMount"',
    'id="adminModelExperienceSummary"',
    'id="adminModelExperienceStatus"',
    'data-exp-chart-scope="all"',
    'data-exp-chart-scope="approved"'
  ]) {
    assert.ok(adminModelsHtml.includes(token), `renderAdminModelsSectionHtml missing experience chart element: ${token}`);
  }

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  for (const token of [
    'from "./admin-model-experience.js"',
    "function renderAdminModelExperienceChart()",
    "unmountModelExperienceChart(",
    "[data-exp-chart-scope]",
    "experienceScope: state.adminModelExperienceScope"
  ]) {
    assert.ok(appJs.includes(token), `app.js missing experience chart integration token: ${token}`);
  }

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".model-experience-card",
    ".model-experience-layout",
    ".model-experience-chart-host",
    ".model-experience-fallback-svg",
    ".model-experience-dot.is-fresher",
    ".model-experience-dot.is-experienced"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing experience chart rule: ${selector}`);
  }

  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(swJs.includes('"/js/admin-model-experience.js"'), "sw.js must pre-cache /js/admin-model-experience.js");
});

test("Admin Dashboard Models tab renders summary card above Model Experience pie chart showing Total Approved, Fresher, and Experienced counts", async () => {
  const expMod = await import(pathToFileURL(path.join(webDir, "js/admin-model-experience.js")).href);
  const adminModelsMod = await import(pathToFileURL(path.join(webDir, "js/admin-models.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const tHi = (k) => i18nMod.TRANSLATIONS.hi[k] || k;

  const sampleModels = [
    { id: "m1", fullName: "Aarav", status: "approved", experienceLevel: "Fresher" },
    { id: "m2", fullName: "Diya", status: "approved", experienceLevel: "1-2 Years" },
    { id: "m3", fullName: "Kabir", status: "approved", experienceLevel: "3-5 Years" },
    { id: "m4", fullName: "Riya", status: "pending", experienceLevel: "Fresher" },
    { id: "m5", fullName: "Neha", status: "rejected", experienceLevel: "5+ Years" },
    { id: "m6", fullName: "Vikram", status: "approved", isDisabled: true, experienceLevel: "5+ Years" }
  ];

  // 1. Direct overview summary card counts: 3 active approved (excludes disabled m6), 2 Fresher total, 4 Experienced total
  const overviewHtml = expMod.renderModelExperienceOverviewCardHtml(sampleModels, { t: tEn });
  assert.ok(overviewHtml.includes('id="adminModelExperienceOverviewCard"'));
  assert.ok(overviewHtml.includes("Total Approved Models"));
  assert.ok(overviewHtml.includes("Fresher Models"));
  assert.ok(overviewHtml.includes("Experienced Models"));
  assert.ok(overviewHtml.includes('data-exp-overview-count="approved">3<'), "Total approved count must exclude disabled profiles");
  assert.ok(overviewHtml.includes('data-exp-overview-count="fresher">2<'), "Fresher models count must match 2");
  assert.ok(overviewHtml.includes('data-exp-overview-count="experienced">4<'), "Experienced models count must match 4");
  assert.ok(overviewHtml.includes("1 approved in roster"), "Fresher tile must show approved sub-count");
  assert.ok(overviewHtml.includes("2 approved in roster"), "Experienced tile must show approved sub-count");

  // 2. Empty state renders clean zeros
  const emptyOverviewHtml = expMod.renderModelExperienceOverviewCardHtml([], { t: tEn });
  assert.ok(emptyOverviewHtml.includes('data-exp-overview-count="approved">0<'));
  assert.ok(emptyOverviewHtml.includes('data-exp-overview-count="fresher">0<'));
  assert.ok(emptyOverviewHtml.includes('data-exp-overview-count="experienced">0<'));

  // 3. Hindi localization works cleanly
  const hiOverviewHtml = expMod.renderModelExperienceOverviewCardHtml(sampleModels, { t: tHi });
  assert.ok(hiOverviewHtml.includes("कुल स्वीकृत मॉडल्स"));
  assert.ok(hiOverviewHtml.includes("फ्रेशर मॉडल्स"));
  assert.ok(hiOverviewHtml.includes("अनुभवी मॉडल्स"));

  // 4. Summary card renders ABOVE #adminModelExperienceCard (Model Experience pie chart) inside Admin Models tab
  const modelsTabHtml = adminModelsMod.renderAdminModelsSectionHtml({
    models: sampleModels,
    filter: "all",
    experienceScope: "all",
    t: tEn
  });
  const overviewIdx = modelsTabHtml.indexOf('id="adminModelExperienceOverviewCard"');
  const pieCardIdx = modelsTabHtml.indexOf('id="adminModelExperienceCard"');
  assert.ok(overviewIdx !== -1, "Models tab must include #adminModelExperienceOverviewCard");
  assert.ok(pieCardIdx !== -1, "Models tab must include #adminModelExperienceCard");
  assert.ok(overviewIdx < pieCardIdx, "Summary card must appear strictly above the Model Experience pie chart");

  // 5. CSS rules present for responsive summary card
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  for (const selector of [
    ".model-experience-overview-card",
    ".model-experience-overview-grid",
    ".model-experience-overview-tile",
    ".model-experience-overview-value",
    ".model-experience-dot.is-approved"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing overview summary card rule: ${selector}`);
  }
});

test("Studio Cloud Sync status banner and connected Gmail badge are completely hidden from public UI while background cloud sync stays active", () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  // 1. Top status-strip banner is hidden in HTML with hidden class, hidden attribute, and aria-hidden="true"
  const stripMatch = html.match(/<div[^>]+id="studioCloudStatusStrip"[^>]*>/);
  assert.ok(stripMatch, "index.html must mark the status strip with id=\"studioCloudStatusStrip\"");
  assert.ok(stripMatch[0].includes("status-strip hidden"), "status strip must have hidden class");
  assert.ok(/\bhidden\b/.test(stripMatch[0]), "status strip must have HTML hidden attribute");
  assert.ok(stripMatch[0].includes('aria-hidden="true"'), "status strip must have aria-hidden=\"true\"");
  assert.equal(html.includes("Checking Firebase Studio Sync..."), false, "visible sync text must be removed from HTML");

  // 2. CSS hides .status-strip across desktop and mobile
  assert.match(css, /\.status-strip\s*\{\s*display:\s*none\s*!important;\s*\}/, "styles.css must hide .status-strip with display: none !important");

  // 3. app.js never renders user email or sync banner text into #signedInUserLabel / #firebaseStatusText while preserving Firebase Cloud Sync & Admin guard
  assert.equal(
    appJs.includes("userLabel.textContent = state.user?.email"),
    false,
    "app.js must never display connected Gmail address in #signedInUserLabel"
  );
  assert.ok(appJs.includes("connectFirebaseCloud"), "Firebase cloud sync must stay active in background");
  assert.ok(appJs.includes("syncAdminUiVisibility"), "Admin UI visibility gating must remain intact");
});

test("Mobile navigation moves EN / HI and Studio Light from top header to bottom nav beside Gallery while keeping Sign In/Out in top header", () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  // 1. Extract top header <header class="topbar">...</header> and verify authActionBtn stays while langToggleBtn & themeToggleBtn are removed
  const headerMatch = html.match(/<header class="topbar">[\s\S]*?<\/header>/);
  assert.ok(headerMatch, "index.html must contain <header class=\"topbar\">");
  const headerHtml = headerMatch[0];
  assert.ok(headerHtml.includes('id="authActionBtn"'), "Sign In / Sign Out button must stay in top header");
  assert.equal(headerHtml.includes('id="langToggleBtn"'), false, "EN / HI button must be removed from top header");
  assert.equal(headerHtml.includes('id="themeToggleBtn"'), false, "Studio Light button must be removed from top header");

  // 2. Extract mobile <nav class="bottom-nav">...</nav> and verify exact placement beside Gallery
  const bottomNavMatch = html.match(/<nav class="bottom-nav"[\s\S]*?<\/nav>/);
  assert.ok(bottomNavMatch, "index.html must contain <nav class=\"bottom-nav\">");
  const bottomNavHtml = bottomNavMatch[0];

  const galleryIdx = bottomNavHtml.indexOf('data-route="gallery"');
  const langIdx = bottomNavHtml.indexOf('id="langToggleBtn"');
  const themeIdx = bottomNavHtml.indexOf('id="themeToggleBtn"');
  const adminIdx = bottomNavHtml.indexOf('id="mobileAdminNavBtn"');

  assert.ok(galleryIdx !== -1, "Gallery button must exist in bottom-nav");
  assert.ok(langIdx !== -1, "EN / HI button (#langToggleBtn) must exist in bottom-nav");
  assert.ok(themeIdx !== -1, "Studio Light button (#themeToggleBtn) must exist in bottom-nav");
  assert.ok(adminIdx !== -1, "Admin button (#mobileAdminNavBtn) must remain in bottom-nav");
  assert.ok(galleryIdx < langIdx, "EN / HI button must appear immediately after Gallery");
  assert.ok(langIdx < themeIdx, "Studio Light button must appear right beside EN / HI");
  assert.ok(themeIdx < adminIdx, "Hidden Admin button must remain after utility toggles");
  assert.ok(bottomNavHtml.includes("EN / HI"), "Bottom nav language button must display EN / HI");
  assert.ok(bottomNavHtml.includes('id="themeToggleLabel"'), "Bottom nav theme button must contain #themeToggleLabel");

  // 3. Verify compact Black & Gold bottom-nav CSS rules and preserved JS handlers
  assert.ok(bottomNavHtml.includes("bottom-nav-theme-btn"), "Studio Light button must use .bottom-nav-theme-btn for crisp non-truncated mobile width");
  assert.ok(css.includes(".bottom-nav-utility-btn"), "styles.css must style .bottom-nav-utility-btn");
  assert.ok(css.includes(".bottom-nav-theme-btn"), "styles.css must style .bottom-nav-theme-btn");
  assert.ok(appJs.includes('document.getElementById("langToggleBtn")?.addEventListener("click"'), "EN / HI click handler must remain wired");
  assert.ok(appJs.includes('document.getElementById("themeToggleBtn")?.addEventListener("click"'), "Studio Light click handler must remain wired");
  assert.ok(appJs.includes('document.getElementById("themeToggleLabel")'), "app.js must update #themeToggleLabel cleanly");
});

test("WhatsApp & social sharing Open Graph metadata serves a valid public 1200x630 PNG with complete absolute HTTPS URL in initial HTML", () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const firebaseJson = JSON.parse(fs.readFileSync(path.join(rootDir, "firebase.json"), "utf8"));
  const ogImagePath = path.join(webDir, "images/og-star-artist-studio.png");
  const expectedUrl = "https://gen-lang-client-0548683163.web.app/images/og-star-artist-studio.png";

  // 1. Static PNG asset exists in deployed Firebase Hosting public root ("web")
  assert.equal(firebaseJson.hosting.public, "web", "Firebase Hosting public directory must be 'web'");
  assert.ok(fs.existsSync(ogImagePath), "1200x630 OG PNG must exist at web/images/og-star-artist-studio.png");

  // 2. Verify PNG signature, exact 1200x630 IHDR dimensions, and WhatsApp-friendly file size (<= 300 KB)
  const buf = fs.readFileSync(ogImagePath);
  assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "OG image must be a valid PNG file");
  assert.equal(buf.subarray(12, 16).toString("ascii"), "IHDR", "PNG must contain IHDR chunk");
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  assert.equal(width, 1200, "OG image width must be exactly 1200px");
  assert.equal(height, 630, "OG image height must be exactly 630px");
  assert.ok(buf.length <= 300 * 1024, `OG PNG should stay <= 300 KB for WhatsApp scraper (actual: ${buf.length} bytes)`);

  // 3. Verify static initial-HTML <head> contains complete Open Graph, canonical, and Twitter metadata
  const headMatch = html.match(/<head>[\s\S]*?<\/head>/);
  assert.ok(headMatch, "index.html must contain <head>");
  const headHtml = headMatch[0];
  assert.ok(headHtml.includes('<link rel="canonical" href="https://gen-lang-client-0548683163.web.app/" />'), "Canonical URL must be present");
  assert.ok(headHtml.includes('<meta property="og:type" content="website" />'), "og:type must be website");
  assert.ok(headHtml.includes('<meta property="og:url" content="https://gen-lang-client-0548683163.web.app/" />'), "og:url must match canonical HTTPS URL");
  assert.ok(headHtml.includes('<meta property="og:title" content="STAR ARTIST STUDIO'), "og:title must be set in initial HTML");
  assert.ok(headHtml.includes('<meta property="og:description" content="STAR ARTIST STUDIO'), "og:description must be set in initial HTML");
  assert.ok(headHtml.includes(`<meta property="og:image" content="${expectedUrl}" />`), "og:image must use complete absolute HTTPS URL");
  assert.ok(headHtml.includes(`<meta property="og:image:secure_url" content="${expectedUrl}" />`), "og:image:secure_url must use complete absolute HTTPS URL");
  assert.ok(headHtml.includes('<meta property="og:image:type" content="image/png" />'), "og:image:type must be image/png");
  assert.ok(headHtml.includes('<meta property="og:image:width" content="1200" />'), "og:image:width must be 1200");
  assert.ok(headHtml.includes('<meta property="og:image:height" content="630" />'), "og:image:height must be 630");
  assert.ok(headHtml.includes(`<meta name="twitter:image" content="${expectedUrl}" />`), "twitter:image must use complete absolute HTTPS URL");

  // 4. Confirm Hosting config has no ignore or redirect blocking /images/og-star-artist-studio.png
  const ignored = firebaseJson.hosting.ignore || [];
  assert.equal(ignored.some((p) => p.includes("images") || p.includes("og-star-artist-studio")), false, "Hosting ignore must not exclude OG image");
  assert.equal(Boolean(firebaseJson.hosting.redirects && firebaseJson.hosting.redirects.length), false, "Hosting must not redirect static OG image");
});

test("Public model profile cards include a Share button that generates and deep-links privacy-safe direct profile URLs", async () => {
  const { renderPublicModelPortfolioCardsHtml } = await import("../js/company-booking.js");
  const {
    buildModelProfileShareUrl,
    extractSharedModelIdFromUrl,
    renderModelProfileModalHtml
  } = await import("../js/model-discovery.js");
  const { extractRequestedRoute, resolveSafeRoute } = await import("../js/admin-guard.js");
  const { TRANSLATIONS } = await import("../js/i18n.js");

  const sampleModel = {
    id: "model_sirsa_01",
    fullName: "Ananya Sharma",
    gender: "Female",
    age: 22,
    heightCm: 170,
    city: "Sirsa, Haryana",
    state: "Haryana",
    category: "Editorial & Runway",
    skills: "Runway, Bridal, Commercial",
    experienceLevel: "2+ Years",
    status: "approved",
    photoConsent: true,
    phone: "+919999999999",
    email: "private@example.com"
  };

  // 1. Verify direct shareable URL format, encoding, parsing, and zero PII
  const shareUrl = buildModelProfileShareUrl(sampleModel.id, {
    origin: "https://gen-lang-client-0548683163.web.app"
  });
  assert.equal(
    shareUrl,
    "https://gen-lang-client-0548683163.web.app/#companies?model=model_sirsa_01"
  );
  assert.equal(shareUrl.includes("private@example.com"), false, "Share URL must never contain email");
  assert.equal(shareUrl.includes("9999999999"), false, "Share URL must never contain phone");
  assert.equal(
    extractSharedModelIdFromUrl({ hash: "#companies?model=model_sirsa_01" }),
    "model_sirsa_01"
  );
  assert.equal(
    extractSharedModelIdFromUrl({ search: "?model=model_sirsa_01" }),
    "model_sirsa_01"
  );

  // 2. Verify route resolution keeps #companies?model=<id> safely on public "companies" view
  assert.equal(extractRequestedRoute({ hash: "#companies?model=model_sirsa_01" }), "companies");
  const safeRes = resolveSafeRoute({ hash: "#companies?model=model_sirsa_01", isAdmin: false });
  assert.equal(safeRes.route, "companies");
  assert.equal(safeRes.blockedAdminAttempt, false);

  // 3. Verify Share button renders on each public model card and in the profile modal
  const t = (key) => TRANSLATIONS.en[key] || key;
  const cardHtml = renderPublicModelPortfolioCardsHtml({ models: [sampleModel], t });
  assert.ok(cardHtml.includes('data-share-model-profile="model_sirsa_01"'), "Card must include Share button with model ID");
  assert.ok(cardHtml.includes('data-share-model-name="Ananya Sharma"'), "Card Share button must include model display name");
  assert.ok(cardHtml.includes(">Share<"), "Card Share button must render Share label");
  assert.equal(cardHtml.includes("private@example.com"), false, "Card HTML must never expose private email");

  const modalHtml = renderModelProfileModalHtml(sampleModel, { t });
  assert.ok(modalHtml.includes('data-share-model-profile="model_sirsa_01"'), "Profile modal must also include Share button");

  // 4. Verify bilingual i18n keys and app.js clipboard + deep-link wiring
  assert.ok(TRANSLATIONS.en.castingShareBtn && TRANSLATIONS.en.castingShareCopiedToast);
  assert.ok(TRANSLATIONS.hi.castingShareBtn && TRANSLATIONS.hi.castingShareCopiedToast);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  assert.ok(appJs.includes("[data-share-model-profile]"), "app.js must delegate Share button clicks");
  assert.ok(appJs.includes("copyModelProfileLink"), "app.js must implement copyModelProfileLink");
  assert.ok(appJs.includes("tryOpenPendingSharedModelProfile"), "app.js must auto-open deep-linked shared model profiles");
});

test("Mandatory account registration & login gate blocks guest access, requires existing accounts for login, and preserves Admin security", async () => {
  const {
    isAuthenticatedMember,
    extractAuthRouteFromUrl,
    resolveAuthenticatedAccess,
    validateRegistrationInput,
    validateLoginInput,
    mapFirebaseAuthError,
    syncAuthGateDom
  } = await import("../js/auth-gate.js");
  const { TRANSLATIONS } = await import("../js/i18n.js");

  // 1. Only real non-anonymous Firebase accounts are authenticated; guests & anonymous sessions are blocked
  assert.equal(isAuthenticatedMember(null), false);
  assert.equal(isAuthenticatedMember(undefined), false);
  assert.equal(isAuthenticatedMember({ uid: "" }), false);
  assert.equal(isAuthenticatedMember({ uid: "guest_123", isAnonymous: true }), false);
  assert.equal(isAuthenticatedMember({ uid: "user_abc", email: "client@example.com", isAnonymous: false }), true);

  // 2. Auth route detection supports #login, #signup, #register, /signup, ?route=signup
  assert.equal(extractAuthRouteFromUrl({ hash: "#login" }), "login");
  assert.equal(extractAuthRouteFromUrl({ hash: "#signup" }), "signup");
  assert.equal(extractAuthRouteFromUrl({ hash: "#register" }), "signup");
  assert.equal(extractAuthRouteFromUrl({ pathname: "/signup" }), "signup");
  assert.equal(extractAuthRouteFromUrl({ search: "?route=login" }), "login");
  assert.equal(extractAuthRouteFromUrl({ hash: "#catalog" }), "");

  // 3. Unauthenticated visitors trying to access any service are redirected to Login / Sign Up
  for (const serviceRoute of ["home", "catalog", "booking", "models", "companies", "gallery"]) {
    const blocked = resolveAuthenticatedAccess({
      requestedRoute: serviceRoute,
      hash: `#${serviceRoute}`,
      user: null,
      isAdmin: false
    });
    assert.equal(blocked.authenticated, false, `Unauthenticated access to ${serviceRoute} must be blocked`);
    assert.equal(blocked.redirectedToAuth, true);
    assert.equal(blocked.route, "login");
    assert.equal(blocked.postAuthRoute, serviceRoute, `Should remember intended service route: ${serviceRoute}`);
  }

  // Direct #signup navigation opens Create Account / Sign Up screen cleanly
  const signupDirect = resolveAuthenticatedAccess({
    requestedRoute: "signup",
    hash: "#signup",
    user: null,
    isAdmin: false
  });
  assert.equal(signupDirect.authenticated, false);
  assert.equal(signupDirect.route, "signup");
  assert.equal(signupDirect.authMode, "signup");

  // Anonymous Firebase user is also rejected and redirected to Login
  const anonAttempt = resolveAuthenticatedAccess({
    requestedRoute: "booking",
    user: { uid: "anon_99", isAnonymous: true },
    isAdmin: false
  });
  assert.equal(anonAttempt.authenticated, false);
  assert.equal(anonAttempt.route, "login");

  // 4. Authenticated member unlocks services while Admin remains strictly restricted to chanderstudio0@gmail.com
  const memberUser = { uid: "u_member_1", email: "artist@example.com", isAnonymous: false };
  const memberAccess = resolveAuthenticatedAccess({
    requestedRoute: "login",
    user: memberUser,
    isAdmin: false,
    postAuthRoute: "booking"
  });
  assert.equal(memberAccess.authenticated, true);
  assert.equal(memberAccess.route, "booking");
  assert.equal(memberAccess.redirectedToAuth, false);

  const memberAdminAttempt = resolveAuthenticatedAccess({
    requestedRoute: "admin",
    hash: "#admin",
    user: memberUser,
    isAdmin: false
  });
  assert.equal(memberAdminAttempt.authenticated, true);
  assert.equal(memberAdminAttempt.route, "home");
  assert.equal(memberAdminAttempt.blockedAdminAttempt, true);

  const verifiedAdmin = {
    uid: "u_admin_1",
    email: "chanderstudio0@gmail.com",
    emailVerified: true,
    isAnonymous: false
  };
  const adminAccess = resolveAuthenticatedAccess({
    requestedRoute: "admin",
    hash: "#admin",
    user: verifiedAdmin,
    isAdmin: true
  });
  assert.equal(adminAccess.authenticated, true);
  assert.equal(adminAccess.route, "admin");
  assert.equal(adminAccess.blockedAdminAttempt, false);

  // 5. Registration & login input validation + Firebase error mapping
  assert.equal(validateRegistrationInput({ fullName: "A", email: "a@b.com", password: "password1", confirmPassword: "password1" }).valid, false);
  assert.equal(validateRegistrationInput({ fullName: "Aarav Verma", email: "bad-email", password: "password1", confirmPassword: "password1" }).valid, false);
  assert.equal(validateRegistrationInput({ fullName: "Aarav Verma", email: "aarav@example.com", password: "123", confirmPassword: "123" }).valid, false);
  assert.equal(validateRegistrationInput({ fullName: "Aarav Verma", email: "aarav@example.com", password: "password1", confirmPassword: "password2" }).valid, false);
  assert.equal(validateRegistrationInput({ fullName: "Aarav Verma", email: "aarav@example.com", password: "password1", confirmPassword: "password1" }).valid, true);

  assert.equal(validateLoginInput({ email: "invalid", password: "password1" }).valid, false);
  assert.equal(validateLoginInput({ email: "aarav@example.com", password: "123" }).valid, false);
  assert.equal(validateLoginInput({ email: "aarav@example.com", password: "password1" }).valid, true);

  const tEn = (k) => TRANSLATIONS.en[k] || k;
  const unregMsg = mapFirebaseAuthError({ code: "auth/unregistered-account" }, { mode: "login", t: tEn });
  assert.ok(unregMsg.toLowerCase().includes("create an account"), "Unregistered login error must guide user to Create Account / Sign Up");
  assert.ok(TRANSLATIONS.hi.authErrorAccountNotRegistered, "Hindi translation for unregistered account error must exist");

  // 6. DOM sync toggles auth-gate-active and #view-auth cleanly
  const makeEl = () => {
    const classes = new Set();
    const attrs = {};
    return {
      hidden: false,
      classList: {
        toggle: (name, force) => (force ? classes.add(name) : classes.delete(name)),
        contains: (name) => classes.has(name)
      },
      setAttribute: (k, v) => {
        attrs[k] = v;
      },
      getAttribute: (k) => attrs[k]
    };
  };
  const els = {
    "view-auth": makeEl(),
    authLoginPanel: makeEl(),
    authSignupPanel: makeEl(),
    authTabLoginBtn: makeEl(),
    authTabSignupBtn: makeEl()
  };
  const fakeDoc = {
    body: makeEl(),
    getElementById: (id) => els[id] || null
  };
  syncAuthGateDom(fakeDoc, { isAuthenticated: false, authMode: "signup", authResolved: true });
  assert.equal(fakeDoc.body.classList.contains("auth-gate-active"), true);
  assert.equal(els["view-auth"].hidden, false);
  assert.equal(els.authSignupPanel.hidden, false);
  assert.equal(els.authLoginPanel.hidden, true);

  syncAuthGateDom(fakeDoc, { isAuthenticated: true, authMode: "login", authResolved: true });
  assert.equal(fakeDoc.body.classList.contains("auth-gate-active"), false);
  assert.equal(els["view-auth"].hidden, true);

  // 7. Static HTML, Firebase Auth enforcement & Service Worker checks (zero guest bypass)
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");

  assert.ok(html.includes('<body class="auth-gate-active auth-checking">'), "Body must start gated before auth resolves");
  assert.ok(html.includes('id="view-auth"'), "index.html must include mandatory #view-auth gate");
  assert.ok(html.includes('id="loginAuthForm"') && html.includes('id="signupAuthForm"'), "index.html must provide dedicated Login and Sign Up forms");
  assert.ok(html.includes('id="loginGoogleBtn"') && html.includes('id="signupGoogleBtn"'), "index.html must separate Google Login and Google Sign Up flows");
  assert.equal(/continue\s+as\s+guest|guest\s+login|signInAnonymously/i.test(html), false, "HTML must never offer guest or anonymous login");
  assert.equal(/signInAnonymously/i.test(firebaseJs), false, "firebase.js must never call signInAnonymously");
  assert.ok(firebaseJs.includes("enforceGoogleRegistrationPolicy"), "firebase.js must enforce registration-first policy for Google login");
  assert.ok(firebaseJs.includes("auth/unregistered-account"), "firebase.js must throw auth/unregistered-account when an unregistered user attempts Login");
  assert.ok(firebaseJs.includes("user.isAnonymous === true"), "firebase.js must explicitly reject anonymous Firebase sessions");
  assert.ok(appJs.includes("resolveAuthenticatedAccess"), "app.js must guard navigation with resolveAuthenticatedAccess");
  assert.ok(swJs.includes('"/js/auth-gate.js"'), "sw.js must precache /js/auth-gate.js");
});

test("Admin Dashboard displays a visual 'Verified Roster' icon badge next to names of models with completed documentation", async () => {
  const { isVerifiedRosterModel, renderAdminModelsSectionHtml } = await import("../js/admin-models.js");
  const { TRANSLATIONS } = await import("../js/i18n.js");

  const fullyDocumented = {
    id: "mdl_verified_1",
    fullName: "Meera Kapoor",
    gender: "Female",
    age: 23,
    city: "Sirsa",
    state: "Haryana",
    phoneNumber: "+91 98128 00112",
    portfolioUrls: "https://portfolio.example.com/meera",
    consentGiven: true,
    photoConsent: true,
    status: "approved",
    isDisabled: false
  };

  const photoOnlyDocumented = {
    ...fullyDocumented,
    id: "mdl_verified_photo",
    fullName: "Kabir Gill",
    portfolioUrls: "",
    portfolioPhotos: ["data:image/jpeg;base64,/9j/4AAQSkZJRg=="]
  };

  const missingPortfolio = {
    ...fullyDocumented,
    id: "mdl_missing_portfolio",
    fullName: "Riya Verma",
    portfolioUrls: "",
    portfolioPhotos: []
  };

  const missingConsent = {
    ...fullyDocumented,
    id: "mdl_missing_consent",
    fullName: "Neha Singh",
    consentGiven: false
  };

  const disabledApproved = {
    ...fullyDocumented,
    id: "mdl_disabled",
    fullName: "Rohan Sharma",
    isDisabled: true
  };

  const pendingModel = {
    ...fullyDocumented,
    id: "mdl_pending",
    fullName: "Simran Kaur",
    status: "pending"
  };

  // 1. Documentation completeness predicate
  assert.equal(isVerifiedRosterModel(fullyDocumented), true);
  assert.equal(isVerifiedRosterModel(photoOnlyDocumented), true);
  assert.equal(isVerifiedRosterModel(missingPortfolio), false, "Missing portfolio must not show Verified Roster badge");
  assert.equal(isVerifiedRosterModel(missingConsent), false, "Missing written consent must not show Verified Roster badge");
  assert.equal(isVerifiedRosterModel({ ...fullyDocumented, photoConsent: false }), false, "Missing photo consent must not show Verified Roster badge");
  assert.equal(isVerifiedRosterModel(disabledApproved), false, "Disabled model must not show Verified Roster badge");
  assert.equal(isVerifiedRosterModel(pendingModel), false, "Pending model must not show Verified Roster badge");

  // 2. Rendered Admin Dashboard HTML places the SVG Verified Roster badge right beside qualifying model names
  const tEn = (k) => TRANSLATIONS.en[k] || k;
  const html = renderAdminModelsSectionHtml({
    models: [fullyDocumented, missingPortfolio, pendingModel],
    filter: "all",
    lang: "en",
    t: tEn
  });

  assert.ok(html.includes('class="admin-model-name-row"'), "Model header must use .admin-model-name-row");
  assert.ok(html.includes('data-verified-roster-badge="mdl_verified_1"'), "Qualifying model must render Verified Roster icon badge");
  assert.ok(html.includes('class="verified-roster-icon-svg"'), "Verified Roster badge must include inline SVG shield-check icon");
  assert.ok(html.includes(">Verified Roster<"), "Verified Roster badge must render readable label");
  assert.equal(html.includes('data-verified-roster-badge="mdl_missing_portfolio"'), false, "Incomplete model must not render Verified Roster badge");
  assert.equal(html.includes('data-verified-roster-badge="mdl_pending"'), false, "Pending model must not render Verified Roster badge");

  // Badge appears directly inside the name row right after the model's fullName
  const nameIdx = html.indexOf(">Meera Kapoor<");
  const badgeIdx = html.indexOf('data-verified-roster-badge="mdl_verified_1"');
  assert.ok(nameIdx > -1 && badgeIdx > nameIdx && badgeIdx - nameIdx < 200, "Verified Roster badge must appear right beside model name");

  // 3. Bilingual Hindi support, CSS styling & Android parity
  const tHi = (k) => TRANSLATIONS.hi[k] || k;
  const hiHtml = renderAdminModelsSectionHtml({
    models: [fullyDocumented],
    filter: "approved",
    lang: "hi",
    t: tHi
  });
  assert.ok(hiHtml.includes("सत्यापित रोस्टर"), "Hindi mode must display localized Verified Roster badge label");

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  assert.ok(css.includes(".verified-roster-icon-badge"), "styles.css must style .verified-roster-icon-badge");
  assert.ok(css.includes(".admin-model-name-row"), "styles.css must style .admin-model-name-row");

  const androidAdminModels = fs.readFileSync(
    path.join(rootDir, "app/src/main/java/com/example/ui/components/AdminModelVerificationComponent.kt"),
    "utf8"
  );
  assert.ok(androidAdminModels.includes("fun hasCompletedRosterDocumentation"), "Android Admin Dashboard must verify completed documentation");
  assert.ok(androidAdminModels.includes("admin_verified_roster_badge_"), "Android Admin Dashboard must render Verified Roster icon badge beside model name");
});

test("Admin Models tab supports bulk Approve/Reject actions across multiple selected models simultaneously", async () => {
  const { evaluateBulkModelUpdate, renderAdminModelsSectionHtml } = await import("../js/admin-models.js");
  const { TRANSLATIONS } = await import("../js/i18n.js");

  const models = [
    {
      id: "m_ok_1",
      fullName: "Aanya Gill",
      gender: "Female",
      age: 22,
      city: "Sirsa",
      phoneNumber: "+91 98128 00101",
      portfolioUrls: "https://portfolio.example.com/aanya",
      consentGiven: true,
      photoConsent: true,
      status: "pending"
    },
    {
      id: "m_ok_2",
      fullName: "Devansh Rao",
      gender: "Male",
      age: 24,
      city: "Hisar",
      phoneNumber: "+91 98128 00102",
      portfolioUrls: "https://portfolio.example.com/devansh",
      consentGiven: true,
      photoConsent: true,
      status: "pending"
    },
    {
      id: "m_underage",
      fullName: "Minor Applicant",
      gender: "Female",
      age: 17,
      city: "Sirsa",
      phoneNumber: "+91 98128 00103",
      consentGiven: true,
      status: "pending"
    },
    {
      id: "m_no_consent",
      fullName: "Unsigned Applicant",
      gender: "Male",
      age: 21,
      city: "Sirsa",
      phoneNumber: "+91 98128 00104",
      consentGiven: false,
      status: "pending"
    }
  ];

  // 1. Empty selection is rejected cleanly
  const emptyRes = evaluateBulkModelUpdate({ models, selectedIds: [], nextStatus: "approved" });
  assert.equal(emptyRes.ok, false);

  // 2. Bulk Approve admits 18+ consented models and skips underage/unconsented models safely
  const approveRes = evaluateBulkModelUpdate({
    models,
    selectedIds: ["m_ok_1", "m_ok_2", "m_underage", "m_no_consent"],
    nextStatus: "approved",
    bulkNote: "Batch verified for Winter Campaign",
    lang: "en"
  });
  assert.equal(approveRes.ok, true);
  assert.equal(approveRes.status, "approved");
  assert.equal(approveRes.eligible.length, 2);
  assert.deepEqual(approveRes.eligible.map((x) => x.model.id), ["m_ok_1", "m_ok_2"]);
  assert.equal(approveRes.eligible[0].adminNotes, "Batch verified for Winter Campaign");
  assert.equal(approveRes.skipped.length, 2);

  // 3. Bulk Reject requires a brief rejection reason (>= 3 chars)
  const rejectNoReason = evaluateBulkModelUpdate({
    models,
    selectedIds: ["m_ok_1", "m_ok_2"],
    nextStatus: "rejected",
    bulkNote: ""
  });
  assert.equal(rejectNoReason.ok, false);

  const rejectWithReason = evaluateBulkModelUpdate({
    models,
    selectedIds: ["m_ok_1", "m_ok_2"],
    nextStatus: "rejected",
    bulkNote: "Incomplete portfolio links"
  });
  assert.equal(rejectWithReason.ok, true);
  assert.equal(rejectWithReason.status, "rejected");
  assert.equal(rejectWithReason.eligible.length, 2);
  assert.equal(rejectWithReason.eligible[1].adminNotes, "Incomplete portfolio links");

  // 4. Rendered Admin Models HTML includes Bulk Action Bar, Select All, checkboxes, and Approve/Reject buttons
  const tEn = (k) => TRANSLATIONS.en[k] || k;
  const htmlSelected = renderAdminModelsSectionHtml({
    models,
    filter: "pending",
    selectedIds: ["m_ok_1", "m_ok_2"],
    bulkNote: "Verified batch",
    lang: "en",
    t: tEn
  });
  assert.ok(htmlSelected.includes('id="adminModelBulkBar"'), "Must render #adminModelBulkBar");
  assert.ok(htmlSelected.includes('data-adm-model-select-all="true"'), "Must render Select All Visible checkbox");
  assert.ok(htmlSelected.includes('data-adm-model-select="m_ok_1"'), "Must render per-card selection checkbox");
  assert.ok(htmlSelected.includes('data-adm-model-bulk-action="approved"'), "Must render Bulk Approve button");
  assert.ok(htmlSelected.includes('data-adm-model-bulk-action="rejected"'), "Must render Bulk Reject button");
  assert.ok(htmlSelected.includes("Bulk Approve (2)"), "Bulk Approve button must reflect selected count");
  assert.ok(htmlSelected.includes("Bulk Reject (2)"), "Bulk Reject button must reflect selected count");
  assert.ok(htmlSelected.includes("is-bulk-selected"), "Selected model card must receive .is-bulk-selected highlight");

  // 5. Web app.js parallel batch execution & Android Admin Models parity
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  assert.ok(appJs.includes("evaluateBulkModelUpdate"), "app.js must validate bulk updates with evaluateBulkModelUpdate");
  assert.ok(appJs.includes("Promise.allSettled"), "app.js must execute bulk model updates simultaneously");
  assert.ok(appJs.includes("[data-adm-model-bulk-action]"), "app.js must delegate bulk Approve/Reject clicks");
  assert.ok(TRANSLATIONS.hi.adminBulkApproveBtn && TRANSLATIONS.hi.adminBulkRejectBtn, "Hindi bulk action labels must exist");

  const androidAdminModels = fs.readFileSync(
    path.join(rootDir, "app/src/main/java/com/example/ui/components/AdminModelVerificationComponent.kt"),
    "utf8"
  );
  assert.ok(androidAdminModels.includes("fun evaluateBulkModelUpdate"), "Android must include evaluateBulkModelUpdate");
  assert.ok(androidAdminModels.includes("admin_model_bulk_approve_btn"), "Android must render Bulk Approve button");
  assert.ok(androidAdminModels.includes("admin_model_bulk_reject_btn"), "Android must render Bulk Reject button");
});

test("Strict authentication access control locks all studio pages and Firestore reads behind verified Firebase Authentication while allowing Login, Sign Up, and Password Reset only", async () => {
  const {
    AUTH_ROUTES,
    extractAuthRouteFromUrl,
    resolveAuthenticatedAccess,
    validatePasswordResetInput,
    syncAuthGateDom
  } = await import(pathToFileURL(path.join(webDir, "js/auth-gate.js")).href);
  const { TRANSLATIONS } = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);

  // 1. Auth routes include login, signup, and password reset only
  assert.deepEqual(AUTH_ROUTES, ["login", "signup", "reset"]);
  assert.equal(extractAuthRouteFromUrl({ hash: "#reset" }), "reset");
  assert.equal(extractAuthRouteFromUrl({ hash: "#forgot-password" }), "reset");
  assert.equal(extractAuthRouteFromUrl({ pathname: "/reset" }), "reset");
  assert.equal(extractAuthRouteFromUrl({ search: "?route=reset" }), "reset");

  // Password reset input validation
  assert.equal(validatePasswordResetInput({ email: "invalid-email" }).valid, false);
  const resetOk = validatePasswordResetInput({ email: "  Artist@Example.com " });
  assert.equal(resetOk.valid, true);
  assert.equal(resetOk.clean.email, "artist@example.com");

  // 2. Unauthenticated visitors can access #login, #signup, #reset ONLY; every studio service route is blocked
  const resetAllowed = resolveAuthenticatedAccess({ requestedRoute: "reset", user: null });
  assert.equal(resetAllowed.authenticated, false);
  assert.equal(resetAllowed.route, "reset");
  assert.equal(resetAllowed.authMode, "reset");

  for (const protectedRoute of ["home", "catalog", "booking", "models", "companies", "gallery", "admin"]) {
    const blocked = resolveAuthenticatedAccess({
      requestedRoute: protectedRoute,
      hash: `#${protectedRoute}`,
      user: null
    });
    assert.equal(blocked.authenticated, false, `Logged-out access to #${protectedRoute} must be blocked`);
    assert.equal(blocked.route, "login", `Logged-out visitor requesting #${protectedRoute} must land on login`);
    assert.equal(blocked.redirectedToAuth, true);
    assert.equal(blocked.postAuthRoute, protectedRoute, `Post-login redirect must preserve #${protectedRoute}`);
  }

  // Anonymous sessions are rejected even if uid is present
  const anonBlocked = resolveAuthenticatedAccess({
    requestedRoute: "gallery",
    user: { uid: "anon-123", isAnonymous: true }
  });
  assert.equal(anonBlocked.authenticated, false, "Anonymous Firebase users must be blocked");
  assert.equal(anonBlocked.route, "login");

  // Authenticated members coming from #reset redirect straight into the website
  const afterLoginFromReset = resolveAuthenticatedAccess({
    requestedRoute: "reset",
    user: { uid: "member-99", email: "member@example.com", isAnonymous: false },
    postAuthRoute: "booking"
  });
  assert.equal(afterLoginFromReset.authenticated, true);
  assert.equal(afterLoginFromReset.route, "booking");

  // 3. syncAuthGateDom force-hides all 7 protected service views and toggles #authResetPanel
  const makeEl = (id) => {
    const cls = new Set();
    const attrs = {};
    return {
      id,
      hidden: false,
      classList: {
        toggle: (c, force) => (force ? cls.add(c) : cls.delete(c)),
        has: (c) => cls.has(c)
      },
      setAttribute: (k, v) => {
        attrs[k] = v;
      },
      attrs
    };
  };
  const viewIds = [
    "view-auth",
    "view-home",
    "view-catalog",
    "view-booking",
    "view-models",
    "view-companies",
    "view-gallery",
    "view-admin",
    "authLoginPanel",
    "authSignupPanel",
    "authResetPanel",
    "authTabLoginBtn",
    "authTabSignupBtn"
  ];
  const els = Object.fromEntries(viewIds.map((id) => [id, makeEl(id)]));
  const bodyClasses = new Set();
  const fakeDoc = {
    body: {
      classList: {
        toggle: (c, force) => (force ? bodyClasses.add(c) : bodyClasses.delete(c)),
        has: (c) => bodyClasses.has(c)
      }
    },
    getElementById: (id) => els[id] || null
  };

  syncAuthGateDom(fakeDoc, { isAuthenticated: false, authMode: "reset", authResolved: true });
  assert.equal(bodyClasses.has("auth-gate-active"), true);
  assert.equal(els["view-auth"].hidden, false);
  assert.equal(els.authResetPanel.hidden, false);
  assert.equal(els.authLoginPanel.hidden, true);
  assert.equal(els.authSignupPanel.hidden, true);
  for (const protectedId of ["view-home", "view-catalog", "view-booking", "view-models", "view-companies", "view-gallery", "view-admin"]) {
    assert.equal(els[protectedId].hidden, true, `#${protectedId} must be hidden when logged out`);
    assert.equal(els[protectedId].classList.has("hidden"), true);
    assert.equal(els[protectedId].attrs["aria-hidden"], "true");
  }

  // 4. Static HTML ships fail-closed: every protected service section has hidden + aria-hidden="true" and Password Reset panel exists
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  for (const protectedId of ["view-home", "view-catalog", "view-booking", "view-models", "view-companies", "view-gallery", "view-admin"]) {
    const m = html.match(new RegExp(`<section[^>]+id="${protectedId}"[^>]*>`));
    assert.ok(m, `index.html missing <section id="${protectedId}">`);
    assert.ok(/\bhidden\b/.test(m[0]), `#${protectedId} must have hidden attribute in initial HTML`);
    assert.ok(m[0].includes('aria-hidden="true"'), `#${protectedId} must have aria-hidden="true" in initial HTML`);
  }
  assert.ok(html.includes('id="forgotPasswordLinkBtn"'), "Login panel must include Forgot Password button");
  assert.ok(html.includes('id="authResetPanel"'), "Auth gate must include #authResetPanel");
  assert.ok(html.includes('id="resetPasswordForm"'), "Auth gate must include #resetPasswordForm");

  // 5. Fail-closed CSS hides all non-auth views while body.auth-gate-active is set
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  assert.ok(
    css.includes("body.auth-gate-active .view-section:not(#view-auth)"),
    "styles.css must force-hide all non-auth .view-section elements while auth-gate-active is applied"
  );

  // 6. Client code blocks pre-auth Firestore reads and clears protected views when logged out
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  assert.ok(firebaseJs.includes("function hasVerifiedMemberAuth("), "firebase.js must define hasVerifiedMemberAuth()");
  assert.ok(firebaseJs.includes("export async function sendPasswordReset("), "firebase.js must export sendPasswordReset()");
  for (const fnName of [
    "fetchApprovedGallery",
    "fetchServiceReviews",
    "fetchPublicApprovedModels",
    "fetchWeddingPackageConfigs"
  ]) {
    const fnIdx = firebaseJs.indexOf(`export async function ${fnName}`);
    assert.ok(fnIdx !== -1, `firebase.js missing ${fnName}`);
    const fnSlice = firebaseJs.slice(fnIdx, fnIdx + 260);
    assert.ok(
      fnSlice.includes("hasVerifiedMemberAuth(ctx)"),
      `${fnName} must block Firestore reads when user is logged out`
    );
  }

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  assert.ok(
    appJs.includes("if (!state.firebaseReady || !isAuthenticatedMember(state.user)) return;"),
    "refreshCloudData() must short-circuit when user is not authenticated"
  );
  assert.ok(appJs.includes("function clearProtectedStudioViews()"), "app.js must define clearProtectedStudioViews()");
  assert.ok(appJs.includes("function renderProtectedStudioViews()"), "app.js must define renderProtectedStudioViews()");
  assert.ok(appJs.includes('document.getElementById("resetPasswordForm")'), "app.js must handle #resetPasswordForm submissions");
  assert.ok(TRANSLATIONS.en.authForgotPasswordLink && TRANSLATIONS.hi.authForgotPasswordLink, "EN/HI reset labels must exist");

  // 7. Firestore Security Rules lock ALL collections behind non-anonymous Firebase Authentication (no public reads)
  const rules = fs.readFileSync(path.join(rootDir, "firestore.rules"), "utf8");
  assert.ok(
    rules.includes("request.auth.token.firebase.sign_in_provider != 'anonymous'"),
    "firestore.rules isSignedIn() must reject anonymous tokens"
  );
  assert.equal(
    /allow\s+(?:read|get|list)[^;]*:\s*if\s+true\s*;/.test(rules),
    false,
    "firestore.rules must have ZERO unauthenticated 'if true' read rules"
  );
  for (const block of [
    "match /publicModels/{modelId}",
    "match /gallery/{itemId}",
    "match /posts/{postId}",
    "match /servicePackages/{packageId}"
  ]) {
    const idx = rules.indexOf(block);
    assert.ok(idx !== -1, `firestore.rules missing ${block}`);
    const slice = rules.slice(idx, idx + 450);
    assert.ok(slice.includes("isSignedIn()"), `${block} must require isSignedIn() for reads`);
  }
  assert.ok(
    rules.includes("request.auth.token.email.lower() == 'chanderstudio0@gmail.com'") &&
      rules.includes("request.auth.token.email_verified == true"),
    "firestore.rules must preserve Admin Dashboard restriction to verified chanderstudio0@gmail.com"
  );
});

test("Automated email notification system in Admin Dashboard triggers on new booking & 18+ model submissions with strict Admin-only security", async () => {
  const alertsMod = await import(pathToFileURL(path.join(webDir, "js/admin-email-alerts.js")).href);
  const { TRANSLATIONS } = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);

  // 1. Settings normalization locks recipient strictly to chanderstudio0@gmail.com
  const normalized = alertsMod.normalizeAdminEmailAlertSettings({
    bookingAlertsEnabled: true,
    modelAlertsEnabled: false,
    recipientEmail: "attacker@evil.com"
  });
  assert.equal(normalized.bookingAlertsEnabled, true);
  assert.equal(normalized.modelAlertsEnabled, false);
  assert.equal(normalized.recipientEmail, "chanderstudio0@gmail.com");

  // 2. Real-time new item detection prevents false alerts on initial load and detects subsequent submissions
  const initDetect = alertsMod.detectNewAdminAlertItems({
    prevIds: null,
    items: [{ id: "bk_1" }, { id: "bk_2" }]
  });
  assert.equal(initDetect.initialized, true);
  assert.equal(initDetect.newItems.length, 0);

  const liveDetect = alertsMod.detectNewAdminAlertItems({
    prevIds: initDetect.nextIds,
    items: [{ id: "bk_1" }, { id: "bk_2" }, { id: "bk_3", clientName: "Ananya" }]
  });
  assert.equal(liveDetect.initialized, false);
  assert.equal(liveDetect.newItems.length, 1);
  assert.equal(liveDetect.newItems[0].id, "bk_3");

  // 3. Alert record builder & Spark-compatible mailto fallback lock recipient to authorized admin email
  const bookingAlert = alertsMod.buildAdminEmailAlertRecord({
    type: "booking",
    record: {
      id: "bk_live_99",
      clientName: "Riya Sharma",
      serviceType: "Bridal Royal Shoot",
      preferredDate: "2026-12-25"
    },
    status: "sent",
    source: "cloud-function"
  });
  assert.equal(bookingAlert.type, "booking");
  assert.equal(bookingAlert.recipientEmail, "chanderstudio0@gmail.com");
  assert.ok(bookingAlert.summary.includes("Riya Sharma"));

  const modelAlert = alertsMod.buildAdminEmailAlertRecord({
    type: "model",
    record: {
      id: "mdl_live_88",
      fullName: "Kabir Gill",
      age: 22,
      city: "Sirsa"
    },
    status: "queued",
    source: "dashboard-live"
  });
  assert.equal(modelAlert.type, "model");
  assert.equal(modelAlert.recipientEmail, "chanderstudio0@gmail.com");
  assert.ok(modelAlert.summary.includes("Kabir Gill"));

  const mailtoUrl = alertsMod.buildAdminMailtoFallbackUrl({
    subject: "New Booking\r\nBcc: evil@example.com",
    text: "Booking details"
  });
  assert.ok(mailtoUrl.startsWith("mailto:chanderstudio0@gmail.com?subject="));
  assert.equal(mailtoUrl.includes("%0A"), false);

  // 4. Rendered Admin Dashboard Email Alerts panel includes toggles, KPIs, filter bar, resend & mailto actions
  const htmlPanel = alertsMod.renderAdminEmailAlertsSectionHtml({
    settings: alertsMod.DEFAULT_ADMIN_EMAIL_ALERT_SETTINGS,
    alerts: [
      { id: "al_1", ...bookingAlert, isRead: true },
      { id: "al_2", ...modelAlert, isRead: false }
    ],
    filter: "all",
    t: (k) => TRANSLATIONS.en[k] || k
  });
  for (const token of [
    'id="adminEmailAlertsPanel"',
    'id="adminEmailAlertSettingsForm"',
    'id="adminAlertToggleBooking"',
    'id="adminAlertToggleModel"',
    'data-admin-alert-filter="unread"',
    'data-admin-alert-mark-all-read="true"',
    'data-admin-alert-resend-type="model"',
    "mailto:chanderstudio0@gmail.com",
    "chanderstudio0@gmail.com",
    "Riya Sharma",
    "Kabir Gill"
  ]) {
    assert.ok(htmlPanel.includes(token), `Rendered Email Alerts panel missing token: ${token}`);
  }

  // 5. HTML tab, Service Worker precache, Firestore Rules Admin lock, and Android parity
  const indexHtml = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(indexHtml.includes('data-admin-tab="email-alerts"'), "index.html missing Email Alerts Admin tab");

  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.ok(swJs.includes('"/js/admin-email-alerts.js"'), "sw.js must precache /js/admin-email-alerts.js");

  const rules = fs.readFileSync(path.join(rootDir, "firestore.rules"), "utf8");
  assert.ok(rules.includes("function isValidStudioEmailConfig("), "firestore.rules missing isValidStudioEmailConfig");
  assert.ok(rules.includes("function isValidAdminEmailAlert("), "firestore.rules missing isValidAdminEmailAlert");
  assert.ok(rules.includes("match /studioConfig/{configId}"), "firestore.rules missing /studioConfig rule");
  assert.ok(rules.includes("match /adminEmailAlerts/{alertId}"), "firestore.rules missing /adminEmailAlerts rule");
  for (const block of ["match /studioConfig/{configId}", "match /adminEmailAlerts/{alertId}"]) {
    const idx = rules.indexOf(block);
    const slice = rules.slice(idx, idx + 320);
    assert.ok(slice.includes("allow get, list: if isAdmin();"), `${block} must be strictly Admin-only`);
  }

  const androidEmailComp = fs.readFileSync(
    path.join(rootDir, "app/src/main/java/com/example/ui/components/AdminEmailPreviewComponent.kt"),
    "utf8"
  );
  assert.ok(
    androidEmailComp.includes("fun AdminAutomatedEmailAlertsCard(") &&
      androidEmailComp.includes('"studioConfig"') &&
      androidEmailComp.includes('"emailAlerts"'),
    "Android AdminEmailPreviewComponent.kt must include AdminAutomatedEmailAlertsCard synced with studioConfig/emailAlerts"
  );
});

test("Professional Network registration enforces Pending status, Admin approval, and strict public directory privacy", async () => {
  const proMod = await import(pathToFileURL(path.join(webDir, "js/pro-network.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // Invalid submission fails cleanly
  const bad = proMod.validateProfessionalRegistration({ fullName: "A", mobileNumber: "123", email: "bad" });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 3);

  // Valid submission sanitizes unsafe URLs and enforces safe clean payload
  const good = proMod.validateProfessionalRegistration({
    fullName: "Arjun Verma",
    mobileNumber: "+91 9812800111",
    email: "Arjun@Example.com",
    city: "Sirsa",
    state: "Haryana",
    category: "Photographer",
    yearsExperience: 6,
    skills: "Wedding Candid, Editorial, Lighting",
    equipmentDetails: "Sony A7IV, 85mm GM, Godox AD600",
    workingLocations: "Sirsa, Chandigarh, Delhi",
    expectedCharges: "₹12,000 / day",
    portfolioPhotos: ["data:image/jpeg;base64,/9j/4AAQ", "javascript:alert(1)"],
    videoLinks: "https://youtube.com/watch?v=abc\njavascript:evil()",
    shortIntro: "Experienced wedding & fashion photographer with 4K cinema experience.",
    availabilityStatus: "Available"
  });
  assert.equal(good.valid, true);
  assert.equal(good.clean.email, "arjun@example.com");
  assert.equal(good.clean.portfolioPhotos.length, 1);
  assert.ok(!good.clean.videoLinks.includes("javascript:"));

  // Pending / rejected / suspended profiles must NEVER enter public directory
  assert.equal(proMod.sanitizePublicProfessionalProfile({ id: "p1", ...good.clean, status: "pending" }), null);
  assert.equal(proMod.sanitizePublicProfessionalProfile({ id: "p1", ...good.clean, status: "suspended" }), null);

  // Approved public directory record strictly strips mobileNumber, email, userId, adminNotes
  const pub = proMod.sanitizePublicProfessionalProfile({
    id: "p1",
    userId: "uid_pro_1",
    adminNotes: "Internal secret note",
    ...good.clean,
    status: "approved"
  });
  assert.ok(pub);
  assert.equal(pub.fullName, "Arjun Verma");
  assert.equal("mobileNumber" in pub, false, "Public profile must NEVER expose mobileNumber");
  assert.equal("email" in pub, false, "Public profile must NEVER expose email");
  assert.equal("userId" in pub, false, "Public profile must NEVER expose userId");
  assert.equal("adminNotes" in pub, false, "Public profile must NEVER expose adminNotes");

  const dirHtml = proMod.renderApprovedProfessionalsDirectoryHtml({
    professionals: [pub],
    categoryFilter: "Photographer",
    searchQuery: "Sirsa",
    t: tEn
  });
  assert.ok(dirHtml.includes("Arjun Verma"));
  assert.ok(!dirHtml.includes("9812800111"));
  assert.ok(!dirHtml.includes("arjun@example.com"));
});

test("Photographer Hiring workflow enforces Pending Admin Review, customer proposal accept/decline without auto-confirm, and Admin-only final confirmation", async () => {
  const proMod = await import(pathToFileURL(path.join(webDir, "js/pro-network.js")).href);
  const adminProMod = await import(pathToFileURL(path.join(webDir, "js/admin-pro-network.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // 1. Customer hiring request starts strictly as Pending Admin Review with no assignment
  const hireRes = proMod.validateHiringRequest({
    customerName: "Meera Kapoor",
    contactNumber: "+91 9812345678",
    eventType: "Wedding",
    requiredService: "Both",
    eventDate: "2026-12-20",
    eventTime: "06:00 PM",
    eventLocation: "Sirsa Palace",
    workingDuration: "2 Days",
    budgetRange: "₹45,000 - ₹65,000",
    specialRequirements: "Drone + Candid + Traditional video",
    referenceLinks: "https://instagram.com/starartiststudio",
    referencePhotos: []
  });
  assert.equal(hireRes.valid, true);
  assert.equal(hireRes.clean.status, "Pending Admin Review");
  assert.equal(hireRes.clean.customerAcceptance, "pending");
  assert.equal(hireRes.clean.assignedProfessionalId, "");

  // 2. Customer CANNOT accept/decline before Admin proposes an assignment
  const earlyAttempt = proMod.evaluateCustomerProposalAction({
    request: { id: "h1", userId: "cust_1", status: "Pending Admin Review" },
    action: "accept",
    userId: "cust_1"
  });
  assert.equal(earlyAttempt.allowed, false);

  // 3. Another customer CANNOT respond to cust_1's hiring proposal
  const crossUserAttempt = proMod.evaluateCustomerProposalAction({
    request: { id: "h1", userId: "cust_1", status: "Assignment Proposed", assignedProfessionalId: "pro_1" },
    action: "accept",
    userId: "cust_2"
  });
  assert.equal(crossUserAttempt.allowed, false);

  // 4. Customer accepting proposal moves status to "Customer Accepted" — NEVER "Confirmed"!
  const acceptRes = proMod.evaluateCustomerProposalAction({
    request: { id: "h1", userId: "cust_1", status: "Assignment Proposed", assignedProfessionalId: "pro_1" },
    action: "accept",
    userId: "cust_1",
    note: "Looks great, please finalize."
  });
  assert.equal(acceptRes.allowed, true);
  assert.equal(acceptRes.patch.customerAcceptance, "accepted");
  assert.equal(acceptRes.patch.status, "Customer Accepted");
  assert.notEqual(acceptRes.patch.status, "Confirmed", "Customer must NEVER auto-confirm booking");

  // 5. Customer declining proposal moves status to "Proposal Declined"
  const declineRes = proMod.evaluateCustomerProposalAction({
    request: { id: "h1", userId: "cust_1", status: "Assignment Proposed", assignedProfessionalId: "pro_1" },
    action: "decline",
    userId: "cust_1",
    note: "Prefer a drone specialist"
  });
  assert.equal(declineRes.allowed, true);
  assert.equal(declineRes.patch.customerAcceptance, "declined");
  assert.equal(declineRes.patch.status, "Proposal Declined");

  // 6. Admin hiring dashboard renders proposal selector & Final Confirm button when customer accepted
  const adminHiringHtml = adminProMod.renderAdminHiringRequestsHtml({
    hiringRequests: [
      {
        id: "h1",
        userId: "cust_1",
        ...hireRes.clean,
        status: "Customer Accepted",
        customerAcceptance: "accepted",
        assignedProfessionalId: "pro_1",
        assignedProfessionalName: "Arjun Verma"
      }
    ],
    approvedProfessionals: [{ id: "pro_1", fullName: "Arjun Verma", category: "Photographer", city: "Sirsa", status: "approved" }],
    filter: "all",
    t: tEn
  });
  assert.ok(adminHiringHtml.includes('data-admin-propose-hiring="h1"'));
  assert.ok(adminHiringHtml.includes('data-admin-hiring-quick-status="Confirmed"'));
  assert.ok(adminHiringHtml.includes("Arjun Verma"));
});

test("Outsourcing system validates studio requests and renders Admin review & assignment controls", async () => {
  const proMod = await import(pathToFileURL(path.join(webDir, "js/pro-network.js")).href);
  const adminProMod = await import(pathToFileURL(path.join(webDir, "js/admin-pro-network.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  const invalidOut = proMod.validateOutsourcingRequest({ studioOrName: "X", contactInfo: "1" });
  assert.equal(invalidOut.valid, false);

  const validOut = proMod.validateOutsourcingRequest({
    studioOrName: "Royal Lens Productions",
    contactInfo: "+91 9812300999",
    city: "Chandigarh",
    workType: "Video Editing",
    projectDescription: "4K wedding highlight reel + full documentary cut in DaVinci Resolve.",
    workDeadline: "2026-12-30",
    budget: "₹18,000",
    referenceLinks: "https://drive.google.com/example",
    referencePhotos: [],
    additionalMessage: "Need LUT grade matching Sony S-Log3"
  });
  assert.equal(validOut.valid, true);
  assert.equal(validOut.clean.status, "Pending Admin Review");

  const outHtml = adminProMod.renderAdminOutsourcingRequestsHtml({
    outsourcingRequests: [{ id: "out_1", userId: "uid_studio_1", ...validOut.clean }],
    approvedProfessionals: [{ id: "pro_2", fullName: "Simran Kaur", category: "Editor", status: "approved" }],
    t: tEn
  });
  assert.ok(outHtml.includes("Royal Lens Productions"));
  assert.ok(outHtml.includes('data-admin-out-save="out_1"'));
  assert.ok(outHtml.includes("Simran Kaur"));
});

test("Private Chat enforces strict user-to-Admin privacy isolation, safe attachments, unread counters, and moderation UI", async () => {
  const chatMod = await import(pathToFileURL(path.join(webDir, "js/private-chat.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  const threadA = {
    id: chatMod.buildChatThreadId({ participantUid: "user_A", contextType: "hiring", contextId: "hire_1" }),
    participantUid: "user_A",
    participantName: "Customer A",
    participantRole: "customer",
    contextType: "hiring",
    contextId: "hire_1",
    contextLabel: "Wedding (2026-12-20)",
    unreadByUser: 2,
    unreadByAdmin: 1
  };
  const threadB = {
    id: chatMod.buildChatThreadId({ participantUid: "user_B", contextType: "professional", contextId: "pro_9" }),
    participantUid: "user_B",
    participantName: "Pro B",
    participantRole: "professional",
    contextType: "professional",
    contextId: "pro_9",
    contextLabel: "Photographer Profile",
    unreadByUser: 0,
    unreadByAdmin: 3
  };

  // Strict privacy isolation checks
  assert.equal(chatMod.canUserAccessChatThread(threadA, { uid: "user_A" }, false), true);
  assert.equal(chatMod.canUserAccessChatThread(threadA, { uid: "user_B" }, false), false, "User B must NEVER access User A's chat");
  assert.equal(chatMod.canUserAccessChatThread(threadB, { uid: "user_A" }, false), false, "User A must NEVER access Pro B's chat");
  assert.equal(chatMod.canUserAccessChatThread(threadA, { uid: "admin_uid" }, true), true);
  assert.equal(chatMod.canUserAccessChatThread(threadB, { uid: "admin_uid" }, true), true);
  assert.equal(chatMod.canUserAccessChatThread(threadA, null, false), false);

  // Unread counters
  assert.equal(chatMod.countUnreadChatsForUser([threadA, threadB]), 2);
  assert.equal(chatMod.countUnreadChatsForAdmin([threadA, threadB]), 4);

  // Message & attachment validation
  assert.equal(chatMod.validatePrivateChatMessage({ text: "", imageAttachment: "" }).valid, false);
  assert.equal(chatMod.validatePrivateChatMessage({ text: "Hi", imageAttachment: "javascript:alert(1)" }).valid, false);
  assert.equal(chatMod.validatePrivateChatMessage({ text: "", imageAttachment: "data:image/jpeg;base64,AAAA" }).valid, true);
  assert.equal(chatMod.validatePrivateChatMessage({ text: "Hello Admin!", imageAttachment: "" }).valid, true);

  // User UI filters out threads belonging to any other user even if passed by mistake
  const userChatHtml = chatMod.renderUserPrivateChatHtml({
    threads: [threadA, threadB],
    activeChatId: threadA.id,
    messages: [{ id: "m1", senderUid: "admin_uid", senderRole: "admin", senderName: "Admin", text: "Proposal sent!" }],
    currentUserUid: "user_A",
    isBlocked: false,
    t: tEn
  });
  assert.ok(userChatHtml.includes("Wedding (2026-12-20)"));
  assert.ok(!userChatHtml.includes("Pro B"), "User chat view must never render another user's thread");

  // Blocked user sees suspension banner and no send form
  const blockedChatHtml = chatMod.renderUserPrivateChatHtml({
    threads: [threadA],
    activeChatId: threadA.id,
    messages: [],
    currentUserUid: "user_A",
    isBlocked: true,
    blockReason: "Abusive language",
    t: tEn
  });
  assert.ok(blockedChatHtml.includes("Abusive language"));
  assert.ok(!blockedChatHtml.includes('id="userPrivateChatForm"'));

  // Admin UI includes block/unblock moderation control
  const adminChatHtml = chatMod.renderAdminPrivateMessagesHtml({
    threads: [threadA, threadB],
    activeChatId: threadA.id,
    messages: [],
    blockedMap: {},
    t: tEn
  });
  assert.ok(adminChatHtml.includes('data-admin-toggle-chat-block-uid="user_A"'));
  assert.ok(adminChatHtml.includes('id="adminPrivateChatForm"'));
});

test("Professional Network & Private Chat Firestore Security Rules, HTML routes, SW precache, and auth-gate isolation", () => {
  const rules = fs.readFileSync(path.join(rootDir, "firestore.rules"), "utf8");
  const indexHtml = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  const authGateJs = fs.readFileSync(path.join(webDir, "js/auth-gate.js"), "utf8");
  const adminGuardJs = fs.readFileSync(path.join(webDir, "js/admin-guard.js"), "utf8");

  // 1. All 6 new Firestore collections & helper validators exist and forbid anonymous/public access
  for (const token of [
    "function isChatBlocked(",
    "function isValidProfessionalProfile(",
    "function isValidPublicProfessionalProfile(",
    "function isValidProfessionalHiringRequest(",
    "function isValidOutsourcingRequest(",
    "function isValidPrivateChatThread(",
    "function isValidPrivateChatMessage(",
    "function isValidChatBlockedUser(",
    "match /professionals/{professionalId}",
    "match /publicProfessionals/{professionalId}",
    "match /professionalHiringRequests/{requestId}",
    "match /outsourcingRequests/{requestId}",
    "match /privateChats/{chatId}",
    "match /messages/{messageId}",
    "match /chatBlockedUsers/{userId}"
  ]) {
    assert.ok(rules.includes(token), `firestore.rules missing: ${token}`);
  }

  // Zero unauthenticated read/write rules anywhere in firestore.rules
  assert.equal(/allow\s+(?:read|get|list|write|create|update|delete)\s*:\s*if\s+true\b/i.test(rules), false);

  // Hiring rules explicitly prevent customer auto-confirmation (only Customer Accepted / Proposal Declined / Cancelled)
  const hiringSlice = rules.slice(rules.indexOf("match /professionalHiringRequests/{requestId}"), rules.indexOf("match /outsourcingRequests/{requestId}"));
  assert.ok(hiringSlice.includes("incoming().status == 'Pending Admin Review'"));
  assert.ok(hiringSlice.includes("incoming().status == 'Customer Accepted'"));
  assert.ok(hiringSlice.includes("incoming().status == 'Proposal Declined'"));
  assert.ok(!hiringSlice.includes("incoming().status == 'Confirmed'"), "Customers must never be allowed to set Confirmed status in rules");

  // Private chat rules enforce participantUid == request.auth.uid and !isChatBlocked
  const chatSlice = rules.slice(rules.indexOf("match /privateChats/{chatId}"));
  assert.ok(chatSlice.includes("resource.data.participantUid == request.auth.uid"));
  assert.ok(chatSlice.includes("!isChatBlocked(request.auth.uid)"));
  assert.ok(chatSlice.includes("get(/databases/$(database)/documents/privateChats/$(chatId)).data.participantUid == request.auth.uid"));

  // 2. HTML has #view-network, 6 user sub-tabs, and 6 new Admin tabs
  for (const token of [
    'id="view-network"',
    'data-route="network"',
    'data-pro-tab="join"',
    'data-pro-tab="hire"',
    'data-pro-tab="outsourcing"',
    'data-pro-tab="my-applications"',
    'data-pro-tab="my-bookings"',
    'data-pro-tab="messages"',
    'data-admin-tab="pro-registrations"',
    'data-admin-tab="pro-hiring"',
    'data-admin-tab="pro-outsourcing"',
    'data-admin-tab="pro-assignments"',
    'data-admin-tab="private-messages"',
    'data-admin-tab="pro-booking-history"'
  ]) {
    assert.ok(indexHtml.includes(token), `index.html missing token: ${token}`);
  }

  // 3. Auth gate hides view-network when logged out and admin-guard recognizes network route
  assert.ok(authGateJs.includes('"view-network"'), "auth-gate.js must hide view-network for logged-out visitors");
  assert.ok(adminGuardJs.includes('"network"'), "admin-guard.js must include network in PUBLIC_ROUTES");

  // 4. Service Worker precaches all 3 new modules
  for (const asset of ['"/js/pro-network.js"', '"/js/private-chat.js"', '"/js/admin-pro-network.js"']) {
    assert.ok(swJs.includes(asset), `sw.js must precache ${asset}`);
  }
});

test("Private chat visual read receipts render checkmarks, detect unread incoming messages, and enforce Firestore recipient-only read updates", async () => {
  const chatMod = await import(`../js/private-chat.js?v=${Date.now()}`);
  const { TRANSLATIONS } = await import(`../js/i18n.js?v=${Date.now()}`);
  const tEn = (k) => TRANSLATIONS.en[k] || k;
  const tHi = (k) => TRANSLATIONS.hi[k] || k;

  // 1. Translations exist in both English and Hindi
  assert.ok(TRANSLATIONS.en.chatReceiptSent && TRANSLATIONS.hi.chatReceiptSent);
  assert.ok(TRANSLATIONS.en.chatReceiptRead && TRANSLATIONS.hi.chatReceiptRead);

  // 2. Read receipt state helper: outgoing sent vs read vs incoming hidden
  const userSentUnread = { id: "m1", senderRole: "customer", text: "Hello admin", isRead: false, createdAt: "2026-10-01T10:00:00Z" };
  const userSentRead = { id: "m2", senderRole: "customer", text: "Any update?", isRead: true, readAt: "2026-10-01T10:05:00Z", createdAt: "2026-10-01T10:02:00Z" };
  const adminReplyUnread = { id: "m3", senderRole: "admin", text: "Checking now", isRead: false, createdAt: "2026-10-01T10:06:00Z" };
  const adminReplyRead = { id: "m4", senderRole: "admin", text: "Confirmed!", isRead: true, readAt: "2026-10-01T10:08:00Z", createdAt: "2026-10-01T10:07:00Z" };

  const s1 = chatMod.getMessageReadReceiptState(userSentUnread, { viewerRole: "customer" });
  assert.equal(s1.show, true);
  assert.equal(s1.status, "sent");
  assert.equal(s1.isRead, false);
  assert.equal(s1.symbol, "✓");

  const s2 = chatMod.getMessageReadReceiptState(userSentRead, { viewerRole: "customer" });
  assert.equal(s2.show, true);
  assert.equal(s2.status, "read");
  assert.equal(s2.isRead, true);
  assert.equal(s2.symbol, "✓✓");

  const s3 = chatMod.getMessageReadReceiptState(adminReplyUnread, { viewerRole: "customer" });
  assert.equal(s3.show, false);

  const s4 = chatMod.getMessageReadReceiptState(adminReplyRead, { viewerRole: "admin" });
  assert.equal(s4.show, true);
  assert.equal(s4.status, "read");
  assert.equal(s4.symbol, "✓✓");

  const s5 = chatMod.getMessageReadReceiptState(adminReplyUnread, { viewerRole: "admin" });
  assert.equal(s5.show, true);
  assert.equal(s5.status, "sent");
  assert.equal(s5.symbol, "✓");

  // 3. Unread incoming message ID detection for recipient Firestore updates
  const allMsgs = [userSentUnread, userSentRead, adminReplyUnread, adminReplyRead];
  assert.deepEqual(
    chatMod.getUnreadIncomingMessageIds(allMsgs, { viewerRole: "customer" }),
    ["m3"],
    "Customer viewer should only mark unread admin messages as read"
  );
  assert.deepEqual(
    chatMod.getUnreadIncomingMessageIds(allMsgs, { viewerRole: "admin" }),
    ["m1"],
    "Admin viewer should only mark unread customer/professional messages as read"
  );

  // 4. Rendered HTML in .pro-chat-conversation for user and admin views
  const thread = {
    id: "chat_receipt_1",
    participantUid: "user_A",
    participantName: "Riya",
    participantRole: "customer",
    contextType: "hiring",
    contextLabel: "Wedding Shoot",
    unreadByUser: 1,
    unreadByAdmin: 1
  };
  const userChatHtml = chatMod.renderUserPrivateChatHtml({
    threads: [thread],
    activeChatId: thread.id,
    messages: allMsgs,
    isBlocked: false,
    t: tEn
  });
  assert.ok(userChatHtml.includes('class="pro-chat-conversation"'));
  assert.ok(userChatHtml.includes('data-read-receipt="sent"'), "User view must render single checkmark for unread outgoing message");
  assert.ok(userChatHtml.includes('data-read-receipt="read"'), "User view must render double checkmark for read outgoing message");
  assert.ok(userChatHtml.includes('class="chat-read-receipt is-sent"'));
  assert.ok(userChatHtml.includes('class="chat-read-receipt is-read"'));
  assert.ok(userChatHtml.includes('class="chat-receipt-svg"'));
  assert.ok(userChatHtml.includes(`aria-label="${tEn("chatReceiptSent")}"`));
  assert.ok(userChatHtml.includes(`aria-label="${tEn("chatReceiptRead")} •`));

  const adminChatHtml = chatMod.renderAdminPrivateMessagesHtml({
    threads: [thread],
    activeChatId: thread.id,
    messages: allMsgs,
    blockedMap: {},
    t: tHi
  });
  assert.ok(adminChatHtml.includes('class="pro-chat-conversation"'));
  assert.ok(adminChatHtml.includes('data-read-receipt="sent"'), "Admin view must render single checkmark for unread outgoing reply");
  assert.ok(adminChatHtml.includes('data-read-receipt="read"'), "Admin view must render double checkmark for read outgoing reply");
  assert.ok(adminChatHtml.includes(`aria-label="${tHi("chatReceiptSent")}"`));
  assert.ok(adminChatHtml.includes(`aria-label="${tHi("chatReceiptRead")} •`));

  // 5. Firestore Security Rules, firebase.js, app.js, and styles.css wiring checks
  const rules = fs.readFileSync(path.join(rootDir, "firestore.rules"), "utf8");
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const stylesCss = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  const msgRulesSlice = rules.slice(rules.indexOf("match /messages/{messageId}"));
  assert.ok(rules.includes("'isRead'"), "firestore.rules must validate isRead field");
  assert.ok(rules.includes("'readAt'"), "firestore.rules must validate readAt field");
  assert.ok(rules.includes("'readByUid'"), "firestore.rules must validate readByUid field");
  assert.ok(rules.includes("'readByRole'"), "firestore.rules must validate readByRole field");
  assert.ok(msgRulesSlice.includes("incoming().isRead == false"), "Senders must not be allowed to create pre-read messages");
  assert.ok(msgRulesSlice.includes("existing().senderRole == 'admin'"), "Participants may only mark incoming admin messages as read");
  assert.ok(
    msgRulesSlice.includes("affectedKeys().hasOnly(['isRead', 'readAt', 'readByUid', 'readByRole'])"),
    "Participants must only be able to update read receipt fields and never edit message text/images"
  );
  assert.ok(msgRulesSlice.includes("incoming().isRead == true"));
  assert.ok(msgRulesSlice.includes("incoming().readByUid == request.auth.uid"));
  assert.equal(/allow\s+(?:read|get|list|write|create|update|delete)\s*:\s*if\s+true\b/i.test(rules), false);

  assert.ok(firebaseJs.includes("export async function markPrivateChatMessagesRead("));
  assert.ok(firebaseJs.includes("isRead: false"));
  assert.ok(appJs.includes("async function syncVisibleChatReadReceipts("));
  assert.ok(appJs.includes('"network"') && appJs.includes('if (target === "network")'));
  assert.ok(stylesCss.includes(".chat-read-receipt.is-read"));
});

test("Customer Private Booking Portal enforces strict UID isolation across all 6 sections and blocks cross-customer leaks", async () => {
  const portalMod = await import(`../js/customer-portal.js?v=${Date.now()}`);
  const { TRANSLATIONS } = await import(`../js/i18n.js?v=${Date.now()}`);
  const tEn = (k) => TRANSLATIONS.en[k] || k;
  const tHi = (k) => TRANSLATIONS.hi[k] || k;

  const customerA = { uid: "uid_customer_A", email: "riya@example.com", displayName: "Riya Sharma", isAnonymous: false };
  const customerB = { uid: "uid_customer_B", email: "rohit.secret@example.com", displayName: "Rohit Verma", isAnonymous: false };

  // Mixed dataset containing BOTH Customer A and Customer B sensitive records + internal admin fields
  const allCatalogs = [
    {
      id: "cat_A1",
      customerUid: customerA.uid,
      bookingId: "bk_A1",
      title: "Riya Bridal Private Album",
      category: "Bridal Selection",
      description: "Curated bridal portrait proofs for Riya.",
      items: [{ label: "Bridal Set 1", url: "https://example.com/riya-set-1" }],
      status: "active",
      sharedByAdminEmail: "chanderstudio0@gmail.com",
      adminNotes: "INTERNAL_ADMIN_NOTE_SECRET_999"
    },
    {
      id: "cat_B1",
      customerUid: customerB.uid,
      bookingId: "bk_B1",
      title: "Rohit Confidential Corporate Shoot Catalog",
      category: "Corporate",
      description: "Private files for Rohit ONLY",
      items: [{ label: "Rohit Secret Proof", url: "https://example.com/rohit-secret" }],
      status: "active"
    }
  ];

  const allSlots = [
    {
      id: "slot_A1",
      customerUid: customerA.uid,
      bookingId: "bk_A1",
      eventTitle: "Riya Bridal Studio Session",
      eventDate: "2026-12-10",
      eventTime: "10:30 AM",
      slotLabel: "Studio Bay A • Morning Gold",
      location: "Star Artist Studio, Talwara Khurd",
      approvalStatus: "Confirmed",
      customerNote: "Please arrive 15 mins early.",
      adminNotes: "INTERNAL_SLOT_SECRET_XYZ"
    },
    {
      id: "slot_B1",
      customerUid: customerB.uid,
      bookingId: "bk_B1",
      eventTitle: "Rohit VIP Wedding Slot",
      eventDate: "2026-12-25",
      eventTime: "07:00 PM",
      slotLabel: "Private Palace Hall B",
      location: "Secret Villa Address 42, Chandigarh",
      approvalStatus: "Approved"
    }
  ];

  const allBookings = [
    {
      id: "bk_A1",
      userId: customerA.uid,
      clientName: "Riya Sharma",
      contactNumber: "+919811111111",
      serviceType: "Bridal Couture Shoot",
      preferredDate: "2026-12-10",
      preferredTime: "10:30 AM",
      location: "Star Artist Studio",
      notes: "Pastel lehenga theme",
      status: "Confirmed",
      adminNotes: "INTERNAL_ADMIN_MARGIN_50K",
      photographerPhone: "+919900000001",
      totalBookings: 482
    },
    {
      id: "bk_B1",
      userId: customerB.uid,
      clientName: "Rohit Verma",
      contactNumber: "+919822222222",
      serviceType: "Luxury Wedding Film",
      preferredDate: "2026-12-25",
      preferredTime: "07:00 PM",
      location: "Secret Villa Address 42, Chandigarh",
      notes: "VIP Guest List",
      status: "Pending"
    }
  ];

  const allThreads = [
    {
      id: "chat_A1",
      participantUid: customerA.uid,
      participantName: "Riya Sharma",
      participantRole: "customer",
      contextType: "hiring",
      contextLabel: "Riya Bridal Shoot",
      lastMessageText: "See you at 10:30 AM!",
      unreadByUser: 1
    },
    {
      id: "chat_B1",
      participantUid: customerB.uid,
      participantName: "Rohit Verma",
      participantRole: "customer",
      contextType: "hiring",
      contextLabel: "Rohit Private Chat",
      lastMessageText: "ROHIT_PRIVATE_SECRET_MESSAGE",
      unreadByUser: 2
    }
  ];

  // Sensitive tokens that MUST NEVER appear in Customer A's rendered portal on any tab
  const forbiddenForCustomerA = [
    "Rohit Verma",
    "+919822222222",
    "rohit.secret@example.com",
    "Secret Villa Address 42, Chandigarh",
    "Rohit Confidential Corporate Shoot Catalog",
    "Rohit Secret Proof",
    "Rohit VIP Wedding Slot",
    "Private Palace Hall B",
    "ROHIT_PRIVATE_SECRET_MESSAGE",
    "INTERNAL_ADMIN_NOTE_SECRET_999",
    "INTERNAL_SLOT_SECRET_XYZ",
    "INTERNAL_ADMIN_MARGIN_50K",
    "+919900000001",
    "482"
  ];

  // Verify every single one of the 6 customer portal tabs for Customer A
  for (const tab of portalMod.CUSTOMER_PORTAL_TABS) {
    const html = portalMod.renderCustomerPortalHtml({
      user: customerA,
      userProfile: {
        id: customerA.uid,
        userId: customerA.uid,
        displayName: "Riya Sharma",
        email: "riya@example.com",
        createdAt: "2026-10-01T09:00:00Z",
        adminNotes: "INTERNAL_ADMIN_NOTE_SECRET_999"
      },
      catalogs: allCatalogs,
      slots: allSlots,
      bookings: allBookings,
      chatThreads: allThreads,
      activeChatId: "chat_A1",
      chatMessages: [
        { id: "m1", senderRole: "customer", text: "Hello studio", isRead: true, createdAt: "2026-10-01T10:00:00Z" }
      ],
      activeTab: tab,
      t: tEn
    });

    assert.ok(html.includes(`data-portal-panel="${tab}"`), `Portal must render ${tab} panel`);
    for (const secret of forbiddenForCustomerA) {
      assert.equal(
        html.includes(secret),
        false,
        `SECURITY VIOLATION: Customer A portal tab '${tab}' leaked forbidden value: ${secret}`
      );
    }
  }

  // Verify Customer A sees their OWN records on each tab
  const catalogHtml = portalMod.renderCustomerPortalHtml({ user: customerA, catalogs: allCatalogs, activeTab: "my-catalog", t: tEn });
  assert.ok(catalogHtml.includes("Riya Bridal Private Album"));

  const slotHtml = portalMod.renderCustomerPortalHtml({ user: customerA, slots: allSlots, bookings: allBookings, activeTab: "my-slot", t: tEn });
  assert.ok(slotHtml.includes("Studio Bay A • Morning Gold") && slotHtml.includes("2026-12-10"));

  const regHtml = portalMod.renderCustomerPortalHtml({
    user: customerA,
    userProfile: { id: customerA.uid, userId: customerA.uid, displayName: "Riya Sharma", email: "riya@example.com", createdAt: "2026-10-01T09:00:00Z" },
    activeTab: "my-registration",
    t: tHi
  });
  assert.ok(regHtml.includes("Riya Sharma") && regHtml.includes("riya@example.com"));

  const approvalHtml = portalMod.renderCustomerPortalHtml({
    user: customerA,
    slots: allSlots,
    bookings: allBookings,
    activeTab: "approval-status",
    t: tEn
  });
  assert.ok(approvalHtml.includes("Pending") && approvalHtml.includes("Approved") && approvalHtml.includes("Confirmed") && approvalHtml.includes("Rejected"));
  assert.ok(approvalHtml.includes('data-portal-approval-status="Confirmed"'));

  const bookingHtml = portalMod.renderCustomerPortalHtml({ user: customerA, bookings: allBookings, activeTab: "my-bookings", t: tEn });
  assert.ok(bookingHtml.includes("Bridal Couture Shoot"));

  const msgHtml = portalMod.renderCustomerPortalHtml({
    user: customerA,
    chatThreads: allThreads,
    activeChatId: "chat_A1",
    chatMessages: [{ id: "m1", senderRole: "customer", text: "Hello studio", isRead: true, createdAt: "2026-10-01T10:00:00Z" }],
    activeTab: "my-messages",
    t: tEn
  });
  assert.ok(msgHtml.includes("Riya Bridal Shoot") && msgHtml.includes("Hello studio"));

  // Anonymous or null user must NEVER see any portal records
  const anonHtml = portalMod.renderCustomerPortalHtml({
    user: { uid: "anon_1", isAnonymous: true },
    catalogs: allCatalogs,
    bookings: allBookings,
    activeTab: "my-bookings",
    t: tEn
  });
  assert.equal(anonHtml.includes("Riya Sharma"), false);
  assert.equal(anonHtml.includes("Rohit Verma"), false);
});

test("Unauthorized cross-customer URL/ID tampering, Admin route escalation, and Firestore Security Rules are strictly blocked", async () => {
  const portalMod = await import(`../js/customer-portal.js?v=${Date.now()}`);
  const guardMod = await import(`../js/admin-guard.js?v=${Date.now()}`);
  const authGateMod = await import(`../js/auth-gate.js?v=${Date.now()}`);

  const uidA = "uid_customer_A";
  const uidB = "uid_customer_B";

  // 1. Cross-customer URL / document ID tampering attempts MUST be denied
  const bookings = [
    { id: "bk_A1", userId: uidA, clientName: "Riya", adminNotes: "TOP_SECRET_NOTE" },
    { id: "bk_B1", userId: uidB, clientName: "Rohit" }
  ];
  const catalogs = [
    { id: "cat_A1", customerUid: uidA, title: "Riya Catalog" },
    { id: "cat_B1", customerUid: uidB, title: "Rohit Catalog" }
  ];
  const slots = [
    { id: "slot_A1", customerUid: uidA, slotLabel: "Slot A" },
    { id: "slot_B1", customerUid: uidB, slotLabel: "Slot B" }
  ];

  // Customer A tries changing URL to ?booking=bk_B1, ?catalog=cat_B1, or ?slot=slot_B1
  const tamperBooking = portalMod.resolvePortalDeepLinkAccess({ requestedId: "bk_B1", ownedRecords: bookings, currentUid: uidA });
  assert.equal(tamperBooking.allowed, false, "Cross-customer booking ID access MUST be blocked");
  assert.equal(tamperBooking.denied, true);
  assert.equal(tamperBooking.record, null);

  const tamperCatalog = portalMod.resolvePortalDeepLinkAccess({ requestedId: "cat_B1", ownedRecords: catalogs, currentUid: uidA });
  assert.equal(tamperCatalog.allowed, false, "Cross-customer catalog ID access MUST be blocked");
  assert.equal(tamperCatalog.denied, true);
  assert.equal(tamperCatalog.record, null);

  const tamperSlot = portalMod.resolvePortalDeepLinkAccess({ requestedId: "slot_B1", ownedRecords: slots, currentUid: uidA });
  assert.equal(tamperSlot.allowed, false, "Cross-customer slot ID access MUST be blocked");
  assert.equal(tamperSlot.denied, true);
  assert.equal(tamperSlot.record, null);

  // Customer A accessing OWN booking ID succeeds and strips adminNotes
  const ownBooking = portalMod.resolvePortalDeepLinkAccess({ requestedId: "bk_A1", ownedRecords: bookings, currentUid: uidA });
  assert.equal(ownBooking.allowed, true);
  assert.equal(ownBooking.denied, false);
  assert.equal(ownBooking.record.id, "bk_A1");
  assert.equal("adminNotes" in ownBooking.record, false, "adminNotes must be stripped from customer booking");

  // Query param parser detects tampered hash/search params
  const parsedTamper = portalMod.extractPortalQueryParams({ hash: "#portal?booking=bk_B1" });
  assert.equal(parsedTamper.bookingId, "bk_B1");

  // 2. Non-admin customer attempting to access Admin Dashboard is blocked; authorized Admin succeeds
  const normalUser = { uid: uidA, email: "riya@example.com", emailVerified: true, isAnonymous: false };
  const adminAttempt = authGateMod.resolveAuthenticatedAccess({
    requestedRoute: "admin",
    hash: "#admin",
    user: normalUser,
    isAdmin: false
  });
  assert.equal(adminAttempt.blockedAdminAttempt, true);
  assert.equal(adminAttempt.route, "home");

  const verifiedAdmin = { uid: "admin_uid", email: "chanderstudio0@gmail.com", emailVerified: true, isAnonymous: false };
  assert.equal(guardMod.isAuthorizedAdminUser(verifiedAdmin), true);
  assert.equal(guardMod.isAuthorizedAdminUser(normalUser), false);

  // Logged-out visitor attempting #portal is blocked and redirected to #login
  const loggedOutPortal = authGateMod.resolveAuthenticatedAccess({
    requestedRoute: "portal",
    hash: "#portal",
    user: null,
    isAdmin: false
  });
  assert.equal(loggedOutPortal.authenticated, false);
  assert.equal(loggedOutPortal.redirectedToAuth, true);
  assert.equal(loggedOutPortal.route, "login");

  // 3. Firestore Security Rules enforce UID ownership on customerCatalogs, customerSlots, bookings, users, and privateChats
  const rules = fs.readFileSync(path.join(rootDir, "firestore.rules"), "utf8");
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const indexHtml = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");

  assert.equal(/allow\s+(?:read|get|list|write|create|update|delete)\s*:\s*if\s+true\b/i.test(rules), false);
  assert.ok(rules.includes("match /{document=**} {\n      allow read, write: if false;"));

  const catalogsSlice = rules.slice(rules.indexOf("match /customerCatalogs/{catalogId}"), rules.indexOf("match /customerSlots/{slotId}"));
  assert.ok(catalogsSlice.includes("allow get, list: if isAdmin() || (isSignedIn() && resource.data.customerUid == request.auth.uid);"));
  assert.ok(catalogsSlice.includes("allow create, update: if isAdmin() && isValidId(catalogId) && isValidCustomerCatalog(incoming());"));
  assert.ok(catalogsSlice.includes("allow delete: if isAdmin();"));

  const slotsSlice = rules.slice(rules.indexOf("match /customerSlots/{slotId}"));
  assert.ok(slotsSlice.includes("allow get, list: if isAdmin() || (isSignedIn() && resource.data.customerUid == request.auth.uid);"));
  assert.ok(slotsSlice.includes("allow create, update: if isAdmin() && isValidId(slotId) && isValidCustomerSlot(incoming());"));
  assert.ok(slotsSlice.includes("allow delete: if isAdmin();"));

  // Bookings rule supports Pending/Approved/Rejected/Confirmed while still preventing customer self-approval
  assert.ok(rules.includes("data.status in ['Pending', 'Approved', 'Rejected', 'Confirmed', 'Completed', 'Cancelled']"));
  const bookingsSlice = rules.slice(rules.indexOf("match /bookings/{bookingId}"), rules.indexOf("match /gallery/{itemId}"));
  assert.ok(bookingsSlice.includes("allow get: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());"));
  assert.ok(bookingsSlice.includes("allow list: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());"));
  assert.ok(bookingsSlice.includes("(incoming().status == existing().status || incoming().status == 'Cancelled')"));

  // Client Firebase queries enforce auth.currentUser.uid and refuse spoofed cross-UID arguments
  assert.ok(firebaseJs.includes("export async function fetchMyUserProfile("));
  assert.ok(firebaseJs.includes("export async function fetchMyCustomerCatalogs("));
  assert.ok(firebaseJs.includes("export async function fetchMyCustomerSlots("));
  assert.ok(firebaseJs.includes('if (uid && uid !== authUid) return [];'));

  // Mobile and Desktop layouts both include My Portal route and hide Admin from non-admins
  assert.ok(indexHtml.includes('id="view-portal"'));
  assert.ok(indexHtml.includes('data-route="portal"'));
  assert.ok(indexHtml.includes('data-admin-tab="customer-portal"'));
  assert.ok(swJs.includes('"/js/customer-portal.js"'));
});

test("Message read receipts animate smoothly from gray to gold and Admin recipient view trigger updates isRead in Firestore", async () => {
  const stylesCss = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const chatMod = await import(pathToFileURL(path.join(webDir, "js/private-chat.js")).href);

  // 1. CSS animation verifies gray-to-gold color transition & fade-in with reduced-motion accessibility
  assert.ok(stylesCss.includes("@keyframes chatReceiptFadeIn"));
  assert.ok(stylesCss.includes("@keyframes chatReceiptGrayToGold"));
  assert.ok(stylesCss.includes("color: #9ca3af;"));
  assert.ok(stylesCss.includes("color: var(--gold-light);"));
  assert.ok(stylesCss.includes("animation: chatReceiptGrayToGold"));
  assert.ok(stylesCss.includes("@media (prefers-reduced-motion: reduce)"));

  // 2. Admin recipient view trigger selects incoming unread customer messages and triggers Firestore isRead update
  const messages = [
    { id: "msg_c1", senderRole: "customer", text: "Hello Admin", isRead: false, createdAt: "2026-11-25T10:00:00Z" },
    { id: "msg_a1", senderRole: "admin", text: "Hi there!", isRead: false, createdAt: "2026-11-25T10:01:00Z" },
    { id: "msg_c2", senderRole: "customer", text: "Booking query", isRead: true, readAt: "2026-11-25T10:02:00Z", createdAt: "2026-11-25T10:01:30Z" }
  ];
  const adminUnreadIds = chatMod.getUnreadIncomingMessageIds(messages, { viewerRole: "admin" });
  assert.deepEqual(adminUnreadIds, ["msg_c1"], "Admin view trigger must identify only unread customer message msg_c1");

  // App trigger & Firestore update contract check
  assert.ok(appJs.includes("syncVisibleChatReadReceipts({ asAdmin: true })"));
  assert.ok(appJs.includes('markPrivateChatMessagesRead({ chatId, messageIds: pendingIds, asAdmin: true, readerRole: "admin" })'));
  assert.ok(firebaseJs.includes("isRead: true"));
  assert.ok(firebaseJs.includes("readByRole: effectiveReaderRole"));
});

test("Booking form integrates interactive Date-Picker Calendar highlighting available studio slots and preventing double-booking", async () => {
  const calMod = await import(pathToFileURL(path.join(webDir, "js/booking-calendar.js")).href);
  const indexHtml = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  const rules = fs.readFileSync(path.join(rootDir, "firestore.rules"), "utf8");

  assert.equal(calMod.STUDIO_TIME_SLOTS.length, 5);
  assert.equal(calMod.buildStudioSlotKey("2026-12-20", "10:00 AM"), "2026-12-20__morning_gold");
  assert.equal(calMod.buildStudioSlotKey("2026-12-20", "04:30 PM (Golden Hour)"), "2026-12-20__golden_hour");

  const bookedSlots = [
    { date: "2026-12-20", slotCode: "morning_gold", preferredTime: "10:00 AM", status: "confirmed" },
    { date: "2026-12-20", slotCode: "main_bay", preferredTime: "11:30 AM", status: "reserved" }
  ];
  const ownBookings = [
    { preferredDate: "2026-12-21", preferredTime: "10:00 AM", status: "Pending" },
    { preferredDate: "2026-12-21", preferredTime: "11:30 AM", status: "Confirmed" },
    { preferredDate: "2026-12-21", preferredTime: "02:00 PM", status: "Approved" },
    { preferredDate: "2026-12-21", preferredTime: "04:30 PM", status: "Pending" },
    { preferredDate: "2026-12-21", preferredTime: "06:30 PM", status: "Confirmed" },
    // Cancelled booking should NOT block the slot
    { preferredDate: "2026-12-22", preferredTime: "10:00 AM", status: "Cancelled" }
  ];

  const idx = calMod.buildBookedSlotIndex(bookedSlots, ownBookings);
  assert.equal(calMod.isStudioSlotBooked(idx, "2026-12-20", "10:00 AM"), true);
  assert.equal(calMod.isStudioSlotBooked(idx, "2026-12-20", "02:00 PM"), false);
  assert.equal(calMod.isStudioSlotBooked(idx, "2026-12-22", "10:00 AM"), false, "Cancelled booking must not block slot");

  const avail20 = calMod.getDateSlotAvailability(idx, "2026-12-20");
  assert.equal(avail20.state, "partial");
  assert.equal(avail20.bookedCount, 2);
  assert.equal(avail20.availableCount, 3);

  const avail21 = calMod.getDateSlotAvailability(idx, "2026-12-21");
  assert.equal(avail21.state, "full");
  assert.equal(avail21.availableCount, 0);

  const avail22 = calMod.getDateSlotAvailability(idx, "2026-12-22");
  assert.equal(avail22.state, "available");
  assert.equal(avail22.availableCount, 5);

  assert.equal(calMod.getFirstAvailableTimeForDate(idx, "2026-12-20"), "02:00 PM");

  const calHtml = calMod.renderBookingCalendarHtml({
    viewYear: 2026,
    viewMonth: 11,
    selectedDate: "2026-12-20",
    selectedTime: "02:00 PM",
    slotIndex: idx,
    minDateStr: "2026-12-15"
  });
  assert.ok(calHtml.includes('data-cal-date="2026-12-20"'));
  assert.ok(calHtml.includes('data-cal-date="2026-12-21"') && calHtml.includes("is-full"));
  assert.ok(calHtml.includes('data-cal-slot="10:00 AM"') && calHtml.includes("is-booked"));

  assert.ok(indexHtml.includes('id="bookingSlotCalendar"'));
  assert.ok(firebaseJs.includes("fetchStudioBookedSlots"));
  assert.ok(firebaseJs.includes("runTransaction"));
  assert.ok(rules.includes("match /bookedSlots/{slotKey}"));
  assert.ok(swJs.includes('"/js/booking-calendar.js"'));
});

test("UPI Advance Payment & Wedding Booking Payment System enforces disabled default config, 8 statuses, accurate balance math, customer isolation, and Admin-only verification", async () => {
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const rules = fs.readFileSync(path.join(rootDir, "firestore.rules"), "utf8");
  const indexHtml = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");

  // 1. Official Studio UPI ID is 9812890081@ybl, QR is NEVER invented/generated, and payments stay disabled until QR is uploaded & verified
  assert.equal(payMod.OFFICIAL_STUDIO_UPI_ID, "9812890081@ybl");
  assert.equal(payMod.DEFAULT_PAYMENT_CONFIG.enabled, false);
  assert.equal(payMod.DEFAULT_PAYMENT_CONFIG.upiId, "9812890081@ybl");
  assert.equal(payMod.DEFAULT_PAYMENT_CONFIG.qrImageDataUrl, "");
  assert.equal(payMod.DEFAULT_PAYMENT_CONFIG.qrVerified, false);
  assert.equal(payMod.isPaymentConfigReady(payMod.DEFAULT_PAYMENT_CONFIG), false);

  const disabledPanel = payMod.renderUpiPaymentPanelHtml({ config: payMod.DEFAULT_PAYMENT_CONFIG, payableAmount: 3000 });
  assert.ok(disabledPanel.includes('data-upi-configured="false"'));

  // Activation MUST fail without uploaded QR or without qrVerified=true
  const sampleQr = "data:image/png;base64," + "A".repeat(160);
  const missingQrCheck = payMod.validateAdminPaymentConfigPayload({
    enabled: true,
    upiId: "9812890081@ybl",
    payeeName: "STAR ARTIST STUDIO",
    qrImageDataUrl: "",
    qrVerified: false,
    modelAdvanceMode: "percentage",
    modelAdvanceValue: 30,
    weddingChargeMode: "fixed",
    weddingChargeValue: 5000
  });
  assert.equal(missingQrCheck.valid, false, "Payments must stay blocked when no QR is uploaded");

  const unverifiedQrCheck = payMod.validateAdminPaymentConfigPayload({
    enabled: true,
    upiId: "9812890081@ybl",
    payeeName: "STAR ARTIST STUDIO",
    qrImageDataUrl: sampleQr,
    qrVerified: false,
    modelAdvanceMode: "percentage",
    modelAdvanceValue: 30,
    weddingChargeMode: "fixed",
    weddingChargeValue: 5000
  });
  assert.equal(unverifiedQrCheck.valid, false, "Payments must stay blocked until uploaded QR is verified to match official UPI");

  // Valid Admin UPI config enables payment panel ONLY after QR is uploaded & verified
  const cfgCheck = payMod.validateAdminPaymentConfigPayload({
    enabled: true,
    upiId: "9812890081@ybl",
    payeeName: "STAR ARTIST STUDIO",
    qrImageDataUrl: sampleQr,
    qrVerified: true,
    modelAdvanceMode: "percentage",
    modelAdvanceValue: 30,
    weddingChargeMode: "fixed",
    weddingChargeValue: 5000
  });
  assert.equal(cfgCheck.valid, true);
  assert.equal(payMod.isPaymentConfigReady(cfgCheck.clean), true);
  const enabledPanel = payMod.renderUpiPaymentPanelHtml({ config: cfgCheck.clean, payableAmount: 5000 });
  assert.ok(enabledPanel.includes('data-upi-configured="true"'));
  assert.ok(enabledPanel.includes("9812890081@ybl"));
  assert.ok(enabledPanel.includes("₹5,000"));

  // 2. All 8 required payment statuses are supported
  assert.deepEqual(payMod.PAYMENT_STATUS_LIST, [
    "Payment Pending",
    "Submitted for Verification",
    "Payment Verified",
    "Payment Rejected",
    "Partially Paid",
    "Fully Paid",
    "Refund Requested",
    "Refund Processed"
  ]);

  // 3. Model Advance & Wedding Booking charge math
  const modelCalc = payMod.calculateAdvanceAndBalance({ totalPrice: 12000, mode: "percentage", value: 30, paidAmount: 0 });
  assert.equal(modelCalc.requiredAdvance, 3600);
  assert.equal(modelCalc.remainingBalance, 12000);

  const wedCalc = payMod.calculateAdvanceAndBalance({ totalPrice: 65000, mode: "fixed", value: 15000, paidAmount: 15000 });
  assert.equal(wedCalc.requiredAdvance, 15000);
  assert.equal(wedCalc.remainingBalance, 50000);

  // 4. UTR validation blocks sensitive banking credentials (PIN/OTP/card number)
  assert.equal(payMod.validateUtrReference("432198765432").valid, true);
  assert.equal(payMod.validateUtrReference("123").valid, false);
  assert.equal(payMod.containsSensitiveBankingData("UPI PIN 1234"), true);
  assert.equal(payMod.containsSensitiveBankingData("4111111111111111"), true);

  // 5. Admin verification transitions (Partially Paid -> Fully Paid + Confirmed)
  const partialTx = payMod.computeVerifiedPaymentTransition(
    { totalPrice: 12000, paidAmount: 0, bookingStatus: "Payment Pending" },
    { verifiedAmount: 3600, confirmBooking: true }
  );
  assert.equal(partialTx.valid, true);
  assert.equal(partialTx.paymentStatus, "Partially Paid");
  assert.equal(partialTx.remainingBalance, 8400);
  assert.equal(partialTx.bookingStatus, "Confirmed");

  const fullTx = payMod.computeVerifiedPaymentTransition(
    { totalPrice: 12000, paidAmount: 3600, bookingStatus: "Confirmed" },
    { verifiedAmount: 8400, confirmBooking: true }
  );
  assert.equal(fullTx.paymentStatus, "Fully Paid");
  assert.equal(fullTx.remainingBalance, 0);

  // 6. Strict customer privacy isolation in Customer Private Payment Portal
  const mixedPayments = [
    {
      id: "pay_a1",
      customerUid: "uid_A",
      customerName: "Riya A",
      paymentCategory: "model_advance",
      modelName: "Ananya",
      serviceType: "Fashion Editorial Shoot",
      shootDate: "2026-12-20",
      totalPrice: 10000,
      requiredAdvance: 3000,
      paidAmount: 3000,
      remainingBalance: 7000,
      priceSetByAdmin: true,
      paymentStatus: "Partially Paid",
      bookingStatus: "Confirmed",
      utrNumber: "UTR_ALICE_111",
      adminNotes: "INTERNAL_SECRET_ADMIN_NOTE"
    },
    {
      id: "pay_b1",
      customerUid: "uid_B",
      customerName: "Vikram B Secret",
      paymentCategory: "wedding_booking",
      eventType: "Wedding Photography",
      shootDate: "2026-12-25",
      totalPrice: 80000,
      requiredAdvance: 20000,
      paidAmount: 20000,
      remainingBalance: 60000,
      priceSetByAdmin: true,
      paymentStatus: "Partially Paid",
      bookingStatus: "Confirmed",
      utrNumber: "UTR_BOB_999999",
      adminNotes: "BOB_PRIVATE_NOTE"
    }
  ];

  const customerHtml = payMod.renderCustomerPaymentsPortalHtml({
    payments: mixedPayments,
    paymentConfig: cfgCheck.clean,
    currentUserUid: "uid_A",
    currentUserName: "Riya A"
  });
  assert.ok(customerHtml.includes("UTR_ALICE_111"));
  assert.equal(customerHtml.includes("Vikram B Secret"), false, "Customer A must NEVER see Customer B's name");
  assert.equal(customerHtml.includes("UTR_BOB_999999"), false, "Customer A must NEVER see Customer B's UTR");
  assert.equal(customerHtml.includes("INTERNAL_SECRET_ADMIN_NOTE"), false, "Customer must NEVER see internal Admin notes");

  // 7. Printable HTML receipt escapes untrusted input cleanly
  const receiptHtml = payMod.buildPrintablePaymentReceiptHtml(
    { ...mixedPayments[0], customerName: '<script>alert("xss")</script>' },
    cfgCheck.clean
  );
  assert.equal(receiptHtml.includes("<script>alert"), false);
  assert.ok(receiptHtml.includes("&lt;script&gt;"));

  // 8. Firestore rules, HTML Admin tab, and SW precache verified
  assert.ok(rules.includes("match /bookingPayments/{paymentId}"));
  assert.ok(rules.includes("isValidPaymentSettingsConfig"));
  assert.ok(indexHtml.includes('data-admin-tab="payments"'));
  assert.ok(swJs.includes('"/js/payment-system.js"'));
});

test("Gallery upload flow integrates HTML Canvas image cropping and brightness adjustment tool with live preview, clamping, and Firestore-safe export", async () => {
  const editorMod = await import(pathToFileURL(path.join(webDir, "js/image-editor.js")).href);

  // 1. Clamping and defaults
  assert.equal(editorMod.clampBrightness(10), 50);
  assert.equal(editorMod.clampBrightness(250), 150);
  assert.equal(editorMod.clampBrightness(118.4), 118);
  assert.equal(editorMod.clampCropZoom(0.2), 1);
  assert.equal(editorMod.clampCropZoom(5), 3);
  assert.equal(editorMod.clampOffset(-4), -1);
  assert.equal(editorMod.clampOffset(4), 1);
  assert.equal(editorMod.normalizeAspectPreset("16:9"), "16:9");
  assert.equal(editorMod.normalizeAspectPreset("4:5"), "4:5");
  assert.equal(editorMod.normalizeAspectPreset("9:16"), "9:16");
  assert.equal(editorMod.normalizeAspectPreset("unknown"), "original");
  assert.ok(editorMod.CROP_ASPECT_PRESETS.includes("4:5"));
  assert.ok(editorMod.CROP_ASPECT_PRESETS.includes("9:16"));
  assert.equal(editorMod.hasNonDefaultEdits(editorMod.createDefaultEditorState()), false);
  assert.equal(editorMod.hasNonDefaultEdits({ aspectRatio: "1:1", brightness: 115 }), true);

  // 2. Crop source rectangle math across aspect ratios, zoom, and pan bounds
  const sqCrop = editorMod.computeCropSourceRect({
    imageWidth: 1600,
    imageHeight: 1000,
    aspectRatio: "1:1",
    zoom: 1,
    offsetX: 0,
    offsetY: 0
  });
  assert.equal(sqCrop.sw, 1000);
  assert.equal(sqCrop.sh, 1000);
  assert.equal(sqCrop.sx, 300);
  assert.equal(sqCrop.sy, 0);

  const portrait45Crop = editorMod.computeCropSourceRect({
    imageWidth: 1600,
    imageHeight: 1000,
    aspectRatio: "4:5",
    zoom: 1,
    offsetX: 0,
    offsetY: 0
  });
  assert.equal(portrait45Crop.sw, 800);
  assert.equal(portrait45Crop.sh, 1000);
  assert.equal(portrait45Crop.sx, 400);
  assert.equal(portrait45Crop.sy, 0);

  const story916Crop = editorMod.computeCropSourceRect({
    imageWidth: 1600,
    imageHeight: 1600,
    aspectRatio: "9:16",
    zoom: 1,
    offsetX: 0,
    offsetY: 0
  });
  assert.equal(story916Crop.sw, 900);
  assert.equal(story916Crop.sh, 1600);

  const zoomedPanCrop = editorMod.computeCropSourceRect({
    imageWidth: 1600,
    imageHeight: 1000,
    aspectRatio: "16:9",
    zoom: 2,
    offsetX: 1,
    offsetY: -1
  });
  assert.equal(zoomedPanCrop.sw, 800);
  assert.equal(zoomedPanCrop.sh, 450);
  assert.equal(zoomedPanCrop.sx, 800);
  assert.equal(zoomedPanCrop.sy, 0);
  assert.ok(zoomedPanCrop.sx + zoomedPanCrop.sw <= 1600);
  assert.ok(zoomedPanCrop.sy + zoomedPanCrop.sh <= 1000);

  // 3. Pixel-level RGBA brightness fallback preserves alpha and clamps 0..255
  const pixels = new Uint8ClampedArray([100, 200, 250, 255, 40, 80, 120, 128]);
  editorMod.applyBrightnessToRgbaPixels(pixels, 150);
  assert.deepEqual(Array.from(pixels), [150, 255, 255, 255, 60, 120, 180, 128]);

  // 4. HTML Canvas rendering & export (workspace crop frame, live cropped preview, and Blob/File output)
  const drawCalls = [];
  const fillRectCalls = [];
  const filtersApplied = [];
  const createMockCanvas = () => {
    const ctx = {
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      _filter: "none",
      get filter() {
        return this._filter;
      },
      set filter(v) {
        this._filter = v;
        filtersApplied.push(v);
      },
      save() {},
      restore() {},
      fillRect(...args) {
        fillRectCalls.push({ style: this.fillStyle, args });
      },
      drawImage(...args) {
        drawCalls.push(args);
      },
      beginPath() {},
      moveTo() {},
      lineTo() {},
      stroke() {},
      strokeRect() {}
    };
    return {
      width: 0,
      height: 0,
      getContext: (type) => (type === "2d" ? ctx : null),
      toDataURL: () => "data:image/jpeg;base64," + Buffer.from("edited-studio-jpeg").toString("base64")
    };
  };

  const mockImg = { naturalWidth: 1600, naturalHeight: 1200 };
  const workspaceCanvas = createMockCanvas();
  const workspaceRes = editorMod.drawCropWorkspaceToCanvas(
    workspaceCanvas,
    mockImg,
    { aspectRatio: "4:5", zoom: 1.2, offsetX: 0.2, offsetY: -0.1, brightness: 112 },
    { maxDim: 680 }
  );
  assert.equal(workspaceRes.width, 680);
  assert.equal(workspaceRes.height, 510);
  assert.ok(workspaceRes.frameRect.width > 0 && workspaceRes.frameRect.width < workspaceRes.width);
  assert.ok(workspaceRes.frameRect.height > 0 && workspaceRes.frameRect.height <= workspaceRes.height);
  assert.ok(
    fillRectCalls.some((call) => call.style === "rgba(0, 0, 0, 0.58)"),
    "Workspace canvas must shade areas outside the active crop frame"
  );

  const previewCanvas = createMockCanvas();
  const previewRes = editorMod.drawEditedImageToCanvas(
    previewCanvas,
    mockImg,
    { aspectRatio: "1:1", zoom: 1.5, offsetX: 0.25, offsetY: -0.25, brightness: 120 },
    { maxDim: 600, showGrid: true }
  );
  assert.equal(previewRes.width, 600);
  assert.equal(previewRes.height, 600);
  assert.ok(filtersApplied.includes("brightness(120%)"));
  assert.equal(drawCalls.length, 2);

  const exported = editorMod.exportEditedCanvasPayloads({
    img: mockImg,
    edits: { aspectRatio: "4:3", zoom: 1.25, offsetX: 0, offsetY: 0, brightness: 115 },
    originalName: "bridal-shoot.png",
    metadata: { camera: "Sony A7IV" },
    rawDataUrl: "data:image/png;base64,AAAA",
    createCanvas: createMockCanvas
  });
  assert.equal(exported.isEdited, true);
  assert.equal(exported.width, 1280);
  assert.equal(exported.height, 960);
  assert.ok(exported.mediaUrl.startsWith("data:image/jpeg;base64,"));
  assert.ok(exported.thumbnailUrl.startsWith("data:image/jpeg;base64,"));
  assert.ok(exported.file, "Exported payload must produce a Blob/File for Storage upload");
  assert.equal(exported.metadata.camera, "Sony A7IV");
  assert.equal(editorMod.formatEditorSummary(exported.edits), "Crop 4:3 • Zoom 1.3× • Brightness 115%");

  // 5. HTML, app.js, CSS, i18n, and Service Worker precache wiring
  const indexHtml = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  for (const token of [
    'id="toggleGalleryEditorBtn"',
    'id="galleryImageEditorPanel"',
    'id="galleryEditorCanvas"',
    'id="galleryCroppedPreviewCanvas"',
    'id="galleryCroppedOutputMeta"',
    'id="galleryCropAspectGroup"',
    'data-crop-aspect="4:5"',
    'data-crop-aspect="9:16"',
    'id="galleryCropZoom"',
    'id="galleryBrightnessRange"',
    'id="resetGalleryEditorBtn"',
    'id="applyGalleryEditsBtn"'
  ]) {
    assert.ok(indexHtml.includes(token), `index.html missing gallery editor token: ${token}`);
  }

  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  for (const token of [
    'from "./image-editor.js"',
    "drawCropWorkspaceToCanvas",
    "drawEditedImageToCanvas",
    "galleryCroppedPreviewCanvas",
    "exportEditedCanvasPayloads",
    "commitGalleryEditorChanges"
  ]) {
    assert.ok(appJs.includes(token), `app.js missing gallery editor wiring: ${token}`);
  }

  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  assert.ok(css.includes(".gallery-image-editor"));
  assert.ok(css.includes(".gallery-editor-stage-grid"));
  assert.ok(css.includes(".gallery-editor-canvas"));
  assert.ok(css.includes(".gallery-editor-result-canvas"));

  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  assert.match(swJs, /star-artist-pwa-v(7[0-9]|[89]\d|\d{3,})/);
  assert.ok(swJs.includes('"/js/image-editor.js"'));
});

test("Admin Dashboard provides prominent UPI Payments & Settings tab with live QR preview, official UPI ID protection, UTR verification, and mobile responsiveness", async () => {
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);

  const indexHtml = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const rules = fs.readFileSync(path.resolve(webDir, "..", "firestore.rules"), "utf8");

  // 1. Prominent "UPI Payments & Settings" tab placed right after Bookings in Admin Dashboard
  const bookingsIdx = indexHtml.indexOf('data-admin-tab="bookings"');
  const paymentsIdx = indexHtml.indexOf('data-admin-tab="payments"');
  const modelsIdx = indexHtml.indexOf('data-admin-tab="models"');
  assert.ok(bookingsIdx > 0 && paymentsIdx > bookingsIdx && paymentsIdx < modelsIdx, "UPI Payments & Settings tab must appear prominently right after Bookings");
  assert.ok(indexHtml.includes("UPI Payments &amp; Settings"));

  // 2. Bilingual EN & HI translations
  assert.equal(i18nMod.TRANSLATIONS.en.adminTabPayments, "UPI Payments & Settings");
  assert.equal(i18nMod.TRANSLATIONS.hi.adminTabPayments, "UPI भुगतान व सेटिंग्स");
  assert.ok(i18nMod.TRANSLATIONS.en.adminPayQrLivePreviewTitle);
  assert.ok(i18nMod.TRANSLATIONS.hi.adminPayQrLivePreviewTitle);
  assert.ok(i18nMod.TRANSLATIONS.en.adminPayRecordsSectionTitle);
  assert.ok(i18nMod.TRANSLATIONS.hi.adminPayRecordsSectionTitle);

  // 3. Official PhonePe UPI ID preserved + Live QR Preview + Verify/Reject + Records heading rendered
  assert.equal(payMod.OFFICIAL_STUDIO_UPI_ID, "9812890081@ybl");
  const sampleQr = "data:image/jpeg;base64," + "A".repeat(240);
  const adminHtml = payMod.renderAdminPaymentDashboardHtml({
    payments: [
      {
        id: "pay_demo_1",
        customerUid: "uid_cust_1",
        customerName: "Riya Sharma",
        customerContact: "9812800001",
        paymentCategory: "wedding_booking",
        eventType: "Wedding Photography",
        shootDate: "2026-12-20",
        totalPrice: 50000,
        requiredAdvance: 12500,
        paidAmount: 0,
        remainingBalance: 50000,
        priceSetByAdmin: true,
        paymentStatus: "Submitted for Verification",
        bookingStatus: "Payment Pending",
        utrNumber: "UTR412345678901"
      }
    ],
    paymentConfig: {
      ...payMod.DEFAULT_PAYMENT_CONFIG,
      qrImageDataUrl: sampleQr,
      qrVerified: true,
      enabled: true
    },
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k
  });

  for (const token of [
    'id="adminUpiConfigForm"',
    'id="adminUpiQrFile"',
    'id="adminUpiQrLivePreviewBox"',
    'id="adminUpiQrPreviewImg"',
    'id="adminUpiQrPreviewStatus"',
    'id="adminUpiQrClearSelectionBtn"',
    'id="adminUpiQrVerified"',
    'id="adminUpiEnabled"',
    "9812890081@ybl",
    "UTR412345678901",
    'data-admin-verify-pay-form="pay_demo_1"',
    'data-admin-reject-pay-form="pay_demo_1"',
    "Customer UTR &amp; Transaction Records"
  ]) {
    assert.ok(adminHtml.includes(token), `Admin UPI Payments & Settings HTML missing token: ${token}`);
  }

  // 4. Live preview change handler + transparent-PNG white background fill in app.js
  assert.ok(appJs.includes('e.target.closest("#adminUpiQrFile")'));
  assert.ok(appJs.includes('e.target.closest("#adminUpiQrClearSelectionBtn")'));
  assert.ok(appJs.includes('ctx2d.fillStyle = "#FFFFFF"'));

  // 5. Mobile responsive styles + untouched strict Admin-only Firestore rules
  assert.ok(css.includes(".admin-qr-live-preview"));
  assert.ok(css.includes(".admin-pay-records-header"));
  assert.ok(css.includes("@media (max-width: 640px)"));
  assert.ok(rules.includes("allow create, update: if isAdmin() && isValidPaymentSettingsConfig(incoming(), configId);"));
  assert.ok(rules.includes("allow get: if isAdmin() || (isSignedIn() && configId == 'paymentSettings');"));
});

test("Duplicate UTR Protection normalizes case/spaces/separators, returns exact customer error, renders Admin Duplicate UTR Alert, and enforces atomic Firestore transaction + utrClaims rules", async () => {
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const rules = fs.readFileSync(path.resolve(webDir, "..", "firestore.rules"), "utf8");

  // 1. Exact customer-facing duplicate UTR error message
  assert.equal(
    payMod.DUPLICATE_UTR_ERROR_MESSAGE,
    "This UTR has already been submitted. Please check your transaction reference number."
  );

  // 2. Canonical normalization defeats uppercase/lowercase, extra spaces, hyphens, slashes, and underscores
  const variants = [
    "UTR412345678901",
    "utr412345678901",
    "  utr 4123 4567 8901  ",
    "UtR-4123-4567/8901",
    "utr_4123_4567_8901"
  ];
  const canonicalKeys = variants.map((v) => payMod.normalizeUtrKey(v));
  assert.ok(canonicalKeys.every((k) => k === "UTR412345678901"), `Expected all variants to normalize identically, got: ${canonicalKeys.join(", ")}`);

  const validated = payMod.validateUtrReference("  utr 4123-4567 8901 ");
  assert.equal(validated.valid, true);
  assert.equal(validated.clean, "UTR4123-45678901");
  assert.equal(validated.canonicalKey, "UTR412345678901");

  // Separators-only / too short alphanumeric payload must fail
  assert.equal(payMod.validateUtrReference("------").valid, false);
  assert.equal(payMod.validateUtrReference("ab-12").valid, false);

  // 3. Duplicate detection catches duplicates across mixed case/space/legacy records without altering legacy data
  const samplePayments = [
    {
      id: "pay_legacy_1",
      customerUid: "uid_1",
      customerName: "Riya Verma",
      paymentCategory: "wedding_booking",
      eventType: "Wedding",
      shootDate: "2026-12-10",
      totalPrice: 40000,
      requiredAdvance: 10000,
      paidAmount: 0,
      remainingBalance: 40000,
      priceSetByAdmin: true,
      paymentStatus: "Submitted for Verification",
      bookingStatus: "Payment Pending",
      utrNumber: "  utr 9988 7766 5544 "
    },
    {
      id: "pay_new_2",
      customerUid: "uid_2",
      customerName: "Aman Singh",
      paymentCategory: "model_advance",
      modelName: "Ananya",
      serviceType: "Fashion Editorial Shoot",
      shootDate: "2026-12-14",
      totalPrice: 12000,
      requiredAdvance: 3600,
      paidAmount: 0,
      remainingBalance: 12000,
      priceSetByAdmin: true,
      paymentStatus: "Submitted for Verification",
      bookingStatus: "Payment Pending",
      utrNumber: "UTR-9988-7766-5544",
      utrKey: "UTR998877665544"
    },
    {
      id: "pay_unique_3",
      customerUid: "uid_3",
      customerName: "Neha Gill",
      paymentCategory: "wedding_booking",
      eventType: "Pre-Wedding Shoot",
      shootDate: "2026-12-18",
      totalPrice: 25000,
      requiredAdvance: 5000,
      paidAmount: 5000,
      remainingBalance: 20000,
      priceSetByAdmin: true,
      paymentStatus: "Partially Paid",
      bookingStatus: "Confirmed",
      utrNumber: "112233445566",
      utrKey: "112233445566"
    }
  ];

  const dupInfo = payMod.detectDuplicateUtrGroups(samplePayments);
  assert.equal(dupInfo.duplicateCount, 1);
  assert.equal(dupInfo.duplicateKeys.has("UTR998877665544"), true);
  assert.equal(dupInfo.duplicateRecordIds.has("pay_legacy_1"), true);
  assert.equal(dupInfo.duplicateRecordIds.has("pay_new_2"), true);
  assert.equal(dupInfo.duplicateRecordIds.has("pay_unique_3"), false);

  // 4. Admin Dashboard renders prominent Duplicate UTR Alert banner and per-card warning badges
  const adminDupHtml = payMod.renderAdminPaymentDashboardHtml({
    payments: samplePayments,
    paymentConfig: payMod.DEFAULT_PAYMENT_CONFIG,
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k
  });
  assert.ok(adminDupHtml.includes('id="adminDuplicateUtrAlert"'));
  assert.ok(adminDupHtml.includes("UTR998877665544"));
  assert.ok(adminDupHtml.includes('data-duplicate-utr="true"'));
  assert.ok(adminDupHtml.includes("Duplicate UTR Alert"));

  // Clean state renders active protection status bar
  const adminCleanHtml = payMod.renderAdminPaymentDashboardHtml({
    payments: [samplePayments[2]],
    paymentConfig: payMod.DEFAULT_PAYMENT_CONFIG,
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k
  });
  assert.ok(adminCleanHtml.includes('id="adminDuplicateUtrStatus"'));
  assert.equal(adminCleanHtml.includes('id="adminDuplicateUtrAlert"'), false);

  // 5. Bilingual translations + atomic Firestore transaction + rules + inline error UI
  assert.ok(i18nMod.TRANSLATIONS.en.adminPayDupUtrAlertTitle);
  assert.ok(i18nMod.TRANSLATIONS.hi.adminPayDupUtrAlertTitle);
  assert.ok(firebaseJs.includes("fsMod.runTransaction"));
  assert.ok(firebaseJs.includes('fsMod.doc(db, "utrClaims", canonicalKey)'));
  assert.ok(firebaseJs.includes("DUPLICATE_UTR_ERROR_MESSAGE"));
  assert.ok(appJs.includes("[data-utr-error-box]"));
  assert.ok(css.includes(".admin-dup-utr-alert"));
  assert.ok(css.includes(".payment-utr-error"));
  assert.ok(rules.includes("match /utrClaims/{utrKey}"));
  assert.ok(rules.includes("function isValidUtrClaim"));
  assert.ok(rules.includes("existsAfter(/databases/$(database)/documents/utrClaims/$(incoming().utrKey))"));
});

test("UPI QR Upload saves immediately on file selection, syncs paymentConfig state, clears empty warning, displays real live preview, gates checkboxes, and handles errors clearly", async () => {
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // 1. File metadata validation accepts JPG/PNG/WebP + Android empty MIME fallback, blocks SVG/GIF/PDF/oversized
  assert.equal(payMod.isAllowedPaymentImageFileMeta({ name: "phonepe-qr.png", type: "image/png", size: 42000 }).valid, true);
  assert.equal(payMod.isAllowedPaymentImageFileMeta({ name: "phonepe-qr.jpg", type: "image/jpeg", size: 80000 }).valid, true);
  assert.equal(payMod.isAllowedPaymentImageFileMeta({ name: "phonepe-qr.webp", type: "image/webp", size: 25000 }).valid, true);
  assert.equal(payMod.isAllowedPaymentImageFileMeta({ name: "IMG_QR.PNG", type: "", size: 55000 }).valid, true);
  assert.equal(payMod.isAllowedPaymentImageFileMeta({ name: "qr.jpeg", type: "application/octet-stream", size: 55000 }).valid, true);
  assert.equal(payMod.isAllowedPaymentImageFileMeta({ name: "evil.svg", type: "image/svg+xml", size: 2000 }).valid, false);
  assert.equal(payMod.isAllowedPaymentImageFileMeta({ name: "evil.svg", type: "", size: 2000 }).valid, false);
  assert.equal(payMod.isAllowedPaymentImageFileMeta({ name: "anim.gif", type: "image/gif", size: 12000 }).valid, false);
  assert.equal(payMod.isAllowedPaymentImageFileMeta({ name: "huge.png", type: "image/png", size: 20 * 1024 * 1024 }).valid, false);

  // 2. Before QR upload: warning is visible, preview hidden, QR Verified & Enable Payments checkboxes disabled
  const htmlBefore = payMod.renderAdminPaymentDashboardHtml({
    payments: [],
    paymentConfig: payMod.DEFAULT_PAYMENT_CONFIG,
    t: tEn
  });
  assert.ok(htmlBefore.includes('id="adminUpiQrEmptyNote" class="payment-wait-note "'));
  assert.ok(htmlBefore.includes('id="adminUpiQrImgWrap" class="upi-qr-img-wrap hidden"'));
  assert.ok(htmlBefore.includes('id="adminUpiQrVerified" type="checkbox"  disabled'));
  assert.ok(htmlBefore.includes('id="adminUpiEnabled" type="checkbox"  disabled'));
  assert.ok(htmlBefore.includes('id="adminUpiQrErrorBox"'));

  // 3. During upload: warning hidden immediately, live preview displays candidate image, checkboxes stay disabled until saved
  const sampleQr = "data:image/jpeg;base64," + "A".repeat(160);
  const htmlUploading = payMod.renderAdminPaymentDashboardHtml({
    payments: [],
    paymentConfig: payMod.DEFAULT_PAYMENT_CONFIG,
    qrUploadState: { status: "uploading", previewDataUrl: sampleQr, fileName: "phonepe_qr.png", error: "", approxKb: 24 },
    t: tEn
  });
  assert.ok(htmlUploading.includes('id="adminUpiQrEmptyNote" class="payment-wait-note hidden"'));
  assert.ok(htmlUploading.includes(`src="${sampleQr}"`));
  assert.ok(htmlUploading.includes("is-uploading"));
  assert.ok(htmlUploading.includes('id="adminUpiQrVerified" type="checkbox"  disabled'));

  // 4. After upload/save success: warning stays hidden, saved QR renders in preview, saved note visible, QR Verified unlocked, Enable Payments still locked until verified
  const savedUnverifiedCfg = {
    ...payMod.DEFAULT_PAYMENT_CONFIG,
    qrImageDataUrl: sampleQr,
    qrVerified: false,
    enabled: false
  };
  const htmlSaved = payMod.renderAdminPaymentDashboardHtml({
    payments: [],
    paymentConfig: savedUnverifiedCfg,
    qrUploadState: { status: "saved", previewDataUrl: "", fileName: "phonepe_qr.png", error: "", approxKb: 24 },
    t: tEn
  });
  assert.ok(htmlSaved.includes('data-has-saved-qr="true"'));
  assert.ok(htmlSaved.includes('id="adminUpiQrEmptyNote" class="payment-wait-note hidden"'));
  assert.ok(htmlSaved.includes('id="adminUpiQrSavedNote" class="admin-qr-saved-note "'));
  assert.ok(htmlSaved.includes(`src="${sampleQr}"`));
  assert.ok(htmlSaved.includes("(~24 KB)"));
  assert.equal(htmlSaved.includes('id="adminUpiQrVerified" type="checkbox"  disabled'), false);
  assert.ok(htmlSaved.includes('id="adminUpiEnabled" type="checkbox"  disabled'));

  // 5. After QR Verified is saved: Enable Payments checkbox is unlocked
  const verifiedCfg = { ...savedUnverifiedCfg, qrVerified: true, enabled: false };
  const htmlVerified = payMod.renderAdminPaymentDashboardHtml({
    payments: [],
    paymentConfig: verifiedCfg,
    t: tEn
  });
  assert.equal(htmlVerified.includes('id="adminUpiEnabled" type="checkbox"  disabled'), false);

  // 6. On upload error: inline error box visibly renders clear error message
  const htmlError = payMod.renderAdminPaymentDashboardHtml({
    payments: [],
    paymentConfig: payMod.DEFAULT_PAYMENT_CONFIG,
    qrUploadState: { status: "error", previewDataUrl: "", fileName: "", error: "Unsupported file format." },
    t: tEn
  });
  assert.ok(htmlError.includes('id="adminUpiQrErrorBox" class="payment-utr-error "'));
  assert.ok(htmlError.includes("Unsupported file format."));

  // 7. Verify app.js & firebase.js auto-upload/save, immediate state sync, adaptive compression, and bilingual keys
  assert.ok(appJs.includes("isAllowedPaymentImageFileMeta"));
  assert.ok(appJs.includes("state.adminQrUploadState"));
  assert.ok(appJs.includes("fetchPaymentSettings({ throwOnError: true })"));
  assert.ok(appJs.includes("const savedConfig = await adminSavePaymentSettings("));
  assert.ok(appJs.includes("state.paymentConfig = { ...DEFAULT_PAYMENT_CONFIG, ...savedConfig }"));
  assert.ok(firebaseJs.includes("throwOnError = false"));
  assert.ok(i18nMod.TRANSLATIONS.en.adminPayQrUploadingBadge);
  assert.ok(i18nMod.TRANSLATIONS.hi.adminPayQrUploadingBadge);
  assert.ok(i18nMod.TRANSLATIONS.en.adminPayQrUploadSuccessToast);
  assert.ok(i18nMod.TRANSLATIONS.hi.adminPayQrUploadSuccessToast);
  assert.ok(css.includes(".admin-qr-live-badge.is-uploading"));
  assert.ok(css.includes(".admin-qr-saved-note"));
});

test("UPI QR Permission Hardening uses O(1) prefix-slice Firestore rule, verifies signed Admin JWT claims, stays Spark-free without Storage billing, and forbids open rules", async () => {
  const rulesPath = path.resolve(webDir, "..", "firestore.rules");
  const rules = fs.readFileSync(rulesPath, "utf8");
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");

  // 1. O(1) 32-byte case-insensitive prefix-slice validation prevents production RE2 regex limit errors on large base64 QR images
  assert.ok(rules.includes("function isValidPaymentImageDataUrl(val)"));
  assert.ok(rules.includes("val[0:32].lower().matches('^data:image/(jpeg|jpg|png|webp);base64,.*')"));
  assert.equal(rules.includes("data.qrImageDataUrl.matches('^data:image/"), false);
  assert.equal(rules.includes("data.screenshotDataUrl.matches('^data:image/"), false);

  // 2. Zero open wildcard permissions anywhere in firestore.rules
  assert.equal(/allow\s+read\s*,\s*write\s*:\s*if\s+true/i.test(rules), false);
  assert.equal(/allow\s+write\s*:\s*if\s+true/i.test(rules), false);
  assert.ok(rules.includes("match /{document=**}"));
  assert.ok(rules.includes("allow read, write: if false;"));
  assert.ok(rules.includes("allow create, update: if isAdmin() && isValidPaymentSettingsConfig(incoming(), configId);"));

  // 3. adminSavePaymentSettings verifies signed Admin JWT claims, gives clear permission error, and stays on Spark-free Firestore (no Storage upload)
  const fnStart = firebaseJs.indexOf("export async function adminSavePaymentSettings");
  const fnEnd = firebaseJs.indexOf("export async function fetchMyBookingPayments");
  assert.ok(fnStart > 0 && fnEnd > fnStart);
  const saveFnBody = firebaseJs.slice(fnStart, fnEnd);
  assert.ok(saveFnBody.includes("verifyAuthorizedAdminToken(adminUser)"));
  assert.ok(firebaseJs.includes("adminUser.getIdTokenResult(true)"));
  assert.ok(firebaseJs.includes("validateAdminTokenClaims(tokenResult?.claims, adminUser.uid)"));
  assert.ok(saveFnBody.includes("permission-denied"));
  assert.ok(saveFnBody.includes("paymentConfig/paymentSettings"));
  assert.equal(saveFnBody.includes("getStorage"), false, "QR upload must remain on Spark-free Firestore, not paid Storage");
});

test("Admin JWT Token Verification & Payment Bounds strictly require verified chanderstudio0@gmail.com claims and block anonymous/spoofed tokens or out-of-range payloads", async () => {
  const guardMod = await import(pathToFileURL(path.join(webDir, "js/admin-guard.js")).href);
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");

  // 1. Anonymous user with matching email is rejected by isAuthorizedAdminUser
  assert.equal(
    guardMod.isAuthorizedAdminUser({
      uid: "anon_1",
      email: "chanderstudio0@gmail.com",
      emailVerified: true,
      isAnonymous: true
    }),
    false
  );

  // 2. Signed Firebase Auth JWT token claim validation
  assert.equal(
    guardMod.validateAdminTokenClaims(
      {
        email: "chanderstudio0@gmail.com",
        email_verified: true,
        user_id: "admin_uid_001",
        firebase: { sign_in_provider: "google.com" }
      },
      "admin_uid_001"
    ),
    true
  );
  // Reject unverified email claim
  assert.equal(
    guardMod.validateAdminTokenClaims(
      {
        email: "chanderstudio0@gmail.com",
        email_verified: false,
        user_id: "admin_uid_001",
        firebase: { sign_in_provider: "password" }
      },
      "admin_uid_001"
    ),
    false
  );
  // Reject wrong email claim
  assert.equal(
    guardMod.validateAdminTokenClaims(
      {
        email: "customer@gmail.com",
        email_verified: true,
        user_id: "cust_uid_001",
        firebase: { sign_in_provider: "google.com" }
      },
      "cust_uid_001"
    ),
    false
  );
  // Reject anonymous provider claim
  assert.equal(
    guardMod.validateAdminTokenClaims(
      {
        email: "chanderstudio0@gmail.com",
        email_verified: true,
        user_id: "admin_uid_001",
        firebase: { sign_in_provider: "anonymous" }
      },
      "admin_uid_001"
    ),
    false
  );
  // Reject UID mismatch between signed token and currentUser
  assert.equal(
    guardMod.validateAdminTokenClaims(
      {
        email: "chanderstudio0@gmail.com",
        email_verified: true,
        user_id: "other_uid_999",
        firebase: { sign_in_provider: "google.com" }
      },
      "admin_uid_001"
    ),
    false
  );
  // Reject null/missing claims
  assert.equal(guardMod.validateAdminTokenClaims(null, "admin_uid_001"), false);

  // 3. Payment payload bounds align with firestore.rules (payeeName <= 120, amounts <= 10000000, official UPI preserved)
  const overPayee = payMod.validateAdminPaymentConfigPayload({
    enabled: false,
    upiId: "9812890081@ybl",
    payeeName: "A".repeat(121),
    qrImageDataUrl: "",
    qrVerified: false
  });
  assert.equal(overPayee.valid, false);

  const overFixedAmount = payMod.validateAdminPaymentConfigPayload({
    enabled: false,
    upiId: "9812890081@ybl",
    payeeName: "STAR ARTIST STUDIO",
    qrImageDataUrl: "",
    qrVerified: false,
    modelAdvanceMode: "fixed",
    modelAdvanceValue: 10000001
  });
  assert.equal(overFixedAmount.valid, false);

  const validQr = "data:image/jpeg;base64," + "A".repeat(160);
  const validSave = payMod.validateAdminPaymentConfigPayload({
    enabled: true,
    upiId: "9812890081@ybl",
    payeeName: "STAR ARTIST STUDIO",
    qrImageDataUrl: validQr,
    qrVerified: true,
    modelAdvanceMode: "percentage",
    modelAdvanceValue: 30,
    weddingChargeMode: "percentage",
    weddingChargeValue: 25
  });
  assert.equal(validSave.valid, true);
  assert.equal(validSave.clean.upiId, "9812890081@ybl");

  // 4. checkIsAdmin verifies signed token claims in firebase.js
  const checkAdminStart = firebaseJs.indexOf("export async function checkIsAdmin");
  const checkAdminEnd = firebaseJs.indexOf("async function ensureUserDocument");
  assert.ok(checkAdminStart > 0 && checkAdminEnd > checkAdminStart);
  const checkAdminBody = firebaseJs.slice(checkAdminStart, checkAdminEnd);
  assert.ok(checkAdminBody.includes("getIdTokenResult"));
  assert.ok(checkAdminBody.includes("validateAdminTokenClaims"));
});

test("Client-side QR decoder utility strictly verifies uploaded QR images resolve to official UPI ID 9812890081@ybl before Admin save", async () => {
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");

  // 1. Official CDN URL uses esm.sh (already in SW BYPASS_ORIGINS) and jsQR
  assert.ok(payMod.QR_DECODER_CDN_URL.startsWith("https://esm.sh/jsqr@"));
  assert.ok(swJs.includes('"esm.sh"'));

  // 2. UPI QR payload parsing accepts standard official PhonePe URI and rejects non-UPI / malformed payloads
  const officialPayload =
    "upi://pay?pa=9812890081@ybl&pn=CHANDER%20PRAKASH&mc=0000&mode=02&purpose=00";
  const parsedOfficial = payMod.parseUpiQrPayload(officialPayload);
  assert.equal(parsedOfficial.valid, true);
  assert.equal(parsedOfficial.upiId, "9812890081@ybl");
  assert.equal(parsedOfficial.payeeName, "CHANDER PRAKASH");

  assert.equal(payMod.parseUpiQrPayload("https://example.com/pay").valid, false);
  assert.equal(payMod.parseUpiQrPayload("javascript:alert(1)").valid, false);
  assert.equal(payMod.parseUpiQrPayload("upi://pay?pn=NoPayeeAddress").valid, false);
  assert.equal(payMod.parseUpiQrPayload("").valid, false);

  // 3. Decoded payload verification passes ONLY for exact official UPI ID 9812890081@ybl (case-insensitive)
  const okUpper = payMod.verifyDecodedUpiQrPayload("UPI://PAY?pa=9812890081@YBL&pn=CHANDER%20PRAKASH");
  assert.equal(okUpper.valid, true);
  assert.equal(okUpper.decodedUpiId, "9812890081@ybl");

  const mismatchIbl = payMod.verifyDecodedUpiQrPayload(
    "upi://pay?pa=9812890081@ibl&pn=CHANDER%20PRAKASH&mc=0000&mode=02&purpose=00"
  );
  assert.equal(mismatchIbl.valid, false);
  assert.equal(mismatchIbl.decodedUpiId, "9812890081@ibl");
  assert.equal(mismatchIbl.expectedUpiId, "9812890081@ybl");
  assert.match(mismatchIbl.error, /9812890081@ibl/);
  assert.match(mismatchIbl.error, /9812890081@ybl/);

  // 4. verifyQrCode(qrImageBlob) verification with browser jsQR decoder (via customDecoder & customLoader)
  assert.equal(typeof payMod.verifyQrCode, "function");
  const fakeImageData = { data: new Uint8ClampedArray(16 * 16 * 4), width: 16, height: 16 };
  const passImgCheck = await payMod.verifyQrCode(fakeImageData, {
    customLoader: async () => ({
      default: () => ({ data: officialPayload })
    })
  });
  assert.equal(passImgCheck.valid, true);
  assert.equal(passImgCheck.decodedUpiId, "9812890081@ybl");

  // Backward-compatible alias delegates to verifyQrCode
  const passAliasCheck = await payMod.verifyUploadedQrImageMatchesOfficialUpi(fakeImageData, {
    customDecoder: () => ({ data: officialPayload })
  });
  assert.equal(passAliasCheck.valid, true);
  assert.equal(passAliasCheck.decodedUpiId, "9812890081@ybl");

  const failMismatchCheck = await payMod.verifyQrCode(fakeImageData, {
    customDecoder: () => ({ data: "upi://pay?pa=attacker@ybl&pn=FAKE" })
  });
  assert.equal(failMismatchCheck.valid, false);
  assert.equal(failMismatchCheck.decodedUpiId, "attacker@ybl");

  const failUnreadableCheck = await payMod.verifyQrCode(fakeImageData, {
    customDecoder: () => null
  });
  assert.equal(failUnreadableCheck.valid, false);
  assert.match(failUnreadableCheck.error, /Could not detect a readable QR code/);

  // 5. Fail-closed on invalid/unsupported Blob/File/DataURL inputs or loader errors
  const okUpperParam = payMod.verifyDecodedUpiQrPayload("UPI://PAY?PA=9812890081@YBL&PN=CHANDER%20PRAKASH");
  assert.equal(okUpperParam.valid, true);
  assert.equal(okUpperParam.decodedUpiId, "9812890081@ybl");

  const failNull = await payMod.verifyQrCode(null);
  assert.equal(failNull.valid, false);

  const failEmptyBlob = await payMod.verifyQrCode(new Blob([], { type: "image/png" }));
  assert.equal(failEmptyBlob.valid, false);
  assert.match(failEmptyBlob.error, /empty/i);

  const failSvg = await payMod.verifyQrCode(new Blob(["<svg></svg>"], { type: "image/svg+xml" }));
  assert.equal(failSvg.valid, false);

  const failOversizedBlob = await payMod.verifyQrCode({
    size: 16 * 1024 * 1024,
    type: "image/png"
  });
  assert.equal(failOversizedBlob.valid, false);

  const failBadDataUrl = await payMod.verifyQrCode("data:image/svg+xml;base64,PHN2Zz4=");
  assert.equal(failBadDataUrl.valid, false);

  const failLoaderError = await payMod.verifyQrCode(fakeImageData, {
    customLoader: async () => {
      throw new Error("CDN offline");
    }
  });
  assert.equal(failLoaderError.valid, false);
  assert.match(failLoaderError.error, /CDN offline/);

  // 6. Both Admin save pathways in app.js (#adminUpiConfigForm & #adminUpiQrFile) enforce verifyQrCode before adminSavePaymentSettings
  const cfgSubmitStart = appJs.indexOf('const upiCfgForm = e.target.closest("#adminUpiConfigForm")');
  const cfgSubmitEnd = appJs.indexOf("const setPriceForm = e.target.closest(");
  assert.ok(cfgSubmitStart > 0 && cfgSubmitEnd > cfgSubmitStart);
  const cfgSubmitBody = appJs.slice(cfgSubmitStart, cfgSubmitEnd);
  assert.ok(cfgSubmitBody.includes("verifyQrCode(qrFile"));
  assert.ok(cfgSubmitBody.includes("verifyQrCode(qrImageDataUrl"));
  assert.ok(
    cfgSubmitBody.indexOf("verifyQrCode(qrFile") <
      cfgSubmitBody.indexOf("adminSavePaymentSettings("),
    "Form submit must verify decoded QR UPI ID via verifyQrCode before calling adminSavePaymentSettings"
  );
  assert.ok(
    cfgSubmitBody.indexOf("verifyQrCode(qrImageDataUrl") <
      cfgSubmitBody.indexOf("adminSavePaymentSettings("),
    "Form submit must verify compressed/saved QR via verifyQrCode before calling adminSavePaymentSettings"
  );

  const qrChangeStart = appJs.indexOf('const qrInput = e.target.closest("#adminUpiQrFile")');
  const qrChangeEnd = appJs.indexOf("function compressPaymentImageFile");
  assert.ok(qrChangeStart > 0 && qrChangeEnd > qrChangeStart);
  const qrChangeBody = appJs.slice(qrChangeStart, qrChangeEnd);
  assert.ok(qrChangeBody.includes("verifyQrCode(pickedFile"));
  assert.ok(qrChangeBody.includes("verifyQrCode(compressedDataUrl"));
  assert.ok(
    qrChangeBody.indexOf("verifyQrCode(pickedFile") <
      qrChangeBody.indexOf("adminSavePaymentSettings("),
    "QR file upload auto-save must verify decoded QR UPI ID via verifyQrCode before calling adminSavePaymentSettings"
  );
  assert.ok(
    qrChangeBody.indexOf("verifyQrCode(compressedDataUrl") <
      qrChangeBody.indexOf("adminSavePaymentSettings("),
    "Compressed QR Data URL must also decode to 9812890081@ybl via verifyQrCode before calling adminSavePaymentSettings"
  );

  // 7. Defense-in-depth inside firebase.js adminSavePaymentSettings itself before fsMod.setDoc
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const saveFnStart = firebaseJs.indexOf("export async function adminSavePaymentSettings");
  const saveFnEnd = firebaseJs.indexOf("export async function fetchMyBookingPayments");
  assert.ok(saveFnStart > 0 && saveFnEnd > saveFnStart);
  const saveFnBody = firebaseJs.slice(saveFnStart, saveFnEnd);
  assert.ok(saveFnBody.includes("verifyQrCode(check.clean.qrImageDataUrl"));
  assert.ok(
    saveFnBody.indexOf("verifyQrCode(") <
      saveFnBody.indexOf("fsMod.setDoc("),
    "adminSavePaymentSettings must verify decoded QR UPI ID via verifyQrCode before writing to Firestore"
  );
});

test("Atomic paymentTransactions duplicate UTR check uses Firestore transaction and displays specific Duplicate UTR alert in UI", async () => {
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const rules = fs.readFileSync(path.resolve(webDir, "..", "firestore.rules"), "utf8");

  assert.equal(payMod.PAYMENT_TRANSACTIONS_COLLECTION, "paymentTransactions");

  // 1. Simulated atomic Firestore store verifying reads-before-writes and atomic duplicate blocking
  const store = new Map();
  const opLog = [];
  const fakeDb = { name: "local-test-db" };
  const fakeFsMod = {
    doc(_db, col, id) {
      return { path: `${col}/${id}`, col, id };
    },
    serverTimestamp() {
      return "SERVER_TS";
    },
    async runTransaction(_db, updateFn) {
      const stagedWrites = [];
      let sawWrite = false;
      const tx = {
        async get(ref) {
          assert.equal(sawWrite, false, "Firestore transactions must execute all reads before writes");
          opLog.push(`get:${ref.path}`);
          const data = store.get(ref.path);
          return {
            exists: () => Boolean(data),
            data: () => data
          };
        },
        set(ref, value) {
          sawWrite = true;
          opLog.push(`set:${ref.path}`);
          stagedWrites.push({ path: ref.path, value });
        }
      };
      await updateFn(tx);
      for (const w of stagedWrites) {
        store.set(w.path, w.value);
      }
    }
  };

  // First unique UTR succeeds and writes to paymentTransactions/{canonicalKey}
  const firstRes = await payMod.checkAndClaimPaymentTransactionUtr({
    db: fakeDb,
    fsMod: fakeFsMod,
    utrNumber: "UTR 4123-4567-8901",
    paymentId: "pay_tx_001",
    customerUid: "cust_alice_1"
  });
  assert.equal(firstRes.ok, true);
  assert.equal(firstRes.duplicate, false);
  assert.equal(firstRes.utrKey, "UTR412345678901");
  assert.equal(firstRes.collection, "paymentTransactions");
  assert.ok(store.has("paymentTransactions/UTR412345678901"));
  assert.equal(store.get("paymentTransactions/UTR412345678901").customerUid, "cust_alice_1");

  // Second submission with same normalized UTR (different case/separators) is atomically flagged as duplicate
  const dupRes = await payMod.checkAndClaimPaymentTransactionUtr({
    db: fakeDb,
    fsMod: fakeFsMod,
    utrNumber: "utr_4123 4567/8901",
    paymentId: "pay_tx_002",
    customerUid: "cust_bob_2"
  });
  assert.equal(dupRes.ok, false);
  assert.equal(dupRes.duplicate, true);
  assert.equal(dupRes.error, payMod.DUPLICATE_UTR_ERROR_MESSAGE);
  // Original owner record remains intact
  assert.equal(store.get("paymentTransactions/UTR412345678901").customerUid, "cust_alice_1");

  // throwOnDuplicate: true throws typed duplicate error recognized by isDuplicateUtrError()
  await assert.rejects(
    async () => {
      await payMod.checkAndClaimPaymentTransactionUtr({
        db: fakeDb,
        fsMod: fakeFsMod,
        utrNumber: "UTR412345678901",
        paymentId: "pay_tx_003",
        customerUid: "cust_bob_2",
        throwOnDuplicate: true
      });
    },
    (err) => payMod.isDuplicateUtrError(err) && err.code === "payment/duplicate-utr"
  );

  // Concurrent Firestore contention (permission-denied / already-exists / aborted) maps to duplicate UTR
  const contendingFsMod = {
    doc: fakeFsMod.doc,
    serverTimestamp: fakeFsMod.serverTimestamp,
    async runTransaction() {
      const err = new Error("Aborted due to concurrent transaction");
      err.code = "aborted";
      throw err;
    }
  };
  const raceRes = await payMod.checkAndClaimPaymentTransactionUtr({
    db: fakeDb,
    fsMod: contendingFsMod,
    utrNumber: "UTR999988887777",
    paymentId: "pay_tx_004",
    customerUid: "cust_bob_2"
  });
  assert.equal(raceRes.ok, false);
  assert.equal(raceRes.duplicate, true);

  // Sensitive banking strings rejected before transaction runs
  await assert.rejects(async () => {
    await payMod.checkAndClaimPaymentTransactionUtr({
      db: fakeDb,
      fsMod: fakeFsMod,
      utrNumber: "UPI PIN 1234",
      paymentId: "pay_tx_005",
      customerUid: "cust_alice_1"
    });
  });

  // 2. Specific Duplicate UTR UI alert escapes HTML safely and renders dedicated alert markup
  const alertHtml = payMod.renderDuplicateUtrAlertHtml({
    utrNumber: "UTR412345678901<script>",
    message: payMod.DUPLICATE_UTR_ERROR_MESSAGE,
    title: i18nMod.TRANSLATIONS.en.payDupUtrAlertTitle,
    hint: i18nMod.TRANSLATIONS.en.payDupUtrAlertHint
  });
  assert.ok(alertHtml.includes('data-duplicate-utr-alert="true"'));
  assert.ok(alertHtml.includes("Duplicate UTR Detected"));
  assert.ok(alertHtml.includes("UTR412345678901&lt;script&gt;"));
  assert.equal(alertHtml.includes("<script>"), false);

  // 3. Customer portal, app.js, firebase.js, i18n, CSS, and strict firestore.rules are wired together
  const customerHtml = payMod.renderCustomerPaymentsPortalHtml({
    currentUserUid: "cust_alice_1",
    paymentConfig: {
      ...payMod.DEFAULT_PAYMENT_CONFIG,
      enabled: true,
      qrVerified: true,
      qrImageDataUrl: "data:image/jpeg;base64," + "A".repeat(160)
    },
    payments: [
      {
        id: "pay_tx_001",
        customerUid: "cust_alice_1",
        paymentCategory: "wedding_booking",
        eventType: "Wedding",
        shootDate: "2026-12-20",
        totalPrice: 50000,
        requiredAdvance: 12500,
        paidAmount: 0,
        remainingBalance: 50000,
        priceSetByAdmin: true,
        paymentStatus: "Payment Pending",
        bookingStatus: "Payment Pending"
      }
    ],
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k
  });
  assert.ok(customerHtml.includes("data-duplicate-utr-alert-box"));
  assert.ok(appJs.includes("renderDuplicateUtrAlertHtml"));
  assert.ok(appJs.includes("isDuplicateUtrError"));
  assert.ok(appJs.includes("[data-duplicate-utr-alert-box]"));
  assert.ok(firebaseJs.includes("checkAndClaimPaymentTransactionUtr"));
  assert.ok(i18nMod.TRANSLATIONS.en.payDupUtrAlertTitle);
  assert.ok(i18nMod.TRANSLATIONS.hi.payDupUtrAlertTitle);
  assert.ok(css.includes(".payment-utr-duplicate-alert"));
  assert.ok(css.includes(".is-duplicate-utr-input"));
  assert.ok(rules.includes("match /paymentTransactions/{utrKey}"));
  assert.ok(rules.includes("function isValidPaymentTransaction"));
  assert.equal(/allow\s+write\s*:\s*if\s+true/i.test(rules), false);
});

test("Admin Console Payment Trends section uses Recharts to visualize daily total collection and successful vs. rejected transaction counts", async () => {
  const trendsMod = await import(pathToFileURL(path.join(webDir, "js/admin-payment-trends.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  // 1. Canonical outcome classification
  assert.equal(trendsMod.classifyPaymentOutcome({ paymentStatus: "Payment Verified" }), "successful");
  assert.equal(trendsMod.classifyPaymentOutcome({ paymentStatus: "Partially Paid" }), "successful");
  assert.equal(trendsMod.classifyPaymentOutcome({ paymentStatus: "Fully Paid" }), "successful");
  assert.equal(trendsMod.classifyPaymentOutcome({ paymentStatus: "Payment Rejected" }), "rejected");
  assert.equal(trendsMod.classifyPaymentOutcome({ paymentStatus: "Payment Pending" }), "other");
  assert.equal(trendsMod.classifyPaymentOutcome({ paymentStatus: "Submitted for Verification" }), "other");

  // 2. Daily series aggregation across Firestore Timestamps, ISO dates, and history fallback
  const anchor = new Date("2026-11-27T12:00:00Z");
  const samplePayments = [
    {
      id: "pay_1",
      paymentStatus: "Payment Verified",
      paidAmount: 15000,
      verifiedAt: { seconds: Math.floor(new Date("2026-11-27T08:00:00Z").getTime() / 1000) }
    },
    {
      id: "pay_2",
      paymentStatus: "Fully Paid",
      paidAmount: 25000,
      verifiedAt: "2026-11-27T10:30:00Z"
    },
    {
      id: "pay_3",
      paymentStatus: "Payment Rejected",
      paidAmount: 0,
      updatedAt: "2026-11-27T09:15:00Z"
    },
    {
      id: "pay_4",
      paymentStatus: "Partially Paid",
      paidAmount: 8000,
      history: [{ action: "Payment Verified by Admin", status: "Partially Paid", at: "2026-11-25T14:00:00Z" }]
    },
    {
      id: "pay_5",
      paymentStatus: "Payment Rejected",
      paidAmount: 0,
      updatedAt: "2026-11-25T15:00:00Z"
    },
    {
      id: "pay_6",
      paymentStatus: "Submitted for Verification",
      paidAmount: 0,
      submittedAt: "2026-11-27T11:00:00Z"
    },
    {
      id: "pay_old",
      paymentStatus: "Fully Paid",
      paidAmount: 50000,
      verifiedAt: "2026-09-01T10:00:00Z"
    }
  ];

  const series7 = trendsMod.buildPaymentTrendsSeries(samplePayments, { days: 7, now: anchor, utc: true });
  assert.equal(series7.length, 7);
  const nov27 = series7.find((d) => d.dateKey === "2026-11-27");
  const nov25 = series7.find((d) => d.dateKey === "2026-11-25");
  assert.ok(nov27 && nov25);
  assert.equal(nov27.totalCollection, 40000);
  assert.equal(nov27.successfulCount, 2);
  assert.equal(nov27.rejectedCount, 1);
  assert.equal(nov25.totalCollection, 8000);
  assert.equal(nov25.successfulCount, 1);
  assert.equal(nov25.rejectedCount, 1);

  // 3. KPI summary accuracy
  const summary = trendsMod.summarizePaymentTrends(series7, samplePayments);
  assert.equal(summary.totalCollection, 48000);
  assert.equal(summary.successfulCount, 3);
  assert.equal(summary.rejectedCount, 2);
  assert.equal(summary.successRate, 60);
  assert.equal(summary.peakDay.dateKey, "2026-11-27");
  assert.equal(summary.peakDay.totalCollection, 40000);
  assert.equal(summary.allTimeCollection, 98000);

  // 4. Recharts runtime mounting renders AreaChart (totalCollection) and BarChart (successfulCount vs rejectedCount)
  let renderedTree = null;
  let unmounted = false;
  const fakeHost = { innerHTML: "" };
  const fakeMetrics = { innerHTML: "" };
  const fakeStatus = { textContent: "" };
  const fakeReact = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children })
  };
  const fakeRecharts = {
    ResponsiveContainer: "ResponsiveContainer",
    AreaChart: "AreaChart",
    Area: "Area",
    BarChart: "BarChart",
    Bar: "Bar",
    CartesianGrid: "CartesianGrid",
    XAxis: "XAxis",
    YAxis: "YAxis",
    Tooltip: "Tooltip",
    Legend: "Legend"
  };

  const mountRes = await trendsMod.mountPaymentTrendsChart(fakeHost, {
    payments: samplePayments,
    metricsEl: fakeMetrics,
    statusEl: fakeStatus,
    days: 7,
    now: anchor,
    theme: "dark",
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k,
    loaders: {
      react: async () => fakeReact,
      reactDomClient: async () => ({
        createRoot: () => ({
          render: (el) => {
            renderedTree = el;
          },
          unmount: () => {
            unmounted = true;
          }
        })
      }),
      recharts: async () => fakeRecharts
    }
  });
  assert.equal(mountRes.engine, "recharts");
  assert.ok(renderedTree);
  const serialized = JSON.stringify(renderedTree);
  assert.ok(serialized.includes('"type":"AreaChart"'));
  assert.ok(serialized.includes('"dataKey":"totalCollection"'));
  assert.ok(serialized.includes('"type":"BarChart"'));
  assert.ok(serialized.includes('"dataKey":"successfulCount"'));
  assert.ok(serialized.includes('"dataKey":"rejectedCount"'));
  assert.ok(fakeMetrics.innerHTML.includes("48,000"));
  assert.ok(fakeMetrics.innerHTML.includes("60%"));

  trendsMod.unmountPaymentTrendsChart(fakeHost);
  assert.equal(unmounted, true);

  // 5. Offline SVG fallback renders both Daily Collection and Successful vs. Rejected charts
  const offlineHost = { innerHTML: "" };
  const fallbackRes = await trendsMod.mountPaymentTrendsChart(offlineHost, {
    payments: samplePayments,
    days: 7,
    now: anchor,
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k,
    loaders: {
      react: async () => {
        throw new Error("Offline");
      },
      reactDomClient: async () => {
        throw new Error("Offline");
      },
      recharts: async () => {
        throw new Error("Offline");
      }
    }
  });
  assert.equal(fallbackRes.engine, "svg-fallback");
  assert.ok(offlineHost.innerHTML.includes("payment-trends-fallback-svg"));
  assert.ok(offlineHost.innerHTML.includes('data-payment-trend-chart="collection"'));
  assert.ok(offlineHost.innerHTML.includes('data-payment-trend-chart="outcomes"'));

  // 6. Admin Console HTML gating, app.js lifecycle guards, SW precache, i18n, and CSS
  for (const token of [
    'id="adminPaymentTrendsCard"',
    'id="adminPaymentTrendsHeading"',
    'id="adminPaymentTrendsMetrics"',
    'id="adminPaymentTrendsChartMount"',
    'data-payment-trends-days="7"',
    'data-payment-trends-days="14"',
    'data-payment-trends-days="30"'
  ]) {
    assert.ok(html.includes(token), `index.html missing Payment Trends token: ${token}`);
  }
  assert.ok(
    html.indexOf('id="adminConsoleContent"') < html.indexOf('id="adminPaymentTrendsCard"'),
    "Payment Trends card must live strictly inside the gated #adminConsoleContent container"
  );
  assert.ok(appJs.includes("renderAdminPaymentTrendsChart"));
  assert.ok(appJs.includes("unmountPaymentTrendsChart"));
  assert.ok(swJs.includes("/js/admin-payment-trends.js"));
  assert.ok(i18nMod.TRANSLATIONS.en.adminPayTrendsTitle);
  assert.ok(i18nMod.TRANSLATIONS.hi.adminPayTrendsTitle);
  for (const selector of [
    ".payment-trends-card",
    ".payment-trends-kpis",
    ".payment-trends-charts-grid",
    ".payment-trends-chart-panel",
    ".payment-trends-fallback-svg"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing Payment Trends rule for ${selector}`);
  }
});

test("My Portal 'Scan QR to Pay' uses camera QR scanning to verify official UPI, extract amount, and pre-fill UPI payment details", async () => {
  const scannerMod = await import(pathToFileURL(path.join(webDir, "js/qr-pay-scanner.js")).href);
  const portalMod = await import(pathToFileURL(path.join(webDir, "js/customer-portal.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  // 1. Parse UPI QR payload with explicit amount (am), payee name (pn), note (tn), and ref (tr)
  const validWithAmt = scannerMod.parseUpiPaymentQrDetails(
    "upi://pay?pa=9812890081@ybl&pn=STAR%20ARTIST%20STUDIO&am=7500.50&cu=INR&tn=Wedding%20Advance&tr=SAS2026"
  );
  assert.equal(validWithAmt.valid, true);
  assert.equal(validWithAmt.upiId, "9812890081@ybl");
  assert.equal(validWithAmt.payeeName, "STAR ARTIST STUDIO");
  assert.equal(validWithAmt.amount, 7500.5);
  assert.equal(validWithAmt.hasExplicitAmount, true);
  assert.equal(validWithAmt.note, "Wedding Advance");
  assert.equal(validWithAmt.transactionRef, "SAS2026");
  assert.equal(validWithAmt.isOfficialStudioUpi, true);

  // Case-insensitive query keys & static QR (no am param)
  const staticQr = scannerMod.parseUpiPaymentQrDetails("UPI://PAY?PA=9812890081@YBL&PN=CHANDER%20PRAKASH");
  assert.equal(staticQr.valid, true);
  assert.equal(staticQr.amount, 0);
  assert.equal(staticQr.hasExplicitAmount, false);

  // Security rejections: spoofed UPI, non-UPI URL, negative/invalid amount, non-INR currency
  const spoofedQr = scannerMod.parseUpiPaymentQrDetails("upi://pay?pa=scammer@ybl&pn=Fake&am=5000&cu=INR");
  assert.equal(spoofedQr.valid, false);
  assert.match(spoofedQr.error, /9812890081@ybl/);

  assert.equal(scannerMod.parseUpiPaymentQrDetails("javascript:alert(1)").valid, false);
  assert.equal(scannerMod.parseUpiPaymentQrDetails("https://example.com/pay?am=500").valid, false);
  assert.equal(scannerMod.parseUpiPaymentQrDetails("upi://pay?pa=9812890081@ybl&am=-100").valid, false);
  assert.equal(scannerMod.parseUpiPaymentQrDetails("upi://pay?pa=9812890081@ybl&am=100&cu=USD").valid, false);

  // 2. Pre-fill builder auto-matches pending booking and constructs safe upi://pay deep link
  const customerPayments = [
    {
      id: "pay_wed_101",
      customerUid: "cust_1",
      paymentCategory: "wedding_booking",
      eventType: "Wedding Photography",
      shootDate: "2026-12-12",
      totalPrice: 30000,
      chargeMode: "percentage",
      chargeValue: 25,
      requiredAdvance: 7500,
      paidAmount: 0,
      remainingBalance: 30000,
      priceSetByAdmin: true,
      paymentStatus: "Payment Pending"
    }
  ];
  const prefill = scannerMod.buildPrefilledUpiPaymentDetails(
    scannerMod.parseUpiPaymentQrDetails("upi://pay?pa=9812890081@ybl&pn=STAR%20ARTIST%20STUDIO&am=7500&cu=INR"),
    { customerPayments }
  );
  assert.equal(prefill.upiId, "9812890081@ybl");
  assert.equal(prefill.amount, 7500);
  assert.equal(prefill.amountSource, "qr");
  assert.equal(prefill.matchedPaymentId, "pay_wed_101");
  assert.ok(prefill.upiDeepLink.startsWith("upi://pay?"));
  assert.ok(prefill.upiDeepLink.includes("pa=9812890081%40ybl"));
  assert.ok(prefill.upiDeepLink.includes("am=7500"));

  // Static QR falls back to active booking payable amount
  const staticPrefill = scannerMod.buildPrefilledUpiPaymentDetails(staticQr, { customerPayments });
  assert.equal(staticPrefill.amount, 7500);
  assert.equal(staticPrefill.amountSource, "booking");

  // 3. Camera QR scanner controller requests environment camera, scans frame, detects QR, and stops all tracks
  let trackStopped = false;
  let capturedConstraints = null;
  let detectedPayload = "";
  const fakeVideo = {
    srcObject: null,
    muted: false,
    videoWidth: 640,
    videoHeight: 480,
    setAttribute: () => {},
    play: async () => {},
    pause: () => {}
  };
  const controller = scannerMod.createCameraQrScannerController({
    videoEl: fakeVideo,
    scanIntervalMs: 60,
    getUserMedia: async (constraints) => {
      capturedConstraints = constraints;
      return {
        getTracks: () => [
          {
            stop: () => {
              trackStopped = true;
            }
          }
        ]
      };
    },
    barcodeDetector: {
      detect: async () => [{ rawValue: "upi://pay?pa=9812890081@ybl&am=4500&cu=INR" }]
    },
    onDetected: (val) => {
      detectedPayload = val;
    }
  });
  const started = await controller.start();
  assert.equal(started, true);
  assert.equal(capturedConstraints?.video?.facingMode?.ideal, "environment");
  await new Promise((resolve) => setTimeout(resolve, 220));
  assert.equal(detectedPayload, "upi://pay?pa=9812890081@ybl&am=4500&cu=INR");
  assert.equal(trackStopped, true, "Camera tracks must be stopped immediately after QR detection");
  assert.equal(controller.isRunning(), false);

  // 4. My Portal renders 'Scan QR to Pay' button and Pre-Filled UPI Payment Details card
  const portalHtml = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust_1", email: "client@example.com", displayName: "Aarav" },
    payments: customerPayments,
    scannedUpiPayment: prefill,
    activeTab: "my-payments",
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k
  });
  assert.ok(portalHtml.includes('id="portalScanQrToPayBtn"'));
  assert.ok(portalHtml.includes("Scan QR to Pay"));
  assert.ok(portalHtml.includes('id="portalScannedUpiCard"'));
  assert.ok(portalHtml.includes('value="9812890081@ybl"'));
  assert.ok(portalHtml.includes('value="7500"'));
  assert.ok(portalHtml.includes('id="portalScannedUpiPayLink"'));
  assert.ok(portalHtml.includes('data-jump-utr-payment-id="pay_wed_101"'));

  // 5. HTML modal, app.js hooks, SW precache, i18n, and CSS rules
  for (const token of [
    'id="portalQrScannerModal"',
    'id="portalQrScannerVideo"',
    'id="portalQrScannerCanvas"',
    'id="portalQrFallbackFile"',
    'id="closePortalQrScannerBtn"'
  ]) {
    assert.ok(html.includes(token), `index.html missing Scan QR modal token: ${token}`);
  }
  assert.ok(appJs.includes("openPortalQrScannerModal"));
  assert.ok(appJs.includes("closePortalQrScannerModal"));
  assert.ok(appJs.includes("applyScannedUpiPaymentDetails"));
  assert.ok(swJs.includes("/js/qr-pay-scanner.js"));
  assert.ok(i18nMod.TRANSLATIONS.en.portalScanQrToPayBtn);
  assert.ok(i18nMod.TRANSLATIONS.hi.portalScanQrToPayBtn);
  for (const selector of [
    ".portal-scan-qr-btn",
    ".portal-qr-viewfinder",
    ".portal-qr-reticle",
    ".portal-scanned-upi-card"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing Scan QR rule for ${selector}`);
  }
});

test("First-time Scan QR to Pay camera permission request UI gates camera access and explains single-purpose usage", async () => {
  const scannerMod = await import(pathToFileURL(path.join(webDir, "js/qr-pay-scanner.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  // 1. Storage helpers start unacknowledged and persist acknowledgment cleanly
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, String(v));
    }
  };
  assert.equal(scannerMod.hasAcknowledgedQrCameraPermission(mockStorage), false);
  assert.equal(scannerMod.markQrCameraPermissionAcknowledged(mockStorage), true);
  assert.equal(scannerMod.hasAcknowledgedQrCameraPermission(mockStorage), true);
  assert.equal(store.get(scannerMod.CAMERA_PERMISSION_ACK_STORAGE_KEY), "1");

  // Graceful fallback when storage throws (e.g., restricted private mode)
  const throwingStorage = {
    getItem: () => {
      throw new Error("QuotaExceededError");
    },
    setItem: () => {
      throw new Error("QuotaExceededError");
    }
  };
  assert.equal(scannerMod.hasAcknowledgedQrCameraPermission(throwingStorage), false);
  assert.equal(scannerMod.markQrCameraPermissionAcknowledged(throwingStorage), false);

  // 2. Descriptive permission UI renders clear single-purpose studio QR explanation & controls
  const noticeEn = scannerMod.renderCameraPermissionNoticeHtml({
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k
  });
  assert.ok(noticeEn.includes('data-qr-permission-notice="true"'));
  assert.ok(noticeEn.includes('id="portalQrPermissionHeading"'));
  assert.ok(noticeEn.includes("9812890081@ybl"));
  assert.ok(noticeEn.includes("STAR ARTIST STUDIO"));
  assert.ok(/no photos or video are ever recorded or uploaded/i.test(noticeEn));
  assert.ok(noticeEn.includes('id="portalQrConfirmCameraBtn"'));
  assert.ok(noticeEn.includes('data-confirm-qr-camera="true"'));
  assert.ok(noticeEn.includes('for="portalQrFallbackFile"'));
  assert.ok(noticeEn.includes('data-cancel-qr-camera="true"'));

  // Hindi rendering uses matching translations without raw keys
  const noticeHi = scannerMod.renderCameraPermissionNoticeHtml({
    t: (k) => i18nMod.TRANSLATIONS.hi[k] || k
  });
  assert.ok(noticeHi.includes("9812890081@ybl"));
  assert.ok(!noticeHi.includes("portalScanQrPermTitle"));
  assert.ok(!noticeHi.includes("portalScanQrPermAllowBtn"));

  // 3. index.html includes permission notice region, live scanner pane, and modal-level error alert
  for (const token of [
    'id="portalQrPermissionNotice"',
    'aria-labelledby="portalQrPermissionHeading"',
    'id="portalQrLiveScannerPane"',
    'id="portalQrScannerError"',
    'id="portalQrFallbackFile"'
  ]) {
    assert.ok(html.includes(token), `index.html missing camera permission UI token: ${token}`);
  }
  const livePaneCloseIdx = html.indexOf("</div>\n      <div id=\"portalQrScannerError\"");
  assert.ok(
    livePaneCloseIdx !== -1,
    "portalQrScannerError should sit outside portalQrLiveScannerPane so upload errors show during permission notice too"
  );

  // 4. app.js gates first-time openPortalQrScannerModal before calling startPortalQrLiveCamera()
  assert.ok(appJs.includes("hasAcknowledgedQrCameraPermission"));
  assert.ok(appJs.includes("markQrCameraPermissionAcknowledged"));
  assert.ok(appJs.includes("renderCameraPermissionNoticeHtml"));
  assert.ok(appJs.includes("startPortalQrLiveCamera"));
  assert.ok(appJs.includes("[data-confirm-qr-camera]"));
  assert.ok(appJs.includes("[data-cancel-qr-camera]"));

  const openFnStart = appJs.indexOf("function openPortalQrScannerModal");
  const openFnEnd = appJs.indexOf("function renderCustomerPortalView", openFnStart);
  assert.ok(openFnStart !== -1 && openFnEnd > openFnStart);
  const openFnBody = appJs.slice(openFnStart, openFnEnd);
  assert.ok(
    openFnBody.includes("!hasAcknowledgedQrCameraPermission()"),
    "openPortalQrScannerModal must check first-time camera rationale acknowledgment before starting camera"
  );
  assert.ok(
    openFnBody.includes("portalQrPermissionNotice") &&
      openFnBody.includes("return;") &&
      openFnBody.indexOf("return;") < openFnBody.indexOf("startPortalQrLiveCamera()"),
    "openPortalQrScannerModal must render permission notice and return without starting camera on first click"
  );

  // 5. i18n keys present in both EN and HI, and CSS styles present
  for (const key of [
    "portalScanQrPermTitle",
    "portalScanQrPermDesc",
    "portalScanQrPermPoint1",
    "portalScanQrPermPoint2",
    "portalScanQrPermPoint3",
    "portalScanQrPermAllowBtn",
    "portalScanQrPermCancelBtn"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN i18n key: ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI i18n key: ${key}`);
  }
  for (const selector of [
    ".portal-qr-permission-notice",
    ".portal-qr-permission-card",
    ".portal-qr-permission-points",
    ".portal-qr-perm-allow-btn"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing permission UI rule: ${selector}`);
  }
});

test("My Portal 'Payment History' section fetches past UPI payments from Firestore and renders scrollable list with UTR, amount, date, and verification status", async () => {
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const portalMod = await import(pathToFileURL(path.join(webDir, "js/customer-portal.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  // 1. Portal tab registration
  assert.ok(
    portalMod.CUSTOMER_PORTAL_TABS.includes("payment-history"),
    "CUSTOMER_PORTAL_TABS must include payment-history"
  );

  // 2. Normalization enforces strict UID isolation, strips admin secrets, sorts newest-first, and extracts UTR/amount/date/status
  const samplePayments = [
    {
      id: "pay_old_verified",
      customerUid: "cust_hist_1",
      paymentCategory: "model_booking",
      modelName: "Ananya Verma",
      serviceType: "Portfolio Shoot",
      shootDate: "2026-10-12",
      totalPrice: 12000,
      requiredAdvance: 4000,
      paidAmount: 4000,
      verifiedAmount: 4000,
      utrNumber: "UTR445566778899",
      paymentStatus: "Payment Verified",
      submittedAt: "2026-10-05T11:30:00Z",
      verifiedAt: "2026-10-05T12:00:00Z",
      adminNotes: "TOP_SECRET_ADMIN_BANK_NOTE",
      verifiedByAdminEmail: "chanderstudio0@gmail.com"
    },
    {
      id: "pay_new_pending",
      customerUid: "cust_hist_1",
      paymentCategory: "wedding_booking",
      eventType: "Royal Wedding Film",
      shootDate: "2026-12-20",
      totalPrice: 85000,
      requiredAdvance: 25000,
      paidAmount: 0,
      transactionAmount: 25000,
      utrNumber: "UTR998877665544",
      paymentStatus: "Submitted for Verification",
      submittedAt: "2026-11-26T16:45:00Z"
    },
    {
      id: "pay_mid_rejected",
      customerUid: "cust_hist_1",
      paymentCategory: "wedding_booking",
      eventType: "Pre-Wedding Shoot",
      shootDate: "2026-11-15",
      totalPrice: 20000,
      requiredAdvance: 5000,
      paidAmount: 0,
      utrNumber: "UTR112233445566",
      paymentStatus: "Payment Rejected",
      rejectionReason: "UTR mismatch with bank statement",
      submittedAt: "2026-11-01T09:15:00Z"
    },
    {
      id: "pay_other_user_leak",
      customerUid: "cust_other_999",
      paymentCategory: "wedding_booking",
      eventType: "OTHER_CUSTOMER_PRIVATE_WEDDING",
      utrNumber: "UTR_OTHER_USER_SECRET",
      paidAmount: 99999,
      paymentStatus: "Fully Paid",
      submittedAt: "2026-11-27T10:00:00Z"
    }
  ];

  const normalized = payMod.normalizeUpiPaymentHistoryItems(samplePayments, "cust_hist_1");
  assert.equal(normalized.length, 3, "Must exclude payments belonging to other UIDs");
  assert.equal(normalized[0].id, "pay_new_pending", "Newest transaction must appear first");
  assert.equal(normalized[1].id, "pay_mid_rejected");
  assert.equal(normalized[2].id, "pay_old_verified");
  assert.equal(normalized[0].utrNumber, "UTR998877665544");
  assert.equal(normalized[0].amount, 25000);
  assert.equal(normalized[0].verificationBucket, "pending");
  assert.equal(normalized[1].verificationBucket, "rejected");
  assert.equal(normalized[2].verificationBucket, "verified");
  assert.equal(normalized[2].amount, 4000);

  // 3. Status filtering works cleanly
  assert.equal(payMod.filterPaymentHistoryByStatus(normalized, "all").length, 3);
  assert.equal(payMod.filterPaymentHistoryByStatus(normalized, "verified").length, 1);
  assert.equal(payMod.filterPaymentHistoryByStatus(normalized, "pending").length, 1);
  assert.equal(payMod.filterPaymentHistoryByStatus(normalized, "rejected").length, 1);

  // 4. My Portal renders Payment History tab & scrollable list with UTR, amount, date, and verification status
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const portalHtml = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust_hist_1", email: "client@example.com", displayName: "Aarav" },
    payments: samplePayments,
    activeTab: "payment-history",
    t: tEn
  });

  assert.ok(portalHtml.includes('data-portal-tab="payment-history"'));
  assert.ok(portalHtml.includes('data-portal-panel="payment-history"'));
  assert.ok(portalHtml.includes('id="portalPaymentHistoryList"'));
  assert.ok(portalHtml.includes('class="portal-payment-history-scroll"'));
  assert.ok(portalHtml.includes('role="list"'));
  assert.ok(portalHtml.includes('data-payment-history-utr="UTR998877665544"'));
  assert.ok(portalHtml.includes('data-payment-history-utr="UTR445566778899"'));
  assert.ok(portalHtml.includes('data-payment-history-amount="25000"'));
  assert.ok(portalHtml.includes('data-payment-history-amount="4000"'));
  assert.ok(portalHtml.includes('data-payment-history-date='));
  assert.ok(portalHtml.includes('data-payment-history-status="Payment Verified"'));
  assert.ok(portalHtml.includes('data-payment-history-status="Submitted for Verification"'));
  assert.ok(portalHtml.includes('data-payment-history-status="Payment Rejected"'));
  assert.ok(portalHtml.includes("UTR mismatch with bank statement"));
  assert.ok(portalHtml.includes('data-refresh-payment-history="true"'));
  assert.ok(portalHtml.includes('data-copy-history-utr="UTR998877665544"'));

  // Zero cross-customer or admin-secret leaks
  assert.equal(portalHtml.includes("UTR_OTHER_USER_SECRET"), false);
  assert.equal(portalHtml.includes("OTHER_CUSTOMER_PRIVATE_WEDDING"), false);
  assert.equal(portalHtml.includes("TOP_SECRET_ADMIN_BANK_NOTE"), false);

  // Loading & error states render properly
  const loadingHtml = payMod.renderCustomerPaymentHistoryHtml({
    payments: [],
    currentUserUid: "cust_hist_1",
    isLoading: true,
    errorMessage: "Temporary network issue",
    t: tEn
  });
  assert.ok(loadingHtml.includes("payment-history-loading-bar"));
  assert.ok(loadingHtml.includes("Temporary network issue"));

  // 5. Real Firestore fetch implementation in firebase.js & wiring in app.js
  assert.ok(firebaseJs.includes("export async function fetchMyUpiPaymentHistory("));
  assert.ok(firebaseJs.includes('fsMod.collection(db, "bookingPayments")'));
  assert.ok(firebaseJs.includes('fsMod.where("customerUid", "==", targetUid)'));
  assert.ok(firebaseJs.includes('fsMod.doc(db, "paymentTransactions", canonicalUtr)'));
  assert.ok(appJs.includes("fetchMyUpiPaymentHistory"));
  assert.ok(appJs.includes("loadCustomerPaymentHistory"));
  assert.ok(appJs.includes("[data-payment-history-filter]"));
  assert.ok(appJs.includes("[data-refresh-payment-history]"));
  assert.ok(appJs.includes("[data-copy-history-utr]"));

  // 6. EN & HI translations & scrollable CSS rules exist
  for (const key of [
    "portalTabPaymentHistory",
    "portalPayHistorySubtitle",
    "portalPayHistoryUtrCol",
    "portalPayHistoryAmountCol",
    "portalPayHistoryDateCol",
    "portalPayHistoryStatusCol"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN key: ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI key: ${key}`);
  }
  assert.ok(css.includes(".portal-payment-history-scroll"));
  assert.ok(css.includes("overflow-y: auto;"));
  assert.ok(css.includes(".payment-history-row"));
});

test("My Portal 'Payment History' supports Download CSV export of listed transactions and color-coded verification status badges", async () => {
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const portalMod = await import(pathToFileURL(path.join(webDir, "js/customer-portal.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  // 1. CSV escaping handles commas, quotes, and neutralizes spreadsheet formula injection
  assert.equal(payMod.escapeCsvCell('Royal, "Gold" Film'), '"Royal, ""Gold"" Film"');
  assert.equal(payMod.escapeCsvCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(payMod.escapeCsvCell("+SUM(A1:A2)"), "'+SUM(A1:A2)");
  assert.equal(payMod.escapeCsvCell("@evil"), "'@evil");

  // 2. Semantic verification badge color mapping (green verified, amber pending, red rejected, blue refunded)
  const verifiedMeta = payMod.getPaymentHistoryVerificationBadgeMeta("Payment Verified");
  assert.equal(verifiedMeta.tone, "green");
  assert.equal(verifiedMeta.badgeClass, "payment-history-badge-verified");
  assert.equal(verifiedMeta.rowAccentClass, "is-tone-verified");

  const pendingMeta = payMod.getPaymentHistoryVerificationBadgeMeta("Submitted for Verification");
  assert.equal(pendingMeta.tone, "amber");
  assert.equal(pendingMeta.badgeClass, "payment-history-badge-pending");
  assert.equal(pendingMeta.rowAccentClass, "is-tone-pending");

  const awaitingMeta = payMod.getPaymentHistoryVerificationBadgeMeta("Payment Pending");
  assert.equal(awaitingMeta.tone, "amber");
  assert.equal(awaitingMeta.badgeClass, "payment-history-badge-pending");

  const rejectedMeta = payMod.getPaymentHistoryVerificationBadgeMeta("Payment Rejected");
  assert.equal(rejectedMeta.tone, "red");
  assert.equal(rejectedMeta.badgeClass, "payment-history-badge-rejected");
  assert.equal(rejectedMeta.rowAccentClass, "is-tone-rejected");

  const refundedMeta = payMod.getPaymentHistoryVerificationBadgeMeta("Refund Processed");
  assert.equal(refundedMeta.tone, "blue");
  assert.equal(refundedMeta.badgeClass, "payment-history-badge-refunded");

  // 3. CSV export generates strictly UID-scoped, filter-aware transaction CSV
  const payments = [
    {
      id: "pay_csv_1",
      customerUid: "cust_csv_1",
      paymentCategory: "wedding_booking",
      eventType: "Royal Wedding, Jaipur",
      shootDate: "2026-12-10",
      verifiedAmount: 15000,
      paidAmount: 15000,
      utrNumber: "UTR202611280001",
      paymentStatus: "Payment Verified",
      submittedAt: "2026-11-28T09:00:00Z"
    },
    {
      id: "pay_csv_2",
      customerUid: "cust_csv_1",
      paymentCategory: "model_booking",
      modelName: "Meera Kapoor",
      serviceType: "Editorial Shoot",
      shootDate: "2026-12-15",
      requiredAdvance: 6000,
      utrNumber: "UTR202611280002",
      paymentStatus: "Submitted for Verification",
      submittedAt: "2026-11-27T18:30:00Z"
    },
    {
      id: "pay_csv_3",
      customerUid: "cust_csv_1",
      paymentCategory: "wedding_booking",
      eventType: "Mehendi Coverage",
      requiredAdvance: 4500,
      utrNumber: "UTR202611280003",
      paymentStatus: "Payment Rejected",
      rejectionReason: "Duplicate bank ref",
      submittedAt: "2026-11-25T10:00:00Z"
    },
    {
      id: "pay_csv_other_uid",
      customerUid: "cust_other_888",
      paymentCategory: "wedding_booking",
      eventType: "LEAKED_OTHER_CUSTOMER",
      verifiedAmount: 99999,
      utrNumber: "UTR_SECRET_LEAK",
      paymentStatus: "Payment Verified",
      submittedAt: "2026-11-28T10:00:00Z"
    }
  ];

  const fixedDate = new Date("2026-11-28T12:00:00Z");
  const allCsv = payMod.buildPaymentHistoryCsv({
    payments,
    currentUserUid: "cust_csv_1",
    statusFilter: "all",
    now: fixedDate
  });
  assert.equal(allCsv.rowCount, 3);
  assert.equal(allCsv.filename, "star-artist-payment-history-2026-11-28.csv");
  assert.ok(allCsv.csv.startsWith("\uFEFFTransaction ID,Booking / Service,Category,Transaction UTR,Amount (INR),Date,Shoot Date,Verification Status,Verification Category,Rejection Reason"));
  assert.ok(allCsv.csv.includes('"Royal Wedding, Jaipur"'));
  assert.ok(allCsv.csv.includes("UTR202611280001,15000"));
  assert.ok(allCsv.csv.includes("UTR202611280002,6000"));
  assert.ok(allCsv.csv.includes("Duplicate bank ref"));
  assert.equal(allCsv.csv.includes("LEAKED_OTHER_CUSTOMER"), false);
  assert.equal(allCsv.csv.includes("UTR_SECRET_LEAK"), false);

  const verifiedOnlyCsv = payMod.buildPaymentHistoryCsv({
    payments,
    currentUserUid: "cust_csv_1",
    statusFilter: "verified",
    now: fixedDate
  });
  assert.equal(verifiedOnlyCsv.rowCount, 1);
  assert.equal(verifiedOnlyCsv.filename, "star-artist-payment-history-verified-2026-11-28.csv");
  assert.ok(verifiedOnlyCsv.csv.includes("UTR202611280001"));
  assert.equal(verifiedOnlyCsv.csv.includes("UTR202611280002"), false);

  // 4. Rendered Payment History HTML includes Download CSV button & color-coded badges/accents/legend
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const html = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust_csv_1", email: "client@example.com", displayName: "Aarav" },
    payments,
    activeTab: "payment-history",
    t: tEn
  });

  assert.ok(html.includes('id="portalDownloadPaymentHistoryCsvBtn"'));
  assert.ok(html.includes('data-download-payment-history-csv="true"'));
  assert.ok(html.includes("Download CSV"));
  assert.ok(html.includes("payment-history-badge-verified"));
  assert.ok(html.includes("payment-history-badge-pending"));
  assert.ok(html.includes("payment-history-badge-rejected"));
  assert.ok(html.includes('data-status-tone="green"'));
  assert.ok(html.includes('data-status-tone="amber"'));
  assert.ok(html.includes('data-status-tone="red"'));
  assert.ok(html.includes("is-tone-verified"));
  assert.ok(html.includes("is-tone-pending"));
  assert.ok(html.includes("is-tone-rejected"));
  assert.ok(html.includes("payment-history-status-legend"));
  assert.ok(html.includes("payment-history-status-dot"));

  // Empty history disables the Download CSV button
  const emptyHtml = payMod.renderCustomerPaymentHistoryHtml({
    payments: [],
    currentUserUid: "cust_csv_1",
    t: tEn
  });
  assert.ok(emptyHtml.includes('id="portalDownloadPaymentHistoryCsvBtn"'));
  assert.ok(/portalDownloadPaymentHistoryCsvBtn[\s\S]{0,220}disabled/.test(emptyHtml));

  // 5. app.js download trigger, EN/HI i18n keys, and CSS color-coded badge rules
  assert.ok(appJs.includes("buildPaymentHistoryCsv"));
  assert.ok(appJs.includes("[data-download-payment-history-csv]"));
  assert.ok(appJs.includes('type: "text/csv;charset=utf-8;"'));
  assert.ok(appJs.includes("URL.revokeObjectURL"));

  for (const key of [
    "portalPayHistoryDownloadCsvBtn",
    "portalPayHistoryCsvDownloadedToast",
    "portalPayHistoryCsvEmptyToast",
    "portalPayHistoryCsvErrorToast"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN key: ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI key: ${key}`);
  }

  for (const selector of [
    ".payment-history-badge-verified",
    ".payment-history-badge-pending",
    ".payment-history-badge-rejected",
    ".payment-history-badge-refunded",
    ".payment-history-row.is-tone-verified",
    ".payment-history-row.is-tone-pending",
    ".payment-history-row.is-tone-rejected"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing badge/accent rule: ${selector}`);
  }
});

test("Client-side scanned UPI QR validation in app.js strictly verifies 9812890081@ybl before payment confirmation", async () => {
  const scannerMod = await import(pathToFileURL(path.join(webDir, "js/qr-pay-scanner.js")).href);
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  assert.equal(payMod.OFFICIAL_STUDIO_UPI_ID, "9812890081@ybl");

  // 1. app.js defines dedicated client-side official UPI QR validator & confirmation screen guards
  for (const symbol of [
    "function validateScannedOfficialStudioUpiQr",
    "function isVerifiedOfficialScannedUpiPayment",
    "function showPortalQrValidationError",
    'closest("[data-upi-pay-deep-link]")',
    "portalScanQrMismatchError",
    "portalScanQrInvalidError"
  ]) {
    assert.ok(appJs.includes(symbol), `web/js/app.js missing required validation guard: ${symbol}`);
  }

  // 2. Extract validateScannedOfficialStudioUpiQr & isVerifiedOfficialScannedUpiPayment from app.js and execute real cases
  const valStart = appJs.indexOf("function validateScannedOfficialStudioUpiQr");
  const errFnStart = appJs.indexOf("function showPortalQrValidationError", valStart);
  assert.ok(valStart !== -1 && errFnStart > valStart, "Could not locate validation helpers in app.js");
  const helperSrc = appJs.slice(valStart, errFnStart);
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const { validateScannedOfficialStudioUpiQr, isVerifiedOfficialScannedUpiPayment } = new Function(
    "OFFICIAL_STUDIO_UPI_ID",
    "parseUpiPaymentQrDetails",
    "t",
    `${helperSrc}\nreturn { validateScannedOfficialStudioUpiQr, isVerifiedOfficialScannedUpiPayment };`
  )(payMod.OFFICIAL_STUDIO_UPI_ID, scannerMod.parseUpiPaymentQrDetails, tEn);

  // Accepts exact official studio QR (case-insensitive)
  const validOfficial = validateScannedOfficialStudioUpiQr(
    "upi://pay?pa=9812890081@YBL&pn=STAR%20ARTIST%20STUDIO&am=2500&cu=INR"
  );
  assert.equal(validOfficial.valid, true);
  assert.equal(validOfficial.upiId ?? validOfficial.scannedUpiId, "9812890081@ybl");
  assert.equal(validOfficial.parsed.upiId, "9812890081@ybl");
  assert.equal(validOfficial.parsed.isOfficialStudioUpi, true);

  // Blocks mismatched UPI IDs (even same phone with wrong handle or attacker UPI)
  const wrongHandle = validateScannedOfficialStudioUpiQr(
    "upi://pay?pa=9812890081@ibl&pn=STAR%20ARTIST%20STUDIO&am=2500&cu=INR"
  );
  assert.equal(wrongHandle.valid, false);
  assert.equal(wrongHandle.reason, "upi_mismatch");
  assert.match(wrongHandle.error, /9812890081@ibl/);
  assert.match(wrongHandle.error, /9812890081@ybl/);

  const attackerQr = validateScannedOfficialStudioUpiQr(
    "upi://pay?pa=scammer@okaxis&pn=Fake&am=5000&cu=INR"
  );
  assert.equal(attackerQr.valid, false);
  assert.equal(attackerQr.reason, "upi_mismatch");
  assert.match(attackerQr.error, /scammer@okaxis/);

  // Blocks forged parsed object claiming valid=true while rawPayload points elsewhere
  const forgedObj = validateScannedOfficialStudioUpiQr({
    valid: true,
    upiId: "9812890081@ybl",
    isOfficialStudioUpi: true,
    rawPayload: "upi://pay?pa=spoof@ybl&pn=Spoof&am=1000&cu=INR"
  });
  assert.equal(forgedObj.valid, false);
  assert.equal(forgedObj.reason, "upi_mismatch");

  // Blocks non-UPI QR payloads
  const nonUpi = validateScannedOfficialStudioUpiQr("https://malicious.example.com/pay");
  assert.equal(nonUpi.valid, false);
  assert.equal(nonUpi.reason, "invalid_qr");

  // Payment confirmation object guard blocks tampered deep link or wrong UPI ID
  assert.equal(
    isVerifiedOfficialScannedUpiPayment({
      upiId: "9812890081@ybl",
      isOfficialStudioUpi: true,
      upiDeepLink: "upi://pay?pa=9812890081@ybl&pn=STAR+ARTIST+STUDIO&am=2500&cu=INR"
    }),
    true
  );
  assert.equal(
    isVerifiedOfficialScannedUpiPayment({
      upiId: "9812890081@ybl",
      isOfficialStudioUpi: true,
      upiDeepLink: "upi://pay?pa=hijack@ybl&pn=Hijack&am=2500&cu=INR"
    }),
    false
  );
  assert.equal(
    isVerifiedOfficialScannedUpiPayment({
      upiId: "other@ybl",
      isOfficialStudioUpi: true
    }),
    false
  );

  // 3. applyScannedUpiPaymentDetails validates before calling closePortalQrScannerModal / setting portalScannedUpiPayment
  const applyStart = appJs.indexOf("function applyScannedUpiPaymentDetails");
  const applyEnd = appJs.indexOf("function startPortalQrLiveCamera", applyStart);
  assert.ok(applyStart !== -1 && applyEnd > applyStart);
  const applyBody = appJs.slice(applyStart, applyEnd);
  assert.ok(
    applyBody.includes("validateScannedOfficialStudioUpiQr(parsedQr)") &&
      applyBody.indexOf("validateScannedOfficialStudioUpiQr(parsedQr)") <
        applyBody.indexOf("closePortalQrScannerModal()"),
    "applyScannedUpiPaymentDetails must validate official UPI ID before closing scanner & rendering confirmation screen"
  );
  assert.ok(
    applyBody.includes("isVerifiedOfficialScannedUpiPayment(prefilled)") &&
      applyBody.indexOf("isVerifiedOfficialScannedUpiPayment(prefilled)") <
        applyBody.indexOf("state.portalScannedUpiPayment = prefilled"),
    "applyScannedUpiPaymentDetails must verify built prefill object before storing confirmation state"
  );

  // 4. EN and HI translations exist and reference 9812890081@ybl
  for (const key of ["portalScanQrMismatchError", "portalScanQrInvalidError"]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key]?.includes("9812890081@ybl"), `EN ${key} must include 9812890081@ybl`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key]?.includes("9812890081@ybl"), `HI ${key} must include 9812890081@ybl`);
  }
});

test("Scanner modal Confirm Payment button stays disabled until regex UPI check confirms 9812890081@ybl", async () => {
  const scannerMod = await import(pathToFileURL(path.join(webDir, "js/qr-pay-scanner.js")).href);
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const indexHtml = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const stylesCss = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  // 1. HTML contains disabled Confirm Payment button and verified summary banner inside scanner modal
  assert.ok(indexHtml.includes('id="portalQrConfirmPaymentBtn"'), "Missing #portalQrConfirmPaymentBtn in index.html");
  assert.ok(indexHtml.includes('id="portalQrVerifiedSummary"'), "Missing #portalQrVerifiedSummary in index.html");
  assert.ok(indexHtml.includes('data-confirm-scanned-payment="true"'), "Missing data-confirm-scanned-payment attribute");
  const btnSnippetStart = indexHtml.indexOf('id="portalQrConfirmPaymentBtn"');
  const btnSnippetEnd = indexHtml.indexOf("</button>", btnSnippetStart);
  const btnSnippet = indexHtml.slice(btnSnippetStart, btnSnippetEnd);
  assert.ok(btnSnippet.includes("disabled"), "Confirm Payment button must be disabled by default");
  assert.ok(btnSnippet.includes('aria-disabled="true"'), "Confirm Payment button must start with aria-disabled=true");

  // 2. CSS styles exist for confirm button and verified summary
  for (const selector of [".portal-qr-verified-summary", ".portal-qr-confirm-row", ".portal-qr-confirm-btn", ".portal-qr-confirm-btn:disabled"]) {
    assert.ok(stylesCss.includes(selector), `web/styles.css missing ${selector}`);
  }

  // 3. EN & HI translations exist for Confirm Payment button & verified messages
  for (const key of [
    "portalScanQrConfirmPaymentBtn",
    "portalScanQrVerifiedReadyMsg",
    "portalScanQrVerifiedReadyAmountMsg"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN translation for ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI translation for ${key}`);
  }

  // 4. Click handler re-validates state.portalPendingScannedQr before calling applyScannedUpiPaymentDetails
  assert.ok(
    appJs.includes('e.target.closest("[data-confirm-scanned-payment], #portalQrConfirmPaymentBtn")'),
    "Missing Confirm Payment click handler in app.js"
  );
  assert.ok(
    appJs.includes("handleScannedQrCodeInModal(rawPayload)"),
    "Live camera onDetected must route through handleScannedQrCodeInModal"
  );
  assert.ok(
    appJs.includes("handleScannedQrCodeInModal(parsed)"),
    "Fallback QR image upload must route through handleScannedQrCodeInModal"
  );

  // 5. Execute real extractUpiIdFromQrData + handleScannedQrCodeInModal + setPortalQrConfirmPaymentState against DOM stub
  const startIdx = appJs.indexOf("function validateScannedOfficialStudioUpiQr");
  const endIdx = appJs.indexOf("function applyScannedUpiPaymentDetails", startIdx);
  assert.ok(startIdx !== -1 && endIdx > startIdx, "Could not slice scanner modal validation functions from app.js");
  const modalValidationSrc = appJs.slice(startIdx, endIdx);

  const makeEl = (initialDisabled = false) => {
    const classes = new Set(["hidden"]);
    const attrs = new Map();
    let focused = false;
    return {
      textContent: "",
      disabled: initialDisabled,
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c)
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) ?? null,
      focus: () => {
        focused = true;
      },
      wasFocused: () => focused
    };
  };

  const els = {
    portalQrConfirmPaymentBtn: makeEl(true),
    portalQrVerifiedSummary: makeEl(false),
    portalQrScannerError: makeEl(false),
    portalQrScannerStatus: makeEl(false)
  };
  const fakeDoc = { getElementById: (id) => els[id] || null };
  const fakeState = { portalScannedUpiPayment: null, portalPendingScannedQr: null };
  const toasts = [];
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  const { extractUpiIdFromQrData, handleScannedQrCodeInModal } = new Function(
    "OFFICIAL_STUDIO_UPI_ID",
    "parseUpiPaymentQrDetails",
    "document",
    "state",
    "showToast",
    "t",
    `${modalValidationSrc}\nreturn { extractUpiIdFromQrData, handleScannedQrCodeInModal };`
  )(
    payMod.OFFICIAL_STUDIO_UPI_ID,
    scannerMod.parseUpiPaymentQrDetails,
    fakeDoc,
    fakeState,
    (msg) => toasts.push(msg),
    tEn
  );

  // Regex extraction checks
  assert.equal(
    extractUpiIdFromQrData("upi://pay?pa=9812890081@ybl&pn=STAR%20ARTIST%20STUDIO&am=1500&cu=INR"),
    "9812890081@ybl"
  );
  assert.equal(
    extractUpiIdFromQrData("UPI://PAY?PA=9812890081%40YBL&am=500"),
    "9812890081@ybl"
  );
  assert.equal(
    extractUpiIdFromQrData("upi://pay?pa=9812890081@ybl&pa=smuggled@okaxis&am=500"),
    "smuggled@okaxis"
  );
  assert.equal(extractUpiIdFromQrData("fakeuser@okhdfcbank"), "fakeuser@okhdfcbank");
  assert.equal(extractUpiIdFromQrData("https://example.com/not-upi"), "");

  // Case A: Mismatched UPI QR keeps Confirm Payment disabled and shows error
  const badRes = handleScannedQrCodeInModal("upi://pay?pa=fraudster@ybl&pn=Fake&am=2000&cu=INR");
  assert.equal(badRes.valid, false);
  assert.equal(badRes.reason, "upi_mismatch");
  assert.equal(els.portalQrConfirmPaymentBtn.disabled, true);
  assert.equal(els.portalQrConfirmPaymentBtn.getAttribute("aria-disabled"), "true");
  assert.equal(fakeState.portalPendingScannedQr, null);
  assert.equal(els.portalQrScannerError.classList.contains("hidden"), false);
  assert.match(els.portalQrScannerError.textContent, /fraudster@ybl/);
  assert.match(els.portalQrScannerError.textContent, /9812890081@ybl/);
  assert.equal(els.portalQrVerifiedSummary.classList.contains("hidden"), true);
  assert.ok(toasts.length >= 1);

  // Case B: Official Studio QR enables Confirm Payment button and populates verified summary
  const goodRes = handleScannedQrCodeInModal(
    "upi://pay?pa=9812890081%40YBL&pn=STAR%20ARTIST%20STUDIO&am=2500&cu=INR"
  );
  assert.equal(goodRes.valid, true);
  assert.equal(els.portalQrConfirmPaymentBtn.disabled, false);
  assert.equal(els.portalQrConfirmPaymentBtn.getAttribute("aria-disabled"), "false");
  assert.equal(els.portalQrConfirmPaymentBtn.wasFocused(), true);
  assert.equal(fakeState.portalPendingScannedQr?.upiId, "9812890081@ybl");
  assert.equal(els.portalQrScannerError.classList.contains("hidden"), true);
  assert.equal(els.portalQrVerifiedSummary.classList.contains("hidden"), false);
  assert.match(els.portalQrVerifiedSummary.textContent, /9812890081@ybl/);
  assert.match(els.portalQrVerifiedSummary.textContent, /2,500/);

  // Case C: Duplicate-pa smuggling QR immediately re-disables Confirm Payment
  const smuggledRes = handleScannedQrCodeInModal(
    "upi://pay?pa=9812890081@ybl&pa=attacker@ybl&am=500&cu=INR"
  );
  assert.equal(smuggledRes.valid, false);
  assert.equal(smuggledRes.reason, "upi_mismatch");
  assert.equal(els.portalQrConfirmPaymentBtn.disabled, true);
  assert.equal(fakeState.portalPendingScannedQr, null);
  assert.equal(els.portalQrVerifiedSummary.classList.contains("hidden"), true);
  assert.match(els.portalQrScannerError.textContent, /attacker@ybl/);
});

test("Payment Confirmation Modal in app.js provides camera QR trigger button and strictly validates 9812890081@ybl", async () => {
  const scannerMod = await import(pathToFileURL(path.join(webDir, "js/qr-pay-scanner.js")).href);
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const stylesCss = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  // 1. Payment cards and portal banner expose Confirm Payment modal trigger
  const portalHtml = payMod.renderCustomerPaymentsPortalHtml({
    payments: [
      {
        id: "pay_modal_1",
        customerUid: "cust_1",
        paymentCategory: "model_advance",
        modelName: "Aanya",
        serviceType: "Fashion Editorial Shoot",
        totalPrice: 10000,
        requiredAdvance: 3000,
        paidAmount: 0,
        remainingBalance: 10000,
        priceSetByAdmin: true,
        paymentStatus: "Payment Pending",
        bookingStatus: "Payment Pending"
      }
    ],
    paymentConfig: {
      ...payMod.DEFAULT_PAYMENT_CONFIG,
      enabled: true,
      qrVerified: true,
      qrImageDataUrl: "data:image/png;base64," + "A".repeat(120)
    },
    currentUserUid: "cust_1",
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k
  });
  assert.ok(portalHtml.includes('data-open-payment-confirm-modal="pay_modal_1"'), "Payable card must expose Confirm Payment modal trigger");
  assert.ok(portalHtml.includes('data-open-payment-confirm-modal="quick"'), "Payments banner must expose quick Confirm Payment modal trigger");

  // 2. EN/HI translation keys and CSS classes exist
  for (const key of [
    "payConfirmModalOpenBtn",
    "payConfirmModalTitle",
    "payConfirmModalScanCameraBtn",
    "payConfirmModalStopCameraBtn",
    "payConfirmModalProceedBtn"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN key: ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI key: ${key}`);
  }
  for (const cls of [".payment-confirm-modal-card", ".payment-confirm-scan-btn", ".payment-confirm-camera-section"]) {
    assert.ok(stylesCss.includes(cls), `Missing CSS selector ${cls}`);
  }

  // 3. app.js wires button click -> startPaymentConfirmModalCameraScanner -> verifyPaymentConfirmModalScannedQr
  for (const snippet of [
    "function openPaymentConfirmationModal",
    "function startPaymentConfirmModalCameraScanner",
    "function verifyPaymentConfirmModalScannedQr",
    'data-trigger-payment-qr-camera="true"',
    'id="paymentConfirmScanCameraBtn"',
    "/assets/aistudio/AccountQRCodeBank_Of_Baroda_-_6000_LIGHT_THEME_ec087fa6.png"
  ]) {
    assert.ok(appJs.includes(snippet), `web/js/app.js missing ${snippet}`);
  }

  // 4. Execute real openPaymentConfirmationModal + startPaymentConfirmModalCameraScanner + verifyPaymentConfirmModalScannedQr
  const valStart = appJs.indexOf("function validateScannedOfficialStudioUpiQr");
  const valEnd = appJs.indexOf("function showPortalQrValidationError", valStart);
  const modalStart = appJs.indexOf("const OFFICIAL_STUDIO_QR_ASSET_PATH");
  const modalEnd = appJs.indexOf("function renderCustomerPortalView", modalStart);
  assert.ok(valStart !== -1 && valEnd > valStart && modalStart !== -1 && modalEnd > modalStart);
  const combinedSrc = `${appJs.slice(valStart, valEnd)}\n${appJs.slice(modalStart, modalEnd)}`;

  const makeEl = (initialDisabled = false, initialHidden = true) => {
    const classes = new Set(initialHidden ? ["hidden"] : []);
    const attrs = new Map();
    let focused = false;
    return {
      innerHTML: "",
      textContent: "",
      disabled: initialDisabled,
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c)
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) ?? null,
      focus: () => {
        focused = true;
      },
      wasFocused: () => focused
    };
  };

  const els = {
    paymentConfirmationModal: makeEl(false, true),
    paymentConfirmScanCameraBtn: makeEl(false, false),
    paymentConfirmCameraSection: makeEl(false, true),
    paymentConfirmScannerVideo: makeEl(false, false),
    paymentConfirmScannerCanvas: makeEl(false, true),
    paymentConfirmScannerStatus: makeEl(false, false),
    paymentConfirmQrError: makeEl(false, true),
    paymentConfirmQrVerifiedBox: makeEl(false, true),
    paymentConfirmProceedBtn: makeEl(true, false)
  };
  const fakeDoc = {
    getElementById: (id) => els[id] || null,
    createElement: () => els.paymentConfirmationModal,
    body: { appendChild: () => {} }
  };
  const fakeState = {
    paymentConfig: { ...payMod.DEFAULT_PAYMENT_CONFIG },
    paymentConfirmModalState: {
      open: false,
      paymentId: "",
      bookingLabel: "",
      payableAmount: 0,
      cameraActive: false,
      verifiedQr: null
    }
  };
  const toasts = [];
  let cameraStartCount = 0;
  let cameraStopCount = 0;
  let capturedOnDetected = null;
  const fakeCreateCamera = ({ onDetected, onStatus }) => {
    capturedOnDetected = onDetected;
    return {
      start: () => {
        cameraStartCount += 1;
        onStatus("Point your camera at the STAR ARTIST STUDIO UPI QR code...");
      },
      stop: () => {
        cameraStopCount += 1;
      }
    };
  };

  const {
    openPaymentConfirmationModal,
    startPaymentConfirmModalCameraScanner,
    closePaymentConfirmationModal
  } = new Function(
    "OFFICIAL_STUDIO_UPI_ID",
    "DEFAULT_PAYMENT_CONFIG",
    "parseUpiPaymentQrDetails",
    "isUploadedQrImageDataUrl",
    "formatInrAmount",
    "createCameraQrScannerController",
    "document",
    "state",
    "showToast",
    "t",
    "escapeHtml",
    `${combinedSrc}\nreturn { openPaymentConfirmationModal, startPaymentConfirmModalCameraScanner, closePaymentConfirmationModal };`
  )(
    payMod.OFFICIAL_STUDIO_UPI_ID,
    payMod.DEFAULT_PAYMENT_CONFIG,
    scannerMod.parseUpiPaymentQrDetails,
    payMod.isUploadedQrImageDataUrl,
    payMod.formatInrAmount,
    fakeCreateCamera,
    fakeDoc,
    fakeState,
    (msg) => toasts.push(msg),
    (k) => i18nMod.TRANSLATIONS.en[k] || k,
    (s) => String(s ?? "")
  );

  // Open modal -> renders camera scan button & official Studio QR preview
  openPaymentConfirmationModal({ paymentId: "pay_modal_1", bookingLabel: "Aanya — Fashion Shoot", payableAmount: 3000 });
  assert.equal(fakeState.paymentConfirmModalState.open, true);
  assert.equal(els.paymentConfirmationModal.classList.contains("hidden"), false);
  assert.ok(els.paymentConfirmationModal.innerHTML.includes('id="paymentConfirmScanCameraBtn"'));
  assert.ok(els.paymentConfirmationModal.innerHTML.includes("9812890081@ybl"));
  assert.ok(
    els.paymentConfirmationModal.innerHTML.includes(
      "/assets/aistudio/AccountQRCodeBank_Of_Baroda_-_6000_LIGHT_THEME_ec087fa6.png"
    )
  );

  // Trigger camera button -> starts camera controller & reveals viewfinder
  startPaymentConfirmModalCameraScanner();
  assert.equal(cameraStartCount, 1);
  assert.equal(fakeState.paymentConfirmModalState.cameraActive, true);
  assert.equal(els.paymentConfirmCameraSection.classList.contains("hidden"), false);
  assert.equal(typeof capturedOnDetected, "function");

  // Mismatched scanned QR -> keeps Confirm Payment disabled and displays clear error
  capturedOnDetected("upi://pay?pa=wronguser@ybl&pn=Other&am=3000&cu=INR");
  assert.equal(els.paymentConfirmProceedBtn.disabled, true);
  assert.equal(fakeState.paymentConfirmModalState.verifiedQr, null);
  assert.equal(els.paymentConfirmQrError.classList.contains("hidden"), false);
  assert.match(els.paymentConfirmQrError.textContent, /wronguser@ybl/);
  assert.match(els.paymentConfirmQrError.textContent, /9812890081@ybl/);
  assert.ok(toasts.length >= 1);

  // Valid official studio QR -> stops camera, clears error, enables Confirm Payment
  capturedOnDetected("upi://pay?pa=9812890081@ybl&pn=STAR%20ARTIST%20STUDIO&am=3000&cu=INR");
  assert.equal(cameraStopCount, 1);
  assert.equal(els.paymentConfirmProceedBtn.disabled, false);
  assert.equal(els.paymentConfirmProceedBtn.getAttribute("aria-disabled"), "false");
  assert.equal(fakeState.paymentConfirmModalState.verifiedQr?.upiId, "9812890081@ybl");
  assert.equal(els.paymentConfirmQrError.classList.contains("hidden"), true);
  assert.equal(els.paymentConfirmQrVerifiedBox.classList.contains("hidden"), false);
  assert.match(els.paymentConfirmQrVerifiedBox.textContent, /9812890081@ybl/);

  // Close modal -> cleans up state & hides modal
  closePaymentConfirmationModal();
  assert.equal(fakeState.paymentConfirmModalState.open, false);
  assert.equal(fakeState.paymentConfirmModalState.verifiedQr, null);
  assert.equal(els.paymentConfirmationModal.classList.contains("hidden"), true);
});

test("GitHub Actions deploy workflow preserves Firebase Hosting deploy and securely deploys Firestore Rules to named database", () => {
  const workflowPath = path.join(rootDir, ".github", "workflows", "deploy-firebase-hosting.yml");
  const workflow = fs.readFileSync(workflowPath, "utf8");
  const firebaseJson = JSON.parse(fs.readFileSync(path.join(rootDir, "firebase.json"), "utf8"));
  const firebaserc = JSON.parse(fs.readFileSync(path.join(rootDir, ".firebaserc"), "utf8"));
  const rules = fs.readFileSync(path.join(rootDir, "firestore.rules"), "utf8");

  // 1. Project & named database alignment across .firebaserc, firebase.json, web/firebase-config.json, and workflow
  const expectedProjectId = "gen-lang-client-0548683163";
  const expectedDatabaseId = "ai-studio-android-stararti-4ffde0d6-02fd-4194-8e31-3359a6b9588b";
  assert.equal(firebaserc?.projects?.default, expectedProjectId);
  assert.ok(Array.isArray(firebaseJson.firestore), "firebase.json must declare firestore named-database array");
  assert.ok(
    firebaseJson.firestore.some((e) => e.database === expectedDatabaseId && e.rules === "firestore.rules"),
    "firebase.json must map firestore.rules to the named production Firestore database"
  );

  // 2. Existing Firebase Hosting live deployment step remains intact
  assert.ok(workflow.includes("uses: FirebaseExtended/action-hosting-deploy@v0"));
  assert.ok(workflow.includes("channelId: live"));
  assert.ok(workflow.includes(`projectId: ${expectedProjectId}`));

  // 3. Dedicated Firestore Security Rules deployment step configured securely
  assert.ok(workflow.includes("- name: Deploy Firestore Security Rules"));
  assert.ok(workflow.includes(`FIREBASE_PROJECT_ID: ${expectedProjectId}`));
  assert.ok(workflow.includes(`FIRESTORE_DATABASE_ID: ${expectedDatabaseId}`));
  assert.ok(workflow.includes("FIREBASE_SERVICE_ACCOUNT_GEN_LANG_CLIENT_0548683163"));
  assert.ok(workflow.includes("export GOOGLE_APPLICATION_CREDENTIALS=\"$SA_FILE\""));
  assert.ok(workflow.includes("trap 'rm -f \"$SA_FILE\"' EXIT"));
  assert.ok(workflow.includes("umask 077"));
  assert.ok(workflow.includes("npx --yes firebase-tools@13 deploy"));
  assert.ok(workflow.includes("--only firestore:rules"));
  assert.ok(workflow.includes("--project \"$FIREBASE_PROJECT_ID\""));
  assert.ok(workflow.includes("--non-interactive"));

  // 4. Never echoes/leaks secret contents and rules remain strictly hardened
  assert.ok(!/echo\s+["']?\$FIREBASE_SERVICE_ACCOUNT/i.test(workflow));
  assert.ok(!/allow\s+read\s*,\s*write\s*:\s*if\s+true\s*;/i.test(rules));
  assert.ok(rules.includes("match /paymentConfig/{configId}"));
  assert.ok(rules.includes("isAdmin() && isValidPaymentSettingsConfig(incoming(), configId)"));
});

test("Customer Portal 'Pay Now' modal lets customers select an eligible booking and submit a UTR transaction for pending verification", async () => {
  const payMod = await import(pathToFileURL(path.join(webDir, "js", "payment-system.js")).href);
  const portalMod = await import(pathToFileURL(path.join(webDir, "js", "customer-portal.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js", "i18n.js")).href);
  const indexHtml = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js", "app.js"), "utf8");

  // 1. HTML modal shell & bilingual i18n strings exist
  assert.ok(indexHtml.includes('id="portalPayNowModal"'));
  assert.ok(indexHtml.includes('id="portalPayNowModalBody"'));
  assert.ok(i18nMod.TRANSLATIONS.en.portalPayNowBtn);
  assert.ok(i18nMod.TRANSLATIONS.hi.portalPayNowBtn);
  assert.ok(i18nMod.TRANSLATIONS.en.payNowSubmitBtn);
  assert.ok(i18nMod.TRANSLATIONS.hi.payNowSubmitBtn);

  // 2. Customer Portal & Payments tab expose Pay Now trigger buttons
  const samplePayments = [
    {
      id: "pay_wed_101",
      customerUid: "cust_uid_1",
      paymentCategory: "wedding_booking",
      eventType: "Royal Wedding Shoot",
      serviceType: "Wedding Photography",
      shootDate: "2026-12-20",
      shootTime: "10:00 AM",
      totalPrice: 40000,
      chargeMode: "percentage",
      chargeValue: 25,
      requiredAdvance: 10000,
      paidAmount: 0,
      remainingBalance: 40000,
      priceSetByAdmin: true,
      paymentStatus: "Payment Pending",
      bookingStatus: "Payment Pending"
    },
    {
      id: "pay_model_102",
      customerUid: "cust_uid_1",
      paymentCategory: "model_advance",
      modelName: "Aanya Sharma",
      serviceType: "Fashion Portfolio",
      shootDate: "2026-12-24",
      totalPrice: 12000,
      chargeMode: "fixed",
      chargeValue: 3000,
      requiredAdvance: 3000,
      paidAmount: 0,
      remainingBalance: 12000,
      priceSetByAdmin: true,
      paymentStatus: "Payment Rejected",
      rejectionReason: "Previous UTR unreadable",
      bookingStatus: "Payment Pending"
    },
    {
      id: "pay_awaiting_103",
      customerUid: "cust_uid_1",
      paymentCategory: "wedding_booking",
      eventType: "Engagement Shoot",
      shootDate: "2027-01-05",
      totalPrice: 0,
      requiredAdvance: 0,
      paidAmount: 0,
      remainingBalance: 0,
      priceSetByAdmin: false,
      paymentStatus: "Payment Pending",
      bookingStatus: "Pending Admin Pricing"
    },
    {
      id: "pay_other_user_999",
      customerUid: "other_uid_999",
      paymentCategory: "wedding_booking",
      eventType: "Other Customer Secret Booking",
      totalPrice: 50000,
      requiredAdvance: 15000,
      paidAmount: 0,
      remainingBalance: 50000,
      priceSetByAdmin: true,
      paymentStatus: "Payment Pending",
      bookingStatus: "Payment Pending"
    }
  ];

  const classified = payMod.getEligiblePayNowBookings(samplePayments, "cust_uid_1");
  assert.equal(classified.payable.length, 2);
  assert.equal(classified.awaitingPricing.length, 1);
  assert.ok(!classified.all.some((b) => b.id === "pay_other_user_999"), "Must strictly isolate customer UID");
  assert.equal(classified.payable[0].payableAmount, 10000);
  assert.equal(classified.payable[1].payableAmount, 3000);

  const portalHtml = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust_uid_1", email: "client@example.com", displayName: "Client One" },
    payments: samplePayments,
    activeTab: "my-payments",
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k
  });
  assert.ok(portalHtml.includes('id="portalPayNowBtn"'));
  assert.ok(portalHtml.includes('data-open-pay-now-modal="true"'));

  // 3. Modal body renders booking selector, selected booking amounts, UPI details, UTR input, and Submit button
  const modalBodyHtml = payMod.renderPortalPayNowModalBodyHtml({
    payments: samplePayments,
    currentUserUid: "cust_uid_1",
    selectedPaymentId: "pay_model_102",
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k
  });
  assert.ok(modalBodyHtml.includes('id="portalPayNowForm"'));
  assert.ok(modalBodyHtml.includes('id="payNowBookingSelect"'));
  assert.ok(modalBodyHtml.includes('value="pay_wed_101"'));
  assert.ok(modalBodyHtml.includes('value="pay_model_102" selected'));
  assert.ok(modalBodyHtml.includes("Aanya Sharma — Fashion Portfolio"));
  assert.ok(modalBodyHtml.includes("9812890081@ybl"));
  assert.ok(modalBodyHtml.includes('data-copy-upi="9812890081@ybl"'));
  assert.ok(modalBodyHtml.includes('id="payNowUtrInput"'));
  assert.ok(modalBodyHtml.includes('id="payNowSubmitBtn"'));
  assert.ok(!modalBodyHtml.includes("Other Customer Secret Booking"));

  // Empty state renders cleanly when user has no payable bookings
  const emptyBodyHtml = payMod.renderPortalPayNowModalBodyHtml({
    payments: [samplePayments[2]],
    currentUserUid: "cust_uid_1",
    t: (k) => i18nMod.TRANSLATIONS.en[k] || k
  });
  assert.ok(emptyBodyHtml.includes('data-pay-now-empty="true"'));
  assert.ok(emptyBodyHtml.includes('id="payNowGoToRequestBtn"'));

  // 4. End-to-end runtime verification of app.js openPortalPayNowModal & handlePortalPayNowSubmit
  const startIdx = appJs.indexOf("function renderPortalPayNowModal(");
  const endIdx = appJs.indexOf("function renderCustomerPortalView(");
  assert.ok(startIdx > 0 && endIdx > startIdx, "Pay Now modal functions must exist in app.js");
  const modalFnsSrc = appJs.slice(startIdx, endIdx);

  const makeEl = (id) => {
    const classes = new Set(["hidden"]);
    return {
      id,
      innerHTML: "",
      value: "",
      files: [],
      focused: false,
      focus() {
        this.focused = true;
      },
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        contains: (c) => classes.has(c)
      }
    };
  };

  const els = {
    portalPayNowModal: makeEl("portalPayNowModal"),
    portalPayNowModalBody: makeEl("portalPayNowModalBody"),
    payNowBookingSelect: makeEl("payNowBookingSelect"),
    payNowUtrInput: makeEl("payNowUtrInput")
  };
  const fakeDoc = { getElementById: (id) => els[id] || null };
  const fakeState = {
    user: { uid: "cust_uid_1" },
    myBookingPayments: samplePayments,
    paymentConfig: { ...payMod.DEFAULT_PAYMENT_CONFIG },
    portalTab: "my-catalog",
    payNowModalState: { open: false, selectedPaymentId: "", submitting: false, error: "", duplicateError: null }
  };
  const submittedCalls = [];
  const toasts = [];
  let refreshedCount = 0;

  const { openPortalPayNowModal, closePortalPayNowModal, handlePortalPayNowSubmit } = new Function(
    "state",
    "document",
    "DEFAULT_PAYMENT_CONFIG",
    "getEligiblePayNowBookings",
    "renderPortalPayNowModalBodyHtml",
    "classifyPayNowSubmissionError",
    "compressPaymentImageFile",
    "submitCustomerPaymentUtr",
    "isDuplicateUtrError",
    "refreshCloudData",
    "showToast",
    "t",
    "escapeHtml",
    `${modalFnsSrc}\nreturn { openPortalPayNowModal, closePortalPayNowModal, handlePortalPayNowSubmit };`
  )(
    fakeState,
    fakeDoc,
    payMod.DEFAULT_PAYMENT_CONFIG,
    payMod.getEligiblePayNowBookings,
    payMod.renderPortalPayNowModalBodyHtml,
    payMod.classifyPayNowSubmissionError,
    async () => "",
    async (args) => {
      if (args.utrNumber === "DUP123456789") {
        const dupErr = new Error(payMod.DUPLICATE_UTR_ERROR_MESSAGE);
        dupErr.isDuplicateUtr = true;
        dupErr.utrNumber = args.utrNumber;
        throw dupErr;
      }
      submittedCalls.push(args);
    },
    payMod.isDuplicateUtrError,
    async () => {
      refreshedCount += 1;
    },
    (msg) => toasts.push(msg),
    (k) => i18nMod.TRANSLATIONS.en[k] || k,
    (s) => String(s ?? "")
  );

  // Open modal targeting specific booking -> shows modal & renders selected booking
  openPortalPayNowModal({ paymentId: "pay_model_102" });
  assert.equal(fakeState.payNowModalState.open, true);
  assert.equal(fakeState.payNowModalState.selectedPaymentId, "pay_model_102");
  assert.equal(els.portalPayNowModal.classList.contains("hidden"), false);
  assert.ok(els.portalPayNowModalBody.innerHTML.includes("pay_model_102"));

  // Duplicate UTR -> stays open, displays duplicate alert, does not call refresh
  await handlePortalPayNowSubmit({
    querySelector: (sel) => {
      if (sel.includes("Select")) return { value: "pay_model_102" };
      if (sel.includes("Utr")) return { value: "DUP123456789" };
      return { files: [] };
    }
  });
  assert.equal(fakeState.payNowModalState.open, true);
  assert.equal(fakeState.payNowModalState.duplicateError?.utrNumber, "DUP123456789");
  assert.equal(submittedCalls.length, 0);

  // Valid booking + UTR -> submits transaction for pending verification, renders success confirmation card, switches to payments tab, refreshes cloud data
  await handlePortalPayNowSubmit({
    querySelector: (sel) => {
      if (sel.includes("Select")) return { value: "pay_wed_101" };
      if (sel.includes("Utr")) return { value: "429871234567" };
      return { files: [] };
    }
  });
  assert.equal(submittedCalls.length, 1);
  assert.deepEqual(submittedCalls[0], {
    paymentId: "pay_wed_101",
    utrNumber: "429871234567",
    screenshotDataUrl: ""
  });
  assert.equal(fakeState.payNowModalState.open, true);
  assert.equal(fakeState.payNowModalState.submitting, false);
  assert.equal(fakeState.payNowModalState.successReceipt?.utrNumber, "429871234567");
  assert.ok(els.portalPayNowModalBody.innerHTML.includes('id="payNowSuccessState"'));
  assert.ok(els.portalPayNowModalBody.innerHTML.includes("429871234567"));
  assert.equal(fakeState.portalTab, "my-payments");
  assert.equal(refreshedCount, 1);

  // Clean close helper resets success state & hides modal
  closePortalPayNowModal();
  assert.equal(fakeState.payNowModalState.open, false);
  assert.equal(fakeState.payNowModalState.successReceipt, null);
  assert.equal(els.portalPayNowModal.classList.contains("hidden"), true);
});

test("Pay Now modal displays live progress indicator during UTR submission, distinct network error card with Retry, and emerald success confirmation", async () => {
  const payMod = await import(pathToFileURL(path.join(webDir, "js", "payment-system.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js", "i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js", "app.js"), "utf8");
  const stylesCss = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const t = (k) => i18nMod.TRANSLATIONS.en[k] || k;

  // 1. Error classifier cleanly separates network, duplicate, and validation errors
  const netErr = Object.assign(new Error("Failed to fetch: client is offline"), { code: "unavailable" });
  assert.equal(payMod.classifyPayNowSubmissionError(netErr).kind, "network");
  assert.equal(payMod.classifyPayNowSubmissionError(new Error("Any error"), { isOnline: false }).kind, "network");
  const dupErr = Object.assign(new Error(payMod.DUPLICATE_UTR_ERROR_MESSAGE), { isDuplicateUtr: true, utrNumber: "UTR99887766" });
  assert.equal(payMod.classifyPayNowSubmissionError(dupErr).kind, "duplicate");
  assert.equal(payMod.classifyPayNowSubmissionError(new Error("Invalid UTR format")).kind, "validation");

  const samplePayment = {
    id: "pay_prog_1",
    customerUid: "cust_prog_1",
    paymentCategory: "wedding_booking",
    eventType: "Destination Wedding",
    serviceType: "Wedding Film",
    shootDate: "2026-12-28",
    totalPrice: 50000,
    chargeMode: "percentage",
    chargeValue: 20,
    requiredAdvance: 10000,
    paidAmount: 0,
    remainingBalance: 50000,
    priceSetByAdmin: true,
    paymentStatus: "Payment Pending",
    bookingStatus: "Payment Pending"
  };

  // 2. Progress indicator renders spinner, animated progress bar, live step text, and disables form inputs
  const submittingHtml = payMod.renderPortalPayNowModalBodyHtml({
    payments: [samplePayment],
    currentUserUid: "cust_prog_1",
    selectedPaymentId: "pay_prog_1",
    prefilledUtr: "554433221100",
    isSubmitting: true,
    progressMessage: t("payNowProgressSubmitting"),
    t
  });
  assert.ok(submittingHtml.includes('id="payNowProgressBanner"'));
  assert.ok(submittingHtml.includes("pay-now-spinner"));
  assert.ok(submittingHtml.includes("pay-now-progress-bar"));
  assert.ok(submittingHtml.includes("pay-now-btn-spinner"));
  assert.ok(submittingHtml.includes('aria-busy="true"'));
  assert.ok(submittingHtml.includes(t("payNowProgressSubmitting")));

  // 3. Network error renders dedicated amber/red card with Retry button (distinct from generic validation box)
  const networkHtml = payMod.renderPortalPayNowModalBodyHtml({
    payments: [samplePayment],
    currentUserUid: "cust_prog_1",
    selectedPaymentId: "pay_prog_1",
    prefilledUtr: "554433221100",
    errorMessage: "Failed to reach Firestore: unavailable",
    errorKind: "network",
    t
  });
  assert.ok(networkHtml.includes('id="payNowNetworkErrorBox"'));
  assert.ok(networkHtml.includes('id="payNowRetryBtn"'));
  assert.ok(networkHtml.includes('data-pay-now-retry="true"'));
  assert.ok(networkHtml.includes(t("payNowNetworkErrorTitle")));

  // 4. Success state renders dedicated emerald confirmation card with booking, amount, UTR, and Pending Verification pill
  const successHtml = payMod.renderPortalPayNowModalBodyHtml({
    payments: [samplePayment],
    currentUserUid: "cust_prog_1",
    successReceipt: {
      paymentId: "pay_prog_1",
      bookingTitle: "Destination Wedding",
      payableAmount: 10000,
      utrNumber: "554433221100",
      paymentStatus: t("payNowPendingVerifyBadge")
    },
    t
  });
  assert.ok(successHtml.includes('id="payNowSuccessState"'));
  assert.ok(successHtml.includes('data-pay-now-success="true"'));
  assert.ok(successHtml.includes("Destination Wedding"));
  assert.ok(successHtml.includes("554433221100"));
  assert.ok(successHtml.includes('id="payNowViewPaymentsBtn"'));
  assert.ok(successHtml.includes('id="payNowDoneBtn"'));

  // 5. CSS defines progress animations, success card, and network error card
  assert.ok(stylesCss.includes("@keyframes payNowSpin"));
  assert.ok(stylesCss.includes("@keyframes payNowIndeterminate"));
  assert.ok(stylesCss.includes(".pay-now-success-card"));
  assert.ok(stylesCss.includes(".pay-now-network-error"));

  // 6. Runtime flow: shows progress -> handles network failure -> succeeds cleanly on Retry
  const startIdx = appJs.indexOf("function renderPortalPayNowModal(");
  const endIdx = appJs.indexOf("function renderCustomerPortalView(");
  const modalFnsSrc = appJs.slice(startIdx, endIdx);

  const makeEl = (id) => {
    const classes = new Set(["hidden"]);
    return {
      id,
      innerHTML: "",
      focus() {},
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        contains: (c) => classes.has(c)
      }
    };
  };
  const els = {
    portalPayNowModal: makeEl("portalPayNowModal"),
    portalPayNowModalBody: makeEl("portalPayNowModalBody"),
    payNowBookingSelect: makeEl("payNowBookingSelect"),
    payNowRetryBtn: makeEl("payNowRetryBtn"),
    payNowViewPaymentsBtn: makeEl("payNowViewPaymentsBtn")
  };
  const fakeState = {
    user: { uid: "cust_prog_1" },
    myBookingPayments: [samplePayment],
    paymentConfig: { ...payMod.DEFAULT_PAYMENT_CONFIG },
    portalTab: "my-catalog",
    payNowModalState: {}
  };
  let attemptCount = 0;
  let sawProgressDuringFlight = false;

  const { openPortalPayNowModal, handlePortalPayNowSubmit } = new Function(
    "state",
    "document",
    "DEFAULT_PAYMENT_CONFIG",
    "getEligiblePayNowBookings",
    "renderPortalPayNowModalBodyHtml",
    "classifyPayNowSubmissionError",
    "compressPaymentImageFile",
    "submitCustomerPaymentUtr",
    "isDuplicateUtrError",
    "refreshCloudData",
    "showToast",
    "t",
    "escapeHtml",
    `${modalFnsSrc}\nreturn { openPortalPayNowModal, handlePortalPayNowSubmit };`
  )(
    fakeState,
    { getElementById: (id) => els[id] || null },
    payMod.DEFAULT_PAYMENT_CONFIG,
    payMod.getEligiblePayNowBookings,
    payMod.renderPortalPayNowModalBodyHtml,
    payMod.classifyPayNowSubmissionError,
    async () => "",
    async () => {
      attemptCount += 1;
      if (fakeState.payNowModalState.submitting && els.portalPayNowModalBody.innerHTML.includes("payNowProgressBanner")) {
        sawProgressDuringFlight = true;
      }
      if (attemptCount === 1) {
        throw Object.assign(new Error("Network request failed (offline)"), { code: "unavailable" });
      }
    },
    payMod.isDuplicateUtrError,
    async () => {},
    () => {},
    t,
    (s) => String(s ?? "")
  );

  openPortalPayNowModal({ paymentId: "pay_prog_1" });
  const mockForm = {
    querySelector: (sel) => {
      if (sel.includes("Select")) return { value: "pay_prog_1" };
      if (sel.includes("Utr")) return { value: "554433221100" };
      return { files: [] };
    }
  };

  // Attempt 1 -> shows progress indicator, then catches network error and renders retry card
  await handlePortalPayNowSubmit(mockForm);
  assert.equal(sawProgressDuringFlight, true, "Progress indicator must be visible during in-flight Firestore submit");
  assert.equal(fakeState.payNowModalState.errorKind, "network");
  assert.ok(els.portalPayNowModalBody.innerHTML.includes('id="payNowNetworkErrorBox"'));
  assert.ok(els.portalPayNowModalBody.innerHTML.includes('id="payNowRetryBtn"'));

  // Attempt 2 (Retry) -> succeeds and transitions to emerald confirmation state
  await handlePortalPayNowSubmit(mockForm, { isRetry: true });
  assert.equal(attemptCount, 2);
  assert.equal(fakeState.payNowModalState.errorKind, "");
  assert.equal(fakeState.payNowModalState.successReceipt?.utrNumber, "554433221100");
  assert.ok(els.portalPayNowModalBody.innerHTML.includes('id="payNowSuccessState"'));
});

test("Customer Portal Payment History supports date range filtering (presets & custom From/To) and status filtering (Verified, Pending, Rejected) with filter-aware CSV export", async () => {
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const portalMod = await import(pathToFileURL(path.join(webDir, "js/customer-portal.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const refNow = new Date("2026-11-29T12:00:00Z");

  // 1. ISO date boundary parser validates real calendar dates and rejects invalid ones
  assert.equal(payMod.parseIsoDateBoundaryMs("2026-11-01"), Date.UTC(2026, 10, 1, 0, 0, 0, 0));
  assert.equal(
    payMod.parseIsoDateBoundaryMs("2026-11-01", { endOfDay: true }),
    Date.UTC(2026, 10, 1, 23, 59, 59, 999)
  );
  assert.equal(payMod.parseIsoDateBoundaryMs("2026-02-30"), null);
  assert.equal(payMod.parseIsoDateBoundaryMs("not-a-date"), null);

  const samplePayments = [
    {
      id: "pay_recent_verified",
      customerUid: "cust_filter_1",
      paymentCategory: "wedding_booking",
      eventType: "Sangeet Night",
      verifiedAmount: 18000,
      paidAmount: 18000,
      utrNumber: "UTR202611270001",
      paymentStatus: "Payment Verified",
      submittedAt: "2026-11-27T10:00:00Z"
    },
    {
      id: "pay_recent_pending",
      customerUid: "cust_filter_1",
      paymentCategory: "model_booking",
      modelName: "Kiara Sen",
      serviceType: "Runway Shoot",
      transactionAmount: 7500,
      utrNumber: "UTR202611240002",
      paymentStatus: "Submitted for Verification",
      submittedAt: "2026-11-24T14:30:00Z"
    },
    {
      id: "pay_mid_rejected",
      customerUid: "cust_filter_1",
      paymentCategory: "wedding_booking",
      eventType: "Haldi Coverage",
      requiredAdvance: 5000,
      utrNumber: "UTR202611100003",
      paymentStatus: "Payment Rejected",
      rejectionReason: "Incorrect UTR digits",
      submittedAt: "2026-11-10T09:15:00Z"
    },
    {
      id: "pay_old_verified",
      customerUid: "cust_filter_1",
      paymentCategory: "wedding_booking",
      eventType: "Engagement Film",
      verifiedAmount: 12000,
      paidAmount: 12000,
      utrNumber: "UTR202609150004",
      paymentStatus: "Fully Paid",
      submittedAt: "2026-09-15T11:00:00Z"
    },
    {
      id: "pay_other_user",
      customerUid: "cust_other_555",
      paymentCategory: "wedding_booking",
      eventType: "PRIVATE_OTHER_USER_TX",
      verifiedAmount: 99999,
      utrNumber: "UTR_OTHER_LEAK",
      paymentStatus: "Payment Verified",
      submittedAt: "2026-11-28T10:00:00Z"
    }
  ];

  const items = payMod.normalizeUpiPaymentHistoryItems(samplePayments, "cust_filter_1");
  assert.equal(items.length, 4);

  // 2. Date range presets (7d, 30d, 90d) filter accurately relative to reference date
  const last7d = payMod.filterPaymentHistoryByDateRange(items, { datePreset: "7d", now: refNow });
  assert.deepEqual(
    last7d.map((i) => i.id),
    ["pay_recent_verified", "pay_recent_pending"]
  );

  const last30d = payMod.filterPaymentHistoryByDateRange(items, { datePreset: "30d", now: refNow });
  assert.deepEqual(
    last30d.map((i) => i.id),
    ["pay_recent_verified", "pay_recent_pending", "pay_mid_rejected"]
  );

  const last90d = payMod.filterPaymentHistoryByDateRange(items, { datePreset: "90d", now: refNow });
  assert.equal(last90d.length, 4);

  // 3. Custom inclusive From/To date filtering + open-ended ranges + inverted range detection
  const customRange = payMod.filterPaymentHistoryByDateRange(items, {
    startDate: "2026-11-10",
    endDate: "2026-11-24"
  });
  assert.deepEqual(
    customRange.map((i) => i.id),
    ["pay_recent_pending", "pay_mid_rejected"]
  );

  const startOnly = payMod.filterPaymentHistoryByDateRange(items, { startDate: "2026-11-25" });
  assert.deepEqual(startOnly.map((i) => i.id), ["pay_recent_verified"]);

  const endOnly = payMod.filterPaymentHistoryByDateRange(items, { endDate: "2026-10-01" });
  assert.deepEqual(endOnly.map((i) => i.id), ["pay_old_verified"]);

  const invertedNorm = payMod.normalizePaymentHistoryDateRange({
    startDate: "2026-11-28",
    endDate: "2026-11-01"
  });
  assert.equal(invertedNorm.isInvalidRange, true);
  assert.equal(
    payMod.filterPaymentHistoryByDateRange(items, { startDate: "2026-11-28", endDate: "2026-11-01" }).length,
    0
  );

  // 4. Combined date range + status filtering (Verified, Pending, Rejected)
  const combinedVerified = payMod.filterPaymentHistoryItems(items, {
    statusFilter: "verified",
    datePreset: "30d",
    now: refNow
  });
  assert.equal(combinedVerified.dateFilteredItems.length, 3);
  assert.deepEqual(combinedVerified.visibleItems.map((i) => i.id), ["pay_recent_verified"]);

  const combinedPending = payMod.filterPaymentHistoryItems(items, {
    statusFilter: "pending",
    startDate: "2026-11-01",
    endDate: "2026-11-29"
  });
  assert.deepEqual(combinedPending.visibleItems.map((i) => i.id), ["pay_recent_pending"]);

  const combinedRejected = payMod.filterPaymentHistoryItems(items, {
    statusFilter: "rejected",
    startDate: "2026-11-01",
    endDate: "2026-11-20"
  });
  assert.deepEqual(combinedRejected.visibleItems.map((i) => i.id), ["pay_mid_rejected"]);

  // 5. CSV export respects both status and date range filters and keeps strict UID isolation
  const filteredCsv = payMod.buildPaymentHistoryCsv({
    payments: samplePayments,
    currentUserUid: "cust_filter_1",
    statusFilter: "rejected",
    startDate: "2026-11-01",
    endDate: "2026-11-20",
    now: refNow
  });
  assert.equal(filteredCsv.rowCount, 1);
  assert.equal(
    filteredCsv.filename,
    "star-artist-payment-history-rejected-2026-11-01_to_2026-11-20-2026-11-29.csv"
  );
  assert.ok(filteredCsv.csv.includes("UTR202611100003"));
  assert.equal(filteredCsv.csv.includes("UTR202611270001"), false);
  assert.equal(filteredCsv.csv.includes("UTR_OTHER_LEAK"), false);

  // 6. Rendered Customer Portal HTML includes date presets, From/To inputs, status chips with scoped counts, active bar & reset
  const filteredHtml = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust_filter_1", email: "client@example.com", displayName: "Aarav" },
    payments: samplePayments,
    activeTab: "payment-history",
    paymentHistoryFilter: "verified",
    paymentHistoryDatePreset: "30d",
    paymentHistoryNow: refNow,
    t: tEn
  });

  assert.ok(filteredHtml.includes('data-payment-history-filter-toolbar="true"'));
  assert.ok(filteredHtml.includes('data-payment-history-date-preset="all"'));
  assert.ok(filteredHtml.includes('data-payment-history-date-preset="7d"'));
  assert.ok(filteredHtml.includes('data-payment-history-date-preset="30d"'));
  assert.ok(filteredHtml.includes('data-payment-history-date-preset="90d"'));
  assert.ok(filteredHtml.includes('id="portalPayHistoryStartDate"'));
  assert.ok(filteredHtml.includes('id="portalPayHistoryEndDate"'));
  assert.ok(filteredHtml.includes('data-payment-history-start-date="true"'));
  assert.ok(filteredHtml.includes('data-payment-history-end-date="true"'));
  assert.ok(filteredHtml.includes('data-payment-history-filter="verified"'));
  assert.ok(filteredHtml.includes('data-payment-history-filter="pending"'));
  assert.ok(filteredHtml.includes('data-payment-history-filter="rejected"'));
  assert.ok(filteredHtml.includes("All (3)"), "Status counts must reflect the active 30-day date window");
  assert.ok(filteredHtml.includes("Verified (1)"));
  assert.ok(filteredHtml.includes("Pending (1)"));
  assert.ok(filteredHtml.includes("Rejected (1)"));
  assert.ok(filteredHtml.includes('id="portalPayHistoryActiveFilterBar"'));
  assert.ok(filteredHtml.includes('id="portalPayHistoryResetFiltersBtn"'));
  assert.ok(filteredHtml.includes('data-payment-history-id="pay_recent_verified"'));
  assert.equal(filteredHtml.includes('data-payment-history-id="pay_old_verified"'), false);
  assert.equal(filteredHtml.includes("PRIVATE_OTHER_USER_TX"), false);

  // Invalid date range displays alert banner and Reset Filters CTA in empty card
  const invalidHtml = payMod.renderCustomerPaymentHistoryHtml({
    payments: samplePayments,
    currentUserUid: "cust_filter_1",
    startDate: "2026-11-28",
    endDate: "2026-11-05",
    t: tEn
  });
  assert.ok(invalidHtml.includes('id="portalPayHistoryDateRangeError"'));
  assert.ok(invalidHtml.includes('data-reset-payment-history-filters="true"'));

  // 7. app.js event wiring, bilingual EN/HI i18n keys, and CSS rules exist
  for (const token of [
    "portalPaymentHistoryDatePreset",
    "portalPaymentHistoryStartDate",
    "portalPaymentHistoryEndDate",
    "[data-payment-history-date-preset]",
    "[data-payment-history-start-date]",
    "[data-payment-history-end-date]",
    "[data-reset-payment-history-filters]"
  ]) {
    assert.ok(appJs.includes(token), `app.js missing Payment History filter wiring: ${token}`);
  }

  for (const key of [
    "portalPayHistoryDateRangeLabel",
    "portalPayHistoryDateAll",
    "portalPayHistoryDate7d",
    "portalPayHistoryDate30d",
    "portalPayHistoryDate90d",
    "portalPayHistoryFromDateLabel",
    "portalPayHistoryToDateLabel",
    "portalPayHistoryStatusFilterLabel",
    "portalPayHistoryResetFiltersBtn",
    "portalPayHistoryInvalidDateRange"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN key: ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI key: ${key}`);
  }

  for (const selector of [
    ".payment-history-filter-toolbar",
    ".payment-history-date-filter-row",
    ".payment-history-date-input",
    ".payment-history-status-chip",
    ".payment-history-active-filter-bar"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing Payment History filter rule: ${selector}`);
  }
});

test("About Us section provides bilingual English/Hindi mission, services, address, and contact details accessible from footer", async () => {
  const adminGuard = await import(pathToFileURL(path.join(webDir, "js/admin-guard.js")).href);
  const authGate = await import(pathToFileURL(path.join(webDir, "js/auth-gate.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  // 1. Public route registration & route guard resolution
  assert.ok(adminGuard.PUBLIC_ROUTES.includes("about"), "PUBLIC_ROUTES must include 'about'");
  assert.equal(adminGuard.extractRequestedRoute({ hash: "#about" }), "about");
  assert.equal(adminGuard.resolveSafeRoute({ requestedRoute: "about", isAdmin: false }).route, "about");
  assert.equal(adminGuard.resolveSafeRoute({ hash: "#about", isAdmin: false }).route, "about");

  // 2. Auth gate hides view-about when unauthenticated
  const hiddenViews = [];
  const fakeViewEl = (id) => ({
    id,
    attrs: {},
    hidden: false,
    classList: {
      toggle(cls, force) {
        if (cls === "hidden" && force) hiddenViews.push(id);
      }
    },
    setAttribute(k, v) {
      this.attrs[k] = v;
    }
  });
  const fakeViews = Object.fromEntries(
    ["view-home", "view-portal", "view-catalog", "view-booking", "view-models", "view-companies", "view-network", "view-gallery", "view-about", "view-admin"].map(
      (id) => [id, fakeViewEl(id)]
    )
  );
  const fakeDoc = {
    body: { classList: { toggle() {} }, dataset: {} },
    getElementById: (id) => fakeViews[id] || null
  };
  authGate.syncAuthGateDom(fakeDoc, { isAuthenticated: false, authResolved: true });
  assert.ok(hiddenViews.includes("view-about"), "syncAuthGateDom must hide view-about while locked");
  assert.equal(fakeViews["view-about"].hidden, true);
  assert.equal(fakeViews["view-about"].attrs["aria-hidden"], "true");

  // 3. Footer link & fail-closed About Us section markup in index.html
  assert.ok(
    html.includes('<a id="footerAboutUsLink" href="#about" data-route="about" data-i18n="navAbout">About Us</a>'),
    "Footer must expose an accessible About Us link targeting #about"
  );
  assert.ok(
    html.includes('<section id="view-about" class="view-section public-info-view hidden" hidden aria-hidden="true" aria-labelledby="aboutUsHeading">'),
    "view-about must ship fail-closed hidden with public-info-view in index.html"
  );
  for (const marker of [
    'id="aboutUsHeading"',
    'id="aboutLangEnBtn"',
    'id="aboutLangHiBtn"',
    'data-about-lang="en"',
    'data-about-lang="hi"',
    'id="aboutMissionCard"',
    'id="aboutServicesGrid"',
    'id="aboutAddressCard"',
    'id="aboutContactCard"',
    'id="aboutMapsLink"',
    'href="tel:+919812890081"',
    'href="https://wa.me/919541024098"',
    'href="mailto:chanderstudio0@gmail.com"',
    "Talwara Khurd, Tehsil Ellenabad, District Sirsa, Haryana, India - 125102."
  ]) {
    assert.ok(html.includes(marker), `index.html missing About Us element/detail: ${marker}`);
  }

  // 4. Complete bilingual English & Hindi content (mission, services, address, contact)
  const aboutKeys = [
    "navAbout",
    "aboutEyebrow",
    "aboutHeading",
    "aboutSubheading",
    "aboutLangSwitchLabel",
    "aboutMissionBadge",
    "aboutMissionTitle",
    "aboutMissionBody",
    "aboutMissionSecondary",
    "aboutHighlightCinema",
    "aboutHighlightTalent",
    "aboutHighlightBooking",
    "aboutHighlightHours",
    "aboutServicesEyebrow",
    "aboutServicesHeading",
    "aboutSvcPhotoTitle",
    "aboutSvcPhotoDesc",
    "aboutSvcCinemaTitle",
    "aboutSvcCinemaDesc",
    "aboutSvcModelTitle",
    "aboutSvcModelDesc",
    "aboutSvcBrandTitle",
    "aboutSvcBrandDesc",
    "aboutVisitTitle",
    "aboutAddressLabel",
    "aboutAddressFull",
    "aboutHoursLabel",
    "aboutHoursValue",
    "aboutOpenMapsBtn",
    "aboutContactTitle",
    "aboutContactSub",
    "aboutPhoneLabel",
    "aboutWhatsappLabel",
    "aboutEmailLabel",
    "aboutCallNowBtn",
    "aboutWhatsappBtn",
    "aboutBookCtaBtn",
    "aboutCatalogCtaBtn"
  ];
  for (const key of aboutKeys) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN translation for ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI translation for ${key}`);
  }
  assert.ok(i18nMod.TRANSLATIONS.en.aboutHeading.includes("STAR ARTIST STUDIO"));
  assert.ok(i18nMod.TRANSLATIONS.hi.aboutHeading.includes("स्टार आर्टिस्ट स्टूडियो"));
  assert.ok(i18nMod.TRANSLATIONS.en.aboutAddressFull.includes("125102"));
  assert.ok(i18nMod.TRANSLATIONS.hi.aboutAddressFull.includes("125102"));

  // 5. app.js routing, Maps link, and inline language toggle wiring
  for (const token of [
    '"about"',
    "aboutMapsLink",
    "[data-about-lang]"
  ]) {
    assert.ok(appJs.includes(token), `app.js missing About Us wiring: ${token}`);
  }

  // 6. Responsive mobile-friendly CSS rules
  for (const selector of [
    ".about-header",
    ".about-lang-switcher",
    ".about-mission-card",
    ".about-services-grid",
    ".about-contact-grid",
    ".about-contact-list",
    ".about-cta-row"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing About Us style rule: ${selector}`);
  }
});

test("Privacy Policy & Terms & Conditions (with separate Wedding Data Storage Policy & Cancellation/Refund Policy) work pre-login in Hindi/English from footer while keeping protected views locked", async () => {
  const adminGuard = await import(pathToFileURL(path.join(webDir, "js/admin-guard.js")).href);
  const authGate = await import(pathToFileURL(path.join(webDir, "js/auth-gate.js")).href);
  const legalPages = await import(pathToFileURL(path.join(webDir, "js/legal-pages.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");

  // 1. Public route registration & pre-sign-in allowlist
  for (const r of ["about", "privacy", "terms"]) {
    assert.ok(adminGuard.PUBLIC_ROUTES.includes(r), `PUBLIC_ROUTES must include '${r}'`);
    assert.equal(authGate.isPublicInfoRoute(r), true, `isPublicInfoRoute('${r}') must be true`);
    const access = authGate.resolveAuthenticatedAccess({
      requestedRoute: r,
      hash: `#${r}`,
      user: null,
      isAdmin: false
    });
    assert.equal(access.authenticated, false);
    assert.equal(access.isPublicInfoRoute, true, `Signed-out visitors must be allowed to view '${r}'`);
    assert.equal(access.route, r);
    assert.equal(access.redirectedToAuth, false);
  }

  // Protected studio routes remain strictly blocked before sign-in
  for (const locked of ["home", "portal", "booking", "admin"]) {
    const access = authGate.resolveAuthenticatedAccess({
      requestedRoute: locked,
      hash: `#${locked}`,
      user: null,
      isAdmin: false
    });
    assert.equal(access.isPublicInfoRoute, false, `Protected route '${locked}' must NEVER bypass auth gate`);
    assert.equal(access.redirectedToAuth, true);
  }

  // 2. syncAuthGateDom reveals ONLY the requested public info view while keeping all 9 protected views hidden
  const makeEl = (id) => {
    const cls = new Set();
    const attrs = {};
    return {
      id,
      hidden: false,
      classList: {
        toggle: (c, force) => (force ? cls.add(c) : cls.delete(c)),
        has: (c) => cls.has(c)
      },
      setAttribute: (k, v) => {
        attrs[k] = v;
      },
      attrs
    };
  };
  const allIds = [
    "view-auth",
    "view-home",
    "view-portal",
    "view-catalog",
    "view-booking",
    "view-models",
    "view-companies",
    "view-network",
    "view-gallery",
    "view-admin",
    "view-about",
    "view-privacy",
    "view-terms"
  ];
  const els = Object.fromEntries(allIds.map((id) => [id, makeEl(id)]));
  const bodyClasses = new Set();
  const fakeDoc = {
    body: {
      classList: {
        toggle: (c, force) => (force ? bodyClasses.add(c) : bodyClasses.delete(c)),
        has: (c) => bodyClasses.has(c)
      }
    },
    getElementById: (id) => els[id] || null
  };

  authGate.syncAuthGateDom(fakeDoc, {
    isAuthenticated: false,
    authResolved: true,
    publicInfoRoute: "terms"
  });
  assert.equal(bodyClasses.has("auth-gate-active"), true);
  assert.equal(bodyClasses.has("public-info-view-active"), true);
  assert.equal(els["view-auth"].hidden, true);
  assert.equal(els["view-terms"].hidden, false);
  assert.equal(els["view-privacy"].hidden, true);
  assert.equal(els["view-about"].hidden, true);
  for (const protectedId of [
    "view-home",
    "view-portal",
    "view-catalog",
    "view-booking",
    "view-models",
    "view-companies",
    "view-network",
    "view-gallery",
    "view-admin"
  ]) {
    assert.equal(els[protectedId].hidden, true, `${protectedId} must remain strictly hidden while viewing #terms signed out`);
  }

  // 3. Bilingual EN & HI HTML rendering for Privacy Policy and Terms & Conditions
  const privacyEn = legalPages.renderPrivacyPolicyHtml("en");
  const privacyHi = legalPages.renderPrivacyPolicyHtml("hi");
  assert.ok(privacyEn.includes("9812890081@ybl"));
  assert.ok(privacyEn.includes("chanderstudio0@gmail.com"));
  assert.ok(privacyHi.includes("गोपनीयता"));
  assert.ok(privacyHi.includes("9812890081@ybl"));

  const termsEn = legalPages.renderTermsConditionsHtml("en");
  const termsHi = legalPages.renderTermsConditionsHtml("hi");
  for (const sectionId of [
    'id="termsSectionGeneral"',
    'id="termsSectionWeddingStorage"',
    'id="termsSectionCancellationRefund"'
  ]) {
    assert.ok(termsEn.includes(sectionId), `EN Terms HTML missing section ${sectionId}`);
    assert.ok(termsHi.includes(sectionId), `HI Terms HTML missing section ${sectionId}`);
  }
  assert.ok(termsEn.includes("Wedding Data Storage Policy"));
  assert.ok(termsEn.includes("Cancellation &amp; Refund Policy"));
  assert.ok(termsHi.includes("वेडिंग डेटा स्टोरेज नीति"));
  assert.ok(termsHi.includes("रद्दीकरण और रिफंड नीति"));

  // 4. Footer links, fail-closed views, jump pills, and Back-to-Sign-In buttons in index.html
  for (const marker of [
    '<a id="footerAboutUsLink" href="#about" data-route="about" data-i18n="navAbout">About Us</a>',
    '<a id="footerPrivacyLink" href="#privacy" data-route="privacy" data-i18n="navPrivacy">Privacy Policy</a>',
    '<a id="footerTermsLink" href="#terms" data-route="terms" data-i18n="navTerms">Terms &amp; Conditions</a>',
    '<section id="view-privacy" class="view-section public-info-view hidden" hidden aria-hidden="true" aria-labelledby="privacyPolicyHeading">',
    '<section id="view-terms" class="view-section public-info-view hidden" hidden aria-hidden="true" aria-labelledby="termsConditionsHeading">',
    'id="aboutBackToSignInBtn"',
    'id="privacyBackToSignInBtn"',
    'id="termsBackToSignInBtn"',
    'id="privacyPolicyBody"',
    'id="termsConditionsBody"',
    'data-legal-jump="termsSectionGeneral"',
    'data-legal-jump="termsSectionWeddingStorage"',
    'data-legal-jump="termsSectionCancellationRefund"'
  ]) {
    assert.ok(html.includes(marker), `index.html missing legal page marker: ${marker}`);
  }

  // 5. Bilingual i18n keys, app.js wiring, SW precache, and Black & Gold CSS rules
  for (const key of [
    "navPrivacy",
    "navTerms",
    "publicInfoBackToSignIn",
    "privacyHeading",
    "termsHeading",
    "termsJumpGeneral",
    "termsJumpWeddingStorage",
    "termsJumpCancellationRefund"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN key: ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI key: ${key}`);
  }

  for (const token of [
    "renderPrivacyPolicyHtml",
    "renderTermsConditionsHtml",
    "isPublicInfoRoute",
    "[data-public-lang]",
    "[data-legal-jump]"
  ]) {
    assert.ok(appJs.includes(token), `app.js missing legal page wiring: ${token}`);
  }

  assert.ok(swJs.includes('"/js/legal-pages.js"'), "sw.js must precache /js/legal-pages.js");
  assert.ok(css.includes("body.auth-gate-active .view-section:not(#view-auth)"), "Existing fail-closed auth-gate CSS must remain intact");
  for (const selector of [
    "body.auth-gate-active.public-info-view-active .view-section.public-info-view:not(.hidden)",
    ".legal-jump-nav",
    ".legal-doc-stack",
    ".legal-section-banner-accent",
    ".legal-clause-card",
    ".public-info-cross-nav"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing legal page selector: ${selector}`);
  }
});

test("Payment portal displays subtle animated SVG success confirmation when a UTR transaction reference is saved (both inline card and Pay Now modal)", async () => {
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const portalMod = await import(pathToFileURL(path.join(webDir, "js/customer-portal.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const tHi = (k) => i18nMod.TRANSLATIONS.hi[k] || k;

  // 1. Bilingual confirmation strings exist in EN & HI
  assert.ok(i18nMod.TRANSLATIONS.en.payUtrSavedConfirmTitle, "Missing EN payUtrSavedConfirmTitle");
  assert.ok(i18nMod.TRANSLATIONS.hi.payUtrSavedConfirmTitle, "Missing HI payUtrSavedConfirmTitle");

  // 2. Pay Now modal success confirmation renders animated SVG checkmark
  const modalSuccessHtml = payMod.renderPortalPayNowModalBodyHtml({
    payments: [],
    currentUserUid: "cust_1",
    successReceipt: {
      paymentId: "pay_101",
      bookingTitle: "Editorial Fashion Shoot",
      payableAmount: 4500,
      utrNumber: "412345678901",
      paymentStatus: "Submitted for Verification"
    },
    t: tEn
  });
  assert.ok(modalSuccessHtml.includes('id="payNowSuccessState"'));
  assert.ok(modalSuccessHtml.includes('data-utr-saved-animation="true"'));
  assert.ok(modalSuccessHtml.includes('class="utr-success-svg"'));
  assert.ok(modalSuccessHtml.includes('class="utr-success-circle"'));
  assert.ok(modalSuccessHtml.includes('class="utr-success-check"'));

  // 3. Inline Customer Portal payment card renders animated confirmation banner for matching paymentId only
  const samplePayments = [
    {
      id: "pay_101",
      customerUid: "cust_1",
      paymentCategory: "model_advance",
      modelName: "Aarav",
      serviceType: "Fashion Editorial Shoot",
      shootDate: "2026-12-15",
      totalPrice: 15000,
      requiredAdvance: 4500,
      paidAmount: 0,
      remainingBalance: 15000,
      priceSetByAdmin: true,
      paymentStatus: "Submitted for Verification",
      bookingStatus: "Pending Verification",
      utrNumber: "412345678901"
    },
    {
      id: "pay_102",
      customerUid: "cust_1",
      paymentCategory: "wedding_booking",
      eventType: "Wedding Photography",
      shootDate: "2026-12-20",
      totalPrice: 50000,
      requiredAdvance: 12500,
      paidAmount: 0,
      remainingBalance: 50000,
      priceSetByAdmin: true,
      paymentStatus: "Payment Pending",
      bookingStatus: "Payment Pending"
    }
  ];

  const portalHtmlEn = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust_1", displayName: "Riya", email: "riya@example.com", emailVerified: true },
    payments: samplePayments,
    activeTab: "my-payments",
    recentUtrSuccess: { paymentId: "pay_101", utrNumber: "412345678901" },
    lang: "en",
    t: tEn
  });
  assert.ok(portalHtmlEn.includes('data-payment-id="pay_101" data-utr-just-saved="true"'));
  assert.ok(portalHtmlEn.includes('class="utr-saved-confirm-banner"'));
  assert.ok(portalHtmlEn.includes(i18nMod.TRANSLATIONS.en.payUtrSavedConfirmTitle));
  assert.ok(portalHtmlEn.includes("412345678901"));
  assert.ok(!portalHtmlEn.includes('data-payment-id="pay_102" data-utr-just-saved="true"'));

  const portalHtmlHi = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust_1", displayName: "Riya", email: "riya@example.com", emailVerified: true },
    payments: samplePayments,
    activeTab: "my-payments",
    recentUtrSuccess: { paymentId: "pay_101", utrNumber: "412345678901" },
    lang: "hi",
    t: tHi
  });
  assert.ok(portalHtmlHi.includes(i18nMod.TRANSLATIONS.hi.payUtrSavedConfirmTitle));

  // 4. app.js triggers visual confirmation in both inline UTR form and Pay Now modal
  assert.ok(appJs.includes("function triggerUtrSavedVisualConfirmation("));
  assert.ok(appJs.includes("recentUtrSuccess: state.recentUtrSuccess"));

  // 5. CSS defines subtle keyframes and reduced-motion accessibility fallback
  for (const cssToken of [
    "@keyframes utrSuccessCardReveal",
    "@keyframes utrSuccessBadgePop",
    "@keyframes utrSuccessRingHalo",
    "@keyframes utrSuccessCircleDraw",
    "@keyframes utrSuccessCheckDraw",
    "@keyframes utrCardBorderGlow",
    ".utr-saved-confirm-banner",
    ".payment-record-card.is-utr-just-saved",
    "@media (prefers-reduced-motion: reduce)"
  ]) {
    assert.ok(css.includes(cssToken), `styles.css missing UTR success animation rule: ${cssToken}`);
  }
});

test("portalQrScannerModal catches canvas context acquisition and adminSavePaymentSettings exceptions with user-friendly UI error messages", async () => {
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  // 1. Bilingual EN & HI friendly error keys exist
  const errKeys = [
    "portalScanQrCanvasUnavailableError",
    "portalScanQrCanvasProcessError",
    "portalScanQrSaveSettingsError",
    "portalScanQrPermissionSaveError"
  ];
  for (const key of errKeys) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN translation for ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI translation for ${key}`);
  }

  // 2. Extract and run getFriendlyQrProcessingErrorMessage + reportPortalQrScannerUiError + startPortalQrLiveCamera
  const helperStart = appJs.indexOf("function getFriendlyQrProcessingErrorMessage(");
  const helperEnd = appJs.indexOf("function setPortalQrConfirmPaymentState(");
  assert.ok(helperStart > 0 && helperEnd > helperStart, "Missing QR error helper functions in app.js");
  const helperCode = appJs.slice(helperStart, helperEnd);

  const camStart = appJs.indexOf("function startPortalQrLiveCamera()");
  const camEnd = appJs.indexOf("function openPortalQrScannerModal(");
  assert.ok(camStart > 0 && camEnd > camStart, "Missing startPortalQrLiveCamera in app.js");
  const camCode = appJs.slice(camStart, camEnd);

  const makeEl = (hidden = true) => {
    const cls = new Set(hidden ? ["hidden"] : []);
    return {
      textContent: "",
      innerHTML: "",
      disabled: false,
      scrollIntoView: () => {},
      setAttribute: () => {},
      classList: {
        add: (c) => cls.add(c),
        remove: (c) => cls.delete(c),
        contains: (c) => cls.has(c)
      }
    };
  };

  let throwingCanvasMode = true;
  const els = {
    portalQrPermissionNotice: makeEl(true),
    portalQrLiveScannerPane: makeEl(false),
    portalQrScannerVideo: makeEl(false),
    portalQrScannerCanvas: {
      getContext: () => {
        if (throwingCanvasMode) {
          throw new Error("Hardware canvas 2D context blocked");
        }
        return null;
      }
    },
    portalQrScannerStatus: makeEl(false),
    portalQrScannerError: makeEl(true)
  };
  const toasts = [];
  let controllerCreated = false;
  const mockDocument = { getElementById: (id) => els[id] || null };
  const t = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const state = { user: { uid: "u1", emailVerified: true }, portalScannedUpiPayment: null };
  let portalQrScannerController = null;
  const isAuthenticatedMember = () => true;
  const setPortalQrConfirmPaymentState = () => {};
  const showToast = (msg) => toasts.push(msg);
  const createCameraQrScannerController = () => {
    controllerCreated = true;
    return { start: () => {}, stop: () => {} };
  };
  const handleScannedQrCodeInModal = () => {};

  const harness = new Function(
    "document",
    "t",
    "state",
    "portalQrScannerController",
    "isAuthenticatedMember",
    "setPortalQrConfirmPaymentState",
    "showToast",
    "createCameraQrScannerController",
    "handleScannedQrCodeInModal",
    `${helperCode}\n${camCode}\nreturn { getFriendlyQrProcessingErrorMessage, reportPortalQrScannerUiError, startPortalQrLiveCamera };`
  );

  const {
    getFriendlyQrProcessingErrorMessage,
    reportPortalQrScannerUiError,
    startPortalQrLiveCamera
  } = harness(
    mockDocument,
    t,
    state,
    portalQrScannerController,
    isAuthenticatedMember,
    setPortalQrConfirmPaymentState,
    showToast,
    createCameraQrScannerController,
    handleScannedQrCodeInModal
  );

  // 2a. Canvas getContext throwing an exception surfaces user-friendly UI error in #portalQrScannerError
  throwingCanvasMode = true;
  startPortalQrLiveCamera();
  assert.equal(controllerCreated, false, "Should not start camera controller if canvas context acquisition throws");
  assert.equal(els.portalQrScannerError.classList.contains("hidden"), false, "UI error box must be revealed");
  assert.equal(
    els.portalQrScannerError.textContent,
    i18nMod.TRANSLATIONS.en.portalScanQrCanvasUnavailableError
  );
  assert.equal(toasts[toasts.length - 1], i18nMod.TRANSLATIONS.en.portalScanQrCanvasUnavailableError);

  // 2b. Canvas getContext returning null also surfaces user-friendly UI error
  throwingCanvasMode = false;
  els.portalQrScannerError.textContent = "";
  els.portalQrScannerError.classList.add("hidden");
  startPortalQrLiveCamera();
  assert.equal(els.portalQrScannerError.classList.contains("hidden"), false);
  assert.equal(
    els.portalQrScannerError.textContent,
    i18nMod.TRANSLATIONS.en.portalScanQrCanvasUnavailableError
  );

  // 2c. adminSavePaymentSettings errors map cleanly to user-friendly UI messages
  const permErr = Object.assign(new Error("Missing or insufficient permissions."), {
    code: "permission-denied"
  });
  const permMsg = reportPortalQrScannerUiError(permErr, "adminSavePaymentSettings");
  assert.equal(permMsg, i18nMod.TRANSLATIONS.en.portalScanQrPermissionSaveError);
  assert.equal(els.portalQrScannerError.textContent, i18nMod.TRANSLATIONS.en.portalScanQrPermissionSaveError);

  const genericSaveMsg = getFriendlyQrProcessingErrorMessage(
    new Error("Firestore unavailable"),
    "adminSavePaymentSettings"
  );
  assert.equal(genericSaveMsg, i18nMod.TRANSLATIONS.en.portalScanQrSaveSettingsError);

  // 3. Verify dedicated try/catch blocks exist in #portalQrFallbackFile, #adminUpiQrFile, and #adminPaymentSettingsForm
  assert.ok(appJs.includes('reportPortalQrScannerUiError(canvasContextErr, "canvas_context"'));
  assert.ok(appJs.includes('reportPortalQrScannerUiError(saveErr, "adminSavePaymentSettings"'));
  assert.ok(appJs.includes('getFriendlyQrProcessingErrorMessage(saveErr, "adminSavePaymentSettings")'));
  assert.ok(appJs.includes('getFriendlyQrProcessingErrorMessage(err, "adminSavePaymentSettings")'));
});

test("portalQrScannerModal displays visual status banner #portalQrScannerStatusDisplay above camera preview across Processing, Analyzing, QR Found, and Error states", async () => {
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  // 1. HTML stacks #portalQrScannerStatusDisplay above #portalQrViewfinder inside #portalQrLiveScannerPane (non-overlapping flex-column)
  const modalIdx = html.indexOf('id="portalQrScannerModal"');
  const livePaneIdx = html.indexOf('id="portalQrLiveScannerPane"');
  const statusDisplayIdx = html.indexOf('id="portalQrScannerStatusDisplay"');
  const viewfinderIdx = html.indexOf('id="portalQrViewfinder"');
  const overlayIdx = html.indexOf('class="portal-qr-viewfinder-overlay"');
  const reticleIdx = html.indexOf('id="portalQrScannerReticle"');
  const analyzingBelowIdx = html.indexOf('id="portalQrAnalyzingIndicator"');
  assert.ok(modalIdx > 0, "Missing #portalQrScannerModal");
  assert.ok(livePaneIdx > modalIdx, "Missing #portalQrLiveScannerPane inside modal");
  assert.ok(
    statusDisplayIdx > livePaneIdx && statusDisplayIdx < viewfinderIdx,
    "#portalQrScannerStatusDisplay must stack cleanly above #portalQrViewfinder inside #portalQrLiveScannerPane"
  );
  assert.ok(
    overlayIdx > viewfinderIdx && reticleIdx > overlayIdx && reticleIdx < analyzingBelowIdx,
    "#portalQrScannerReticle must sit centered inside #portalQrViewfinder (.portal-qr-viewfinder-overlay)"
  );

  // 2. Bilingual EN & HI status strings exist
  for (const key of [
    "portalScanQrStatusReady",
    "portalScanQrStatusAnalyzing",
    "portalScanQrStatusProcessing",
    "portalScanQrStatusFound",
    "portalScanQrStatusError"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN key ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI key ${key}`);
  }

  // 3. Execute setPortalQrScannerStatusDisplay and verify DOM transitions
  const fnStart = appJs.indexOf("function setPortalQrScannerStatusDisplay(");
  const fnEnd = appJs.indexOf("function showPortalQrValidationError(");
  assert.ok(fnStart > 0 && fnEnd > fnStart, "Missing setPortalQrScannerStatusDisplay in app.js");
  const fnSrc = appJs.slice(fnStart, fnEnd);

  const classes = new Set(["portal-qr-status-display", "is-idle"]);
  const reticleClasses = new Set(["portal-qr-reticle"]);
  const attrs = {};
  const modalAttrs = {};
  const textSpan = { textContent: "Ready to scan" };
  const displayEl = {
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c)
    },
    setAttribute: (k, v) => {
      attrs[k] = v;
    },
    querySelector: (sel) => (sel === ".portal-qr-status-display-text" ? textSpan : null)
  };
  const reticleEl = {
    classList: {
      add: (c) => reticleClasses.add(c),
      remove: (c) => reticleClasses.delete(c),
      contains: (c) => reticleClasses.has(c)
    }
  };
  const modalEl = {
    setAttribute: (k, v) => {
      modalAttrs[k] = v;
    }
  };
  const mockDoc = {
    getElementById: (id) =>
      id === "portalQrScannerStatusDisplay"
        ? displayEl
        : id === "portalQrScannerReticle"
          ? reticleEl
          : id === "portalQrScannerModal"
            ? modalEl
            : null
  };
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const setStatus = new Function("document", "t", `${fnSrc}\nreturn setPortalQrScannerStatusDisplay;`)(
    mockDoc,
    tEn
  );

  setStatus("processing");
  assert.equal(textSpan.textContent, "Processing...");
  assert.equal(attrs["data-status-state"], "processing");
  assert.equal(classes.has("is-processing"), true);
  assert.equal(classes.has("is-idle"), false);
  assert.equal(reticleClasses.has("is-analyzing"), false, "Reticle must not pulse in processing state");

  setStatus("analyzing");
  assert.equal(textSpan.textContent, "Analyzing...");
  assert.equal(attrs["data-status-state"], "analyzing");
  assert.equal(modalAttrs["data-scanner-state"], "analyzing");
  assert.equal(classes.has("is-analyzing"), true);
  assert.equal(classes.has("is-processing"), false);
  assert.equal(reticleClasses.has("is-analyzing"), true, "Reticle must enable pulsing border in analyzing state");

  setStatus("found");
  assert.equal(textSpan.textContent, "QR Found");
  assert.equal(attrs["data-status-state"], "found");
  assert.equal(classes.has("is-found"), true);
  assert.equal(reticleClasses.has("is-analyzing"), false, "Reticle must stop pulsing once QR is found");

  setStatus("error");
  assert.equal(textSpan.textContent, "Scan Failed");
  assert.equal(attrs["data-status-state"], "error");
  assert.equal(classes.has("is-error"), true);
  assert.equal(reticleClasses.has("is-analyzing"), false, "Reticle must stop pulsing in error state");

  // 4. CSS styles for centered viewfinder overlay, status bar above reticle, and analyzing reticle border pulse exist
  assert.ok(html.includes('class="portal-qr-status-bar"'), "HTML missing centered .portal-qr-status-bar wrapper");
  assert.ok(html.includes('id="portalQrScannerReticle"'), "HTML missing #portalQrScannerReticle");
  for (const selector of [
    "#portalQrScannerModal .portal-qr-live-pane",
    "#portalQrScannerModal .portal-qr-viewfinder",
    "#portalQrScannerModal .portal-qr-viewfinder-overlay",
    "#portalQrScannerModal .portal-qr-status-bar",
    "#portalQrScannerModal .portal-qr-status-display",
    "#portalQrScannerModal .portal-qr-status-display-text",
    "#portalQrScannerModal .portal-qr-reticle.is-analyzing",
    "@keyframes portalQrReticleBorderPulse",
    ".portal-qr-status-display",
    ".portal-qr-status-display.is-analyzing",
    ".portal-qr-status-display.is-processing",
    ".portal-qr-status-display.is-found",
    ".portal-qr-status-display.is-error"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing ${selector}`);
  }
});

test("portalQrScannerModal enforces 2-second error cooldown / debouncing in QR detection loop to keep UI stable after errors", async () => {
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  assert.ok(
    appJs.includes("const PORTAL_QR_ERROR_COOLDOWN_MS = 2000;"),
    "app.js must define 2-second (2000ms) cooldown constant"
  );

  const helperStart = appJs.indexOf("function getFriendlyQrProcessingErrorMessage(");
  const helperEnd = appJs.indexOf("function setPortalQrConfirmPaymentState(");
  const camStart = appJs.indexOf("function startPortalQrLiveCamera()");
  const camEnd = appJs.indexOf("function openPortalQrScannerModal(");
  assert.ok(helperStart > 0 && helperEnd > helperStart);
  assert.ok(camStart > 0 && camEnd > camStart);

  const makeEl = (hidden = true) => {
    const cls = new Set(hidden ? ["hidden"] : []);
    const attrs = {};
    const textSpan = { textContent: "" };
    return {
      textContent: "",
      innerHTML: "",
      attrs,
      textSpan,
      scrollIntoView: () => {},
      setAttribute: (k, v) => {
        attrs[k] = v;
      },
      querySelector: (sel) => (sel === ".portal-qr-status-display-text" ? textSpan : null),
      classList: {
        add: (c) => cls.add(c),
        remove: (c) => cls.delete(c),
        contains: (c) => cls.has(c)
      }
    };
  };

  const els = {
    portalQrPermissionNotice: makeEl(true),
    portalQrLiveScannerPane: makeEl(false),
    portalQrScannerVideo: makeEl(false),
    portalQrScannerCanvas: { getContext: () => ({}) },
    portalQrScannerReticle: makeEl(false),
    portalQrAnalyzingIndicator: makeEl(true),
    portalQrScannerModal: makeEl(false),
    portalQrScannerStatus: makeEl(false),
    portalQrScannerStatusDisplay: makeEl(false),
    portalQrScannerError: makeEl(true)
  };
  let capturedCallbacks = null;
  let detectHandlerCalls = 0;
  let nextValidationResult = { valid: false, error: "Invalid QR" };
  const state = { user: { uid: "u1", emailVerified: true }, portalScannedUpiPayment: null };
  let portalQrScannerController = null;

  const harness = new Function(
    "document",
    "t",
    "state",
    "portalQrScannerController",
    "isAuthenticatedMember",
    "setPortalQrConfirmPaymentState",
    "showToast",
    "createCameraQrScannerController",
    "handleScannedQrCodeInModal",
    `${appJs.slice(helperStart, helperEnd)}\n${appJs.slice(camStart, camEnd)}\nreturn { PORTAL_QR_ERROR_COOLDOWN_MS, startPortalQrLiveCamera, isPortalQrScannerInErrorCooldown, clearPortalQrErrorCooldown };`
  );

  const {
    PORTAL_QR_ERROR_COOLDOWN_MS,
    startPortalQrLiveCamera,
    isPortalQrScannerInErrorCooldown,
    clearPortalQrErrorCooldown
  } = harness(
    { getElementById: (id) => els[id] || null },
    (k) => i18nMod.TRANSLATIONS.en[k] || k,
    state,
    portalQrScannerController,
    () => true,
    () => {},
    () => {},
    (opts) => {
      capturedCallbacks = opts;
      return { start: () => {}, stop: () => {} };
    },
    () => {
      detectHandlerCalls += 1;
      return nextValidationResult;
    }
  );

  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const viewfinderCloseIdx = html.indexOf('id="portalQrViewfinder"');
  const analyzingBelowIdx = html.indexOf('id="portalQrAnalyzingIndicator"');
  const statusBelowIdx = html.indexOf('id="portalQrScannerStatus"');
  assert.ok(
    viewfinderCloseIdx > 0 && analyzingBelowIdx > viewfinderCloseIdx && analyzingBelowIdx < statusBelowIdx,
    "#portalQrAnalyzingIndicator must appear directly below the camera feed (#portalQrViewfinder)"
  );

  assert.ok(
    appJs.slice(camStart, camEnd).includes('typeof navigator !== "undefined"'),
    "startPortalQrLiveCamera must guard navigator access with typeof navigator !== 'undefined' for Node 20 / non-browser safety"
  );
  assert.equal(PORTAL_QR_ERROR_COOLDOWN_MS, 2000);

  // Execute startPortalQrLiveCamera() with globalThis.navigator absent to mirror Node.js 20 CI
  const origNavigatorDesc = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  if (origNavigatorDesc && origNavigatorDesc.configurable) {
    delete globalThis.navigator;
  }
  try {
    startPortalQrLiveCamera();
  } finally {
    if (origNavigatorDesc) {
      Object.defineProperty(globalThis, "navigator", origNavigatorDesc);
    }
  }
  assert.ok(capturedCallbacks, "Camera scanner controller callbacks must be registered");
  assert.equal(typeof capturedCallbacks.onScanAttempt, "function", "onScanAttempt callback must be wired");

  // 0. Detection attempt immediately reveals Analyzing indicator below feed and pulses reticle border
  capturedCallbacks.onScanAttempt();
  assert.equal(els.portalQrAnalyzingIndicator.classList.contains("hidden"), false);
  assert.equal(els.portalQrScannerReticle.classList.contains("is-analyzing"), true);
  assert.equal(els.portalQrScannerStatusDisplay.attrs["data-status-state"], "analyzing");

  // 1. Trigger a camera error -> starts 2-second cooldown, hides Analyzing indicator, stops reticle pulse
  capturedCallbacks.onError("Camera frame decode error");
  assert.equal(isPortalQrScannerInErrorCooldown(), true, "2s cooldown must be active immediately after error");
  assert.equal(els.portalQrScannerError.textContent, "Camera frame decode error");
  assert.equal(els.portalQrScannerStatusDisplay.attrs["data-status-state"], "error");
  assert.equal(els.portalQrAnalyzingIndicator.classList.contains("hidden"), true);
  assert.equal(els.portalQrScannerReticle.classList.contains("is-analyzing"), false);

  // 2. Repetitive onError, onStatus, onScanAttempt, and onDetected during cooldown are debounced so UI stays stable
  capturedCallbacks.onScanAttempt();
  assert.equal(
    els.portalQrScannerReticle.classList.contains("is-analyzing"),
    false,
    "onScanAttempt during cooldown must not override error state"
  );
  capturedCallbacks.onError("Second rapid error that must be ignored");
  assert.equal(
    els.portalQrScannerError.textContent,
    "Camera frame decode error",
    "Repetitive error during cooldown must not overwrite existing error message"
  );
  capturedCallbacks.onStatus("Point your camera at the QR code...");
  assert.equal(
    els.portalQrScannerStatusDisplay.attrs["data-status-state"],
    "error",
    "onStatus during cooldown must not clobber error feedback status display"
  );
  capturedCallbacks.onDetected("upi://pay?pa=9812890081@ybl");
  assert.equal(detectHandlerCalls, 0, "onDetected must be debounced during active 2s error cooldown");

  // 3. After cooldown expires, normal detection resumes and handles valid QR
  state.portalQrErrorCooldownUntil = Date.now() - 1;
  assert.equal(isPortalQrScannerInErrorCooldown(), false);
  nextValidationResult = { valid: true };
  capturedCallbacks.onDetected("upi://pay?pa=9812890081@ybl");
  assert.equal(detectHandlerCalls, 1, "onDetected must resume after 2s cooldown expires");
  assert.equal(els.portalQrScannerStatusDisplay.attrs["data-status-state"], "found");

  // 4. Invalid QR detection also activates 2s cooldown and blocks immediate repeat
  nextValidationResult = { valid: false, error: "Mismatch" };
  capturedCallbacks.onDetected("upi://pay?pa=fraud@ybl");
  assert.equal(detectHandlerCalls, 2);
  assert.equal(isPortalQrScannerInErrorCooldown(), true);
  capturedCallbacks.onDetected("upi://pay?pa=fraud@ybl");
  assert.equal(detectHandlerCalls, 2, "Immediate repeat scan after invalid QR must be debounced");

  clearPortalQrErrorCooldown();
});

test("portalQrScannerModal provides Flashlight toggle button and controls camera torch mode during QR scanning", async () => {
  const scannerMod = await import(pathToFileURL(path.join(webDir, "js/qr-pay-scanner.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  // 1. HTML contains #portalQrFlashlightBtn inside #portalQrScannerModal
  const modalIdx = html.indexOf('id="portalQrScannerModal"');
  const flashBtnIdx = html.indexOf('id="portalQrFlashlightBtn"');
  const retryBtnIdx = html.indexOf('id="portalQrRetryCameraBtn"');
  assert.ok(modalIdx > 0 && flashBtnIdx > modalIdx && flashBtnIdx < retryBtnIdx);

  // 2. CSS contains flashlight active and disabled styles scoped to #portalQrScannerModal
  for (const selector of [
    "#portalQrScannerModal .portal-qr-flashlight-btn",
    "#portalQrScannerModal .portal-qr-flashlight-btn.is-active",
    "#portalQrScannerModal .portal-qr-flashlight-btn:disabled"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing ${selector}`);
  }

  // 3. EN & HI translations exist
  for (const key of [
    "portalScanQrFlashlightOffBtn",
    "portalScanQrFlashlightOnBtn",
    "portalScanQrFlashlightUnavailableTitle",
    "portalScanQrFlashlightUnsupportedToast"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN key ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI key ${key}`);
  }

  // 4. Camera scanner controller toggles hardware torch via MediaStreamTrack.applyConstraints and disables on stop
  const appliedConstraints = [];
  let trackStopped = false;
  const torchStates = [];
  const fakeTrack = {
    kind: "video",
    getCapabilities: () => ({ torch: true }),
    applyConstraints: async (c) => {
      appliedConstraints.push(c);
    },
    stop: () => {
      trackStopped = true;
    }
  };
  const fakeStream = {
    getVideoTracks: () => [fakeTrack],
    getTracks: () => [fakeTrack]
  };
  const controller = scannerMod.createCameraQrScannerController({
    videoEl: { play: async () => {}, pause: () => {}, setAttribute: () => {}, videoWidth: 0, videoHeight: 0 },
    canvasEl: { getContext: () => ({ drawImage: () => {}, getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }) }) },
    getUserMedia: async () => fakeStream,
    customDecoder: () => "",
    onTorchChange: (st) => torchStates.push(st),
    scanIntervalMs: 5000
  });

  const started = await controller.start();
  assert.equal(started, true);
  assert.equal(controller.isTorchSupported(), true);
  assert.equal(controller.isTorchEnabled(), false);

  const onRes = await controller.toggleTorch();
  assert.equal(onRes.ok, true);
  assert.equal(onRes.enabled, true);
  assert.equal(controller.isTorchEnabled(), true);
  assert.deepEqual(appliedConstraints[0], { advanced: [{ torch: true }] });

  const offRes = await controller.toggleTorch();
  assert.equal(offRes.ok, true);
  assert.equal(offRes.enabled, false);
  assert.equal(controller.isTorchEnabled(), false);
  assert.deepEqual(appliedConstraints[1], { advanced: [{ torch: false }] });

  // Turn back on, then stop() -> must turn torch off and stop tracks
  await controller.setTorch(true);
  controller.stop();
  assert.equal(trackStopped, true);
  assert.equal(controller.isTorchEnabled(), false);
  assert.deepEqual(appliedConstraints[appliedConstraints.length - 1], { advanced: [{ torch: false }] });
  assert.equal(torchStates[torchStates.length - 1].enabled, false);

  // 5. Verify setPortalQrFlashlightButtonState updates UI attributes and labels cleanly
  const fnStart = appJs.indexOf("function setPortalQrFlashlightButtonState(");
  const fnEnd = appJs.indexOf("function setPortalQrScannerStatusDisplay(");
  assert.ok(fnStart > 0 && fnEnd > fnStart);
  const btnClasses = new Set(["portal-qr-flashlight-btn"]);
  const btnAttrs = {};
  const labelSpan = { textContent: "Flashlight" };
  const mockBtn = {
    disabled: true,
    setAttribute: (k, v) => {
      btnAttrs[k] = v;
    },
    removeAttribute: (k) => {
      delete btnAttrs[k];
    },
    classList: {
      toggle: (cls, force) => {
        if (force) btnClasses.add(cls);
        else btnClasses.delete(cls);
      }
    },
    querySelector: (sel) => (sel === ".portal-qr-flashlight-label" ? labelSpan : null)
  };
  const setFlashUi = new Function(
    "document",
    "t",
    `${appJs.slice(fnStart, fnEnd)}\nreturn setPortalQrFlashlightButtonState;`
  )(
    { getElementById: (id) => (id === "portalQrFlashlightBtn" ? mockBtn : null) },
    (k) => i18nMod.TRANSLATIONS.en[k] || k
  );

  setFlashUi({ supported: true, enabled: false });
  assert.equal(mockBtn.disabled, false);
  assert.equal(btnAttrs["aria-pressed"], "false");
  assert.equal(btnAttrs["data-torch-state"], "off");
  assert.equal(labelSpan.textContent, "Flashlight");

  setFlashUi({ supported: true, enabled: true });
  assert.equal(mockBtn.disabled, false);
  assert.equal(btnAttrs["aria-pressed"], "true");
  assert.equal(btnAttrs["data-torch-state"], "on");
  assert.equal(btnClasses.has("is-active"), true);
  assert.equal(labelSpan.textContent, "Flashlight: On");

  setFlashUi({ supported: false, enabled: false });
  assert.equal(mockBtn.disabled, true);
  assert.equal(btnAttrs["aria-disabled"], "true");
  assert.equal(btnAttrs["data-torch-state"], "unavailable");
  assert.equal(btnClasses.has("is-active"), false);
  assert.equal(btnClasses.has("is-unavailable"), true);

  // 6. Verify unsupported camera disables torch and late post-play capability detection enables it
  const unsupportedTrack = {
    kind: "video",
    getCapabilities: () => ({ torch: false }),
    applyConstraints: async () => {},
    stop: () => {}
  };
  const unsupportedController = scannerMod.createCameraQrScannerController({
    videoEl: { play: async () => {}, pause: () => {}, setAttribute: () => {}, videoWidth: 0, videoHeight: 0 },
    canvasEl: { getContext: () => ({}) },
    getUserMedia: async () => ({ getVideoTracks: () => [unsupportedTrack], getTracks: () => [unsupportedTrack] }),
    customDecoder: () => "",
    scanIntervalMs: 5000
  });
  await unsupportedController.start();
  assert.equal(unsupportedController.isTorchSupported(), false, "Camera reporting torch: false must disable flashlight");
  unsupportedController.stop();

  let played = false;
  const lateTorchEvents = [];
  const lateTrack = {
    kind: "video",
    getCapabilities: () => (played ? { torch: true } : {}),
    applyConstraints: async () => {},
    stop: () => {}
  };
  const lateController = scannerMod.createCameraQrScannerController({
    videoEl: {
      play: async () => {
        played = true;
      },
      pause: () => {},
      setAttribute: () => {},
      videoWidth: 0,
      videoHeight: 0
    },
    canvasEl: { getContext: () => ({}) },
    getUserMedia: async () => ({ getVideoTracks: () => [lateTrack], getTracks: () => [lateTrack] }),
    customDecoder: () => "",
    onTorchChange: (st) => lateTorchEvents.push(st),
    scanIntervalMs: 5000
  });
  await lateController.start();
  assert.equal(lateController.isTorchSupported(), true, "Torch support populated after video.play() must be detected");
  assert.equal(lateTorchEvents[lateTorchEvents.length - 1].supported, true);
  lateController.stop();
});

test("portalQrScannerModal stops camera feed automatically on valid QR, displays success state UI, and centers .portal-qr-live-pane with column Flexbox", async () => {
  const payMod = await import(pathToFileURL(path.join(webDir, "js/payment-system.js")).href);
  const scannerMod = await import(pathToFileURL(path.join(webDir, "js/qr-pay-scanner.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  // 1. Verify .portal-qr-live-pane applies column-directed Flexbox centering in both scoped and base rules
  const scopedLivePaneRule = css.match(/#portalQrScannerModal\s+\.portal-qr-live-pane\s*\{[^}]+\}/);
  const baseLivePaneRule = css.match(/\n\.portal-qr-live-pane\s*\{[^}]+\}/);
  assert.ok(scopedLivePaneRule, "Missing #portalQrScannerModal .portal-qr-live-pane CSS rule");
  assert.ok(baseLivePaneRule, "Missing base .portal-qr-live-pane CSS rule");
  for (const ruleText of [scopedLivePaneRule[0], baseLivePaneRule[0]]) {
    assert.match(ruleText, /display:\s*flex;/);
    assert.match(ruleText, /flex-direction:\s*column;/);
    assert.match(ruleText, /align-items:\s*center;/);
    assert.match(ruleText, /justify-content:\s*center;/);
  }

  // 2. Verify #portalQrSuccessState exists in HTML and styles.css
  assert.ok(html.includes('id="portalQrSuccessState"'), "Missing #portalQrSuccessState in index.html");
  assert.ok(html.includes('id="portalQrScanAgainBtn"'), "Missing #portalQrScanAgainBtn in index.html");
  assert.ok(css.includes("#portalQrScannerModal .portal-qr-success-state"), "Missing success state CSS");

  // 3. Execute handleScannedQrCodeInModal and verify camera tracks + controller stop and success UI activates
  const startIdx = appJs.indexOf("function validateScannedOfficialStudioUpiQr");
  const endIdx = appJs.indexOf("function applyScannedUpiPaymentDetails", startIdx);
  assert.ok(startIdx > 0 && endIdx > startIdx);
  const src = appJs.slice(startIdx, endIdx);

  const makeEl = (hidden = false) => {
    const cls = new Set(hidden ? ["hidden"] : []);
    const attrs = {};
    return {
      textContent: "",
      innerHTML: "",
      disabled: false,
      attrs,
      classList: {
        add: (c) => cls.add(c),
        remove: (c) => cls.delete(c),
        contains: (c) => cls.has(c)
      },
      setAttribute: (k, v) => {
        attrs[k] = String(v);
      },
      focus: () => {}
    };
  };

  let controllerStopped = false;
  let trackStopped = false;
  let videoPaused = false;
  const fakeVideo = {
    srcObject: {
      getTracks: () => [
        {
          stop: () => {
            trackStopped = true;
          }
        }
      ]
    },
    pause: () => {
      videoPaused = true;
    }
  };
  const els = {
    portalQrScannerModal: makeEl(false),
    portalQrLiveScannerPane: makeEl(false),
    portalQrSuccessState: makeEl(true),
    portalQrSuccessMeta: makeEl(false),
    portalQrScannerVideo: fakeVideo,
    portalQrConfirmPaymentBtn: makeEl(false),
    portalQrVerifiedSummary: makeEl(true),
    portalQrScannerError: makeEl(true),
    portalQrScannerStatus: makeEl(false),
    portalQrScannerStatusDisplay: makeEl(false)
  };
  let controllerRef = {
    stop: () => {
      controllerStopped = true;
    }
  };
  const fakeState = { portalScannedUpiPayment: null, portalPendingScannedQr: null, user: { uid: "u1" } };

  const runner = new Function(
    "OFFICIAL_STUDIO_UPI_ID",
    "parseUpiPaymentQrDetails",
    "document",
    "state",
    "showToast",
    "t",
    "portalQrScannerController",
    `${src}\nreturn { handleScannedQrCodeInModal, getController: () => portalQrScannerController };`
  );
  const { handleScannedQrCodeInModal, getController } = runner(
    payMod.OFFICIAL_STUDIO_UPI_ID,
    scannerMod.parseUpiPaymentQrDetails,
    { getElementById: (id) => els[id] || null },
    fakeState,
    () => {},
    (k) => i18nMod.TRANSLATIONS.en[k] || k,
    controllerRef
  );

  const res = handleScannedQrCodeInModal("upi://pay?pa=9812890081@ybl&pn=STAR%20ARTIST%20STUDIO&am=2500&cu=INR");
  assert.equal(res.valid, true);
  assert.equal(controllerStopped, true, "Camera controller must stop immediately on valid QR");
  assert.equal(getController(), null, "Camera controller reference must be cleared");
  assert.equal(trackStopped, true, "Active video MediaStreamTrack must be stopped");
  assert.equal(videoPaused, true, "Video element must be paused");
  assert.equal(fakeVideo.srcObject, null, "Video srcObject must be detached");
  assert.equal(els.portalQrLiveScannerPane.classList.contains("hidden"), true, "Live scanner pane must hide on success");
  assert.equal(els.portalQrSuccessState.classList.contains("hidden"), false, "Success state UI must become visible");
  assert.equal(els.portalQrSuccessState.attrs["data-success-active"], "true");
  assert.equal(els.portalQrScannerModal.classList.contains("is-success-state"), true);
  assert.match(els.portalQrSuccessMeta.innerHTML, /9812890081@ybl/);
  assert.match(els.portalQrSuccessMeta.innerHTML, /2,500/);
});

test("Separate About Us link is clearly visible in STAR ARTIST STUDIO header (before & after sign-in), desktop nav, and footer without altering bottom navigation", async () => {
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const authGate = await import(pathToFileURL(path.join(webDir, "js/auth-gate.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  // 1. Desktop main navigation includes a separate About Us button
  const desktopNavMatch = html.match(/<nav class="desktop-nav"[\s\S]*?<\/nav>/);
  assert.ok(desktopNavMatch, "index.html must include <nav class=\"desktop-nav\">");
  const desktopNavHtml = desktopNavMatch[0];
  assert.ok(
    desktopNavHtml.includes('id="desktopAboutNavBtn"') &&
      desktopNavHtml.includes('data-route="about"') &&
      desktopNavHtml.includes('data-i18n="navAbout"'),
    "Desktop main navigation must contain a separate About Us button (#desktopAboutNavBtn -> data-route=\"about\")"
  );
  assert.equal(desktopNavHtml.includes('data-route="privacy"'), false, "About Us must not be combined with Privacy Policy");
  assert.equal(desktopNavHtml.includes('data-route="terms"'), false, "About Us must not be combined with Terms & Conditions");

  // 2. Sticky header exposes a clearly visible About Us link on mobile BEFORE & AFTER sign-in (NOT restricted to signed-out-only)
  const headerMatch = html.match(/<header class="topbar">[\s\S]*?<\/header>/);
  assert.ok(headerMatch, "index.html must include <header class=\"topbar\">");
  const headerHtml = headerMatch[0];
  assert.ok(
    headerHtml.includes('id="headerAboutUsLink"') &&
      headerHtml.includes('href="#about"') &&
      headerHtml.includes('data-route="about"') &&
      headerHtml.includes('data-i18n="navAbout"'),
    "Header must include a separate visible #headerAboutUsLink targeting #about"
  );
  assert.equal(
    headerHtml.includes("public-info-signed-out-only"),
    false,
    "Header About Us link must remain visible BOTH before and after sign-in on mobile"
  );

  // 3. Existing mobile bottom navigation remains completely unchanged
  const bottomNavMatch = html.match(/<nav class="bottom-nav"[\s\S]*?<\/nav>/);
  assert.ok(bottomNavMatch, "index.html must include <nav class=\"bottom-nav\">");
  const bottomNavHtml = bottomNavMatch[0];
  assert.equal(
    bottomNavHtml.includes('data-route="about"'),
    false,
    "Existing mobile bottom navigation must remain unchanged (no About Us button added to bottom-nav)"
  );

  // 4. Footer retains separate links for About Us, Privacy Policy, and Terms & Conditions
  const footerMatch = html.match(/<footer id="siteFooter"[\s\S]*?<\/footer>/);
  assert.ok(footerMatch, "index.html must include #siteFooter");
  const footerHtml = footerMatch[0];
  assert.ok(footerHtml.includes('<a id="footerAboutUsLink" href="#about" data-route="about" data-i18n="navAbout">About Us</a>'));
  assert.ok(footerHtml.includes('<a id="footerPrivacyLink" href="#privacy" data-route="privacy" data-i18n="navPrivacy">Privacy Policy</a>'));
  assert.ok(footerHtml.includes('<a id="footerTermsLink" href="#terms" data-route="terms" data-i18n="navTerms">Terms &amp; Conditions</a>'));

  // 5. About Us, Privacy Policy, and Terms & Conditions remain separate dedicated sections
  assert.ok(html.includes('<section id="view-about"'));
  assert.ok(html.includes('<section id="view-privacy"'));
  assert.ok(html.includes('<section id="view-terms"'));

  // 6. Bilingual Hindi & English translations for link and page exist
  assert.equal(i18nMod.TRANSLATIONS.en.navAbout, "About Us");
  assert.equal(i18nMod.TRANSLATIONS.hi.navAbout, "हमारे बारे में");

  // 7. Route works both before sign-in and after sign-in while keeping protected routes locked
  const preSignInAbout = authGate.resolveAuthenticatedAccess({
    requestedRoute: "about",
    hash: "#about",
    user: null,
    isAdmin: false
  });
  assert.equal(preSignInAbout.route, "about");
  assert.equal(preSignInAbout.redirectedToAuth, false);
  assert.equal(preSignInAbout.isPublicInfoRoute, true);

  const postSignInAbout = authGate.resolveAuthenticatedAccess({
    requestedRoute: "about",
    hash: "#about",
    user: { uid: "member-1", email: "client@example.com", emailVerified: true },
    isAdmin: false
  });
  assert.equal(postSignInAbout.route, "about");
  assert.equal(postSignInAbout.authenticated, true);
  assert.equal(postSignInAbout.redirectedToAuth, false);

  // 8. Responsive black-and-gold header CSS ensures zero mobile clipping and unchanged bottom-nav gate CSS
  assert.ok(css.includes(".topbar-about-row"), "styles.css must define .topbar-about-row");
  assert.ok(css.includes(".topbar-about-link"), "styles.css must style .topbar-about-link");
  assert.ok(
    css.includes("body.auth-gate-active .bottom-nav-btn[data-route] {"),
    "Existing bottom-nav auth-gate CSS must remain unchanged"
  );
});

test("Footer includes bilingual Contact & Support Search Bar to quickly find phone, WhatsApp, email, maps, policies & support links", async () => {
  const footerSearch = await import(pathToFileURL(path.join(webDir, "js/footer-search.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");

  // 1. Default empty query returns the 4 featured direct contact methods
  const defaults = footerSearch.filterFooterSupportItems("", "en");
  assert.equal(defaults.length, 4);
  assert.deepEqual(
    defaults.map((i) => i.id),
    ["call-studio", "whatsapp-desk", "official-email", "studio-maps"]
  );

  // 2. Filtering finds exact contact methods and support/policy links in English and Hindi
  const waMatches = footerSearch.filterFooterSupportItems("whatsapp", "en");
  assert.ok(waMatches.some((i) => i.id === "whatsapp-desk" && i.href === "https://wa.me/919541024098"));

  const phoneMatches = footerSearch.filterFooterSupportItems("9812890081", "en");
  assert.ok(phoneMatches.some((i) => i.id === "call-studio" && i.href === "tel:+919812890081"));

  const emailMatches = footerSearch.filterFooterSupportItems("chanderstudio0", "en");
  assert.ok(emailMatches.some((i) => i.id === "official-email" && i.href === "mailto:chanderstudio0@gmail.com"));

  const policyMatches = footerSearch.filterFooterSupportItems("refund", "en");
  assert.ok(policyMatches.some((i) => i.id === "terms-conditions" && i.route === "terms"));

  const hindiPrivacyMatches = footerSearch.filterFooterSupportItems("गोपनीयता", "hi");
  assert.ok(hindiPrivacyMatches.some((i) => i.id === "privacy-policy" && i.route === "privacy"));

  // 3. Empty match state renders safe escaped feedback with reset button
  const emptyHtml = footerSearch.renderFooterSupportResultsHtml([], { lang: "en", query: "<script>alert(1)</script>" });
  assert.ok(emptyHtml.includes('id="footerSupportSearchEmpty"'));
  assert.ok(emptyHtml.includes('data-footer-search-reset="true"'));
  assert.equal(emptyHtml.includes("<script>"), false, "Search query must be HTML-escaped in empty state");

  // 4. Footer HTML markup, CSS styling, SW precache, bilingual keys, and app.js wiring exist
  const footerMatch = html.match(/<footer id="siteFooter"[\s\S]*?<\/footer>/);
  assert.ok(footerMatch, "index.html must include #siteFooter");
  const footerHtml = footerMatch[0];
  for (const marker of [
    'id="footerSupportSearchSection"',
    'id="footerSupportSearchInput"',
    'id="footerSupportSearchClearBtn"',
    'id="footerSupportSearchMeta"',
    'id="footerSupportSearchResults"',
    'data-footer-search-chip="whatsapp"',
    'data-footer-search-chip="policy"'
  ]) {
    assert.ok(footerHtml.includes(marker), `Footer missing search bar element: ${marker}`);
  }

  for (const key of [
    "footerSearchEyebrow",
    "footerSearchHeading",
    "footerSearchPlaceholder",
    "footerSearchClearBtn",
    "footerSearchQuickHint",
    "footerSearchMatchesPrefix"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN i18n key: ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI i18n key: ${key}`);
  }

  assert.ok(css.includes(".footer-search-card") && css.includes(".footer-search-item"), "styles.css must style footer search bar");
  assert.ok(swJs.includes('"/js/footer-search.js"'), "sw.js must precache /js/footer-search.js");
  assert.ok(appJs.includes("initFooterSupportSearch();") && appJs.includes("renderFooterSupportSearch();"), "app.js must initialize and re-render footer search");
});

test("Footer search indexes and surfaces bilingual content sections from About Us, Privacy Policy, and Terms & Conditions with section deep-linking", async () => {
  const footerSearch = await import(pathToFileURL(path.join(webDir, "js/footer-search.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  // 1. Dynamic index covers all three dedicated pages (about, privacy, terms)
  const indexedSources = new Set(footerSearch.FOOTER_PAGE_CONTENT_ITEMS.map((item) => item.sourcePage));
  assert.equal(indexedSources.has("about"), true, "Footer search must index About Us sections");
  assert.equal(indexedSources.has("privacy"), true, "Footer search must index Privacy Policy sections");
  assert.equal(indexedSources.has("terms"), true, "Footer search must index Terms & Conditions sections");

  // 2. Searching specific About Us content surfaces exact About Us section & anchor
  const aboutDroneMatches = footerSearch.filterFooterSupportItems("drone", "en");
  const aboutSvcMatch = aboutDroneMatches.find((m) => m.route === "about" && m.sectionId === "aboutServicesGrid");
  assert.ok(aboutSvcMatch, "Searching 'drone' must surface About Us signature services section (#aboutServicesGrid)");
  assert.ok(aboutSvcMatch.matchedSnippet.toLowerCase().includes("drone"));

  // 3. Searching specific Privacy Policy content (EN & HI) surfaces exact clause & anchor
  const privacyPinMatches = footerSearch.filterFooterSupportItems("UPI PIN", "en");
  const privacyUpiMatch = privacyPinMatches.find((m) => m.route === "privacy" && m.sectionId === "privacy-upi-payments");
  assert.ok(privacyUpiMatch, "Searching 'UPI PIN' must surface Privacy Policy UPI section (#privacy-upi-payments)");

  const privacyChatHiMatches = footerSearch.filterFooterSupportItems("प्राइवेट चैट", "hi");
  const privacyChatHiMatch = privacyChatHiMatches.find((m) => m.route === "privacy" && m.sectionId === "privacy-account-isolation");
  assert.ok(privacyChatHiMatch, "Searching Hindi 'प्राइवेट चैट' must surface Privacy Policy account isolation section");

  // 4. Searching specific Terms & Conditions content (General, Wedding Storage, Cancellation/Refund) surfaces exact clauses
  const doubleBookingMatches = footerSearch.filterFooterSupportItems("double-booking", "en");
  assert.ok(
    doubleBookingMatches.some((m) => m.route === "terms" && m.sectionId === "terms-booking-confirmation"),
    "Searching 'double-booking' must surface Terms booking confirmation clause"
  );

  const weddingStorageMatches = footerSearch.filterFooterSupportItems("wedding storage", "en");
  assert.ok(
    weddingStorageMatches.some((m) => m.route === "terms" && m.sectionId && m.sectionId.startsWith("wedding-storage-")),
    "Searching 'wedding storage' must surface Wedding Data Storage Policy clauses"
  );

  const hindiRefundMatches = footerSearch.filterFooterSupportItems("रद्दीकरण", "hi");
  assert.ok(
    hindiRefundMatches.some((m) => m.route === "terms" && m.sectionId),
    "Searching Hindi 'रद्दीकरण' must surface Cancellation & Refund Policy clauses"
  );

  // 5. Rendered HTML includes data-route + data-footer-section-id and app.js + styles.css wire highlight/scroll
  const renderedHtml = footerSearch.renderFooterSupportResultsHtml([privacyUpiMatch], { lang: "en", query: "UPI PIN" });
  assert.ok(renderedHtml.includes('data-route="privacy"'));
  assert.ok(renderedHtml.includes('data-footer-section-id="privacy-upi-payments"'));
  assert.ok(renderedHtml.includes("is-page-match"));
  assert.ok(appJs.includes("[data-footer-section-id]") && appJs.includes("footer-search-target-highlight"));
  assert.ok(css.includes(".footer-search-target-highlight"));
});

test("#portalQrScannerModal displays spinner overlay during camera initialization and progress bar during active QR frame scanning", () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  // 1. HTML markup includes spinner overlay inside viewfinder, mini-spinner in analyzing pill, and progress bar below it
  const modalMatch = html.match(/<div id="portalQrScannerModal"[\s\S]*?<div id="portalPayNowModal"/);
  assert.ok(modalMatch, "index.html must include #portalQrScannerModal");
  const modalHtml = modalMatch[0];
  for (const marker of [
    'id="portalQrCameraInitOverlay"',
    'class="portal-qr-spinner"',
    'class="portal-qr-init-label"',
    'class="portal-qr-mini-spinner"',
    'id="portalQrScannerProgress"',
    'role="progressbar"',
    'class="portal-qr-progress-track"',
    'class="portal-qr-progress-bar"'
  ]) {
    assert.ok(modalHtml.includes(marker), `QR scanner modal missing progress/spinner markup: ${marker}`);
  }

  // Verify ordering: viewfinder -> analyzing indicator -> progress bar -> status line
  const viewfinderIdx = modalHtml.indexOf('id="portalQrViewfinder"');
  const initOverlayIdx = modalHtml.indexOf('id="portalQrCameraInitOverlay"');
  const analyzingIdx = modalHtml.indexOf('id="portalQrAnalyzingIndicator"');
  const progressIdx = modalHtml.indexOf('id="portalQrScannerProgress"');
  const statusIdx = modalHtml.indexOf('id="portalQrScannerStatus"');
  assert.ok(
    viewfinderIdx > 0 &&
      initOverlayIdx > viewfinderIdx &&
      analyzingIdx > initOverlayIdx &&
      progressIdx > analyzingIdx &&
      statusIdx > progressIdx,
    "Spinner overlay must sit inside viewfinder, and progress bar must sit between analyzing indicator and status text"
  );

  // 2. Execute setPortalQrScannerStatusDisplay and verify spinner + progress bar transitions across all states
  const fnStart = appJs.indexOf("function setPortalQrScannerStatusDisplay(");
  const fnEnd = appJs.indexOf("function showPortalQrValidationError(", fnStart);
  assert.ok(fnStart > 0 && fnEnd > fnStart, "Missing setPortalQrScannerStatusDisplay in app.js");
  const fnSrc = appJs.slice(fnStart, fnEnd);

  const makeEl = (initialClasses = []) => {
    const classes = new Set(initialClasses);
    const attrs = {};
    return {
      textContent: "",
      attrs,
      children: {},
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        contains: (c) => classes.has(c)
      },
      setAttribute: (k, v) => {
        attrs[k] = String(v);
      },
      querySelector(sel) {
        return this.children[sel] || null;
      }
    };
  };

  const displayEl = makeEl(["is-idle"]);
  displayEl.children[".portal-qr-status-display-text"] = makeEl();
  const reticleEl = makeEl();
  const analyzingEl = makeEl(["hidden"]);
  analyzingEl.children[".portal-qr-analyzing-text"] = makeEl();
  const initOverlayEl = makeEl(["hidden"]);
  initOverlayEl.children[".portal-qr-init-label"] = makeEl();
  const progressEl = makeEl(["hidden"]);
  const modalEl = makeEl();

  const mockDoc = {
    getElementById(id) {
      return (
        {
          portalQrScannerStatusDisplay: displayEl,
          portalQrScannerReticle: reticleEl,
          portalQrAnalyzingIndicator: analyzingEl,
          portalQrCameraInitOverlay: initOverlayEl,
          portalQrScannerProgress: progressEl,
          portalQrScannerModal: modalEl
        }[id] || null
      );
    }
  };
  const mockT = (k) =>
    ({
      portalScanQrStatusReady: "Ready to scan",
      portalScanQrStatusAnalyzing: "Analyzing...",
      portalScanQrStatusProcessing: "Processing...",
      portalScanQrStatusFound: "QR Found",
      portalScanQrStatusError: "Scan Failed",
      portalScanQrStartingCamera: "Starting camera...",
      portalScanQrDecodingImage: "Decoding QR image..."
    }[k] || k);

  const setStatus = new Function("document", "t", `${fnSrc}\nreturn setPortalQrScannerStatusDisplay;`)(
    mockDoc,
    mockT
  );

  // Camera initializing ("processing") -> spinner overlay & progress bar both visible
  setStatus("processing");
  assert.equal(initOverlayEl.classList.contains("hidden"), false, "Init spinner overlay must show while camera initializes");
  assert.equal(initOverlayEl.attrs["aria-busy"], "true");
  assert.equal(initOverlayEl.children[".portal-qr-init-label"].textContent, "Starting camera...");
  assert.equal(progressEl.classList.contains("hidden"), false, "Progress bar must show while camera initializes");
  assert.equal(progressEl.attrs["data-progress-mode"], "processing");
  assert.equal(progressEl.attrs["aria-busy"], "true");
  assert.equal(analyzingEl.classList.contains("hidden"), true);

  // Fallback image decoding ("processing" with custom message) -> label updates cleanly
  setStatus("processing", "Decoding QR image...");
  assert.equal(initOverlayEl.classList.contains("hidden"), false);
  assert.equal(initOverlayEl.children[".portal-qr-init-label"].textContent, "Decoding QR image...");

  // Active frame scanning ("analyzing") -> init overlay hides, analyzing indicator + progress bar show
  setStatus("analyzing");
  assert.equal(initOverlayEl.classList.contains("hidden"), true, "Init spinner overlay must hide once live scanning begins");
  assert.equal(initOverlayEl.attrs["aria-busy"], "false");
  assert.equal(analyzingEl.classList.contains("hidden"), false, "Analyzing indicator with mini-spinner must show while scanning");
  assert.equal(reticleEl.classList.contains("is-analyzing"), true);
  assert.equal(progressEl.classList.contains("hidden"), false, "Progress bar must stay visible while actively scanning frames");
  assert.equal(progressEl.attrs["data-progress-mode"], "analyzing");
  assert.equal(progressEl.attrs["aria-busy"], "true");

  // Terminal/reset states ("found", "error", "idle") -> both spinner overlay and progress bar hide
  for (const terminalState of ["found", "error", "idle"]) {
    setStatus(terminalState);
    assert.equal(initOverlayEl.classList.contains("hidden"), true, `Init overlay must hide on ${terminalState}`);
    assert.equal(progressEl.classList.contains("hidden"), true, `Progress bar must hide on ${terminalState}`);
    assert.equal(progressEl.attrs["aria-busy"], "false");
    assert.equal(progressEl.attrs["data-progress-mode"], "idle");
  }

  // 3. CSS includes animations, light-theme overrides, and prefers-reduced-motion handling
  for (const cssMarker of [
    "@keyframes portalQrSpin",
    "@keyframes portalQrIndeterminate",
    "#portalQrScannerModal .portal-qr-init-overlay",
    "#portalQrScannerModal .portal-qr-spinner",
    "#portalQrScannerModal .portal-qr-mini-spinner",
    "#portalQrScannerModal .portal-qr-progress-bar",
    '[data-theme="light"] #portalQrScannerModal .portal-qr-progress-bar'
  ]) {
    assert.ok(css.includes(cssMarker), `styles.css missing QR scanner progress/spinner style: ${cssMarker}`);
  }
});

test("#portalQrScannerModal detects hardware torch availability lazily, recovers from OverconstrainedError, and updates torch badge & availability hint", async () => {
  const scannerMod = await import(pathToFileURL(path.join(webDir, "js/qr-pay-scanner.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  // 1. HTML, CSS, and bilingual EN/HI strings for torch badge, viewfinder quick-toggle, & availability hint
  assert.ok(html.includes('id="portalQrTorchActiveBadge"'));
  assert.ok(html.includes('id="portalQrViewfinderTorchBtn"'));
  assert.ok(html.includes('id="portalQrFlashlightAvailability"'));
  assert.ok(css.includes("#portalQrScannerModal .portal-qr-torch-badge"));
  assert.ok(css.includes("#portalQrScannerModal .portal-qr-viewfinder-torch-btn"));
  assert.ok(css.includes("#portalQrScannerModal .portal-qr-flashlight-hint"));
  for (const key of [
    "portalScanQrFlashlightReadyHint",
    "portalScanQrFlashlightActiveHint",
    "portalScanQrTorchBadge"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN key ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI key ${key}`);
  }

  // 2. Hardware detection falls back to track.getSettings().torch when getCapabilities() is absent
  const settingsTrack = {
    kind: "video",
    getSettings: () => ({ torch: false }),
    applyConstraints: async () => {},
    stop: () => {}
  };
  const settingsController = scannerMod.createCameraQrScannerController({
    videoEl: { play: async () => {}, pause: () => {}, setAttribute: () => {}, videoWidth: 0, videoHeight: 0 },
    canvasEl: { getContext: () => ({}) },
    getUserMedia: async () => ({ getVideoTracks: () => [settingsTrack], getTracks: () => [settingsTrack] }),
    customDecoder: () => "",
    scanIntervalMs: 5000
  });
  await settingsController.start();
  assert.equal(settingsController.isTorchSupported(), true, "Track exposing boolean getSettings().torch must report supported");
  settingsController.stop();

  // 3. Lazy hardware capability revealed on video 'playing' event re-probes and notifies UI
  let framePlaying = false;
  const videoListeners = {};
  const lazyEvents = [];
  const lazyTrack = {
    kind: "video",
    getCapabilities: () => (framePlaying ? { torch: true } : {}),
    applyConstraints: async () => {},
    stop: () => {}
  };
  const lazyController = scannerMod.createCameraQrScannerController({
    videoEl: {
      play: async () => {},
      pause: () => {},
      setAttribute: () => {},
      addEventListener: (evt, fn) => {
        videoListeners[evt] = fn;
      },
      removeEventListener: (evt) => {
        delete videoListeners[evt];
      },
      videoWidth: 0,
      videoHeight: 0
    },
    canvasEl: { getContext: () => ({}) },
    getUserMedia: async () => ({ getVideoTracks: () => [lazyTrack], getTracks: () => [lazyTrack] }),
    customDecoder: () => "",
    onTorchChange: (st) => lazyEvents.push(st),
    scanIntervalMs: 5000
  });
  await lazyController.start();
  assert.equal(lazyController.isTorchSupported(), false);
  assert.equal(lazyEvents[lazyEvents.length - 1].checked, true);
  framePlaying = true;
  assert.equal(typeof videoListeners.playing, "function", "Controller must register playing listener for lazy torch probe");
  videoListeners.playing();
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(lazyController.isTorchSupported(), true, "playing event must detect lazily-populated torch capability");
  lazyController.stop();

  // 4. OverconstrainedError during setTorch gracefully marks torch unsupported so UI disables button
  const failingTrack = {
    kind: "video",
    getCapabilities: () => ({ torch: true }),
    applyConstraints: async () => {
      const e = new Error("Torch constraint not supported");
      e.name = "OverconstrainedError";
      throw e;
    },
    stop: () => {}
  };
  const failController = scannerMod.createCameraQrScannerController({
    videoEl: { play: async () => {}, pause: () => {}, setAttribute: () => {}, videoWidth: 0, videoHeight: 0 },
    canvasEl: { getContext: () => ({}) },
    getUserMedia: async () => ({ getVideoTracks: () => [failingTrack], getTracks: () => [failingTrack] }),
    customDecoder: () => "",
    scanIntervalMs: 5000
  });
  await failController.start();
  assert.equal(failController.isTorchSupported(), true);
  const failRes = await failController.toggleTorch();
  assert.equal(failRes.ok, false);
  assert.equal(failRes.supported, false, "OverconstrainedError must downgrade torchSupported to false");
  assert.equal(failController.isTorchSupported(), false);
  failController.stop();

  // 5. setPortalQrFlashlightButtonState updates torch badge & availability hint across all states
  const fnStart = appJs.indexOf("function setPortalQrFlashlightButtonState(");
  const fnEnd = appJs.indexOf("function setPortalQrScannerStatusDisplay(", fnStart);
  assert.ok(fnStart > 0 && fnEnd > fnStart);
  const makeEl = (initialClasses = []) => {
    const classes = new Set(initialClasses);
    const attrs = {};
    return {
      disabled: true,
      textContent: "",
      attrs,
      children: {},
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        toggle: (c, force) => (force ? classes.add(c) : classes.delete(c)),
        contains: (c) => classes.has(c)
      },
      setAttribute: (k, v) => {
        attrs[k] = String(v);
      },
      removeAttribute: (k) => {
        delete attrs[k];
      },
      querySelector(sel) {
        return this.children[sel] || null;
      }
    };
  };
  const btn = makeEl(["portal-qr-flashlight-btn"]);
  btn.children[".portal-qr-flashlight-label"] = makeEl();
  const badge = makeEl(["hidden"]);
  badge.children[".portal-qr-torch-badge-text"] = makeEl();
  const overlayBtn = makeEl(["portal-qr-viewfinder-torch-btn", "hidden"]);
  const hint = makeEl(["hidden"]);
  const setFlashUi = new Function("document", "t", `${appJs.slice(fnStart, fnEnd)}\nreturn setPortalQrFlashlightButtonState;`)(
    {
      getElementById: (id) =>
        ({
          portalQrFlashlightBtn: btn,
          portalQrTorchActiveBadge: badge,
          portalQrViewfinderTorchBtn: overlayBtn,
          portalQrFlashlightAvailability: hint
        }[id] || null)
    },
    (k) => i18nMod.TRANSLATIONS.en[k] || k
  );

  // Idle (unchecked) -> hint hidden, badge hidden, viewfinder quick button hidden
  setFlashUi({ supported: false, enabled: false, checked: false });
  assert.equal(hint.classList.contains("hidden"), true);
  assert.equal(badge.classList.contains("hidden"), true);
  assert.equal(overlayBtn.classList.contains("hidden"), true);

  // Checked & unsupported -> hint visible explaining hardware unavailability, button disabled, quick button hidden
  setFlashUi({ supported: false, enabled: false, checked: true });
  assert.equal(btn.disabled, true);
  assert.equal(hint.classList.contains("hidden"), false);
  assert.equal(hint.attrs["data-torch-state"], "unavailable");
  assert.equal(badge.classList.contains("hidden"), true);
  assert.equal(overlayBtn.classList.contains("hidden"), true);

  // Supported & off -> both buttons enabled, viewfinder quick button visible, ready hint visible, badge hidden
  setFlashUi({ supported: true, enabled: false, checked: true });
  assert.equal(btn.disabled, false);
  assert.equal(overlayBtn.disabled, false);
  assert.equal(overlayBtn.classList.contains("hidden"), false);
  assert.equal(overlayBtn.attrs["aria-pressed"], "false");
  assert.equal(hint.classList.contains("hidden"), false);
  assert.equal(hint.attrs["data-torch-state"], "off");
  assert.equal(badge.classList.contains("hidden"), true);

  // Supported & on -> both buttons active, active hint visible, viewfinder torch badge visible
  setFlashUi({ supported: true, enabled: true, checked: true });
  assert.equal(btn.attrs["aria-pressed"], "true");
  assert.equal(overlayBtn.attrs["aria-pressed"], "true");
  assert.equal(overlayBtn.classList.contains("is-active"), true);
  assert.equal(hint.attrs["data-torch-state"], "on");
  assert.equal(badge.classList.contains("hidden"), false);
  assert.equal(badge.children[".portal-qr-torch-badge-text"].textContent, "Torch On");
});

test("Existing About Us page includes verbatim bilingual Additional Terms & Conditions (Wedding Data Storage, Cancellation & Refund Policy) without altering existing content or separate legal pages", async () => {
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  // 1. Existing About Us view preserves mission, services, address, contact and appends #aboutAdditionalTermsSection after them
  const aboutMatch = html.match(/<section id="view-about"[\s\S]*?<section id="view-privacy"/);
  assert.ok(aboutMatch, "index.html must contain #view-about followed by separate #view-privacy");
  const aboutHtml = aboutMatch[0];
  const missionIdx = aboutHtml.indexOf('id="aboutMissionCard"');
  const servicesIdx = aboutHtml.indexOf('id="aboutServicesGrid"');
  const addressIdx = aboutHtml.indexOf('id="aboutAddressCard"');
  const contactIdx = aboutHtml.indexOf('id="aboutContactCard"');
  const addTermsIdx = aboutHtml.indexOf('id="aboutAdditionalTermsSection"');
  assert.ok(
    missionIdx > 0 &&
      servicesIdx > missionIdx &&
      addressIdx > servicesIdx &&
      contactIdx > addressIdx &&
      addTermsIdx > contactIdx,
    "New Additional Terms section must be added inside existing #view-about after existing studio details"
  );

  // Separate Privacy Policy and Terms & Conditions pages remain separate
  assert.ok(html.includes('<section id="view-privacy"'));
  assert.ok(html.includes('<section id="view-terms"'));

  // 2. Every data-i18n key inside #aboutAdditionalTermsSection matches the exact verbatim EN and HI copy
  const expectedKeys = {
    aboutAddTermsHeading: {
      en: "Additional Terms & Conditions",
      hi: "अतिरिक्त नियम एवं शर्तें"
    },
    aboutAddTermsSubheading: {
      en: "Wedding Data Storage, Cancellation & Refund Policy",
      hi: "Wedding Data Storage, Cancellation & Refund Policy"
    },
    aboutAddTermsSec1Title: {
      en: "1. Collection of Wedding Photos and Videos",
      hi: "1. शादी का फोटो और वीडियो डेटा प्राप्त करना"
    },
    aboutAddTermsSec1Point1: {
      en: "Customers must collect their wedding photographs, videos and other completed digital data within 3 months from the wedding date.",
      hi: "ग्राहक को अपनी शादी की फोटोग्राफी, वीडियो और अन्य तैयार डिजिटल डेटा शादी की तारीख से अधिकतम 3 महीने के अंदर प्राप्त करना होगा।"
    },
    aboutAddTermsSec1Point2: {
      en: "The studio does not guarantee data availability after this period.",
      hi: "3 महीने के बाद स्टूडियो डेटा सुरक्षित रखने की गारंटी नहीं देता।"
    },
    aboutAddTermsSec1Point3: {
      en: "The studio's responsibility for data that becomes deleted, lost or unavailable after the stated period shall be limited subject to applicable law.",
      hi: "निर्धारित अवधि के बाद डेटा डिलीट, खोने या अनुपलब्ध होने की स्थिति में स्टूडियो की जिम्मेदारी लागू कानून के अधीन सीमित रहेगी।"
    },
    aboutAddTermsSec1Point4: {
      en: "Customers are advised to keep their own backup copy after receiving their data.",
      hi: "ग्राहक को सलाह दी जाती है कि डेटा प्राप्त होते ही उसकी एक अतिरिक्त कॉपी अपने पास सुरक्षित रखें।"
    },
    aboutAddTermsSec2Title: {
      en: "2. Additional Data Storage Charges",
      hi: "2. अतिरिक्त डेटा स्टोरेज शुल्क"
    },
    aboutAddTermsSec2Intro: {
      en: "If a customer wishes STAR ARTIST STUDIO to retain their Wedding Data beyond 3 months, a written request must be submitted before the initial 3-month period expires.",
      hi: "यदि ग्राहक 3 महीने के बाद भी अपना Wedding Data STAR ARTIST STUDIO के पास सुरक्षित रखना चाहता है, तो उसे 3 महीने पूरे होने से पहले लिखित अनुरोध करना होगा।"
    },
    aboutAddTermsSec2Point1: {
      en: "Storage fee: ₹10 per 2 GB per day.",
      hi: "अतिरिक्त स्टोरेज शुल्क: ₹10 प्रति 2 GB प्रतिदिन।"
    },
    aboutAddTermsSec2Point2: {
      en: "Charges will be calculated according to the actual size of the stored data.",
      hi: "शुल्क वास्तविक सुरक्षित रखे जाने वाले डेटा के आकार के आधार पर निर्धारित होगा।"
    },
    aboutAddTermsSec2Point3: {
      en: "The additional storage period and applicable charges will be communicated in advance.",
      hi: "अतिरिक्त स्टोरेज की अवधि और शुल्क ग्राहक को पहले बताया जाएगा।"
    },
    aboutAddTermsSec2Point4: {
      en: "Additional storage will be arranged after customer consent and the required payment.",
      hi: "ग्राहक की सहमति और आवश्यक भुगतान मिलने के बाद ही अतिरिक्त स्टोरेज की व्यवस्था की जाएगी।"
    },
    aboutAddTermsSec2Point5: {
      en: "Storage availability depends on technical and storage capacity.",
      hi: "अतिरिक्त स्टोरेज की उपलब्धता तकनीकी और स्टोरेज क्षमता पर निर्भर करेगी।"
    },
    aboutAddTermsSec3Title: {
      en: "3. Booking Cancellation Policy",
      hi: "3. Booking Cancellation Policy"
    },
    aboutAddTermsSec3Point1: {
      en: "Customers may submit a Cancellation Request within 3 days from the booking date.",
      hi: "ग्राहक बुकिंग करने की तारीख से 3 दिनों के अंदर Cancellation Request जमा कर सकता है।"
    },
    aboutAddTermsSec3Point2: {
      en: "The request must include the booking number and necessary information.",
      hi: "Cancellation Request में बुकिंग नंबर और आवश्यक जानकारी देना जरूरी होगा।"
    },
    aboutAddTermsSec3Point3: {
      en: "After the 3-day period, cancellation and refund eligibility will be governed by the applicable booking terms.",
      hi: "3 दिनों की अवधि समाप्त होने के बाद सामान्य Cancellation और Refund की अनुमति लागू बुकिंग शर्तों के अनुसार होगी।"
    },
    aboutAddTermsSec3Point4: {
      en: "Cancellation alone does not automatically guarantee a refund.",
      hi: "केवल बुकिंग कैंसिल करने से Refund अपने-आप स्वीकृत नहीं होगा।"
    },
    aboutAddTermsSec4Title: {
      en: "4. Refund Policy",
      hi: "4. Refund Policy"
    },
    aboutAddTermsSec4Point1: {
      en: "Customers must submit a complete Refund Request with the required payment details.",
      hi: "Refund के लिए ग्राहक को पूरा Refund Request और आवश्यक भुगतान विवरण जमा करना होगा।"
    },
    aboutAddTermsSec4Point2: {
      en: "Refund requests will be reviewed and approved by the studio.",
      hi: "Refund Request की जाँच और स्वीकृति स्टूडियो द्वारा की जाएगी।"
    },
    aboutAddTermsSec4Point3: {
      en: "Approved refunds will be processed to the original payment method within 3 days of approval.",
      hi: "स्वीकृत Refund की राशि स्वीकृति के बाद अधिकतम 3 दिनों के अंदर मूल भुगतान माध्यम में वापस करने की प्रक्रिया की जाएगी।"
    },
    aboutAddTermsSec4Point4: {
      en: "Additional delays caused by banks or payment service providers are outside the studio's direct control.",
      hi: "बैंक या भुगतान सेवा प्रदाता की वजह से होने वाली अतिरिक्त देरी स्टूडियो के सीधे नियंत्रण में नहीं होगी।"
    },
    aboutAddTermsSec4Point5: {
      en: "Refund eligibility will be determined according to the applicable booking terms and law.",
      hi: "Refund की पात्रता संबंधित बुकिंग की शर्तों और लागू कानून के अनुसार तय होगी।"
    }
  };

  for (const [key, expected] of Object.entries(expectedKeys)) {
    assert.ok(aboutHtml.includes(`data-i18n="${key}"`), `#aboutAdditionalTermsSection missing data-i18n="${key}"`);
    assert.equal(i18nMod.TRANSLATIONS.en[key], expected.en, `EN mismatch for ${key}`);
    assert.equal(i18nMod.TRANSLATIONS.hi[key], expected.hi, `HI mismatch for ${key}`);
  }

  // 3. Mobile-responsive CSS rules exist for the new About Us Additional Terms card
  for (const selector of [
    ".about-additional-terms-card",
    ".about-policy-sections",
    ".about-policy-block",
    ".about-policy-list"
  ]) {
    assert.ok(css.includes(selector), `styles.css missing ${selector}`);
  }
});

test("#portalQrScannerModal .portal-qr-live-pane explicitly stacks status display and viewfinder in centered column Flexbox across mobile breakpoints", () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  // 1. HTML containment: both status display and viewfinder live inside #portalQrLiveScannerPane (.portal-qr-live-pane)
  const paneMatch = html.match(/<div id="portalQrLiveScannerPane" class="portal-qr-live-pane">[\s\S]*?<div\s+id="portalQrSuccessState"/);
  assert.ok(paneMatch, "Missing #portalQrLiveScannerPane.portal-qr-live-pane in index.html");
  const paneHtml = paneMatch[0];
  const statusIdx = paneHtml.indexOf('id="portalQrScannerStatusDisplay"');
  const viewfinderIdx = paneHtml.indexOf('id="portalQrViewfinder"');
  assert.ok(statusIdx > 0, "#portalQrScannerStatusDisplay must be inside .portal-qr-live-pane");
  assert.ok(viewfinderIdx > statusIdx, "#portalQrViewfinder must be stacked below #portalQrScannerStatusDisplay inside .portal-qr-live-pane");

  // 2. All #portalQrScannerModal .portal-qr-live-pane blocks (desktop + mobile breakpoints) explicitly enforce column centering
  const scopedBlocks = [...css.matchAll(/#portalQrScannerModal\s+\.portal-qr-live-pane\s*\{([^}]+)\}/g)];
  assert.ok(scopedBlocks.length >= 3, "Expected default + mobile breakpoint rules for #portalQrScannerModal .portal-qr-live-pane");
  for (const [, body] of scopedBlocks) {
    assert.match(body, /display:\s*flex;/);
    assert.match(body, /flex-direction:\s*column;/);
    assert.match(body, /align-items:\s*center;/);
    assert.match(body, /justify-content:\s*center;/);
    assert.doesNotMatch(body, /justify-content:\s*safe\s+center;/);
  }

  // 3. Base .portal-qr-live-pane rule also explicitly enforces flex-direction: column, align-items: center, justify-content: center
  const baseBlock = css.match(/\n\.portal-qr-live-pane\s*\{([^}]+)\}/);
  assert.ok(baseBlock, "Missing base .portal-qr-live-pane rule");
  assert.match(baseBlock[1], /display:\s*flex;/);
  assert.match(baseBlock[1], /flex-direction:\s*column;/);
  assert.match(baseBlock[1], /align-items:\s*center;/);
  assert.match(baseBlock[1], /justify-content:\s*center;/);
  assert.doesNotMatch(baseBlock[1], /justify-content:\s*safe\s+center;/);
});

test("portalQrScannerModal transitions UI from processing to error with actionable feedback when camera permission is denied", async () => {
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const scannerMod = await import(pathToFileURL(path.join(webDir, "js/qr-pay-scanner.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  const helperStart = appJs.indexOf("function getFriendlyQrProcessingErrorMessage(");
  const helperEnd = appJs.indexOf("function setPortalQrConfirmPaymentState(");
  const camStart = appJs.indexOf("function startPortalQrLiveCamera()");
  const camEnd = appJs.indexOf("function openPortalQrScannerModal(");
  assert.ok(helperStart > 0 && helperEnd > helperStart, "Missing QR scanner UI helpers in app.js");
  assert.ok(camStart > 0 && camEnd > camStart, "Missing startPortalQrLiveCamera in app.js");

  const makeEl = (hidden = true) => {
    const cls = new Set(hidden ? ["hidden"] : []);
    const attrs = {};
    const statusTextSpan = { textContent: "" };
    const analyzingTextSpan = { textContent: "" };
    const initLabelSpan = { textContent: "" };
    const torchLabelSpan = { textContent: "" };
    return {
      textContent: "",
      innerHTML: "",
      disabled: false,
      srcObject: null,
      attrs,
      statusTextSpan,
      analyzingTextSpan,
      initLabelSpan,
      torchLabelSpan,
      pause: () => {},
      play: async () => {},
      scrollIntoView: () => {},
      setAttribute: (k, v) => {
        attrs[k] = String(v);
      },
      getAttribute: (k) => attrs[k] ?? null,
      querySelector: (sel) => {
        if (sel === ".portal-qr-status-display-text") return statusTextSpan;
        if (sel === ".portal-qr-analyzing-text") return analyzingTextSpan;
        if (sel === ".portal-qr-init-label") return initLabelSpan;
        if (sel === ".portal-qr-torch-label") return torchLabelSpan;
        return null;
      },
      classList: {
        add: (c) => cls.add(c),
        remove: (c) => cls.delete(c),
        contains: (c) => cls.has(c),
        toggle: (c, force) => {
          if (typeof force === "boolean") {
            if (force) cls.add(c);
            else cls.delete(c);
            return force;
          }
          if (cls.has(c)) {
            cls.delete(c);
            return false;
          }
          cls.add(c);
          return true;
        }
      }
    };
  };

  const els = {
    portalQrPermissionNotice: makeEl(true),
    portalQrLiveScannerPane: makeEl(false),
    portalQrSuccessState: makeEl(true),
    portalQrSuccessMeta: makeEl(false),
    portalQrScannerVideo: makeEl(false),
    portalQrScannerCanvas: { getContext: () => ({ drawImage: () => {}, getImageData: () => null }) },
    portalQrScannerReticle: makeEl(false),
    portalQrAnalyzingIndicator: makeEl(true),
    portalQrCameraInitOverlay: makeEl(true),
    portalQrScannerProgress: makeEl(true),
    portalQrScannerModal: makeEl(false),
    portalQrScannerStatus: makeEl(false),
    portalQrScannerStatusDisplay: makeEl(false),
    portalQrScannerError: makeEl(true),
    portalQrFlashlightBtn: makeEl(true)
  };

  const state = { user: { uid: "u1", emailVerified: true }, portalScannedUpiPayment: null };
  const confirmCalls = [];
  let pendingReject = null;
  let capturedStartPromise = null;
  let portalQrScannerController = null;

  const harness = new Function(
    "document",
    "t",
    "state",
    "portalQrScannerController",
    "isAuthenticatedMember",
    "setPortalQrConfirmPaymentState",
    "showToast",
    "createCameraQrScannerController",
    "handleScannedQrCodeInModal",
    `${appJs.slice(helperStart, helperEnd)}\n${appJs.slice(camStart, camEnd)}\nreturn { startPortalQrLiveCamera, isPortalQrScannerInErrorCooldown, clearPortalQrErrorCooldown };`
  );

  const t = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const {
    startPortalQrLiveCamera,
    isPortalQrScannerInErrorCooldown,
    clearPortalQrErrorCooldown
  } = harness(
    { getElementById: (id) => els[id] || null },
    t,
    state,
    portalQrScannerController,
    () => true,
    (payload) => confirmCalls.push(payload),
    () => {},
    (opts) => {
      const controller = scannerMod.createCameraQrScannerController({
        ...opts,
        getUserMedia: () =>
          new Promise((_, reject) => {
            pendingReject = reject;
          })
      });
      return {
        ...controller,
        start: () => {
          capturedStartPromise = controller.start();
          return capturedStartPromise;
        }
      };
    },
    () => ({ valid: false, error: "Invalid QR" })
  );

  const expectedDeniedMessage =
    "Camera permission was denied. Allow camera access in your browser settings or upload a QR image below.";

  for (const deniedErrName of ["NotAllowedError", "PermissionDeniedError"]) {
    clearPortalQrErrorCooldown();
    pendingReject = null;
    capturedStartPromise = null;
    confirmCalls.length = 0;

    // 1. Starting live camera enters processing state while waiting for browser permission prompt
    startPortalQrLiveCamera();
    assert.equal(typeof pendingReject, "function", `getUserMedia must be awaiting permission for ${deniedErrName}`);
    assert.ok(capturedStartPromise instanceof Promise, "controller.start() must return a Promise");

    assert.equal(els.portalQrScannerModal.attrs["data-scanner-state"], "processing");
    assert.equal(els.portalQrScannerModal.classList.contains("is-success-state"), false);
    assert.equal(els.portalQrScannerStatusDisplay.attrs["data-status-state"], "processing");
    assert.equal(els.portalQrScannerStatusDisplay.classList.contains("is-processing"), true);
    assert.equal(els.portalQrScannerStatusDisplay.classList.contains("is-error"), false);
    assert.equal(els.portalQrScannerStatusDisplay.statusTextSpan.textContent, t("portalScanQrStatusProcessing"));
    assert.equal(els.portalQrCameraInitOverlay.classList.contains("hidden"), false);
    assert.equal(els.portalQrCameraInitOverlay.attrs["aria-busy"], "true");
    assert.equal(els.portalQrCameraInitOverlay.initLabelSpan.textContent, t("portalScanQrStartingCamera"));
    assert.equal(els.portalQrScannerProgress.classList.contains("hidden"), false);
    assert.equal(els.portalQrScannerProgress.attrs["data-progress-mode"], "processing");
    assert.equal(els.portalQrScannerProgress.attrs["aria-busy"], "true");
    assert.equal(els.portalQrScannerError.classList.contains("hidden"), true);
    assert.equal(els.portalQrScannerError.textContent, "");
    assert.equal(els.portalQrScannerStatus.textContent, t("portalScanQrStartingCamera"));
    assert.deepEqual(confirmCalls.at(-1), { enabled: false, verifiedQr: null });
    assert.equal(els.portalQrFlashlightBtn.classList.contains("hidden"), true);

    // 2. Reject camera permission -> modal transitions cleanly from processing to error state
    const permissionErr = Object.assign(new Error("User denied camera access"), { name: deniedErrName });
    pendingReject(permissionErr);
    const started = await capturedStartPromise;

    assert.equal(started, false, `controller.start() must resolve false on ${deniedErrName}`);
    assert.equal(els.portalQrScannerModal.attrs["data-scanner-state"], "error");
    assert.equal(els.portalQrScannerModal.classList.contains("is-success-state"), false);
    assert.equal(els.portalQrScannerStatusDisplay.attrs["data-status-state"], "error");
    assert.equal(els.portalQrScannerStatusDisplay.classList.contains("is-error"), true);
    assert.equal(els.portalQrScannerStatusDisplay.classList.contains("is-processing"), false);
    assert.equal(els.portalQrScannerStatusDisplay.classList.contains("is-analyzing"), false);
    assert.equal(els.portalQrScannerStatusDisplay.classList.contains("is-found"), false);
    assert.equal(els.portalQrScannerStatusDisplay.classList.contains("is-idle"), false);
    assert.equal(els.portalQrScannerStatusDisplay.statusTextSpan.textContent, t("portalScanQrStatusError"));

    // 3. Initializing overlay, progress bar, and analyzing cues are cleared/hidden on error
    assert.equal(els.portalQrCameraInitOverlay.classList.contains("hidden"), true);
    assert.equal(els.portalQrCameraInitOverlay.attrs["aria-busy"], "false");
    assert.equal(els.portalQrScannerProgress.classList.contains("hidden"), true);
    assert.equal(els.portalQrScannerProgress.attrs["data-progress-mode"], "idle");
    assert.equal(els.portalQrScannerProgress.attrs["aria-busy"], "false");
    assert.equal(els.portalQrAnalyzingIndicator.classList.contains("hidden"), true);
    assert.equal(els.portalQrScannerReticle.classList.contains("is-analyzing"), false);

    // 4. Actionable permission-denied error banner and retry/upload guidance are shown
    assert.equal(els.portalQrScannerError.classList.contains("hidden"), false);
    assert.equal(els.portalQrScannerError.textContent, expectedDeniedMessage);
    assert.equal(els.portalQrScannerStatus.textContent, t("portalScanQrTryAgainHint"));
    assert.equal(els.portalQrLiveScannerPane.classList.contains("hidden"), false);
    assert.equal(els.portalQrSuccessState.classList.contains("hidden"), true);
    assert.equal(els.portalQrSuccessState.attrs["data-success-active"], "false");
    assert.equal(els.portalQrFlashlightBtn.classList.contains("hidden"), true);
    assert.equal(isPortalQrScannerInErrorCooldown(), true, "Error cooldown must engage after permission denial");
  }
});

test("Header bell icon button displays read/unread badge and serves as authenticated entry point to Notification Center", async () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  const notifMod = await import(pathToFileURL(path.join(webDir, "js/notifications.js")).href);
  const authGateMod = await import(pathToFileURL(path.join(webDir, "js/auth-gate.js")).href);
  const adminGuardMod = await import(pathToFileURL(path.join(webDir, "js/admin-guard.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);

  // 1. Markup verification: bell button + badge inside header .topbar-actions and #view-notifications entry page
  const topbarMatch = html.match(/<div class="topbar-actions">[\s\S]*?<\/div>/);
  assert.ok(topbarMatch, "Missing .topbar-actions in web/index.html");
  const topbarHtml = topbarMatch[0];
  assert.ok(topbarHtml.includes('id="headerNotificationsBtn"'), "Header must include #headerNotificationsBtn");
  assert.ok(topbarHtml.includes('data-route="notifications"'), "Header bell button must target notifications route");
  assert.ok(topbarHtml.includes('class="header-notif-bell-icon"'), "Header button must include SVG bell icon");
  assert.ok(topbarHtml.includes('id="headerNotificationsBadge"'), "Header button must include #headerNotificationsBadge");
  assert.ok(html.includes('id="view-notifications"'), "HTML must include #view-notifications section");
  assert.ok(html.includes('id="notifMarkAllReadBtn"'), "Notification view must include Mark All as Read button");
  assert.ok(html.includes('data-notif-filter="all"') && html.includes('data-notif-filter="unread"') && html.includes('data-notif-filter="read"'));

  // 2. CSS and Service Worker shell verification
  for (const selector of [".header-notif-btn", ".header-notif-btn.has-unread", ".header-notif-badge", ".notif-card.is-unread"]) {
    assert.ok(css.includes(selector), `styles.css must define ${selector}`);
  }
  assert.ok(swJs.includes('"/js/notifications.js"'), "sw.js must pre-cache /js/notifications.js");

  // 3. Route & Auth Gate enforcement: locked when signed out, accessible when signed in
  assert.ok(adminGuardMod.PUBLIC_ROUTES.includes("notifications"), "notifications must be registered in PUBLIC_ROUTES");
  const locked = authGateMod.resolveAuthenticatedAccess({ requestedRoute: "notifications", user: null, isAdmin: false });
  assert.equal(locked.authenticated, false);
  assert.equal(locked.redirectedToAuth, true);
  assert.equal(locked.postAuthRoute, "notifications");

  const allowed = authGateMod.resolveAuthenticatedAccess({
    requestedRoute: "notifications",
    user: { uid: "cust_1", email: "user@example.com", emailVerified: true },
    isAdmin: false
  });
  assert.equal(allowed.authenticated, true);
  assert.equal(allowed.route, "notifications");

  // 4. Header bell button & badge state transitions (signed out -> all read -> unread -> 99+ cap)
  const makeStubEl = (initiallyHidden = true) => {
    const cls = new Set(initiallyHidden ? ["hidden"] : []);
    const attrs = {};
    return {
      hidden: initiallyHidden,
      textContent: "",
      attrs,
      setAttribute: (k, v) => {
        attrs[k] = String(v);
      },
      classList: {
        add: (c) => cls.add(c),
        remove: (c) => cls.delete(c),
        contains: (c) => cls.has(c),
        toggle: (c, force) => {
          if (typeof force === "boolean") {
            if (force) cls.add(c);
            else cls.delete(c);
            return force;
          }
          if (cls.has(c)) {
            cls.delete(c);
            return false;
          }
          cls.add(c);
          return true;
        }
      }
    };
  };

  const btnEl = makeStubEl(true);
  const badgeEl = makeStubEl(true);
  const fakeDoc = {
    getElementById: (id) => {
      if (id === "headerNotificationsBtn") return btnEl;
      if (id === "headerNotificationsBadge") return badgeEl;
      return null;
    }
  };
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const tHi = (k) => i18nMod.TRANSLATIONS.hi[k] || k;

  // 4a. Signed-out state keeps bell button hidden
  const signedOutState = notifMod.syncHeaderNotificationBadge(fakeDoc, {
    notifications: [{ id: "n1", isRead: false }],
    isAuthenticated: false,
    activeRoute: "login",
    t: tEn
  });
  assert.equal(signedOutState.visible, false);
  assert.equal(btnEl.classList.contains("hidden"), true);
  assert.equal(btnEl.hidden, true);
  assert.equal(badgeEl.classList.contains("hidden"), true);

  // 4b. Signed-in with all notifications read -> button visible, read state, red badge hidden
  const allReadState = notifMod.syncHeaderNotificationBadge(fakeDoc, {
    notifications: [{ id: "n1", isRead: true }],
    isAuthenticated: true,
    activeRoute: "home",
    t: tEn
  });
  assert.equal(allReadState.visible, true);
  assert.equal(allReadState.readState, "read");
  assert.equal(allReadState.unreadCount, 0);
  assert.equal(btnEl.classList.contains("hidden"), false);
  assert.equal(btnEl.classList.contains("has-unread"), false);
  assert.equal(btnEl.attrs["data-read-state"], "read");
  assert.equal(badgeEl.classList.contains("hidden"), true);
  assert.equal(badgeEl.attrs["data-read-state"], "read");
  assert.equal(btnEl.attrs["aria-label"], i18nMod.TRANSLATIONS.en.notifHeaderAriaAllRead);

  // 4c. Signed-in with 2 unread notifications -> red badge visible with count "2" and active route state
  const unifiedCustomer = notifMod.buildUnifiedNotifications({
    myNotifications: [
      { id: "n1", title: "Booking Approved", message: "Your wedding shoot is approved.", bookingId: "BK-101", isRead: false, createdAt: { seconds: 2000 } },
      { id: "n2", title: "Model Verified", message: "Profile approved by studio admin.", bookingId: "MD-22", isRead: false, createdAt: { seconds: 1500 } },
      { id: "n3", title: "Old Update", message: "Completed shoot.", bookingId: "BK-099", isRead: true, createdAt: { seconds: 1000 } }
    ],
    adminEmailAlerts: [
      { id: "a1", subject: "Secret Admin Alert", summary: "Admin only", recordId: "ADM-1", isRead: false, createdAt: { seconds: 3000 } }
    ],
    isAdmin: false
  });
  assert.equal(unifiedCustomer.length, 3, "Non-admin user must never receive admin alerts in unified notifications");

  const unreadState = notifMod.syncHeaderNotificationBadge(fakeDoc, {
    notifications: unifiedCustomer,
    isAuthenticated: true,
    activeRoute: "notifications",
    t: tHi
  });
  assert.equal(unreadState.unreadCount, 2);
  assert.equal(unreadState.readState, "unread");
  assert.equal(btnEl.classList.contains("has-unread"), true);
  assert.equal(btnEl.classList.contains("active"), true);
  assert.equal(btnEl.attrs["data-read-state"], "unread");
  assert.equal(badgeEl.classList.contains("hidden"), false);
  assert.equal(badgeEl.textContent, "2");
  assert.equal(badgeEl.attrs["data-unread-count"], "2");
  assert.equal(badgeEl.attrs["data-read-state"], "unread");
  assert.ok(btnEl.attrs["aria-label"].includes("2"), "Hindi aria-label must include unread count");

  // 4d. Badge caps display at "99+" when more than 99 unread items exist
  const manyUnread = Array.from({ length: 120 }, (_, i) => ({ id: `u_${i}`, isRead: false }));
  const capped = notifMod.syncHeaderNotificationBadge(fakeDoc, {
    notifications: manyUnread,
    isAuthenticated: true,
    activeRoute: "home",
    t: tEn
  });
  assert.equal(capped.badgeText, "99+");
  assert.equal(badgeEl.textContent, "99+");

  // 5. Filtering and HTML rendering of Notification Center cards
  assert.equal(notifMod.filterNotificationsList(unifiedCustomer, "unread").length, 2);
  assert.equal(notifMod.filterNotificationsList(unifiedCustomer, "read").length, 1);
  const renderedHtml = notifMod.renderNotificationCenterHtml({
    notifications: unifiedCustomer,
    filter: "unread",
    lang: "en",
    t: tEn
  });
  assert.ok(renderedHtml.includes("Booking Approved"));
  assert.ok(renderedHtml.includes("BK-101"));
  assert.ok(renderedHtml.includes('data-mark-notif-read="n1"'));
  assert.ok(renderedHtml.includes('data-open-notif-route="portal"'));
  assert.ok(!renderedHtml.includes("Old Update"), "Unread filter must exclude read notifications");
});

test("Notifications center 'Mark All as Read' updates database status for all user notifications and resets unread badge", async () => {
  const notifMod = await import(pathToFileURL(path.join(webDir, "js/notifications.js")).href);
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);

  // 1. Firestore batch helper chunks cleanly past 500-op Firestore writeBatch limit
  const thousandIds = Array.from({ length: 1000 }, (_, i) => `notif_${i}`);
  const chunks = notifMod.chunkNotificationIds([...thousandIds, "notif_0", "", "  "]);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].length, 450);
  assert.equal(chunks[1].length, 450);
  assert.equal(chunks[2].length, 100);

  // 2. Verify firebase.js persists isRead: true in chunked writeBatch commits & can query Firestore directly
  const markAllFnStart = firebaseJs.indexOf("export async function markAllMyNotificationsRead(");
  const markAllFnEnd = firebaseJs.indexOf("export async function subscribeMyNotifications(");
  assert.ok(markAllFnStart > 0 && markAllFnEnd > markAllFnStart, "markAllMyNotificationsRead must exist in firebase.js");
  const markAllFnSrc = firebaseJs.slice(markAllFnStart, markAllFnEnd);
  assert.ok(markAllFnSrc.includes("writeBatch"), "markAllMyNotificationsRead must use Firestore writeBatch");
  assert.ok(markAllFnSrc.includes("isRead: true"), "markAllMyNotificationsRead must persist isRead: true");
  assert.ok(markAllFnSrc.includes("BATCH_LIMIT = 450"), "markAllMyNotificationsRead must chunk batches safely <= 450");
  assert.ok(markAllFnSrc.includes("getDocs(colRef)"), "markAllMyNotificationsRead must support loading unread docs directly from Firestore");
  assert.ok(appJs.includes("isMarkingAllNotificationsRead"), "app.js must guard #notifMarkAllReadBtn with busy state");

  // 3. Customer Mark All as Read updates all unread user notifications and never touches admin alerts
  const userDbCalls = [];
  const adminDbCalls = [];
  const customerNotifs = [
    { id: "u1", title: "Booking Confirmed", isRead: false },
    { id: "u2", title: "Model Approved" }, // missing isRead treated as unread
    { id: "u3", title: "Already Read", isRead: true }
  ];
  const adminAlerts = [
    { id: "a1", subject: "New Booking Alert", isRead: false },
    { id: "a2", subject: "New Model Alert" } // missing isRead treated as unread
  ];

  const custResult = await notifMod.markAllNotificationsInStore({
    uid: "customer_42",
    myNotifications: customerNotifs,
    adminEmailAlerts: adminAlerts,
    isAdmin: false,
    markAllUserRead: async (uid, ids) => {
      userDbCalls.push({ uid, ids });
      return ids.length;
    },
    markAllAdminRead: async (ids) => {
      adminDbCalls.push(ids);
      return ids.length;
    }
  });

  assert.equal(custResult.updatedCount, 2);
  assert.deepEqual(custResult.updatedUserIds, ["u1", "u2"]);
  assert.deepEqual(custResult.updatedAdminIds, []);
  assert.equal(userDbCalls.length, 1);
  assert.deepEqual(userDbCalls[0], { uid: "customer_42", ids: ["u1", "u2"] });
  assert.equal(adminDbCalls.length, 0, "Non-admin user must never trigger admin alert updates");
  assert.equal(custResult.nextMyNotifications.every((n) => n.isRead === true), true);

  // Header bell badge transitions to read / 0 after Mark All as Read completes
  const badgeAfter = notifMod.computeNotificationBadgeState(
    notifMod.buildUnifiedNotifications({ myNotifications: custResult.nextMyNotifications, isAdmin: false }),
    { isAuthenticated: true }
  );
  assert.equal(badgeAfter.unreadCount, 0);
  assert.equal(badgeAfter.readState, "read");
  assert.equal(badgeAfter.showBadge, false);

  // 4. Verified Admin Mark All as Read updates both user notifications and unread admin alerts (including undefined isRead)
  const adminResult = await notifMod.markAllNotificationsInStore({
    uid: "admin_uid",
    myNotifications: [{ id: "u9", title: "Personal", isRead: false }],
    adminEmailAlerts: adminAlerts,
    isAdmin: true,
    markAllUserRead: async (uid, ids) => {
      userDbCalls.push({ uid, ids });
      return ids.length;
    },
    markAllAdminRead: async (ids) => {
      adminDbCalls.push(ids);
      return ids.length;
    }
  });
  assert.equal(adminResult.updatedCount, 3);
  assert.deepEqual(adminResult.updatedAdminIds, ["a1", "a2"]);
  assert.equal(adminResult.nextAdminEmailAlerts.every((a) => a.isRead === true), true);

  // 5. No-op when all notifications are already read (zero wasted DB writes)
  const prevCalls = userDbCalls.length;
  const noopResult = await notifMod.markAllNotificationsInStore({
    uid: "customer_42",
    myNotifications: custResult.nextMyNotifications,
    isAdmin: false,
    markAllUserRead: async (uid, ids) => userDbCalls.push({ uid, ids })
  });
  assert.equal(noopResult.updatedCount, 0);
  assert.equal(userDbCalls.length, prevCalls);

  // 6. Database failure rejects cleanly without falsely mutating input notifications to read
  await assert.rejects(
    () =>
      notifMod.markAllNotificationsInStore({
        uid: "customer_42",
        myNotifications: customerNotifs,
        isAdmin: false,
        markAllUserRead: async () => {
          throw new Error("Firestore offline");
        }
      }),
    /Firestore offline/
  );
  assert.equal(customerNotifs[0].isRead, false, "Original unread notification must remain unread when DB write fails");

  // 7. Bilingual labels exist for Mark All as Read busy & idle states
  assert.ok(i18nMod.TRANSLATIONS.en.notifMarkAllReadBtn && i18nMod.TRANSLATIONS.en.notifMarkingAllReadBtn);
  assert.ok(i18nMod.TRANSLATIONS.hi.notifMarkAllReadBtn && i18nMod.TRANSLATIONS.hi.notifMarkingAllReadBtn);
});

test("Home view renders Entertainment Services section with 4 distinct cards (Singer, Orchestra, DJ, Podcast), unique icons, and View & Book actions", async () => {
  const entMod = await import(pathToFileURL(path.join(webDir, "js/entertainment.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");

  // 1. Module exports 4 distinct services with unique IDs, booking values, and unique SVG icons
  const expectedIds = ["singer", "orchestra", "dj", "podcast"];
  assert.deepEqual(
    entMod.ENTERTAINMENT_SERVICES.map((s) => s.id),
    expectedIds,
    "ENTERTAINMENT_SERVICES must define Singer, Orchestra, DJ, and Podcast in order"
  );
  const uniqueIcons = new Set(entMod.ENTERTAINMENT_SERVICES.map((s) => s.iconSvg));
  assert.equal(uniqueIcons.size, 4, "Each of the 4 entertainment services must have a unique SVG icon");
  const bookingOpts = entMod.getEntertainmentBookingOptions();
  assert.equal(bookingOpts.length, 4);
  assert.equal(new Set(bookingOpts.map((o) => o.value)).size, 4);

  // 2. #homeEntertainmentServicesSection is rendered inside #view-home in web/index.html
  const homeStart = html.indexOf('id="view-home"');
  const nextSectionIdx = html.indexOf('id="view-catalog"');
  assert.ok(homeStart >= 0 && nextSectionIdx > homeStart, "Home view section boundaries must exist");
  const homeHtml = html.slice(homeStart, nextSectionIdx);

  assert.ok(homeHtml.includes('id="homeEntertainmentServicesSection"'), "Home view missing #homeEntertainmentServicesSection");
  assert.ok(homeHtml.includes('id="homeEntertainmentHeading"'), "Home view missing #homeEntertainmentHeading");
  assert.ok(homeHtml.includes("Entertainment Services"), "Home view missing Entertainment Services title");
  assert.ok(homeHtml.includes('id="homeEntertainmentServicesGrid"'), "Home view missing #homeEntertainmentServicesGrid");

  const renderedSvgBlocks = [];
  for (const id of expectedIds) {
    assert.ok(
      homeHtml.includes(`data-entertainment-service="${id}"`),
      `Home view missing card for entertainment service: ${id}`
    );
    assert.ok(
      homeHtml.includes(`data-ent-icon="${id}"`),
      `Home view missing unique icon attribute for entertainment service: ${id}`
    );
    assert.ok(
      homeHtml.includes(`data-open-entertainment-service="${id}"`),
      `Home view missing dedicated View & Book button for entertainment service: ${id}`
    );
    const svgMatch = homeHtml.match(new RegExp(`<svg[^>]*data-ent-icon="${id}"[\\s\\S]*?<\\/svg>`));
    assert.ok(svgMatch, `Home view missing inline SVG icon for ${id}`);
    renderedSvgBlocks.push(svgMatch[0].replace(`data-ent-icon="${id}"`, ""));
  }
  assert.equal(
    new Set(renderedSvgBlocks).size,
    4,
    "All 4 cards in web/index.html must use distinct SVG icon geometry"
  );
  const viewBookMatches = homeHtml.match(/data-open-entertainment-service="[^"]+"/g) || [];
  assert.equal(viewBookMatches.length, 4, "Home view must contain exactly 4 View & Book buttons");
  assert.ok(html.includes('id="entertainmentDetailModal"'), "web/index.html missing #entertainmentDetailModal");

  // 3. Detail modal renderer produces bilingual output with highlights, policies, and booking CTA
  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const tHi = (k) => i18nMod.TRANSLATIONS.hi[k] || k;
  for (const id of expectedIds) {
    const svc = entMod.getEntertainmentServiceById(id);
    assert.ok(svc, `getEntertainmentServiceById(${id}) must resolve`);
    const modalEn = entMod.renderEntertainmentDetailModalHtml(svc, { t: tEn });
    const modalHi = entMod.renderEntertainmentDetailModalHtml(svc, { t: tHi });
    assert.ok(modalEn.includes(`data-book-entertainment-service="${id}"`), `Detail modal missing booking CTA for ${id}`);
    assert.ok(modalEn.includes("Proceed to Book"), `English detail modal missing Proceed to Book CTA for ${id}`);
    assert.ok(modalEn.includes("Age: Any"), `English detail modal missing Age: Any policy chip for ${id}`);
    assert.ok(modalHi.includes("बुकिंग के लिए आगे बढ़ें"), `Hindi detail modal missing booking CTA for ${id}`);
  }
  assert.equal(entMod.getEntertainmentServiceById("unknown"), null);

  // 4. App wiring, CSS, Service Worker cache, i18n, and Android parity
  for (const token of [
    "openEntertainmentDetailModal",
    "closeEntertainmentDetailModal",
    "bookEntertainmentService",
    "data-open-entertainment-service",
    "data-book-entertainment-service",
    "getEntertainmentBookingOptions"
  ]) {
    assert.ok(appJs.includes(token), `web/js/app.js missing entertainment wiring: ${token}`);
  }
  for (const selector of [
    ".entertainment-home-section",
    ".ent-cards-grid",
    ".ent-service-card",
    ".ent-icon-badge",
    ".ent-view-book-btn",
    ".ent-detail-modal-card"
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing entertainment selector: ${selector}`);
  }
  assert.ok(swJs.includes('"/js/entertainment.js"'), "web/sw.js must pre-cache /js/entertainment.js");
  assert.equal(i18nMod.TRANSLATIONS.en.entViewAndBookBtn, "View & Book");
  assert.ok(i18nMod.TRANSLATIONS.hi.entViewAndBookBtn && i18nMod.TRANSLATIONS.hi.entSectionHeading);

  const androidSectionPath = path.join(
    rootDir,
    "app/src/main/java/com/example/ui/components/EntertainmentServicesSection.kt"
  );
  const androidHomePath = path.join(rootDir, "app/src/main/java/com/example/ui/screens/HomeScreen.kt");
  const androidSection = fs.readFileSync(androidSectionPath, "utf8");
  const androidHome = fs.readFileSync(androidHomePath, "utf8");
  for (const token of [
    "Icons.Default.Mic",
    "Icons.Default.MusicNote",
    "Icons.Default.Headphones",
    "Icons.Default.Podcasts",
    '"View & Book"',
    "entertainment_services_section"
  ]) {
    assert.ok(androidSection.includes(token), `Android EntertainmentServicesSection.kt missing: ${token}`);
  }
  assert.ok(androidHome.includes("EntertainmentServicesSection("), "Android HomeScreen.kt must render EntertainmentServicesSection");
});

test("My Portal Booking Status tracker pulls from bookings collection with Confirmed, Pending, and Completed badges for entertainment services", async () => {
  const trackerMod = await import(pathToFileURL(path.join(webDir, "js/booking-status-tracker.js")).href);
  const portalMod = await import(pathToFileURL(path.join(webDir, "js/customer-portal.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");

  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const tHi = (k) => i18nMod.TRANSLATIONS.hi[k] || k;

  // 1. My Portal includes the dedicated 'booking-status' tab
  assert.ok(
    portalMod.CUSTOMER_PORTAL_TABS.includes("booking-status"),
    "CUSTOMER_PORTAL_TABS must include booking-status"
  );

  const customerUid = "cust_ent_01";
  const bookingsFixture = [
    {
      id: "bk_singer_1",
      userId: customerUid,
      clientName: "Aarav Mehta",
      serviceType: "Entertainment: Singer Booking",
      preferredDate: "2026-12-18",
      preferredTime: "07:00 PM",
      location: "Sirsa Grand Lawn",
      status: "Confirmed",
      adminNotes: "TOP_SECRET_ADMIN_NOTE_001"
    },
    {
      id: "bk_dj_2",
      userId: customerUid,
      clientName: "Aarav Mehta",
      serviceType: "Entertainment: DJ Booking",
      preferredDate: "2026-12-20",
      preferredTime: "08:00 PM",
      location: "Ellenabad Club",
      status: "Pending"
    },
    {
      id: "bk_podcast_3",
      userId: customerUid,
      clientName: "Aarav Mehta",
      serviceType: "Entertainment: Podcast Booking",
      preferredDate: "2026-11-28",
      preferredTime: "11:00 AM",
      location: "Star Artist Studio",
      status: "Completed"
    },
    {
      id: "bk_orchestra_4",
      userId: customerUid,
      clientName: "Aarav Mehta",
      serviceType: "Entertainment: Orchestra Booking",
      preferredDate: "2026-12-25",
      preferredTime: "06:30 PM",
      location: "Royal Palace",
      status: "Approved"
    },
    {
      id: "bk_other_customer",
      userId: "someone_else_uid",
      clientName: "Hidden Customer",
      serviceType: "Entertainment: Singer Booking",
      preferredDate: "2026-12-30",
      preferredTime: "07:00 PM",
      location: "Private Venue",
      status: "Confirmed"
    }
  ];

  // 2. Category detection, status counts, filtering, and 3-step milestone progression
  assert.equal(trackerMod.detectEntertainmentServiceCategory(bookingsFixture[0]), "singer");
  assert.equal(trackerMod.detectEntertainmentServiceCategory(bookingsFixture[1]), "dj");
  assert.equal(trackerMod.detectEntertainmentServiceCategory(bookingsFixture[2]), "podcast");
  assert.equal(trackerMod.detectEntertainmentServiceCategory(bookingsFixture[3]), "orchestra");
  assert.equal(trackerMod.detectEntertainmentServiceCategory({ serviceType: "Bridal Shoot" }), "studio");

  const ownOnly = bookingsFixture.filter((b) => b.userId === customerUid);
  const summary = trackerMod.summarizeBookingStatusTracker(ownOnly);
  assert.equal(summary.total, 4);
  assert.equal(summary.entertainmentCount, 4);
  assert.equal(summary.confirmed, 2); // Confirmed + Approved
  assert.equal(summary.pending, 1);
  assert.equal(summary.completed, 1);

  assert.equal(trackerMod.filterTrackerBookings(ownOnly, { statusFilter: "completed" }).length, 1);
  assert.equal(trackerMod.filterTrackerBookings(ownOnly, { serviceFilter: "dj" }).length, 1);
  assert.equal(trackerMod.filterTrackerBookings(ownOnly, { serviceFilter: "entertainment" }).length, 4);

  assert.equal(trackerMod.getBookingTrackerProgress("Pending").stepIndex, 1);
  assert.equal(trackerMod.getBookingTrackerProgress("Confirmed").stepIndex, 2);
  assert.equal(trackerMod.getBookingTrackerProgress("Completed").stepIndex, 3);

  // 3. Rendered My Portal HTML displays Booking Status tab, panel, Confirmed/Pending/Completed badges, and zero leakage
  const portalHtmlEn = portalMod.renderCustomerPortalHtml({
    user: { uid: customerUid, email: "aarav@example.com" },
    bookings: bookingsFixture,
    activeTab: "booking-status",
    lang: "en",
    t: tEn
  });

  for (const token of [
    'data-portal-tab="booking-status"',
    'id="portalBookingStatusTracker"',
    'data-portal-panel="booking-status"',
    'data-source-collection="bookings"',
    'data-booking-status="confirmed"',
    'data-booking-status="pending"',
    'data-booking-status="completed"',
    'data-tracker-booking-id="bk_singer_1"',
    'data-tracker-booking-id="bk_dj_2"',
    'data-tracker-booking-id="bk_podcast_3"',
    'data-tracker-booking-id="bk_orchestra_4"',
    'data-tracker-step="pending"',
    'data-tracker-step="confirmed"',
    'data-tracker-step="completed"',
    'data-refresh-booking-status="true"',
    "Confirmed",
    "Pending",
    "Completed"
  ]) {
    assert.ok(portalHtmlEn.includes(token), `My Portal Booking Status tracker missing token: ${token}`);
  }

  assert.equal(
    portalHtmlEn.includes("bk_other_customer") || portalHtmlEn.includes("Hidden Customer"),
    false,
    "Booking Status tracker must strictly isolate bookings to the signed-in customer"
  );
  assert.equal(
    portalHtmlEn.includes("TOP_SECRET_ADMIN_NOTE_001"),
    false,
    "Booking Status tracker must strip adminNotes from customer UI"
  );

  // Hindi localization renders cleanly
  const portalHtmlHi = portalMod.renderCustomerPortalHtml({
    user: { uid: customerUid, email: "aarav@example.com" },
    bookings: bookingsFixture,
    activeTab: "booking-status",
    lang: "hi",
    t: tHi
  });
  assert.ok(portalHtmlHi.includes("बुकिंग स्थिति"));
  assert.ok(portalHtmlHi.includes("पुष्ट (Confirmed)"));
  assert.ok(portalHtmlHi.includes("लंबित (Pending)"));
  assert.ok(portalHtmlHi.includes("पूर्ण (Completed)"));

  // 4. Firestore 'bookings' collection wiring, CSS, SW cache, and Android parity
  assert.ok(firebaseJs.includes('fsMod.collection(db, "bookings")'), "firebase.js must query bookings collection");
  for (const token of [
    "loadCustomerBookingStatusTracker",
    "fetchMyBookings(state.user.uid)",
    "data-tracker-status-filter",
    "data-tracker-service-filter",
    "data-refresh-booking-status"
  ]) {
    assert.ok(appJs.includes(token), `web/js/app.js missing Booking Status tracker wiring: ${token}`);
  }
  for (const selector of [
    ".booking-status-tracker",
    ".bst-summary-grid",
    ".bst-stepper",
    ".bst-card-entertainment"
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing Booking Status tracker style: ${selector}`);
  }
  assert.ok(swJs.includes('"/js/booking-status-tracker.js"'), "web/sw.js must pre-cache /js/booking-status-tracker.js");

  const androidTracker = fs.readFileSync(
    path.join(rootDir, "app/src/main/java/com/example/ui/components/BookingStatusTrackerCard.kt"),
    "utf8"
  );
  const androidProfile = fs.readFileSync(
    path.join(rootDir, "app/src/main/java/com/example/ui/screens/UserProfileScreen.kt"),
    "utf8"
  );
  for (const token of [
    "portal_booking_status_tracker",
    '"Confirmed"',
    '"Pending"',
    '"Completed"',
    "tracker_status_badge_"
  ]) {
    assert.ok(androidTracker.includes(token), `Android BookingStatusTrackerCard.kt missing: ${token}`);
  }
  assert.ok(androidProfile.includes("BookingStatusTrackerCard("), "UserProfileScreen.kt must render BookingStatusTrackerCard");
});

test("My Portal Booking Status tracker renders a Recharts 30-day BarChart breaking down Confirmed, Pending, and Completed statuses", async () => {
  const chartMod = await import(pathToFileURL(path.join(webDir, "js/booking-status-chart.js")).href);
  const portalMod = await import(pathToFileURL(path.join(webDir, "js/customer-portal.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");

  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const now = new Date("2026-12-05T12:00:00Z");

  // 1. 30-day daily series aggregation across Confirmed, Pending, Completed, and out-of-window bookings
  const bookings = [
    { id: "b1", userId: "u1", status: "Confirmed", createdAt: "2026-12-05T09:00:00Z" },
    { id: "b2", userId: "u1", status: "Approved", createdAt: "2026-12-05T10:30:00Z" }, // maps to Confirmed
    { id: "b3", userId: "u1", status: "Pending", createdAt: "2026-12-05T11:00:00Z" },
    { id: "b4", userId: "u1", status: "Completed", preferredDate: "2026-11-20" },
    { id: "b5", userId: "u1", status: "Pending", createdAt: { seconds: Math.floor(Date.parse("2026-11-06T08:00:00Z") / 1000) } },
    { id: "b6", userId: "u1", status: "Cancelled", createdAt: "2026-12-04T09:00:00Z" }, // excluded from 3-status breakdown
    { id: "b7", userId: "u1", status: "Confirmed", createdAt: "2026-10-01T09:00:00Z" }  // outside 30-day window
  ];

  const series = chartMod.buildBookingStatus30DaySeries(bookings, {
    days: 30,
    now,
    lang: "en",
    utc: true
  });
  assert.equal(series.length, 30, "Series must contain exactly 30 daily buckets");
  assert.equal(series[0].dateKey, "2026-11-06");
  assert.equal(series[29].dateKey, "2026-12-05");

  const todayBucket = series.find((d) => d.dateKey === "2026-12-05");
  assert.equal(todayBucket.confirmed, 2);
  assert.equal(todayBucket.pending, 1);
  assert.equal(todayBucket.completed, 0);
  assert.equal(todayBucket.total, 3);

  const nov20Bucket = series.find((d) => d.dateKey === "2026-11-20");
  assert.equal(nov20Bucket.completed, 1);

  const nov06Bucket = series.find((d) => d.dateKey === "2026-11-06");
  assert.equal(nov06Bucket.pending, 1);

  const summary = chartMod.summarizeBookingStatus30DaySeries(series);
  assert.equal(summary.days, 30);
  assert.equal(summary.confirmed, 2);
  assert.equal(summary.pending, 2);
  assert.equal(summary.completed, 1);
  assert.equal(summary.total, 5);
  assert.equal(summary.confirmedPct, 40);
  assert.equal(summary.pendingPct, 40);
  assert.equal(summary.completedPct, 20);
  assert.equal(summary.activeDays, 3);
  assert.equal(summary.peakDay.dateKey, "2026-12-05");

  const dist = chartMod.buildBookingStatus30DayDistribution(series, {
    theme: "dark",
    labels: { confirmed: "Confirmed", pending: "Pending", completed: "Completed" }
  });
  assert.deepEqual(
    dist.map((d) => ({ key: d.key, count: d.count, sharePct: d.sharePct })),
    [
      { key: "confirmed", count: 2, sharePct: 40 },
      { key: "pending", count: 2, sharePct: 40 },
      { key: "completed", count: 1, sharePct: 20 }
    ]
  );

  // 2. Recharts BarChart mounting with React.createElement & 3 stacked Bar series (confirmed, pending, completed)
  let renderedTree = null;
  let unmountedCount = 0;
  const fakeReact = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children })
  };
  const fakeRecharts = {
    ResponsiveContainer: "ResponsiveContainer",
    BarChart: "BarChart",
    Bar: "Bar",
    Cell: "Cell",
    CartesianGrid: "CartesianGrid",
    XAxis: "XAxis",
    YAxis: "YAxis",
    Tooltip: "Tooltip",
    Legend: "Legend"
  };
  const fakeLoaders = {
    react: async () => fakeReact,
    reactDomClient: async () => ({
      createRoot: () => ({
        render: (el) => {
          renderedTree = el;
        },
        unmount: () => {
          unmountedCount += 1;
        }
      })
    }),
    recharts: async () => fakeRecharts
  };

  const chartHost = { innerHTML: "", isConnected: true };
  const metricsEl = { innerHTML: "" };
  const statusEl = { textContent: "" };
  const mountResult = await chartMod.mountBookingStatusChart(chartHost, {
    bookings,
    metricsEl,
    statusEl,
    days: 30,
    theme: "dark",
    lang: "en",
    now,
    t: tEn,
    loaders: fakeLoaders
  });

  assert.equal(mountResult.engine, "recharts");
  assert.equal(mountResult.chartMode, "daily");
  assert.equal(mountResult.series.length, 30);
  assert.equal(mountResult.distribution.length, 3);
  assert.ok(metricsEl.innerHTML.includes("bst-chart-kpi is-confirmed"));
  assert.ok(metricsEl.innerHTML.includes("bst-chart-kpi is-pending"));
  assert.ok(metricsEl.innerHTML.includes("bst-chart-kpi is-completed"));
  assert.ok(metricsEl.innerHTML.includes("40%"));
  assert.ok(metricsEl.innerHTML.includes("20%"));
  assert.ok(metricsEl.innerHTML.includes("bst-chart-dist-bar"));
  assert.ok(renderedTree, "Recharts root.render must be called");
  const respContainer = renderedTree.children[0];
  assert.equal(respContainer.type, "ResponsiveContainer");
  const barChart = respContainer.children[0];
  assert.equal(barChart.type, "BarChart");
  assert.equal(barChart.props.data.length, 30);

  const bars = barChart.children.filter((c) => c?.type === "Bar");
  assert.deepEqual(
    bars.map((b) => b.props.dataKey),
    ["confirmed", "pending", "completed"],
    "Recharts BarChart must render Confirmed, Pending, and Completed Bar series"
  );
  assert.ok(bars.every((b) => b.props.stackId === "bookingStatus"), "All 3 bars must be stacked cleanly");
  assert.equal(statusEl.textContent, tEn("bstChartPoweredBy"));

  // Distribution mode renders 3-bar status comparison with color-coded Recharts <Cell> children
  const distMountResult = await chartMod.mountBookingStatusChart(chartHost, {
    bookings,
    metricsEl,
    statusEl,
    days: 30,
    chartMode: "distribution",
    theme: "dark",
    lang: "en",
    now,
    t: tEn,
    loaders: fakeLoaders
  });
  assert.equal(distMountResult.engine, "recharts");
  assert.equal(distMountResult.chartMode, "distribution");
  assert.equal(renderedTree.props["data-recharts-mode"], "distribution");
  const distBarChart = renderedTree.children[0].children[0];
  assert.equal(distBarChart.type, "BarChart");
  assert.equal(distBarChart.props.data.length, 3);
  const distBar = distBarChart.children.find((c) => c?.type === "Bar");
  assert.equal(distBar.props.dataKey, "count");
  assert.equal(distBar.children.filter((c) => c?.type === "Cell").length, 3);

  // Superseded concurrent async mount aborts cleanly without overwriting the latest mode
  let releaseSlowMount;
  const slowLoaders = {
    ...fakeLoaders,
    recharts: () =>
      new Promise((resolve) => {
        releaseSlowMount = () => resolve(fakeRecharts);
      })
  };
  const slowPromise = chartMod.mountBookingStatusChart(chartHost, {
    bookings,
    days: 30,
    chartMode: "daily",
    now,
    t: tEn,
    loaders: slowLoaders
  });
  const fastResult = await chartMod.mountBookingStatusChart(chartHost, {
    bookings,
    days: 30,
    chartMode: "distribution",
    now,
    t: tEn,
    loaders: fakeLoaders
  });
  releaseSlowMount();
  const slowResult = await slowPromise;
  assert.equal(fastResult.engine, "recharts");
  assert.equal(slowResult.engine, "aborted");

  // Detached node aborts cleanly after async load
  const detachedResult = await chartMod.mountBookingStatusChart(
    { innerHTML: "", isConnected: false },
    { bookings, days: 30, now, t: tEn, loaders: fakeLoaders }
  );
  assert.equal(detachedResult.engine, "aborted");

  // Clean unmount
  chartMod.unmountBookingStatusChart(chartHost);
  assert.equal(unmountedCount, 1);

  // 3. Offline SVG fallback renders cleanly in both daily and distribution modes
  const offlineLoaders = {
    react: async () => {
      throw new Error("Offline");
    },
    reactDomClient: async () => {
      throw new Error("Offline");
    },
    recharts: async () => {
      throw new Error("Offline");
    }
  };
  const offlineHost = { innerHTML: "", isConnected: true };
  const offlineStatus = { textContent: "" };
  const offlineResult = await chartMod.mountBookingStatusChart(offlineHost, {
    bookings,
    statusEl: offlineStatus,
    days: 30,
    theme: "light",
    lang: "en",
    now,
    t: tEn,
    loaders: offlineLoaders
  });
  assert.equal(offlineResult.engine, "svg-fallback");
  assert.ok(offlineHost.innerHTML.includes('data-recharts-fallback="booking-status-30d"'));
  assert.ok(offlineHost.innerHTML.includes("<svg"));
  assert.ok(offlineHost.innerHTML.includes("<rect"));
  assert.equal(offlineStatus.textContent, tEn("bstChartOfflineFallback"));

  const offlineDistHost = { innerHTML: "", isConnected: true };
  const offlineDistResult = await chartMod.mountBookingStatusChart(offlineDistHost, {
    bookings,
    days: 30,
    chartMode: "distribution",
    theme: "dark",
    lang: "en",
    now,
    t: tEn,
    loaders: offlineLoaders
  });
  assert.equal(offlineDistResult.engine, "svg-fallback");
  assert.ok(offlineDistHost.innerHTML.includes('data-recharts-mode="distribution"'));
  assert.ok(offlineDistHost.innerHTML.includes("40%"));

  // 4. My Portal (#view-portal) renders the 30-day Recharts bar chart with mode toggle & bookings source
  const defaultPortalHtml = portalMod.renderCustomerPortalHtml({
    user: { uid: "u1", email: "user@example.com" },
    bookings,
    activeTab: "my-catalog",
    bookingChartMode: "distribution",
    lang: "en",
    t: tEn
  });
  assert.ok(defaultPortalHtml.includes('id="portalBookingStatusChartMetrics"'));
  assert.ok(defaultPortalHtml.includes('id="portalBookingStatusChartMount"'));
  assert.ok(defaultPortalHtml.includes('id="portalBookingStatusChartStatus"'));
  assert.ok(defaultPortalHtml.includes('data-booking-status-chart-section="true"'));
  assert.ok(defaultPortalHtml.includes('data-source-collection="bookings"'));
  assert.ok(defaultPortalHtml.includes('data-booking-chart-mode="daily"'));
  assert.ok(defaultPortalHtml.includes('data-booking-chart-mode="distribution"'));
  assert.ok(defaultPortalHtml.includes('data-chart-mode="distribution"'));
  assert.ok(defaultPortalHtml.includes("Last 30 Days"));

  const portalHtml = portalMod.renderCustomerPortalHtml({
    user: { uid: "u1", email: "user@example.com" },
    bookings,
    activeTab: "booking-status",
    lang: "en",
    t: tEn
  });
  assert.equal(
    (portalHtml.match(/id="portalBookingStatusChartMount"/g) || []).length,
    1,
    "My Portal must render exactly one #portalBookingStatusChartMount element"
  );

  for (const token of [
    "mountBookingStatusChart",
    "unmountBookingStatusChart",
    "renderPortalBookingStatusChart",
    "portalBookingStatusChartMount",
    "portalBookingChartMode",
    "data-booking-chart-mode"
  ]) {
    assert.ok(appJs.includes(token), `web/js/app.js missing chart wiring: ${token}`);
  }
  for (const selector of [
    ".bst-chart-card",
    ".bst-chart-mount",
    ".bst-recharts-wrap",
    ".bst-chart-mode-toggle",
    ".bst-chart-dist-bar"
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing chart selector: ${selector}`);
  }
  assert.ok(swJs.includes('"/js/booking-status-chart.js"'), "web/sw.js must cache /js/booking-status-chart.js");

  const androidTracker = fs.readFileSync(
    path.join(rootDir, "app/src/main/java/com/example/ui/components/BookingStatusTrackerCard.kt"),
    "utf8"
  );
  assert.ok(androidTracker.includes("portal_booking_status_30d_chart"));
  assert.ok(androidTracker.includes("BookingStatus30DayBarChart"));
});

test("My Portal Recharts booking status bar chart provides descriptive legend and interactive segment tooltips with exact counts and percentage breakdowns", async () => {
  const chartMod = await import(pathToFileURL(path.join(webDir, "js/booking-status-chart.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const tHi = (k) => i18nMod.TRANSLATIONS.hi[k] || k;
  const now = new Date("2026-12-05T12:00:00Z");

  // 1. Bilingual EN & HI descriptive legend and tooltip copy present
  for (const key of [
    "bstLegendAria",
    "bstLegendConfirmedDesc",
    "bstLegendPendingDesc",
    "bstLegendCompletedDesc",
    "bstTooltipDayTotal",
    "bstTooltipShareOf30d"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN key: ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI key: ${key}`);
  }

  const bookings = [
    { id: "b1", userId: "u1", status: "Confirmed", createdAt: "2026-12-05T08:00:00Z" },
    { id: "b2", userId: "u1", status: "Confirmed", createdAt: "2026-12-05T10:00:00Z" },
    { id: "b3", userId: "u1", status: "Pending", createdAt: "2026-12-05T11:00:00Z" },
    { id: "b4", userId: "u1", status: "Completed", createdAt: "2026-11-28T11:00:00Z" }
  ];
  const series = chartMod.buildBookingStatus30DaySeries(bookings, { days: 30, now, lang: "en", utc: true });
  const summary = chartMod.summarizeBookingStatus30DaySeries(series);
  const labels = {
    confirmed: tEn("bstBadgeConfirmed"),
    pending: tEn("bstBadgePending"),
    completed: tEn("bstBadgeCompleted"),
    confirmedDesc: tEn("bstLegendConfirmedDesc"),
    pendingDesc: tEn("bstLegendPendingDesc"),
    completedDesc: tEn("bstLegendCompletedDesc"),
    legendAria: tEn("bstLegendAria"),
    tooltipDayTotal: tEn("bstTooltipDayTotal"),
    tooltipShareOf30d: tEn("bstTooltipShareOf30d"),
    countLabel: tEn("bstChartDistributionCountLabel")
  };

  // 2. Descriptive legend metadata includes exact 30-day counts, percentages, colors, and descriptions
  const legendItems = chartMod.buildBookingStatusLegendItems(summary, { theme: "dark", labels });
  assert.deepEqual(
    legendItems.map((i) => ({ key: i.key, count: i.count, sharePct: i.sharePct })),
    [
      { key: "confirmed", count: 2, sharePct: 50 },
      { key: "pending", count: 1, sharePct: 25 },
      { key: "completed", count: 1, sharePct: 25 }
    ]
  );
  assert.equal(legendItems[0].description, tEn("bstLegendConfirmedDesc"));
  assert.equal(legendItems[1].description, tEn("bstLegendPendingDesc"));
  assert.equal(legendItems[2].description, tEn("bstLegendCompletedDesc"));

  // 3. Interactive tooltip data calculates exact segment counts & percentage breakdowns in daily & distribution modes
  const todayPt = series.find((d) => d.dateKey === "2026-12-05");
  const dailyTooltipData = chartMod.buildBookingStatusTooltipData({
    active: true,
    payload: [{ payload: todayPt }],
    label: todayPt.label,
    chartMode: "daily",
    summary,
    theme: "dark",
    labels
  });
  assert.equal(dailyTooltipData.dayTotal, 3);
  assert.deepEqual(
    dailyTooltipData.rows.map((r) => ({ key: r.key, count: r.count, daySharePct: r.daySharePct })),
    [
      { key: "confirmed", count: 2, daySharePct: 67 },
      { key: "pending", count: 1, daySharePct: 33 },
      { key: "completed", count: 0, daySharePct: 0 }
    ]
  );

  const dist = chartMod.buildBookingStatus30DayDistribution(series, { theme: "dark", labels });
  const distTooltipData = chartMod.buildBookingStatusTooltipData({
    active: true,
    payload: [{ payload: dist[0], value: 2 }],
    label: "Confirmed",
    chartMode: "distribution",
    summary,
    theme: "dark",
    labels
  });
  assert.equal(distTooltipData.rows[0].count, 2);
  assert.equal(distTooltipData.rows[0].windowSharePct, 50);
  assert.equal(distTooltipData.subtitle, tEn("bstLegendConfirmedDesc"));
  assert.equal(chartMod.buildBookingStatusTooltipData({ active: false, payload: [] }), null);

  // 4. Custom Recharts Tooltip & Legend renderers produce interactive trees in both daily & distribution modes
  const flattenText = (node) => {
    if (node == null || typeof node === "boolean") return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(flattenText).join(" ");
    return Array.isArray(node.children) ? node.children.map(flattenText).join(" ") : "";
  };
  const fakeReact = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children })
  };
  const fakeRecharts = {
    ResponsiveContainer: "ResponsiveContainer",
    BarChart: "BarChart",
    Bar: "Bar",
    Cell: "Cell",
    CartesianGrid: "CartesianGrid",
    XAxis: "XAxis",
    YAxis: "YAxis",
    Tooltip: "Tooltip",
    Legend: "Legend"
  };

  for (const mode of ["daily", "distribution"]) {
    const tree = chartMod.createRechartsBookingStatusBarElement(fakeReact, fakeRecharts, {
      series,
      distribution: dist,
      summary,
      chartMode: mode,
      theme: "dark",
      labels
    });
    const barChart = tree.children[0].children[0];
    const tooltipEl = barChart.children.find((c) => c?.type === "Tooltip");
    const legendEl = barChart.children.find((c) => c?.type === "Legend");
    assert.equal(typeof tooltipEl?.props?.content, "function", `${mode} Tooltip must supply custom content renderer`);
    assert.equal(typeof legendEl?.props?.content, "function", `${mode} Legend must supply descriptive content renderer`);

    const renderedLegend = legendEl.props.content();
    const legendText = flattenText(renderedLegend);
    assert.ok(legendText.includes("2 (50%)"));
    assert.ok(legendText.includes("1 (25%)"));
    assert.ok(legendText.includes(tEn("bstLegendConfirmedDesc")));
    assert.ok(legendText.includes(tEn("bstLegendPendingDesc")));
    assert.ok(legendText.includes(tEn("bstLegendCompletedDesc")));

    const renderedTooltip = tooltipEl.props.content({
      active: true,
      payload: mode === "daily" ? [{ payload: todayPt }] : [{ payload: dist[0], value: 2 }],
      label: mode === "daily" ? todayPt.label : "Confirmed"
    });
    const tooltipText = flattenText(renderedTooltip);
    if (mode === "daily") {
      assert.ok(tooltipText.includes("67%"));
      assert.ok(tooltipText.includes("33%"));
      assert.ok(tooltipText.includes("Day Total: 3"));
    } else {
      assert.ok(tooltipText.includes("2 Bookings"));
      assert.ok(tooltipText.includes("50% of 30-day total"));
    }
  }

  // 5. Stateful React hover spotlighting dims non-hovered segments cleanly
  let hookState = "confirmed";
  const statefulReact = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useState: () => [hookState, (next) => { hookState = next; }]
  };
  const statefulWrapper = chartMod.createRechartsBookingStatusBarElement(statefulReact, fakeRecharts, {
    series,
    summary,
    chartMode: "daily",
    theme: "dark",
    labels
  });
  assert.equal(typeof statefulWrapper.type, "function");
  const interactiveTree = statefulWrapper.type();
  const interactiveBars = interactiveTree.children[0].children[0].children.filter((c) => c?.type === "Bar");
  assert.equal(interactiveBars.find((b) => b.props.dataKey === "confirmed").props.fillOpacity, 1);
  assert.ok(interactiveBars.find((b) => b.props.dataKey === "pending").props.fillOpacity < 0.5);

  // 6. Offline SVG fallback includes descriptive legend & native <title> hover tooltips with counts & percentages
  const fallbackDailyHtml = chartMod.renderBookingStatusFallbackSvg(series, {
    chartMode: "daily",
    summary,
    theme: "dark",
    labels
  });
  assert.ok(fallbackDailyHtml.includes('data-bst-descriptive-legend="true"'));
  assert.ok(fallbackDailyHtml.includes(tEn("bstLegendConfirmedDesc").replaceAll("&", "&amp;")));
  assert.ok(fallbackDailyHtml.includes("<title>"));
  assert.ok(fallbackDailyHtml.includes("67%"));

  const fallbackDistHtml = chartMod.renderBookingStatusFallbackSvg(series, {
    chartMode: "distribution",
    distribution: dist,
    summary,
    theme: "dark",
    labels: { ...labels, confirmedDesc: tHi("bstLegendConfirmedDesc") }
  });
  assert.ok(fallbackDistHtml.includes(tHi("bstLegendConfirmedDesc")));
  assert.ok(fallbackDistHtml.includes("<title>Confirmed: 2 Bookings (50%)</title>"));

  for (const selector of [".bst-descriptive-legend", ".bst-legend-card", ".bst-tooltip-card", ".bst-tooltip-row"]) {
    assert.ok(css.includes(selector), `web/styles.css missing legend/tooltip selector: ${selector}`);
  }
});

test("portalQrScannerModal real-time status indicator inside .portal-qr-live-pane displays Camera Initializing..., Scanning..., and Error: Access Denied", async () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const scannerMod = await import(pathToFileURL(path.join(webDir, "js/qr-pay-scanner.js")).href);

  // 1. Markup verification inside #portalQrScannerModal -> .portal-qr-live-pane above #portalQrViewfinder
  const modalMatch = html.match(/<div id="portalQrScannerModal"[\s\S]*?<\/div>\s*<\/div>\s*<!--\s*={3,}|<div id="portalQrScannerModal"[\s\S]*?<div id="portalQrLiveScannerPane" class="portal-qr-live-pane">([\s\S]*?)<div\s+id="portalQrSuccessState"/);
  assert.ok(modalMatch, "Missing #portalQrScannerModal and .portal-qr-live-pane in web/index.html");
  const livePaneMatch = html.match(/<div id="portalQrLiveScannerPane" class="portal-qr-live-pane">([\s\S]*?)<div\s+id="portalQrSuccessState"/);
  assert.ok(livePaneMatch, "Missing #portalQrLiveScannerPane block in web/index.html");
  const livePaneHtml = livePaneMatch[1];

  const realtimeIdx = livePaneHtml.indexOf('id="portalQrRealtimeIndicator"');
  const viewfinderIdx = livePaneHtml.indexOf('id="portalQrViewfinder"');
  assert.ok(realtimeIdx > -1, "#portalQrRealtimeIndicator must exist inside .portal-qr-live-pane");
  assert.ok(viewfinderIdx > realtimeIdx, "#portalQrRealtimeIndicator must appear above #portalQrViewfinder");
  assert.ok(livePaneHtml.includes('class="portal-qr-realtime-indicator is-idle"'));
  assert.ok(livePaneHtml.includes('data-realtime-status="idle"'));
  assert.ok(livePaneHtml.includes('class="portal-qr-realtime-dot"'));
  assert.ok(livePaneHtml.includes('class="portal-qr-realtime-text"'));

  // 2. Bilingual EN & HI translations
  assert.equal(i18nMod.TRANSLATIONS.en.portalScanQrRealtimeInitializing, "Camera Initializing...");
  assert.equal(i18nMod.TRANSLATIONS.en.portalScanQrRealtimeScanning, "Scanning...");
  assert.equal(i18nMod.TRANSLATIONS.en.portalScanQrRealtimeAccessDenied, "Error: Access Denied");
  assert.ok(i18nMod.TRANSLATIONS.hi.portalScanQrRealtimeInitializing?.length > 0);
  assert.ok(i18nMod.TRANSLATIONS.hi.portalScanQrRealtimeScanning?.length > 0);
  assert.ok(i18nMod.TRANSLATIONS.hi.portalScanQrRealtimeAccessDenied?.length > 0);

  // 3. CSS visual state selectors & light-theme overrides
  for (const selector of [
    ".portal-qr-realtime-indicator",
    ".portal-qr-realtime-dot",
    ".portal-qr-realtime-indicator.is-initializing",
    ".portal-qr-realtime-indicator.is-scanning",
    ".portal-qr-realtime-indicator.is-access-denied",
    "@keyframes portalQrRealtimePulse",
    '[data-theme="light"] .portal-qr-realtime-indicator'
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing real-time status indicator CSS: ${selector}`);
  }

  // 4. Real-time state transitions in startPortalQrLiveCamera()
  const helperStart = appJs.indexOf("function getFriendlyQrProcessingErrorMessage(");
  const helperEnd = appJs.indexOf("function setPortalQrConfirmPaymentState(");
  const camStart = appJs.indexOf("function startPortalQrLiveCamera()");
  const camEnd = appJs.indexOf("function openPortalQrScannerModal(");
  assert.ok(helperStart > 0 && helperEnd > helperStart);
  assert.ok(camStart > 0 && camEnd > camStart);

  const makeEl = (hidden = true) => {
    const cls = new Set(hidden ? ["hidden"] : []);
    const attrs = {};
    const statusTextSpan = { textContent: "" };
    const realtimeTextSpan = { textContent: "" };
    const analyzingTextSpan = { textContent: "" };
    const initLabelSpan = { textContent: "" };
    const torchLabelSpan = { textContent: "" };
    return {
      textContent: "",
      innerHTML: "",
      disabled: false,
      srcObject: null,
      videoWidth: 320,
      videoHeight: 320,
      readyState: 4,
      attrs,
      statusTextSpan,
      realtimeTextSpan,
      analyzingTextSpan,
      initLabelSpan,
      torchLabelSpan,
      pause: () => {},
      play: async () => {},
      scrollIntoView: () => {},
      setAttribute: (k, v) => {
        attrs[k] = String(v);
      },
      getAttribute: (k) => attrs[k] ?? null,
      querySelector: (sel) => {
        if (sel === ".portal-qr-status-display-text") return statusTextSpan;
        if (sel === ".portal-qr-realtime-text") return realtimeTextSpan;
        if (sel === ".portal-qr-analyzing-text") return analyzingTextSpan;
        if (sel === ".portal-qr-init-label") return initLabelSpan;
        if (sel === ".portal-qr-torch-label") return torchLabelSpan;
        return null;
      },
      classList: {
        add: (c) => cls.add(c),
        remove: (c) => cls.delete(c),
        contains: (c) => cls.has(c),
        toggle: (c, force) => {
          if (typeof force === "boolean") {
            if (force) cls.add(c);
            else cls.delete(c);
            return force;
          }
          if (cls.has(c)) {
            cls.delete(c);
            return false;
          }
          cls.add(c);
          return true;
        }
      }
    };
  };

  const els = {
    portalQrPermissionNotice: makeEl(true),
    portalQrLiveScannerPane: makeEl(false),
    portalQrSuccessState: makeEl(true),
    portalQrSuccessMeta: makeEl(false),
    portalQrScannerVideo: makeEl(false),
    portalQrScannerCanvas: { getContext: () => ({ drawImage: () => {}, getImageData: () => null }) },
    portalQrScannerReticle: makeEl(false),
    portalQrAnalyzingIndicator: makeEl(true),
    portalQrCameraInitOverlay: makeEl(true),
    portalQrScannerProgress: makeEl(true),
    portalQrScannerModal: makeEl(false),
    portalQrScannerStatus: makeEl(false),
    portalQrScannerStatusDisplay: makeEl(false),
    portalQrRealtimeIndicator: makeEl(false),
    portalQrScannerError: makeEl(true),
    portalQrFlashlightBtn: makeEl(true)
  };

  const state = { user: { uid: "u1", emailVerified: true }, portalScannedUpiPayment: null };
  let pendingResolve = null;
  let pendingReject = null;
  let capturedStartPromise = null;
  let activeController = null;

  const harness = new Function(
    "document",
    "t",
    "state",
    "portalQrScannerController",
    "isAuthenticatedMember",
    "setPortalQrConfirmPaymentState",
    "showToast",
    "createCameraQrScannerController",
    "handleScannedQrCodeInModal",
    `${appJs.slice(helperStart, helperEnd)}\n${appJs.slice(camStart, camEnd)}\nreturn { startPortalQrLiveCamera, clearPortalQrErrorCooldown };`
  );

  const t = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const { startPortalQrLiveCamera, clearPortalQrErrorCooldown } = harness(
    { getElementById: (id) => els[id] || null },
    t,
    state,
    null,
    () => true,
    () => {},
    () => {},
    (opts) => {
      const controller = scannerMod.createCameraQrScannerController({
        ...opts,
        getUserMedia: () =>
          new Promise((resolve, reject) => {
            pendingResolve = resolve;
            pendingReject = reject;
          }),
        customDecoder: () => null
      });
      activeController = controller;
      return {
        ...controller,
        start: () => {
          capturedStartPromise = controller.start();
          return capturedStartPromise;
        }
      };
    },
    () => ({ valid: false, error: "Invalid QR" })
  );

  // State 1: Starting camera -> "Camera Initializing..."
  startPortalQrLiveCamera();
  assert.equal(els.portalQrRealtimeIndicator.attrs["data-realtime-status"], "initializing");
  assert.equal(els.portalQrRealtimeIndicator.classList.contains("is-initializing"), true);
  assert.equal(els.portalQrRealtimeIndicator.classList.contains("is-scanning"), false);
  assert.equal(els.portalQrRealtimeIndicator.classList.contains("is-access-denied"), false);
  assert.equal(els.portalQrRealtimeIndicator.attrs["aria-busy"], "true");
  assert.equal(els.portalQrRealtimeIndicator.realtimeTextSpan.textContent, "Camera Initializing...");

  // State 2: Stream granted -> "Scanning..."
  const mockStream = {
    getTracks: () => [{ stop: () => {}, getCapabilities: () => ({}) }],
    getVideoTracks: () => [{ stop: () => {}, getCapabilities: () => ({}) }]
  };
  pendingResolve(mockStream);
  const started = await capturedStartPromise;
  assert.equal(started, true);
  assert.equal(els.portalQrRealtimeIndicator.attrs["data-realtime-status"], "scanning");
  assert.equal(els.portalQrRealtimeIndicator.classList.contains("is-scanning"), true);
  assert.equal(els.portalQrRealtimeIndicator.classList.contains("is-initializing"), false);
  assert.equal(els.portalQrRealtimeIndicator.classList.contains("is-access-denied"), false);
  assert.equal(els.portalQrRealtimeIndicator.attrs["aria-busy"], "true");
  assert.equal(els.portalQrRealtimeIndicator.realtimeTextSpan.textContent, "Scanning...");
  activeController?.stop?.();

  // State 3: Camera permission denied -> "Error: Access Denied"
  for (const deniedName of ["NotAllowedError", "PermissionDeniedError"]) {
    clearPortalQrErrorCooldown();
    pendingResolve = null;
    pendingReject = null;
    capturedStartPromise = null;

    startPortalQrLiveCamera();
    assert.equal(els.portalQrRealtimeIndicator.realtimeTextSpan.textContent, "Camera Initializing...");

    pendingReject(Object.assign(new Error("Permission denied"), { name: deniedName }));
    const deniedResult = await capturedStartPromise;
    assert.equal(deniedResult, false);
    assert.equal(els.portalQrRealtimeIndicator.attrs["data-realtime-status"], "access-denied");
    assert.equal(els.portalQrRealtimeIndicator.classList.contains("is-access-denied"), true);
    assert.equal(els.portalQrRealtimeIndicator.classList.contains("is-initializing"), false);
    assert.equal(els.portalQrRealtimeIndicator.classList.contains("is-scanning"), false);
    assert.equal(els.portalQrRealtimeIndicator.attrs["aria-busy"], "false");
    assert.equal(els.portalQrRealtimeIndicator.realtimeTextSpan.textContent, "Error: Access Denied");
  }
});

test("portalQrScannerModal .portal-qr-live-pane includes dedicated LED flashlight toggle button wired to device LED torch on/off", async () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const scannerMod = await import(pathToFileURL(path.join(webDir, "js/qr-pay-scanner.js")).href);

  // 1. Dedicated #portalQrLiveTorchToggleBtn sits directly inside #portalQrLiveScannerPane (.portal-qr-live-pane)
  const livePaneMatch = html.match(/<div id="portalQrLiveScannerPane" class="portal-qr-live-pane">([\s\S]*?)<div\s+id="portalQrSuccessState"/);
  assert.ok(livePaneMatch, "Missing #portalQrLiveScannerPane (.portal-qr-live-pane) in web/index.html");
  const livePaneHtml = livePaneMatch[1];

  const viewfinderIdx = livePaneHtml.indexOf('id="portalQrViewfinder"');
  const liveTorchIdx = livePaneHtml.indexOf('id="portalQrLiveTorchToggleBtn"');
  const fallbackRowIdx = livePaneHtml.indexOf('class="portal-qr-fallback-row"');
  assert.ok(liveTorchIdx > viewfinderIdx && liveTorchIdx < fallbackRowIdx, "#portalQrLiveTorchToggleBtn must be placed directly inside .portal-qr-live-pane below the viewfinder");
  assert.ok(livePaneHtml.includes('role="switch"'));
  assert.ok(livePaneHtml.includes('data-torch-toggle="true"'));
  assert.ok(livePaneHtml.includes('class="portal-qr-live-torch-icon"'));
  assert.ok(livePaneHtml.includes('class="portal-qr-live-torch-label"'));
  assert.ok(livePaneHtml.includes('class="portal-qr-live-torch-pill"'));

  // 2. Event delegation includes #portalQrLiveTorchToggleBtn
  assert.ok(
    appJs.includes('#portalQrFlashlightBtn, #portalQrViewfinderTorchBtn, #portalQrLiveTorchToggleBtn'),
    "Click delegation must include #portalQrLiveTorchToggleBtn"
  );

  // 3. EN & HI translations and CSS rules exist
  for (const key of [
    "portalScanQrLiveTorchLabel",
    "portalScanQrLiveTorchOnLabel",
    "portalScanQrLiveTorchStateOn",
    "portalScanQrLiveTorchStateOff",
    "portalScanQrLiveTorchStateUnavailable"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN key ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI key ${key}`);
  }
  for (const selector of [
    "#portalQrScannerModal .portal-qr-torch-control-bar",
    "#portalQrScannerModal .portal-qr-live-torch-btn",
    "#portalQrScannerModal .portal-qr-live-torch-btn.is-active",
    "#portalQrScannerModal .portal-qr-live-torch-btn:disabled",
    '[data-theme="light"] #portalQrScannerModal .portal-qr-live-torch-btn'
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing ${selector}`);
  }

  // 4. setPortalQrFlashlightButtonState synchronizes #portalQrLiveTorchToggleBtn across unavailable / off / on
  const fnStart = appJs.indexOf("function setPortalQrFlashlightButtonState(");
  const fnEnd = appJs.indexOf("function setPortalQrScannerStatusDisplay(", fnStart);
  assert.ok(fnStart > 0 && fnEnd > fnStart);

  const makeEl = (initialClasses = []) => {
    const classes = new Set(initialClasses);
    const attrs = {};
    return {
      disabled: true,
      textContent: "",
      attrs,
      children: {},
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        toggle: (c, force) => (force ? classes.add(c) : classes.delete(c)),
        contains: (c) => classes.has(c)
      },
      setAttribute: (k, v) => {
        attrs[k] = String(v);
      },
      removeAttribute: (k) => {
        delete attrs[k];
      },
      querySelector(sel) {
        return this.children[sel] || null;
      }
    };
  };

  const primaryBtn = makeEl(["portal-qr-flashlight-btn"]);
  primaryBtn.children[".portal-qr-flashlight-label"] = makeEl();
  const liveTorchBtn = makeEl(["portal-qr-live-torch-btn", "is-unavailable"]);
  liveTorchBtn.children[".portal-qr-live-torch-label"] = makeEl();
  liveTorchBtn.children[".portal-qr-live-torch-pill"] = makeEl();

  const setFlashUi = new Function("document", "t", `${appJs.slice(fnStart, fnEnd)}\nreturn setPortalQrFlashlightButtonState;`)(
    {
      getElementById: (id) =>
        ({
          portalQrFlashlightBtn: primaryBtn,
          portalQrLiveTorchToggleBtn: liveTorchBtn
        }[id] || null)
    },
    (k) => i18nMod.TRANSLATIONS.en[k] || k
  );

  // Unavailable
  setFlashUi({ supported: false, enabled: false, checked: true });
  assert.equal(liveTorchBtn.disabled, true);
  assert.equal(liveTorchBtn.attrs["aria-checked"], "false");
  assert.equal(liveTorchBtn.attrs["data-torch-state"], "unavailable");
  assert.equal(liveTorchBtn.classList.contains("is-unavailable"), true);
  assert.equal(liveTorchBtn.children[".portal-qr-live-torch-pill"].textContent, "N/A");

  // Ready (LED torch OFF)
  setFlashUi({ supported: true, enabled: false, checked: true });
  assert.equal(liveTorchBtn.disabled, false);
  assert.equal(liveTorchBtn.attrs["aria-checked"], "false");
  assert.equal(liveTorchBtn.attrs["aria-pressed"], "false");
  assert.equal(liveTorchBtn.attrs["data-torch-enabled"], "false");
  assert.equal(liveTorchBtn.classList.contains("is-active"), false);
  assert.equal(liveTorchBtn.classList.contains("is-unavailable"), false);
  assert.equal(liveTorchBtn.children[".portal-qr-live-torch-label"].textContent, "LED Flashlight");
  assert.equal(liveTorchBtn.children[".portal-qr-live-torch-pill"].textContent, "OFF");

  // Active (LED torch ON)
  setFlashUi({ supported: true, enabled: true, checked: true });
  assert.equal(liveTorchBtn.disabled, false);
  assert.equal(liveTorchBtn.attrs["aria-checked"], "true");
  assert.equal(liveTorchBtn.attrs["aria-pressed"], "true");
  assert.equal(liveTorchBtn.attrs["data-torch-enabled"], "true");
  assert.equal(liveTorchBtn.classList.contains("is-active"), true);
  assert.equal(liveTorchBtn.children[".portal-qr-live-torch-label"].textContent, "LED Flashlight: On");
  assert.equal(liveTorchBtn.children[".portal-qr-live-torch-pill"].textContent, "ON");

  // 5. Hardware LED torch toggling via fillLightMode fallback when direct torch constraint throws
  const fillLightApplied = [];
  const fillLightTrack = {
    kind: "video",
    getCapabilities: () => ({ fillLightMode: ["off", "flash"] }),
    applyConstraints: async (c) => {
      const hasTorch = Boolean(c?.torch !== undefined || c?.advanced?.[0]?.torch !== undefined);
      if (hasTorch) {
        const err = new Error("torch unsupported");
        err.name = "OverconstrainedError";
        throw err;
      }
      fillLightApplied.push(c);
    },
    stop: () => {}
  };
  const fillController = scannerMod.createCameraQrScannerController({
    videoEl: { play: async () => {}, pause: () => {}, setAttribute: () => {}, videoWidth: 0, videoHeight: 0 },
    canvasEl: { getContext: () => ({}) },
    getUserMedia: async () => ({ getVideoTracks: () => [fillLightTrack], getTracks: () => [fillLightTrack] }),
    customDecoder: () => "",
    onTorchChange: (st) => setFlashUi(st),
    scanIntervalMs: 5000
  });
  await fillController.start();
  assert.equal(fillController.isTorchSupported(), true);

  const onFill = await fillController.toggleTorch();
  assert.equal(onFill.ok, true);
  assert.equal(onFill.enabled, true);
  assert.deepEqual(fillLightApplied[0], { advanced: [{ fillLightMode: "flash" }] });
  assert.equal(liveTorchBtn.attrs["aria-checked"], "true");
  assert.equal(liveTorchBtn.children[".portal-qr-live-torch-pill"].textContent, "ON");

  const offFill = await fillController.toggleTorch();
  assert.equal(offFill.ok, true);
  assert.equal(offFill.enabled, false);
  assert.deepEqual(fillLightApplied[1], { advanced: [{ fillLightMode: "off" }] });
  assert.equal(liveTorchBtn.attrs["aria-checked"], "false");
  assert.equal(liveTorchBtn.children[".portal-qr-live-torch-pill"].textContent, "OFF");
  fillController.stop();
});

test("portalQrScannerModal .portal-qr-live-pane displays dynamic Flashlight: ON/OFF status indicator synced to hardware torch state", async () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const scannerMod = await import(pathToFileURL(path.join(webDir, "js/qr-pay-scanner.js")).href);

  // 1. Markup inside #portalQrLiveScannerPane (.portal-qr-live-pane)
  const livePaneMatch = html.match(/<div id="portalQrLiveScannerPane" class="portal-qr-live-pane">([\s\S]*?)<div\s+id="portalQrSuccessState"/);
  assert.ok(livePaneMatch, "Missing #portalQrLiveScannerPane (.portal-qr-live-pane) in web/index.html");
  const livePaneHtml = livePaneMatch[1];

  assert.ok(livePaneHtml.includes('id="portalQrFlashlightStatusIndicator"'));
  assert.ok(livePaneHtml.includes('class="portal-qr-flashlight-status-indicator is-off"'));
  assert.ok(livePaneHtml.includes('data-flashlight-status="off"'));
  assert.ok(livePaneHtml.includes('class="portal-qr-flashlight-status-dot"'));
  assert.ok(livePaneHtml.includes('class="portal-qr-flashlight-status-text"'));
  assert.ok(livePaneHtml.includes("Flashlight: OFF"));

  // 2. Bilingual EN & HI translations and CSS rules
  assert.equal(i18nMod.TRANSLATIONS.en.portalScanQrFlashlightStatusOn, "Flashlight: ON");
  assert.equal(i18nMod.TRANSLATIONS.en.portalScanQrFlashlightStatusOff, "Flashlight: OFF");
  assert.ok(i18nMod.TRANSLATIONS.hi.portalScanQrFlashlightStatusOn?.length > 0);
  assert.ok(i18nMod.TRANSLATIONS.hi.portalScanQrFlashlightStatusOff?.length > 0);

  for (const selector of [
    "#portalQrScannerModal .portal-qr-flashlight-status-indicator",
    ".portal-qr-flashlight-status-dot",
    ".portal-qr-flashlight-status-indicator.is-on",
    '[data-theme="light"] #portalQrScannerModal .portal-qr-flashlight-status-indicator'
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing ${selector}`);
  }

  // 3. Real-time hardware torch state updates via createCameraQrScannerController -> setPortalQrFlashlightButtonState
  const fnStart = appJs.indexOf("function setPortalQrFlashlightButtonState(");
  const fnEnd = appJs.indexOf("function setPortalQrScannerStatusDisplay(", fnStart);
  assert.ok(fnStart > 0 && fnEnd > fnStart);

  const makeEl = (initialClasses = []) => {
    const classes = new Set(initialClasses);
    const attrs = {};
    return {
      disabled: true,
      textContent: "",
      attrs,
      children: {},
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        toggle: (c, force) => (force ? classes.add(c) : classes.delete(c)),
        contains: (c) => classes.has(c)
      },
      setAttribute: (k, v) => {
        attrs[k] = String(v);
      },
      removeAttribute: (k) => {
        delete attrs[k];
      },
      querySelector(sel) {
        return this.children[sel] || null;
      }
    };
  };

  const primaryBtn = makeEl(["portal-qr-flashlight-btn"]);
  primaryBtn.children[".portal-qr-flashlight-label"] = makeEl();
  const statusIndicator = makeEl(["portal-qr-flashlight-status-indicator", "is-off"]);
  statusIndicator.children[".portal-qr-flashlight-status-text"] = makeEl();

  const setFlashUi = new Function("document", "t", `${appJs.slice(fnStart, fnEnd)}\nreturn setPortalQrFlashlightButtonState;`)(
    {
      getElementById: (id) =>
        ({
          portalQrFlashlightBtn: primaryBtn,
          portalQrFlashlightStatusIndicator: statusIndicator
        }[id] || null)
    },
    (k) => i18nMod.TRANSLATIONS.en[k] || k
  );

  let hardwareTorchOn = false;
  const hwTrack = {
    kind: "video",
    getCapabilities: () => ({ torch: true }),
    getSettings: () => ({ torch: hardwareTorchOn }),
    applyConstraints: async (c) => {
      const next = c?.advanced?.[0]?.torch ?? c?.torch;
      if (typeof next === "boolean") hardwareTorchOn = next;
    },
    stop: () => {
      hardwareTorchOn = false;
    }
  };

  const controller = scannerMod.createCameraQrScannerController({
    videoEl: { play: async () => {}, pause: () => {}, setAttribute: () => {}, videoWidth: 0, videoHeight: 0 },
    canvasEl: { getContext: () => ({}) },
    getUserMedia: async () => ({ getVideoTracks: () => [hwTrack], getTracks: () => [hwTrack] }),
    customDecoder: () => "",
    onTorchChange: (st) => setFlashUi(st),
    scanIntervalMs: 5000
  });

  // Start with hardware torch OFF -> "Flashlight: OFF"
  await controller.start();
  assert.equal(statusIndicator.attrs["data-flashlight-status"], "off");
  assert.equal(statusIndicator.classList.contains("is-off"), true);
  assert.equal(statusIndicator.classList.contains("is-on"), false);
  assert.equal(statusIndicator.children[".portal-qr-flashlight-status-text"].textContent, "Flashlight: OFF");

  // Toggle ON -> "Flashlight: ON"
  await controller.toggleTorch();
  assert.equal(hardwareTorchOn, true);
  assert.equal(statusIndicator.attrs["data-flashlight-status"], "on");
  assert.equal(statusIndicator.classList.contains("is-on"), true);
  assert.equal(statusIndicator.classList.contains("is-off"), false);
  assert.equal(statusIndicator.children[".portal-qr-flashlight-status-text"].textContent, "Flashlight: ON");

  // Toggle OFF -> "Flashlight: OFF"
  await controller.toggleTorch();
  assert.equal(hardwareTorchOn, false);
  assert.equal(statusIndicator.attrs["data-flashlight-status"], "off");
  assert.equal(statusIndicator.classList.contains("is-off"), true);
  assert.equal(statusIndicator.classList.contains("is-on"), false);
  assert.equal(statusIndicator.children[".portal-qr-flashlight-status-text"].textContent, "Flashlight: OFF");

  // External hardware state change reflected on refreshTorchSupport() -> "Flashlight: ON", then stop() -> "Flashlight: OFF"
  hardwareTorchOn = true;
  await controller.refreshTorchSupport();
  assert.equal(statusIndicator.attrs["data-flashlight-status"], "on");
  assert.equal(statusIndicator.children[".portal-qr-flashlight-status-text"].textContent, "Flashlight: ON");

  controller.stop();
  assert.equal(statusIndicator.attrs["data-flashlight-status"], "off");
  assert.equal(statusIndicator.children[".portal-qr-flashlight-status-text"].textContent, "Flashlight: OFF");
});

test("My Portal Recharts bar chart title includes clickable info icon that opens Confirmed, Pending, and Completed status explanation tooltip", async () => {
  const trackerMod = await import(pathToFileURL(path.join(webDir, "js/booking-status-tracker.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const tHi = (k) => i18nMod.TRANSLATIONS.hi[k] || k;

  // 1. Rendered chart section HTML places #portalBookingStatusInfoBtn right next to #portalBookingStatusChartTitle
  const chartHtmlEn = trackerMod.renderBookingStatusChartSectionHtml({ t: tEn });
  const titleIdx = chartHtmlEn.indexOf('id="portalBookingStatusChartTitle"');
  const infoBtnIdx = chartHtmlEn.indexOf('id="portalBookingStatusInfoBtn"');
  const tooltipIdx = chartHtmlEn.indexOf('id="portalBookingStatusInfoTooltip"');
  assert.ok(titleIdx > -1 && infoBtnIdx > titleIdx && tooltipIdx > infoBtnIdx);
  assert.ok(chartHtmlEn.includes('data-booking-chart-info-toggle="true"'));
  assert.ok(chartHtmlEn.includes('aria-haspopup="dialog"'));
  assert.ok(chartHtmlEn.includes('aria-expanded="false"'));
  assert.ok(chartHtmlEn.includes('aria-controls="portalBookingStatusInfoTooltip"'));
  assert.ok(chartHtmlEn.includes('id="portalBookingStatusInfoBackdrop"'));
  assert.ok(chartHtmlEn.includes('role="tooltip"'));
  assert.ok(chartHtmlEn.includes('aria-hidden="true"'));
  assert.ok(chartHtmlEn.includes('data-status-info="confirmed"'));
  assert.ok(chartHtmlEn.includes('data-status-info="pending"'));
  assert.ok(chartHtmlEn.includes('data-status-info="completed"'));
  assert.ok(chartHtmlEn.includes(tEn("bstChartInfoTitle")));
  assert.ok(chartHtmlEn.includes(tEn("bstChartInfoConfirmed")));
  assert.ok(chartHtmlEn.includes(tEn("bstChartInfoPending")));
  assert.ok(chartHtmlEn.includes(tEn("bstChartInfoCompleted")));

  // 2. Bilingual Hindi support
  const chartHtmlHi = trackerMod.renderBookingStatusChartSectionHtml({ t: tHi });
  assert.ok(chartHtmlHi.includes(tHi("bstChartInfoTitle")));
  assert.ok(chartHtmlHi.includes(tHi("bstChartInfoConfirmed")));
  assert.ok(chartHtmlHi.includes(tHi("bstChartInfoPending")));
  assert.ok(chartHtmlHi.includes(tHi("bstChartInfoCompleted")));

  // 3. Toggle helper updates hidden, aria-hidden, aria-expanded, backdrop, and is-open cleanly
  const makeEl = (initialClasses = []) => {
    const cls = new Set(initialClasses);
    const attrs = {};
    return {
      attrs,
      classList: {
        contains: (c) => cls.has(c),
        toggle: (c, force) => {
          if (typeof force === "boolean") {
            if (force) cls.add(c);
            else cls.delete(c);
            return force;
          }
          if (cls.has(c)) {
            cls.delete(c);
            return false;
          }
          cls.add(c);
          return true;
        }
      },
      setAttribute: (k, v) => {
        attrs[k] = String(v);
      }
    };
  };
  const triggerBtn = makeEl(["bst-chart-info-btn"]);
  const tooltipEl = makeEl(["bst-chart-info-tooltip", "hidden"]);
  const backdropEl = makeEl(["bst-chart-info-backdrop", "hidden"]);

  assert.equal(trackerMod.setBookingStatusInfoTooltipOpen(triggerBtn, tooltipEl, true, backdropEl), true);
  assert.equal(tooltipEl.classList.contains("hidden"), false);
  assert.equal(tooltipEl.attrs["aria-hidden"], "false");
  assert.equal(backdropEl.classList.contains("hidden"), false);
  assert.equal(backdropEl.attrs["aria-hidden"], "false");
  assert.equal(triggerBtn.attrs["aria-expanded"], "true");
  assert.equal(triggerBtn.classList.contains("is-open"), true);

  assert.equal(trackerMod.setBookingStatusInfoTooltipOpen(triggerBtn, tooltipEl, false, backdropEl), false);
  assert.equal(tooltipEl.classList.contains("hidden"), true);
  assert.equal(tooltipEl.attrs["aria-hidden"], "true");
  assert.equal(backdropEl.classList.contains("hidden"), true);
  assert.equal(backdropEl.attrs["aria-hidden"], "true");
  assert.equal(triggerBtn.attrs["aria-expanded"], "false");
  assert.equal(triggerBtn.classList.contains("is-open"), false);

  // 4. App event delegation & CSS selectors exist
  assert.ok(appJs.includes('e.target.closest("[data-booking-chart-info-toggle]")'));
  assert.ok(appJs.includes('e.target.closest("[data-booking-chart-info-close]")'));
  assert.ok(appJs.includes('!e.target.closest(".bst-chart-info-wrap")'));
  assert.ok(appJs.includes('document.getElementById("portalBookingStatusInfoTooltip")'));
  assert.ok(appJs.includes('document.getElementById("portalBookingStatusInfoBackdrop")'));

  for (const selector of [
    ".bst-chart-title-row",
    ".bst-chart-info-btn",
    ".bst-chart-info-backdrop",
    ".bst-chart-info-tooltip",
    ".bst-chart-info-list",
    '[data-theme="light"] .bst-chart-info-tooltip'
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing ${selector}`);
  }
});

test("Clicking the info icon in #view-portal opens #bookingStatusInfoModal defining Confirmed, Pending, and Completed entertainment booking statuses", async () => {
  const trackerMod = await import(pathToFileURL(path.join(webDir, "js/booking-status-tracker.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const tHi = (k) => i18nMod.TRANSLATIONS.hi[k] || k;

  // 1. Dedicated #bookingStatusInfoModal dialog markup exists in web/index.html
  assert.ok(html.includes('id="bookingStatusInfoModal"'));
  assert.ok(html.includes('data-booking-status-info-modal="true"'));
  assert.ok(html.includes('role="dialog"'));
  assert.ok(html.includes('aria-modal="true"'));
  assert.ok(html.includes('id="bookingStatusInfoModalTitle"'));
  assert.ok(html.includes('id="bookingStatusInfoModalBody"'));
  assert.ok(html.includes('id="closeBookingStatusInfoModalBtn"'));
  assert.ok(html.includes('id="bookingStatusInfoGotItBtn"'));

  // 2. Modal body renderer defines Confirmed, Pending, and Completed for entertainment services in EN & HI
  const bodyEn = trackerMod.renderBookingStatusInfoModalBodyHtml({ lang: "en", t: tEn });
  assert.ok(bodyEn.includes('data-modal-status-definition="confirmed"'));
  assert.ok(bodyEn.includes('data-modal-status-definition="pending"'));
  assert.ok(bodyEn.includes('data-modal-status-definition="completed"'));
  assert.ok(bodyEn.includes("Confirmed"));
  assert.ok(bodyEn.includes("Pending"));
  assert.ok(bodyEn.includes("Completed"));
  assert.ok(bodyEn.includes(tEn("bstChartInfoConfirmed")));
  assert.ok(bodyEn.includes(tEn("bstChartInfoPending")));
  assert.ok(bodyEn.includes(tEn("bstChartInfoCompleted")));
  assert.ok(bodyEn.includes(tEn("bstInfoModalNextConfirmed").replaceAll("&", "&amp;")));
  assert.ok(bodyEn.includes(tEn("bstInfoModalNextPending")));
  assert.ok(bodyEn.includes(tEn("bstInfoModalNextCompleted")));

  const bodyHi = trackerMod.renderBookingStatusInfoModalBodyHtml({ lang: "hi", t: tHi });
  assert.ok(bodyHi.includes(tHi("bstChartInfoConfirmed")));
  assert.ok(bodyHi.includes(tHi("bstChartInfoPending")));
  assert.ok(bodyHi.includes(tHi("bstChartInfoCompleted")));

  // 3. setBookingStatusInfoModalOpen toggles modal visibility and ARIA attributes cleanly
  const makeEl = (initialClasses = []) => {
    const cls = new Set(initialClasses);
    const attrs = {};
    return {
      attrs,
      classList: {
        contains: (c) => cls.has(c),
        toggle: (c, force) => {
          if (typeof force === "boolean") {
            if (force) cls.add(c);
            else cls.delete(c);
            return force;
          }
          if (cls.has(c)) {
            cls.delete(c);
            return false;
          }
          cls.add(c);
          return true;
        }
      },
      setAttribute: (k, v) => {
        attrs[k] = String(v);
      }
    };
  };
  const modalEl = makeEl(["modal-backdrop", "hidden"]);
  const triggerBtn = makeEl(["bst-chart-info-btn"]);

  assert.equal(trackerMod.setBookingStatusInfoModalOpen(modalEl, triggerBtn, true), true);
  assert.equal(modalEl.classList.contains("hidden"), false);
  assert.equal(modalEl.attrs["aria-hidden"], "false");
  assert.equal(triggerBtn.attrs["aria-expanded"], "true");
  assert.equal(triggerBtn.classList.contains("is-open"), true);

  assert.equal(trackerMod.setBookingStatusInfoModalOpen(modalEl, triggerBtn, false), false);
  assert.equal(modalEl.classList.contains("hidden"), true);
  assert.equal(modalEl.attrs["aria-hidden"], "true");
  assert.equal(triggerBtn.attrs["aria-expanded"], "false");
  assert.equal(triggerBtn.classList.contains("is-open"), false);

  // 4. App event delegation wires info icon -> openBookingStatusInfoModal and Escape/close/backdrop -> closeBookingStatusInfoModal
  assert.ok(appJs.includes("function openBookingStatusInfoModal("));
  assert.ok(appJs.includes("function closeBookingStatusInfoModal()"));
  assert.ok(appJs.includes("openBookingStatusInfoModal(bookingChartInfoToggleBtn)"));
  assert.ok(appJs.includes('e.target.closest("[data-close-booking-status-info-modal]")'));
  assert.ok(appJs.includes('e.target?.id === "bookingStatusInfoModal"'));

  // 5. CSS rules exist for dark and light themes
  for (const selector of [
    ".bst-info-modal-card",
    ".bst-info-status-card",
    ".bst-info-status-card.is-confirmed",
    ".bst-info-status-card.is-pending",
    ".bst-info-status-card.is-completed",
    '[data-theme="light"] .bst-info-status-card'
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing ${selector}`);
  }
});

test("Entertainment Services title in #view-portal includes a question-mark icon button that triggers an informative booking status tooltip", async () => {
  const portalMod = await import(pathToFileURL(path.join(webDir, "js/customer-portal.js")).href);
  const trackerMod = await import(pathToFileURL(path.join(webDir, "js/booking-status-tracker.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const tHi = (k) => i18nMod.TRANSLATIONS.hi[k] || k;

  // 1. #view-portal HTML renders 'Entertainment Services' title with '?' help button & informative tooltip right next to it
  const portalHtmlEn = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust-ent-help-1", email: "user@example.com", displayName: "Aarav" },
    bookings: [],
    activeTab: "bookings",
    lang: "en",
    t: tEn
  });

  const titleIdx = portalHtmlEn.indexOf('id="portalEntertainmentServicesTitle"');
  const helpBtnIdx = portalHtmlEn.indexOf('id="portalEntServicesHelpBtn"');
  const tooltipIdx = portalHtmlEn.indexOf('id="portalEntServicesHelpTooltip"');
  assert.ok(titleIdx > -1 && helpBtnIdx > titleIdx && tooltipIdx > helpBtnIdx);
  assert.ok(portalHtmlEn.includes(`>${tEn("portalEntServicesTitle")}<`));
  assert.equal(tEn("portalEntServicesTitle"), "Entertainment Services");
  assert.ok(portalHtmlEn.includes('data-ent-status-help-toggle="true"'));
  assert.ok(portalHtmlEn.includes('aria-expanded="false"'));
  assert.ok(portalHtmlEn.includes('aria-controls="portalEntServicesHelpTooltip"'));
  assert.ok(portalHtmlEn.includes("M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"));
  assert.ok(portalHtmlEn.includes('role="tooltip"'));
  assert.ok(portalHtmlEn.includes('data-ent-status-help-tooltip="true"'));
  assert.ok(portalHtmlEn.includes('aria-hidden="true"'));
  assert.ok(portalHtmlEn.includes('data-ent-status-help-close="true"'));
  assert.ok(portalHtmlEn.includes('data-ent-help-status="confirmed"'));
  assert.ok(portalHtmlEn.includes('data-ent-help-status="pending"'));
  assert.ok(portalHtmlEn.includes('data-ent-help-status="completed"'));
  assert.ok(portalHtmlEn.includes(tEn("portalEntHelpTooltipTitle")));
  assert.ok(portalHtmlEn.includes(tEn("bstChartInfoConfirmed")));
  assert.ok(portalHtmlEn.includes(tEn("bstChartInfoPending")));
  assert.ok(portalHtmlEn.includes(tEn("bstChartInfoCompleted")));

  // 2. Hindi bilingual parity
  const portalHtmlHi = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust-ent-help-1", email: "user@example.com", displayName: "Aarav" },
    bookings: [],
    activeTab: "bookings",
    lang: "hi",
    t: tHi
  });
  assert.ok(portalHtmlHi.includes(`>${tHi("portalEntServicesTitle")}<`));
  assert.ok(portalHtmlHi.includes(tHi("portalEntHelpTooltipTitle")));
  assert.ok(portalHtmlHi.includes(tHi("bstChartInfoConfirmed")));
  assert.ok(portalHtmlHi.includes(tHi("bstChartInfoPending")));
  assert.ok(portalHtmlHi.includes(tHi("bstChartInfoCompleted")));

  // 3. Toggle helper synchronizes hidden, aria-hidden, aria-expanded, and is-open
  const makeEl = (initialClasses = []) => {
    const cls = new Set(initialClasses);
    const attrs = {};
    return {
      attrs,
      classList: {
        contains: (c) => cls.has(c),
        toggle: (c, force) => {
          if (typeof force === "boolean") {
            if (force) cls.add(c);
            else cls.delete(c);
            return force;
          }
          if (cls.has(c)) {
            cls.delete(c);
            return false;
          }
          cls.add(c);
          return true;
        }
      },
      setAttribute: (k, v) => {
        attrs[k] = String(v);
      }
    };
  };

  const helpBtn = makeEl(["portal-ent-help-btn"]);
  const tooltipEl = makeEl(["portal-ent-help-tooltip", "hidden"]);

  assert.equal(trackerMod.setPortalEntHelpTooltipOpen(helpBtn, tooltipEl, true), true);
  assert.equal(tooltipEl.classList.contains("hidden"), false);
  assert.equal(tooltipEl.attrs["aria-hidden"], "false");
  assert.equal(helpBtn.attrs["aria-expanded"], "true");
  assert.equal(helpBtn.classList.contains("is-open"), true);

  assert.equal(trackerMod.setPortalEntHelpTooltipOpen(helpBtn, tooltipEl, false), false);
  assert.equal(tooltipEl.classList.contains("hidden"), true);
  assert.equal(tooltipEl.attrs["aria-hidden"], "true");
  assert.equal(helpBtn.attrs["aria-expanded"], "false");
  assert.equal(helpBtn.classList.contains("is-open"), false);

  // 4. App event delegation & Escape/outside-click handlers exist
  assert.ok(appJs.includes('e.target.closest("[data-ent-status-help-toggle]")'));
  assert.ok(appJs.includes('e.target.closest("[data-ent-status-help-close]")'));
  assert.ok(appJs.includes('!e.target.closest(".portal-ent-help-wrap")'));
  assert.ok(appJs.includes('document.getElementById("portalEntServicesHelpTooltip")'));
  assert.ok(appJs.includes('document.getElementById("portalEntServicesHelpBtn")'));

  // 5. CSS rules exist for dark, light, and responsive layouts
  for (const selector of [
    ".portal-ent-header-bar",
    ".portal-ent-title-row",
    ".portal-ent-title",
    ".portal-ent-help-wrap",
    ".portal-ent-help-btn",
    ".portal-ent-help-tooltip",
    ".portal-ent-help-list",
    '[data-theme="light"] .portal-ent-help-tooltip'
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing ${selector}`);
  }
});

test("Booking status badges in #view-portal include hover tooltips with concise status descriptions", async () => {
  const statusMod = await import(pathToFileURL(path.join(webDir, "js/booking-status.js")).href);
  const portalMod = await import(pathToFileURL(path.join(webDir, "js/customer-portal.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const tHi = (k) => i18nMod.TRANSLATIONS.hi[k] || k;

  // 1. booking-status.js provides descriptive tooltips & renders data-status-tooltip + title + tabindex on badges
  assert.equal(statusMod.getBookingStatusTooltip("Pending", "en"), "Pending: Awaiting Admin Approval");
  assert.equal(statusMod.getBookingStatusTooltip("Confirmed", "en"), "Confirmed: Approved & Slot Reserved");
  assert.equal(statusMod.getBookingStatusTooltip("Completed", "en"), "Completed: Session Successfully Finished");
  assert.equal(statusMod.getBookingStatusTooltip("Cancelled", "en"), "Cancelled: Booking Cancelled or Inactive");
  assert.ok(statusMod.getBookingStatusTooltip("Pending", "hi").includes("एडमिन स्वीकृति"));

  const pendingBadgeHtml = statusMod.renderBookingStatusBadgeHtml("Pending", "en");
  assert.ok(pendingBadgeHtml.includes('data-status-tooltip="Pending: Awaiting Admin Approval"'));
  assert.ok(pendingBadgeHtml.includes('title="Pending: Awaiting Admin Approval"'));
  assert.ok(pendingBadgeHtml.includes('tabindex="0"'));

  // 2. #view-portal Booking Status tracker tab renders status badges with hover tooltips for user's bookings
  const sampleBookings = [
    {
      id: "bk-pend-1",
      customerUid: "cust-hover-1",
      serviceType: "Live Singer Show",
      status: "Pending",
      preferredDate: "2026-12-20",
      preferredTime: "19:00",
      location: "Patna"
    },
    {
      id: "bk-conf-2",
      customerUid: "cust-hover-1",
      serviceType: "DJ Night Setup",
      status: "Confirmed",
      preferredDate: "2026-12-22",
      preferredTime: "20:00",
      location: "Patna"
    },
    {
      id: "bk-comp-3",
      customerUid: "cust-hover-1",
      serviceType: "Podcast Studio Session",
      status: "Completed",
      preferredDate: "2026-12-01",
      preferredTime: "11:00",
      location: "Studio A"
    }
  ];

  const trackerHtmlEn = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust-hover-1", email: "user@example.com", displayName: "Riya" },
    bookings: sampleBookings,
    activeTab: "booking-status",
    lang: "en",
    t: tEn
  });
  assert.ok(trackerHtmlEn.includes('data-status-tooltip="Pending: Awaiting Admin Approval"'));
  assert.ok(trackerHtmlEn.includes('data-status-tooltip="Confirmed: Approved &amp; Slot Reserved"'));
  assert.ok(trackerHtmlEn.includes('data-status-tooltip="Completed: Session Successfully Finished"'));

  // 3. #view-portal My Bookings & Approval Status tabs also render hover tooltips on .portal-status-pill badges (EN & HI)
  const myBookingsHtmlEn = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust-hover-1", email: "user@example.com", displayName: "Riya" },
    bookings: sampleBookings,
    activeTab: "my-bookings",
    lang: "en",
    t: tEn
  });
  assert.ok(myBookingsHtmlEn.includes('class="portal-status-pill portal-status-pending" data-status-tooltip="Pending: Awaiting Admin Approval"'));
  assert.ok(myBookingsHtmlEn.includes('class="portal-status-pill portal-status-confirmed" data-status-tooltip="Confirmed: Approved &amp; Slot Reserved"'));

  const approvalHtmlHi = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust-hover-1", email: "user@example.com", displayName: "Riya" },
    bookings: sampleBookings,
    activeTab: "approval-status",
    lang: "hi",
    t: tHi
  });
  assert.ok(approvalHtmlHi.includes(portalMod.getPortalStatusTooltip("Pending", "hi")));
  assert.ok(approvalHtmlHi.includes(portalMod.getPortalStatusTooltip("Approved", "hi")));
  assert.ok(approvalHtmlHi.includes(portalMod.getPortalStatusTooltip("Confirmed", "hi")));
  assert.ok(approvalHtmlHi.includes(portalMod.getPortalStatusTooltip("Rejected", "hi")));

  // 4. CSS hover & focus-visible tooltip styling exists in dark and light themes
  for (const selector of [
    "#view-portal .status-badge[data-status-tooltip]",
    "#view-portal .portal-status-pill[data-status-tooltip]",
    "#view-portal .status-badge[data-status-tooltip]::after",
    "#view-portal .portal-status-pill[data-status-tooltip]::after",
    "#view-portal .status-badge[data-status-tooltip]:hover::after",
    "#view-portal .portal-status-pill[data-status-tooltip]:hover::after",
    '[data-theme="light"] #view-portal .status-badge[data-status-tooltip]::after'
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing ${selector}`);
  }
});

test("123) #portalQrScannerModal auto-zoom detects QR distance, adjusts hardware/digital zoom, and centers QR in viewfinder", async () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const i18nMod = await import("../js/i18n.js");
  const qrMod = await import("../js/qr-pay-scanner.js");

  // 1. Modal DOM structure contains zoom badge, auto-zoom toggle switch, real-time zoom status indicator, and reset button
  const modalStart = html.indexOf('id="portalQrScannerModal"');
  assert.ok(modalStart > -1, "Missing #portalQrScannerModal in web/index.html");
  const modalSlice = html.slice(modalStart, modalStart + 12000);
  for (const token of [
    'id="portalQrViewfinder"',
    'id="portalQrZoomBadge"',
    'class="portal-qr-zoom-control-bar"',
    'id="portalQrAutoZoomToggleBtn"',
    'data-auto-zoom-toggle="true"',
    'role="switch"',
    'id="portalQrZoomStatusIndicator"',
    'id="portalQrZoomResetBtn"',
    'data-zoom-reset="true"'
  ]) {
    assert.ok(modalSlice.includes(token), `#portalQrScannerModal missing ${token}`);
  }

  // 2. Bilingual i18n keys exist in English and Hindi
  for (const key of [
    "portalScanQrAutoZoomLabel",
    "portalScanQrAutoZoomScanning",
    "portalScanQrAutoZoomReady",
    "portalScanQrAutoZoomFar",
    "portalScanQrAutoZoomClose",
    "portalScanQrAutoZoomCentering",
    "portalScanQrAutoZoomCentered",
    "portalScanQrAutoZoomOff",
    "portalScanQrAutoZoomResetBtn"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN i18n key ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI i18n key ${key}`);
  }

  // 3. extractQrBoundsFromDetection normalizes BarcodeDetector (boundingBox & cornerPoints) and jsQR (location)
  const fromBbox = qrMod.extractQrBoundsFromDetection(
    { boundingBox: { x: 400, y: 260, width: 80, height: 80 } },
    640,
    480
  );
  assert.ok(fromBbox);
  assert.ok(fromBbox.coverageRatio > 0.15 && fromBbox.coverageRatio < 0.2);
  assert.ok(fromBbox.offsetX > 0.15, `Expected positive right offsetX, got ${fromBbox.offsetX}`);
  assert.ok(fromBbox.offsetY > 0.1, `Expected positive bottom offsetY, got ${fromBbox.offsetY}`);

  const fromCorners = qrMod.extractQrBoundsFromDetection(
    {
      cornerPoints: [
        { x: 100, y: 60 },
        { x: 340, y: 60 },
        { x: 340, y: 300 },
        { x: 100, y: 300 }
      ]
    },
    640,
    480
  );
  assert.ok(fromCorners);
  assert.equal(fromCorners.coverageRatio, 0.5);

  const fromJsQr = qrMod.extractQrBoundsFromDetection(
    {
      location: {
        topLeftCorner: { x: 20, y: 20 },
        topRightCorner: { x: 120, y: 20 },
        bottomRightCorner: { x: 120, y: 120 },
        bottomLeftCorner: { x: 20, y: 120 }
      }
    },
    500,
    500
  );
  assert.ok(fromJsQr);
  assert.equal(fromJsQr.coverageRatio, 0.2);
  assert.ok(fromJsQr.offsetX < -0.3 && fromJsQr.offsetY < -0.3);

  // 4. Pure-JS finder pattern (1:1:3:1:1) detector locates a distant off-center QR code in raw RGBA ImageData
  const imgW = 240;
  const imgH = 180;
  const rgba = new Uint8ClampedArray(imgW * imgH * 4);
  rgba.fill(255); // white background
  const drawFinder = (ox, oy, modulePx) => {
    for (let gy = 0; gy < 7; gy += 1) {
      for (let gx = 0; gx < 7; gx += 1) {
        const isBorder = gx === 0 || gx === 6 || gy === 0 || gy === 6;
        const isCenter = gx >= 2 && gx <= 4 && gy >= 2 && gy <= 4;
        if (!isBorder && !isCenter) continue;
        for (let py = 0; py < modulePx; py += 1) {
          for (let px = 0; px < modulePx; px += 1) {
            const x = ox + gx * modulePx + px;
            const y = oy + gy * modulePx + py;
            const idx = (y * imgW + x) * 4;
            rgba[idx] = 10;
            rgba[idx + 1] = 10;
            rgba[idx + 2] = 10;
            rgba[idx + 3] = 255;
          }
        }
      }
    }
  };
  // Draw 3 small QR finder squares in bottom-right quadrant (module=3 => 21px finder, ~57px QR)
  drawFinder(150, 96, 3);
  drawFinder(186, 96, 3);
  drawFinder(150, 132, 3);

  const candidateBounds = qrMod.detectQrCandidateBoundsFromImageData({
    width: imgW,
    height: imgH,
    data: rgba
  });
  assert.ok(candidateBounds, "Expected pure-JS finder-pattern detector to locate distant QR");
  assert.equal(candidateBounds.source, "finder-pattern");
  assert.ok(candidateBounds.finderCount >= 2, `Expected >=2 finder clusters, got ${candidateBounds.finderCount}`);
  assert.ok(candidateBounds.offsetX > 0.15, `Expected off-center right QR, got offsetX=${candidateBounds.offsetX}`);
  assert.ok(candidateBounds.offsetY > 0.1, `Expected off-center lower QR, got offsetY=${candidateBounds.offsetY}`);

  // 5. computeAutoZoomAdjustment zooms in for far QR, zooms out for close QR, and pans opposite to offset
  const farAdj = qrMod.computeAutoZoomAdjustment({
    bounds: { coverageRatio: 0.18, offsetX: 0.25, offsetY: -0.2 },
    currentZoom: 1,
    minZoom: 1,
    maxZoom: 4,
    step: 0.1,
    mode: "hardware"
  });
  assert.equal(farAdj.distanceState, "far");
  assert.equal(farAdj.changed, true);
  assert.ok(farAdj.targetZoom > 1.5, `Expected zoom-in >1.5x for far QR, got ${farAdj.targetZoom}`);
  assert.ok(farAdj.panXPercent < 0, "Expected negative X pan to center right-offset QR");
  assert.ok(farAdj.panYPercent > 0, "Expected positive Y pan to center upper-offset QR");

  const closeAdj = qrMod.computeAutoZoomAdjustment({
    bounds: { coverageRatio: 0.85, offsetX: 0.02, offsetY: -0.01 },
    currentZoom: 2.5,
    minZoom: 1,
    maxZoom: 4,
    step: 0.1,
    mode: "hardware"
  });
  assert.equal(closeAdj.distanceState, "close");
  assert.equal(closeAdj.changed, true);
  assert.ok(closeAdj.targetZoom < 2.5, `Expected zoom-out <2.5x for close QR, got ${closeAdj.targetZoom}`);
  assert.equal(closeAdj.isCentered, true);

  // 6. Hardware-zoom camera controller applies MediaStreamTrack zoom constraints, supports toggle & reset
  const appliedConstraints = [];
  let trackStopped = false;
  const hwTrack = {
    getCapabilities: () => ({ zoom: { min: 1, max: 4, step: 0.1 }, torch: true }),
    getSettings: () => ({ zoom: 1 }),
    applyConstraints: async (c) => {
      appliedConstraints.push(c);
    },
    stop: () => {
      trackStopped = true;
    }
  };
  const hwVideoEl = {
    readyState: 4,
    videoWidth: 640,
    videoHeight: 480,
    style: { transform: "", transformOrigin: "" },
    play: async () => {}
  };
  const zoomEvents = [];
  const hwScanner = qrMod.createCameraQrScannerController({
    videoEl: hwVideoEl,
    autoZoomEnabled: true,
    minAutoZoomIntervalMs: 0,
    scanIntervalMs: 60000,
    customDecoder: () => "",
    getUserMedia: async () => ({
      getTracks: () => [hwTrack],
      getVideoTracks: () => [hwTrack]
    }),
    onZoomChange: (state) => zoomEvents.push(state)
  });

  try {
    const startedHw = await hwScanner.start();
    assert.equal(startedHw, true);
    assert.equal(hwScanner.getZoomState().mode, "hardware");
    assert.equal(hwScanner.getZoomState().maxZoom, 4);

    const farRes = await hwScanner.applyAutoZoomForBounds({
      coverageRatio: 0.2,
      offsetX: 0.24,
      offsetY: 0.18
    });
    assert.ok(farRes);
    assert.equal(farRes.distanceState, "far");
    assert.ok(farRes.targetZoom > 1.4, `Expected hardware zoom >1.4x, got ${farRes.targetZoom}`);
    assert.ok(hwScanner.getZoomState().currentZoom > 1.4, `Expected currentZoom >1.4x, got ${hwScanner.getZoomState().currentZoom}`);
    assert.ok(
      appliedConstraints.some((c) => Number(c?.advanced?.[0]?.zoom) > 1.4),
      "Expected track.applyConstraints({ advanced: [{ zoom }] }) to be called"
    );
    assert.ok(hwVideoEl.style.transform.includes("translate("), "Expected centering translate transform on video element");

    // Toggle auto-zoom OFF resets zoom to 1x and disables automatic adjustments
    const offState = await hwScanner.toggleAutoZoom();
    assert.equal(offState.ok, true);
    assert.equal(offState.enabled, false);
    assert.equal(offState.currentZoom, 1);
    assert.equal(hwVideoEl.style.transform, "");

    const skippedWhileOff = await hwScanner.applyAutoZoomForBounds({
      coverageRatio: 0.15,
      offsetX: 0.3,
      offsetY: 0.2
    });
    assert.equal(skippedWhileOff, null);
  } finally {
    hwScanner.stop();
  }
  assert.equal(trackStopped, true);
  assert.ok(zoomEvents.length >= 2);

  // 7. Digital-zoom fallback activates cleanly when camera track does not expose hardware zoom
  const digitalTrack = {
    getCapabilities: () => ({}),
    getSettings: () => ({}),
    stop: () => {}
  };
  const digitalVideoEl = {
    readyState: 4,
    videoWidth: 640,
    videoHeight: 480,
    style: { transform: "", transformOrigin: "" },
    play: async () => {}
  };
  const digitalScanner = qrMod.createCameraQrScannerController({
    videoEl: digitalVideoEl,
    autoZoomEnabled: true,
    minAutoZoomIntervalMs: 0,
    scanIntervalMs: 60000,
    customDecoder: () => "",
    getUserMedia: async () => ({
      getTracks: () => [digitalTrack],
      getVideoTracks: () => [digitalTrack]
    })
  });

  try {
    const startedDigital = await digitalScanner.start();
    assert.equal(startedDigital, true);
    assert.equal(digitalScanner.getZoomState().mode, "digital");

    const digitalZoomRes = await digitalScanner.applyAutoZoomForBounds({
      coverageRatio: 0.2,
      offsetX: -0.22,
      offsetY: 0.15
    });
    assert.ok(digitalZoomRes);
    assert.equal(digitalScanner.getZoomState().mode, "digital");
    assert.ok(digitalZoomRes.targetZoom > 1.3, `Expected digital zoom >1.3x, got ${digitalZoomRes.targetZoom}`);
    assert.ok(digitalScanner.getZoomState().currentZoom > 1.3);
    assert.ok(digitalVideoEl.style.transform.includes("scale("), "Expected digital CSS scale transform");
    assert.ok(digitalVideoEl.style.transform.includes("translate("), "Expected digital CSS centering translate");

    await digitalScanner.resetZoom();
    assert.equal(digitalScanner.getZoomState().currentZoom, 1);
    assert.equal(digitalVideoEl.style.transform, "");
  } finally {
    digitalScanner.stop();
  }

  // 8. app.js and styles.css wire the auto-zoom controls and visual states
  for (const token of [
    "function setPortalQrAutoZoomState",
    "portalQrAutoZoomToggleBtn",
    "portalQrZoomStatusIndicator",
    "portalQrZoomBadge",
    "portalQrZoomResetBtn",
    "autoZoomEnabled: true",
    "onZoomChange: (zoomState) =>"
  ]) {
    assert.ok(appJs.includes(token), `web/js/app.js missing ${token}`);
  }
  for (const selector of [
    "#portalQrScannerModal .portal-qr-zoom-badge",
    "#portalQrScannerModal .portal-qr-reticle.is-zooming",
    "#portalQrScannerModal .portal-qr-reticle.is-centered",
    "#portalQrScannerModal .portal-qr-zoom-control-bar",
    "#portalQrScannerModal .portal-qr-auto-zoom-btn",
    "#portalQrScannerModal .portal-qr-zoom-status-indicator",
    "#portalQrScannerModal .portal-qr-zoom-reset-btn",
    '[data-theme="light"] #portalQrScannerModal .portal-qr-auto-zoom-btn',
    '[data-theme="light"] #portalQrScannerModal .portal-qr-zoom-status-indicator'
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing ${selector}`);
  }
});

test("124) #portalQrScannerModal includes a dedicated clearly labeled manual torch/flashlight toggle button matching studio black-and-gold theme", async () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const i18nMod = await import("../js/i18n.js");

  // 1. Dedicated #portalQrManualTorchBtn sits inside #portalQrScannerModal header actions with clear labeling and accessibility attributes
  const modalStart = html.indexOf('id="portalQrScannerModal"');
  assert.ok(modalStart > -1, "Missing #portalQrScannerModal in web/index.html");
  const modalHeadSlice = html.slice(modalStart, modalStart + 2200);
  for (const token of [
    'class="portal-qr-scanner-head-actions"',
    'id="portalQrManualTorchBtn"',
    'class="portal-qr-manual-torch-btn"',
    'data-manual-torch-toggle="true"',
    'aria-pressed="false"',
    'aria-label="Turn On Torch / Flashlight"',
    'class="portal-qr-manual-torch-label"',
    'data-i18n="portalScanQrManualTorchLabel"',
    'class="portal-qr-manual-torch-state"'
  ]) {
    assert.ok(modalHeadSlice.includes(token), `#portalQrScannerModal header missing ${token}`);
  }
  assert.ok(!modalHeadSlice.includes('id="portalQrManualTorchBtn"\n            type="button"\n            class="portal-qr-manual-torch-btn"\n            disabled'), "Manual torch button must not be hard-disabled in markup");

  // 2. Bilingual EN & HI translations exist
  for (const key of [
    "portalScanQrManualTorchLabel",
    "portalScanQrManualTorchTurnOnAria",
    "portalScanQrManualTorchTurnOffAria"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN i18n key ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI i18n key ${key}`);
  }

  // 3. app.js click delegation and setPortalQrFlashlightButtonState sync #portalQrManualTorchBtn across OFF / ON / unavailable
  assert.ok(
    appJs.includes("#portalQrFlashlightBtn, #portalQrViewfinderTorchBtn, #portalQrLiveTorchToggleBtn, #portalQrManualTorchBtn"),
    "app.js click delegation must handle #portalQrManualTorchBtn"
  );
  assert.ok(
    appJs.includes('document.getElementById("portalQrManualTorchBtn")'),
    "app.js must synchronize #portalQrManualTorchBtn state"
  );

  // Extract and run setPortalQrFlashlightButtonState directly to verify real DOM state synchronization
  const fnStart = appJs.indexOf("function setPortalQrFlashlightButtonState(");
  const fnEnd = appJs.indexOf("function setPortalQrAutoZoomState(");
  assert.ok(fnStart > -1 && fnEnd > fnStart, "Could not locate setPortalQrFlashlightButtonState in app.js");
  const fnSrc = appJs.slice(fnStart, fnEnd);

  const makeMockEl = (children = {}) => {
    const attrs = {};
    const classes = new Set();
    return {
      disabled: false,
      textContent: "",
      attrs,
      classes,
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return attrs[k] ?? null; },
      removeAttribute(k) { delete attrs[k]; },
      querySelector(sel) { return children[sel] || null; },
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        toggle(c, force) {
          if (force === undefined) {
            if (classes.has(c)) classes.delete(c);
            else classes.add(c);
          } else if (force) classes.add(c);
          else classes.delete(c);
        },
        contains(c) { return classes.has(c); }
      }
    };
  };

  const primaryBtn = makeMockEl({ ".portal-qr-flashlight-label": makeMockEl() });
  const manualLabel = makeMockEl();
  const manualState = makeMockEl();
  const manualBtn = makeMockEl({
    ".portal-qr-manual-torch-label": manualLabel,
    ".portal-qr-manual-torch-state": manualState
  });

  const tFn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const mockDoc = {
    getElementById: (id) => {
      if (id === "portalQrFlashlightBtn") return primaryBtn;
      if (id === "portalQrManualTorchBtn") return manualBtn;
      return null;
    }
  };
  const syncFn = new Function("document", "t", `${fnSrc}; return setPortalQrFlashlightButtonState;`)(mockDoc, tFn);

  syncFn({ supported: true, enabled: false, checked: true });
  assert.equal(manualBtn.attrs["aria-pressed"], "false");
  assert.equal(manualBtn.attrs["aria-label"], "Turn On Torch / Flashlight");
  assert.equal(manualBtn.attrs["data-torch-state"], "off");
  assert.equal(manualBtn.classList.contains("is-active"), false);
  assert.equal(manualLabel.textContent, "Torch");
  assert.equal(manualState.textContent, "OFF");

  syncFn({ supported: true, enabled: true, checked: true });
  assert.equal(manualBtn.attrs["aria-pressed"], "true");
  assert.equal(manualBtn.attrs["aria-label"], "Turn Off Torch / Flashlight");
  assert.equal(manualBtn.attrs["data-torch-state"], "on");
  assert.equal(manualBtn.classList.contains("is-active"), true);
  assert.equal(manualState.textContent, "ON");

  syncFn({ supported: false, enabled: false, checked: true });
  assert.equal(manualBtn.attrs["aria-pressed"], "false");
  assert.equal(manualBtn.attrs["data-torch-state"], "unavailable");
  assert.equal(manualBtn.classList.contains("is-unavailable"), true);
  assert.equal(manualBtn.disabled, false);

  // 4. Studio black-and-gold CSS styling + light theme overrides exist
  for (const selector of [
    ".portal-qr-scanner-head-actions",
    "#portalQrScannerModal .portal-qr-manual-torch-btn",
    "#portalQrScannerModal .portal-qr-manual-torch-btn.is-active",
    "#portalQrScannerModal .portal-qr-manual-torch-state",
    '[data-theme="light"] #portalQrScannerModal .portal-qr-manual-torch-btn'
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing ${selector}`);
  }
});

test("125) #portalQrScannerModal main viewfinder includes a dedicated clearly labeled golden torch/flashlight toggle button with immediate flash status feedback", async () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const i18nMod = await import("../js/i18n.js");

  // 1. Dedicated #portalQrMainViewTorchBtn lives directly inside #portalQrViewfinder (scanner's main view)
  const vfStart = html.indexOf('id="portalQrViewfinder"');
  const controlBarStart = html.indexOf('class="portal-qr-torch-control-bar"');
  assert.ok(vfStart > -1 && controlBarStart > vfStart, "Missing #portalQrViewfinder before .portal-qr-torch-control-bar");
  const viewfinderHtml = html.slice(vfStart, controlBarStart);
  for (const token of [
    'id="portalQrMainViewTorchBtn"',
    'class="portal-qr-main-view-torch-btn"',
    'data-main-view-torch-toggle="true"',
    'data-flash-status="off"',
    'aria-pressed="false"',
    'class="portal-qr-main-torch-dot"',
    'class="portal-qr-main-torch-label"',
    'data-i18n="portalScanQrMainTorchOff"',
    'class="portal-qr-main-torch-pill"'
  ]) {
    assert.ok(viewfinderHtml.includes(token), `#portalQrViewfinder missing ${token}`);
  }

  // 2. Bilingual EN & HI translations exist
  for (const key of [
    "portalScanQrMainTorchOff",
    "portalScanQrMainTorchOn",
    "portalScanQrMainTorchUnavailable",
    "portalScanQrMainTorchOffAria",
    "portalScanQrMainTorchOnAria"
  ]) {
    assert.ok(i18nMod.TRANSLATIONS.en[key], `Missing EN i18n key ${key}`);
    assert.ok(i18nMod.TRANSLATIONS.hi[key], `Missing HI i18n key ${key}`);
  }

  // 3. app.js wires click delegation with instant is-toggling visual feedback and real-time flash status sync
  assert.ok(
    appJs.includes("#portalQrFlashlightBtn, #portalQrViewfinderTorchBtn, #portalQrLiveTorchToggleBtn, #portalQrManualTorchBtn, #portalQrMainViewTorchBtn"),
    "app.js click delegation must include #portalQrMainViewTorchBtn"
  );
  assert.ok(appJs.includes('mainViewTorchBtn?.classList?.add?.("is-toggling")'), "Expected immediate is-toggling visual feedback on tap");

  const fnStart = appJs.indexOf("function setPortalQrFlashlightButtonState(");
  const fnEnd = appJs.indexOf("function setPortalQrAutoZoomState(");
  assert.ok(fnStart > -1 && fnEnd > fnStart);
  const fnSrc = appJs.slice(fnStart, fnEnd);

  const makeMockEl = (children = {}) => {
    const attrs = {};
    const classes = new Set();
    return {
      disabled: false,
      textContent: "",
      attrs,
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return attrs[k] ?? null; },
      removeAttribute(k) { delete attrs[k]; },
      querySelector(sel) { return children[sel] || null; },
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        toggle(c, force) {
          if (force === undefined) {
            if (classes.has(c)) classes.delete(c);
            else classes.add(c);
          } else if (force) classes.add(c);
          else classes.delete(c);
        },
        contains(c) { return classes.has(c); }
      }
    };
  };

  const primaryBtn = makeMockEl({ ".portal-qr-flashlight-label": makeMockEl() });
  const mainLabel = makeMockEl();
  const mainPill = makeMockEl();
  const mainBtn = makeMockEl({
    ".portal-qr-main-torch-label": mainLabel,
    ".portal-qr-main-torch-pill": mainPill
  });
  const viewfinderEl = makeMockEl();

  const mockDoc = {
    getElementById: (id) => {
      if (id === "portalQrFlashlightBtn") return primaryBtn;
      if (id === "portalQrMainViewTorchBtn") return mainBtn;
      if (id === "portalQrViewfinder") return viewfinderEl;
      return null;
    }
  };
  const tFn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const syncFn = new Function("document", "t", `${fnSrc}; return setPortalQrFlashlightButtonState;`)(mockDoc, tFn);

  syncFn({ supported: true, enabled: false, checked: true });
  assert.equal(mainBtn.attrs["data-flash-status"], "off");
  assert.equal(mainBtn.attrs["aria-pressed"], "false");
  assert.equal(mainBtn.classList.contains("is-active"), false);
  assert.equal(mainLabel.textContent, "Flashlight: OFF");
  assert.equal(mainPill.textContent, "OFF");
  assert.equal(viewfinderEl.classList.contains("is-torch-on"), false);

  syncFn({ supported: true, enabled: true, checked: true });
  assert.equal(mainBtn.attrs["data-flash-status"], "on");
  assert.equal(mainBtn.attrs["aria-pressed"], "true");
  assert.equal(mainBtn.classList.contains("is-active"), true);
  assert.equal(mainLabel.textContent, "Flashlight: ON");
  assert.equal(mainPill.textContent, "ON");
  assert.equal(viewfinderEl.classList.contains("is-torch-on"), true);
  assert.equal(viewfinderEl.attrs["data-torch-active"], "true");

  syncFn({ supported: false, enabled: false, checked: true });
  assert.equal(mainBtn.attrs["data-flash-status"], "unavailable");
  assert.equal(mainBtn.classList.contains("is-unavailable"), true);
  assert.equal(mainLabel.textContent, "Flash: N/A");
  assert.equal(mainPill.textContent, "N/A");
  assert.equal(viewfinderEl.classList.contains("is-torch-on"), false);

  // 4. Golden studio aesthetic & viewfinder glow CSS selectors exist
  for (const selector of [
    "#portalQrScannerModal .portal-qr-viewfinder.is-torch-on",
    "#portalQrScannerModal .portal-qr-main-view-torch-btn",
    "#portalQrScannerModal .portal-qr-main-view-torch-btn.is-toggling",
    "#portalQrScannerModal .portal-qr-main-view-torch-btn.is-active",
    "#portalQrScannerModal .portal-qr-main-torch-dot",
    "#portalQrScannerModal .portal-qr-main-torch-pill"
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing ${selector}`);
  }
});

test("126) #view-portal Entertainment Services bar title includes an info icon button that opens #bookingStatusInfoModal defining Confirmed, Pending, and Completed statuses", async () => {
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const i18nMod = await import("../js/i18n.js");
  const bstMod = await import("../js/booking-status-tracker.js");
  const portalMod = await import("../js/customer-portal.js");

  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const tHi = (k) => i18nMod.TRANSLATIONS.hi[k] || k;

  // 1. Rendered #view-portal HTML places #portalEntServicesInfoBtn immediately next to #portalEntertainmentServicesTitle
  const portalHtmlEn = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust-ent-info-1", email: "user@example.com", displayName: "Aarav" },
    bookings: [],
    activeTab: "booking-status",
    lang: "en",
    t: tEn
  });
  const titleIdx = portalHtmlEn.indexOf('id="portalEntertainmentServicesTitle"');
  const infoBtnIdx = portalHtmlEn.indexOf('id="portalEntServicesInfoBtn"');
  const helpBtnIdx = portalHtmlEn.indexOf('id="portalEntServicesHelpBtn"');
  assert.ok(titleIdx > -1 && infoBtnIdx > titleIdx && infoBtnIdx < helpBtnIdx, "#portalEntServicesInfoBtn must appear right next to #portalEntertainmentServicesTitle");
  for (const token of [
    'id="portalEntServicesInfoBtn"',
    'class="portal-ent-info-btn"',
    'class="portal-ent-info-btn-label"',
    'data-ent-status-info-modal-trigger="true"',
    'aria-haspopup="dialog"',
    'aria-controls="bookingStatusInfoModal"',
    'aria-expanded="false"'
  ]) {
    assert.ok(portalHtmlEn.includes(token), `#view-portal missing ${token}`);
  }
  assert.ok(portalHtmlEn.includes(tEn("portalEntInfoBtnLabel")), "#portalEntServicesInfoBtn must render visible Status Info label");

  // 2. Bilingual EN & HI ARIA labels exist and modal body clearly defines Confirmed, Pending, and Completed entertainment statuses
  assert.ok(i18nMod.TRANSLATIONS.en.portalEntInfoBtnAria);
  assert.ok(i18nMod.TRANSLATIONS.hi.portalEntInfoBtnAria);
  const modalBodyEn = bstMod.renderBookingStatusInfoModalBodyHtml({ lang: "en", t: tEn });
  const modalBodyHi = bstMod.renderBookingStatusInfoModalBodyHtml({ lang: "hi", t: tHi });
  assert.ok(modalBodyEn.includes('class="bst-info-lifecycle-strip"'), "Modal body must render 3-step booking lifecycle overview");
  assert.ok(modalBodyEn.includes(tEn("bstInfoModalNextPrefix")), "Modal body must include Next step guidance label");
  assert.ok(modalBodyHi.includes(tHi("bstInfoModalNextPrefix")), "Hindi modal body must include localized Next step label");
  for (const statusKey of ["confirmed", "pending", "completed"]) {
    assert.ok(modalBodyEn.includes(`data-modal-status-definition="${statusKey}"`), `Modal body missing ${statusKey} definition`);
  }
  assert.ok(modalBodyEn.includes(tEn("bstChartInfoConfirmed")));
  assert.ok(modalBodyEn.includes(tEn("bstChartInfoPending")));
  assert.ok(modalBodyEn.includes(tEn("bstChartInfoCompleted")));
  assert.ok(modalBodyHi.includes(tHi("bstChartInfoConfirmed")));
  assert.ok(modalBodyHi.includes(tHi("bstChartInfoPending")));
  assert.ok(modalBodyHi.includes(tHi("bstChartInfoCompleted")));
  assert.ok(html.includes('id="bookingStatusInfoModal"'));

  // 3. app.js wires [data-ent-status-info-modal-trigger] to openBookingStatusInfoModal and resets state on close
  assert.ok(appJs.includes('e.target.closest("[data-ent-status-info-modal-trigger]")'));
  assert.ok(appJs.includes("openBookingStatusInfoModal(entStatusInfoModalBtn)"));

  const makeMockEl = (initialClasses = []) => {
    const attrs = {};
    const classes = new Set(initialClasses);
    let focused = false;
    return {
      isConnected: true,
      innerHTML: "",
      attrs,
      focus() { focused = true; },
      wasFocused() { return focused; },
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return attrs[k] ?? null; },
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        toggle(c, force) {
          if (force === undefined) {
            if (classes.has(c)) classes.delete(c);
            else classes.add(c);
          } else if (force) classes.add(c);
          else classes.delete(c);
        },
        contains(c) { return classes.has(c); }
      }
    };
  };

  const modalEl = makeMockEl(["modal-backdrop", "hidden"]);
  const entInfoBtn = makeMockEl(["portal-ent-info-btn"]);
  bstMod.setBookingStatusInfoModalOpen(modalEl, entInfoBtn, true);
  assert.equal(modalEl.classList.contains("hidden"), false);
  assert.equal(modalEl.attrs["aria-hidden"], "false");
  assert.equal(entInfoBtn.attrs["aria-expanded"], "true");
  assert.equal(entInfoBtn.classList.contains("is-open"), true);

  bstMod.setBookingStatusInfoModalOpen(modalEl, entInfoBtn, false);
  assert.equal(modalEl.classList.contains("hidden"), true);
  assert.equal(modalEl.attrs["aria-hidden"], "true");
  assert.equal(entInfoBtn.attrs["aria-expanded"], "false");
  assert.equal(entInfoBtn.classList.contains("is-open"), false);

  // 4. CSS styles exist for both dark and light themes
  for (const selector of [
    ".portal-ent-info-btn",
    ".portal-ent-info-btn:hover",
    '[data-theme="light"] .portal-ent-info-btn'
  ]) {
    assert.ok(css.includes(selector), `web/styles.css missing ${selector}`);
  }
});

test("All website WhatsApp links, buttons, and contact data consistently use 9541024098 and https://wa.me/919541024098", async () => {
  const dataMod = await import(pathToFileURL(path.join(webDir, "js/data.js")).href);
  const footerSearchMod = await import(pathToFileURL(path.join(webDir, "js/footer-search.js")).href);
  const legalPagesMod = await import(pathToFileURL(path.join(webDir, "js/legal-pages.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const sw = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  const expectedUrl = "https://wa.me/919541024098";
  const wrongDigits = ["9541", "0209", "48"].join("");

  // 1. Central studio contact config matches verified WhatsApp number & link
  assert.equal(dataMod.STUDIO_CONTACT.whatsappNumber, "9541024098");
  assert.equal(dataMod.STUDIO_CONTACT.formattedWhatsapp, "+91 9541024098");
  assert.equal(dataMod.STUDIO_CONTACT.whatsappUrl, expectedUrl);

  // 2. Every wa.me link in index.html points to the verified URL (Home Quick Strip + Home Contact + About Desk + About CTA + Creators Contact Admin)
  const htmlWaLinks = [...html.matchAll(/href="(https:\/\/wa\.me\/[^"]+)"/g)].map((m) => m[1]);
  assert.equal(htmlWaLinks.length, 5, "Expected 5 WhatsApp links in web/index.html");
  for (const href of htmlWaLinks) {
    assert.equal(href, expectedUrl);
  }
  assert.ok(
    html.includes('href="https://wa.me/919541024098" target="_blank" rel="noopener noreferrer" class="btn-whatsapp"'),
    "Home WhatsApp Studio button must point to https://wa.me/919541024098"
  );

  // 3. Footer support search & Legal pages use the verified WhatsApp number and link
  const waFooterItems = footerSearchMod.filterFooterSupportItems("whatsapp", "en");
  const waDesk = waFooterItems.find((item) => item.id === "whatsapp-desk");
  assert.ok(waDesk, "Footer WhatsApp support desk entry must exist");
  assert.equal(waDesk.href, expectedUrl);
  assert.ok(waDesk.en.subtitle.includes("+91 9541024098"));
  assert.ok(waDesk.hi.subtitle.includes("+91 9541024098"));

  const legalTermsEnHtml = legalPagesMod.renderTermsConditionsHtml("en");
  const legalTermsHiHtml = legalPagesMod.renderTermsConditionsHtml("hi");
  const legalPrivacyEnHtml = legalPagesMod.renderPrivacyPolicyHtml("en");
  assert.ok(legalTermsEnHtml.includes(`href="${expectedUrl}"`), "English Terms page must link to verified WhatsApp URL");
  assert.ok(legalTermsHiHtml.includes(`href="${expectedUrl}"`), "Hindi Terms page must link to verified WhatsApp URL");
  assert.ok(legalPrivacyEnHtml.includes(`href="${expectedUrl}"`), "Privacy page must link to verified WhatsApp URL");

  // 4. Zero occurrences of the incorrect number remain anywhere in web runtime files
  const runtimeFiles = [
    path.join(webDir, "index.html"),
    path.join(webDir, "js/data.js"),
    path.join(webDir, "js/footer-search.js"),
    path.join(webDir, "js/legal-pages.js"),
    path.join(webDir, "js/app.js")
  ];
  for (const filePath of runtimeFiles) {
    const content = fs.readFileSync(filePath, "utf8");
    assert.equal(content.includes(wrongDigits), false, `Incorrect WhatsApp number found in ${filePath}`);
  }

  // 5. Responsive button styles and bumped SW cache version exist for desktop & mobile refresh
  assert.ok(css.includes(".btn-whatsapp"), "styles.css must keep .btn-whatsapp styling");
  assert.ok(css.includes(".hero-cta-row"), "styles.css must keep .hero-cta-row layout");
  assert.ok(css.includes(".about-cta-row"), "styles.css must keep .about-cta-row layout");
  assert.ok(/CACHE_VERSION = "star-artist-pwa-v(10[1-9]|1[1-9]\d|[2-9]\d{2,})"/.test(sw), "sw.js cache version should be bumped to v101+");
});

test("Category-wise Booking Lists enforce strict multi-customer & multi-category isolation, double-booking lock, cancellation slot release, Admin controls, and Firestore rules", async () => {
  const catMod = await import(pathToFileURL(path.join(webDir, "js/category-bookings.js")).href);
  const rulesText = fs.readFileSync(path.resolve(webDir, "../firestore.rules"), "utf8");
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");
  const swJs = fs.readFileSync(path.join(webDir, "sw.js"), "utf8");
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");

  // 1. Canonical 8 existing service categories (Studio + Entertainment) & deterministic resolution
  assert.equal(catMod.BOOKING_CATEGORIES.length, 8);
  assert.equal(catMod.resolveBookingCategoryId("Wedding Packages — Royal Diamond"), "wedding");
  assert.equal(catMod.resolveBookingCategoryId("High-Fashion Editorial — Pro"), "photography");
  assert.equal(catMod.resolveBookingCategoryId("18+ Model Portfolio & Comp-Card"), "modeling");
  assert.equal(catMod.resolveBookingCategoryId("4K Cinema & Music Video Production"), "production");
  assert.equal(catMod.resolveBookingCategoryId("Singer Booking — Live Performance"), "entertainment_singer");
  assert.equal(catMod.resolveBookingCategoryId("Orchestra Booking — Wedding Ensemble"), "entertainment_orchestra");
  assert.equal(catMod.resolveBookingCategoryId("DJ Booking — Club & Sangeet"), "entertainment_dj");
  assert.equal(catMod.resolveBookingCategoryId("Podcast Booking — Studio Recording"), "entertainment_podcast");

  // 2. Multi-Customer (2 distinct customers) & Multi-Category (3 distinct categories) test dataset
  const testDate = "2026-12-28";
  const allBookings = [
    {
      id: "bk_alpha_wedding_1",
      userId: "cust_alpha",
      clientName: "Aarav Sharma",
      contactNumber: "+91 9811100001",
      serviceType: "Wedding Packages — Royal Gold",
      categoryId: "wedding",
      slotKey: "wedding__2026-12-28__main_bay",
      slotStatus: "Booked",
      preferredDate: testDate,
      preferredTime: "11:30 AM",
      location: "Sirsa Grand Palace",
      status: "Confirmed"
    },
    {
      id: "bk_beta_photo_1",
      userId: "cust_beta",
      clientName: "Meera Verma",
      contactNumber: "+91 9822200002",
      serviceType: "High-Fashion Editorial — Standard",
      categoryId: "photography",
      slotKey: "photography__2026-12-28__main_bay",
      slotStatus: "Booked",
      preferredDate: testDate,
      preferredTime: "11:30 AM",
      location: "Studio (Talwara Khurd)",
      status: "Pending"
    },
    {
      id: "bk_alpha_dj_cancelled",
      userId: "cust_alpha",
      clientName: "Aarav Sharma",
      contactNumber: "+91 9811100001",
      serviceType: "DJ Booking — Sangeet Night",
      categoryId: "entertainment_dj",
      slotKey: "entertainment_dj__2026-12-28__golden_hour",
      slotStatus: "Cancelled",
      preferredDate: testDate,
      preferredTime: "04:30 PM",
      location: "Hisar Banquet",
      status: "Cancelled"
    }
  ];

  const bookedSlots = [
    {
      id: "wedding__2026-12-28__main_bay",
      slotKey: "wedding__2026-12-28__main_bay",
      categoryId: "wedding",
      date: testDate,
      slotCode: "main_bay",
      preferredTime: "11:30 AM",
      status: "confirmed",
      bookingId: "bk_alpha_wedding_1"
    },
    {
      id: "photography__2026-12-28__main_bay",
      slotKey: "photography__2026-12-28__main_bay",
      categoryId: "photography",
      date: testDate,
      slotCode: "main_bay",
      preferredTime: "11:30 AM",
      status: "reserved",
      bookingId: "bk_beta_photo_1"
    }
  ];

  // 3. Strict Customer Privacy & Category Isolation
  // Customer Alpha selecting Wedding sees ONLY their Wedding booking — never Beta's Photography booking
  const alphaWedding = catMod.filterCustomerCategoryBookings({
    bookings: allBookings,
    customerUid: "cust_alpha",
    categoryId: "wedding"
  });
  assert.equal(alphaWedding.length, 1);
  assert.equal(alphaWedding[0].id, "bk_alpha_wedding_1");

  // Customer Alpha selecting Photography sees 0 bookings — Beta's private booking is completely invisible
  const alphaPhotography = catMod.filterCustomerCategoryBookings({
    bookings: allBookings,
    customerUid: "cust_alpha",
    categoryId: "photography"
  });
  assert.equal(alphaPhotography.length, 0);

  // Customer Beta selecting Photography sees ONLY their Photography booking — never Alpha's Wedding booking
  const betaPhotography = catMod.filterCustomerCategoryBookings({
    bookings: allBookings,
    customerUid: "cust_beta",
    categoryId: "photography"
  });
  assert.equal(betaPhotography.length, 1);
  assert.equal(betaPhotography[0].id, "bk_beta_photo_1");

  // Customer Beta selecting Wedding sees 0 bookings
  const betaWedding = catMod.filterCustomerCategoryBookings({
    bookings: allBookings,
    customerUid: "cust_beta",
    categoryId: "wedding"
  });
  assert.equal(betaWedding.length, 0);

  // Customer slot availability view shows Booked/Available ONLY — ZERO customer PII (names, phones, booking IDs)
  const customerSlotHtml = catMod.renderCustomerCategorySlotListHtml({
    categoryId: "photography",
    date: testDate,
    bookedSlots,
    ownBookings: [],
    lang: "en"
  });
  assert.ok(customerSlotHtml.includes('data-cat-slot-code="main_bay" data-cat-slot-state="Booked"'));
  assert.ok(customerSlotHtml.includes('data-cat-slot-code="morning_gold" data-cat-slot-state="Available"'));
  assert.equal(customerSlotHtml.includes("Meera Verma"), false, "Must NEVER leak another customer's name");
  assert.equal(customerSlotHtml.includes("9822200002"), false, "Must NEVER leak another customer's phone");
  assert.equal(customerSlotHtml.includes("bk_beta_photo_1"), false, "Must NEVER leak another customer's booking ID");

  // 4. Double-booking Lock within SAME category vs Independence across DIFFERENT categories
  // Same category (wedding) + same date + same time => BLOCKED
  assert.equal(
    catMod.hasCategorySlotConflict({
      bookings: allBookings,
      bookedSlots,
      categoryId: "wedding",
      date: testDate,
      preferredTime: "11:30 AM"
    }),
    true,
    "Second booking on already-booked Wedding slot must be blocked"
  );
  // Different category (modeling) + same date + same time => ALLOWED (categories stay separate)
  assert.equal(
    catMod.hasCategorySlotConflict({
      bookings: allBookings,
      bookedSlots,
      categoryId: "modeling",
      date: testDate,
      preferredTime: "11:30 AM"
    }),
    false,
    "Modeling slot at same time must remain independent from Wedding slot"
  );

  // 5. Cancellation Slot Release + Preserved Booking History
  assert.equal(catMod.resolveBookingSlotMarkingStatus(allBookings[2]), "Cancelled");
  assert.equal(catMod.isBookingOccupyingSlot(allBookings[2]), false);
  // Cancelled DJ slot (04:30 PM) is now Available again
  assert.equal(
    catMod.hasCategorySlotConflict({
      bookings: allBookings,
      bookedSlots,
      categoryId: "entertainment_dj",
      date: testDate,
      preferredTime: "04:30 PM"
    }),
    false,
    "Cancelled DJ slot must become Available again"
  );
  // Changing selected category in UI never mutates old booking records
  const beforeCat = allBookings[0].categoryId;
  catMod.renderCustomerCategoryTabsHtml({ selectedCategoryId: "entertainment_dj", myBookings: allBookings });
  assert.equal(allBookings[0].categoryId, beforeCat, "Switching category tabs must never alter existing booking records");

  // 6. Admin Category Summaries & 1-Click Booked/Available/Cancelled Dashboard HTML
  const summaries = catMod.buildAdminCategoryBookingSummaries({
    bookings: allBookings,
    bookedSlots,
    targetDate: testDate
  });
  const weddingSummary = summaries.find((s) => s.id === "wedding");
  const photoSummary = summaries.find((s) => s.id === "photography");
  const djSummary = summaries.find((s) => s.id === "entertainment_dj");

  assert.equal(weddingSummary.totalBookings, 1);
  assert.equal(weddingSummary.bookedSlotsCount, 1);
  assert.equal(weddingSummary.availableSlotsCount, 4);
  assert.equal(weddingSummary.bookings[0].id, "bk_alpha_wedding_1");

  assert.equal(photoSummary.totalBookings, 1);
  assert.equal(photoSummary.bookedSlotsCount, 1);
  assert.equal(photoSummary.availableSlotsCount, 4);
  assert.equal(photoSummary.bookings[0].id, "bk_beta_photo_1");

  // Cancelled DJ booking history is preserved in DJ category totalBookings while all 5 slots are Available
  assert.equal(djSummary.totalBookings, 1);
  assert.equal(djSummary.cancelledCount, 1);
  assert.equal(djSummary.bookedSlotsCount, 0);
  assert.equal(djSummary.availableSlotsCount, 5);

  // Admin HTML shows Booking ID, Customer ID, Category ID, slot toggle checkboxes, and 1-click Booked/Available/Cancelled buttons + XSS escaping
  const xssBooking = {
    ...allBookings[0],
    clientName: '<img src=x onerror="alert(1)">'
  };
  const adminHtml = catMod.renderAdminCategoryBookingsSectionHtml({
    bookings: [xssBooking, allBookings[1], allBookings[2]],
    bookedSlots,
    selectedCategoryId: "wedding",
    targetDate: testDate,
    lang: "en"
  });
  assert.ok(adminHtml.includes("Booking ID:</strong> bk_alpha_wedding_1"));
  assert.ok(adminHtml.includes("Customer ID:</strong> cust_alpha"));
  assert.ok(adminHtml.includes("Category ID:</strong> wedding"));
  assert.ok(adminHtml.includes('data-adm-bk-mark="Booked"'));
  assert.ok(adminHtml.includes('data-adm-bk-mark="Available"'));
  assert.ok(adminHtml.includes('data-adm-bk-mark="Cancelled"'));
  assert.ok(adminHtml.includes('data-adm-slot-toggle="true"'));
  assert.equal(adminHtml.includes("bk_beta_photo_1"), false, "Admin Wedding list must NOT mix in Photography bookings");
  assert.equal(adminHtml.includes("<img src=x"), false, "Admin booking HTML must escape unsafe characters");

  // 7. Firestore Security Rules, HTML, Firebase, App, CSS, and SW Wiring Checks
  assert.ok(rulesText.includes("'entertainment_podcast'"), "firestore.rules must allowlist all 8 booking categoryIds");
  assert.ok(rulesText.includes("(!('categoryId' in existing()) || incoming().categoryId == existing().categoryId)"), "firestore.rules must make categoryId immutable on customer update");
  assert.ok(rulesText.includes("getAfter(/databases/$(database)/documents/bookings/$(resource.data.bookingId)).data.status == 'Cancelled'"), "firestore.rules must allow atomic slot release on customer cancellation");
  assert.ok(rulesText.includes("data.slotKey == data.categoryId + '__' + data.date + '__' + data.slotCode"), "firestore.rules must enforce category-scoped slot keys with zero PII");

  assert.ok(html.includes('id="bookingCategoryTabs"'));
  assert.ok(html.includes('id="customerCategorySlotList"'));
  assert.ok(html.includes('id="myBookingsCategorySummary"'));
  assert.ok(firebaseJs.includes("export async function adminMarkBookingSlotStatus"));
  assert.ok(firebaseJs.includes("export async function adminToggleCategorySlotAvailability"));
  assert.ok(appJs.includes("renderAdminCategoryBookingsSectionHtml"));
  assert.ok(appJs.includes("filterCustomerCategoryBookings"));
  assert.ok(swJs.includes("/js/category-bookings.js"));
  assert.ok(css.includes(".admin-cat-cards-grid"));
  assert.ok(css.includes(".cat-slot-badge.badge-booked"));
});

test("Question-mark icon button next to Entertainment Services in #view-portal opens #bookingStatusInfoModal with Confirmed, Pending, and Completed definitions", async () => {
  const portalMod = await import(pathToFileURL(path.join(webDir, "js/customer-portal.js")).href);
  const bstMod = await import(pathToFileURL(path.join(webDir, "js/booking-status-tracker.js")).href);
  const i18nMod = await import(pathToFileURL(path.join(webDir, "js/i18n.js")).href);
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  const tEn = (k) => i18nMod.TRANSLATIONS.en[k] || k;
  const portalHtml = portalMod.renderCustomerPortalHtml({
    user: { uid: "cust-q-modal-1", email: "user@example.com", displayName: "Aarav" },
    bookings: [],
    activeTab: "booking-status",
    lang: "en",
    t: tEn
  });

  // Question-mark icon button sits next to Entertainment Services title with dialog semantics
  assert.ok(portalHtml.includes('id="portalEntertainmentServicesTitle"'));
  assert.ok(portalHtml.includes('id="portalEntServicesHelpBtn"'));
  assert.ok(portalHtml.includes('data-ent-status-help-modal="bookingStatusInfoModal"'));
  assert.ok(portalHtml.includes("M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"));

  // Clicking [data-ent-status-help-toggle] opens #bookingStatusInfoModal in app.js
  assert.ok(appJs.includes("openBookingStatusInfoModal(entHelpToggleBtn)"));
  assert.ok(html.includes('id="bookingStatusInfoModal"'));

  // Modal clearly defines Confirmed, Pending, and Completed statuses
  const modalBody = bstMod.renderBookingStatusInfoModalBodyHtml({ lang: "en", t: tEn });
  assert.ok(modalBody.includes('data-modal-status-definition="confirmed"'));
  assert.ok(modalBody.includes('data-modal-status-definition="pending"'));
  assert.ok(modalBody.includes('data-modal-status-definition="completed"'));
  assert.ok(modalBody.includes(tEn("bstChartInfoConfirmed")));
  assert.ok(modalBody.includes(tEn("bstChartInfoPending")));
  assert.ok(modalBody.includes(tEn("bstChartInfoCompleted")));
});

test("Newsletter Central Firestore Persistence: deterministic SHA-256 doc ID, duplicate safety, Admin-only viewer, localStorage preservation, and rules wiring", async () => {
  const nlMod = await import(pathToFileURL(path.join(webDir, "js/newsletter.js")).href);
  const rulesText = fs.readFileSync(path.join(rootDir, "firestore.rules"), "utf8");
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  // 1. Deterministic SHA-256 subscriberId normalizes case/whitespace and exposes zero raw email PII
  const idLower = await nlMod.buildNewsletterSubscriberDocId("artist.fan@example.com");
  const idUpper = await nlMod.buildNewsletterSubscriberDocId("  ARTIST.FAN@Example.COM ");
  assert.equal(idLower, idUpper);
  assert.match(idLower, /^sub_[0-9a-f]{64}$/);
  assert.equal(idLower.includes("artist.fan"), false);

  // 2. Existing localStorage subscribers stay preserved (never deleted or overwritten)
  const memMap = new Map();
  const fakeStorage = {
    getItem: (k) => (memMap.has(k) ? memMap.get(k) : null),
    setItem: (k, v) => memMap.set(k, String(v))
  };
  fakeStorage.setItem(
    nlMod.NEWSLETTER_STORAGE_KEY,
    JSON.stringify([{ email: "legacy@studio.com", subscribedAt: "2026-01-01T00:00:00.000Z" }])
  );
  const addRes = nlMod.saveNewsletterSubscription({
    email: "new.member@studio.com",
    lang: "en",
    storage: fakeStorage
  });
  assert.equal(addRes.ok, true);
  assert.equal(addRes.alreadySubscribed, false);
  const storedAfter = nlMod.loadNewsletterSubscribers(fakeStorage);
  assert.equal(storedAfter.length, 2);
  assert.equal(storedAfter[0].email, "legacy@studio.com");

  const dupRes = nlMod.saveNewsletterSubscription({
    email: "NEW.MEMBER@STUDIO.COM",
    lang: "en",
    storage: fakeStorage
  });
  assert.equal(dupRes.ok, true);
  assert.equal(dupRes.alreadySubscribed, true);

  // 3. Admin-only subscribers HTML safely escapes untrusted values
  const adminHtml = nlMod.renderAdminNewsletterSubscribersHtml({
    subscribers: [{ email: 'user+<script>@example.com', status: "active", lang: "hi", source: "footer_newsletter" }],
    lang: "hi",
    escapeHtml: (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  });
  assert.ok(adminHtml.includes('id="adminNewsletterSubscribersSection"'));
  assert.equal(adminHtml.includes("<script>"), false);
  assert.ok(adminHtml.includes("&lt;script&gt;"));

  // 4. Firestore rules, firebase.js, and app.js wiring verified
  assert.ok(rulesText.includes("match /newsletterSubscribers/{subscriberId}"));
  assert.ok(rulesText.includes("allow get, list: if isAdmin();"));
  assert.ok(firebaseJs.includes("export async function saveNewsletterSubscriberToCloud"));
  assert.ok(firebaseJs.includes("export async function adminFetchNewsletterSubscribers"));
  assert.ok(appJs.includes("await saveNewsletterSubscriberToCloud("));
  assert.ok(appJs.includes("renderAdminNewsletterSubscribersHtml"));
});

test("Content Creator Registration, Auth Intent, Dashboard, Booking System & Admin Directory", async () => {
  const creatorMod = await import(path.join(webDir, "js/content-creator.js"));
  const authGateMod = await import(path.join(webDir, "js/auth-gate.js"));
  const companyMod = await import(path.join(webDir, "js/company-booking.js"));
  const { TRANSLATIONS } = await import(path.join(webDir, "js/i18n.js"));
  const tEn = (k) => TRANSLATIONS.en[k] || k;

  // 1. Validate all 9 Content Creator Registration fields + URL & Photo sanitization
  const validPhoto = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgK";
  const goodRes = creatorMod.validateContentCreatorRegistration(
    {
      fullName: "Rohan Verma",
      creatorName: "Rohan Beats Official",
      city: "Sirsa",
      state: "Haryana",
      email: "ROHAN.BEATS@Example.com",
      mobileNumber: "+91 9876543210",
      contentCategory: "Music Video Production",
      experience: "3-5 Years",
      portfolioLinks: "https://youtube.com/@rohanbeats\ninstagram.com/rohanbeats",
      profilePhotoUrl: validPhoto
    },
    "en"
  );
  assert.equal(goodRes.valid, true);
  assert.equal(goodRes.cleaned.email, "rohan.beats@example.com");
  assert.equal(goodRes.cleaned.portfolioLinks.length, 2);
  assert.equal(goodRes.cleaned.portfolioLinks[0], "https://youtube.com/@rohanbeats");
  assert.equal(goodRes.cleaned.portfolioLinks[1], "https://instagram.com/rohanbeats");
  assert.equal(goodRes.cleaned.profilePhotoUrl, validPhoto);

  // Reject unsafe javascript: URLs and oversized/invalid photo payloads
  const badRes = creatorMod.validateContentCreatorRegistration(
    {
      fullName: "R",
      creatorName: "",
      city: "",
      state: "",
      email: "bad-email",
      mobileNumber: "123",
      contentCategory: "InvalidCategory",
      experience: "InvalidExp",
      portfolioLinks: "javascript:alert(1)",
      profilePhotoUrl: "javascript:alert(2)"
    },
    "hi"
  );
  assert.equal(badRes.valid, false);
  assert.ok(badRes.errors.length >= 8);
  assert.equal(creatorMod.sanitizeCreatorProfilePhotoUrl("data:image/svg+xml;base64,PHN2Zz4="), "");
  assert.equal(
    creatorMod.sanitizeCreatorProfilePhotoUrl(`data:image/jpeg;base64,${"A".repeat(185000)}`),
    ""
  );

  // 2. Auth Gate supports #creator-login and #creator-signup routing directly into #creators
  assert.equal(authGateMod.extractAuthRouteFromUrl({ hash: "#creator-signup" }), "signup");
  assert.equal(authGateMod.extractAuthRouteFromUrl({ hash: "#creator-login" }), "login");
  assert.equal(authGateMod.isCreatorAuthIntent({ hash: "#creator-signup" }), true);
  assert.equal(authGateMod.isCreatorAuthIntent({ requestedRoute: "creators" }), true);

  const unauthCreatorAccess = authGateMod.resolveAuthenticatedAccess({
    requestedRoute: "",
    hash: "#creator-signup",
    user: null,
    isAdmin: false
  });
  assert.equal(unauthCreatorAccess.authenticated, false);
  assert.equal(unauthCreatorAccess.authMode, "signup");
  assert.equal(unauthCreatorAccess.creatorIntent, true);
  assert.equal(unauthCreatorAccess.postAuthRoute, "creators");

  const authCreatorAccess = authGateMod.resolveAuthenticatedAccess({
    requestedRoute: "creators",
    hash: "#creators",
    user: { uid: "creator_u1", isAnonymous: false, email: "rohan@example.com" },
    isAdmin: false
  });
  assert.equal(authCreatorAccess.authenticated, true);
  assert.equal(authCreatorAccess.route, "creators");

  // 3. Creator Profile Card & My Booking Requests rendering (Pending / Approved / Rejected + XSS safety)
  const profileHtml = creatorMod.renderContentCreatorProfileCardHtml({
    profile: {
      fullName: 'Rohan <script>alert(1)</script>',
      creatorName: "Rohan Beats Studio",
      city: "Sirsa",
      state: "Haryana",
      email: "rohan@example.com",
      mobileNumber: "+91 9876543210",
      contentCategory: "YouTube",
      experience: "3-5 Years",
      portfolioLinks: ["https://youtube.com/@rohanbeats", "javascript:alert(9)"],
      profilePhotoUrl: validPhoto
    },
    t: tEn
  });
  assert.ok(profileHtml.includes('data-creator-profile-card="true"'));
  assert.equal(profileHtml.includes("<script>"), false);
  assert.equal(profileHtml.includes("javascript:"), false);
  assert.ok(profileHtml.includes("youtube.com"));

  const sampleCreatorBookings = [
    {
      id: "cb_1",
      companyName: "Rohan Beats Studio",
      organizationType: "Verified Content Creator",
      requestKind: "Model Shoot Booking",
      creatorCategory: "Music Video Production",
      eventType: "Music Video",
      modelsCount: 2,
      modelRequirement: "Female Models",
      eventDate: "2026-12-20",
      eventLocation: "Sirsa",
      budget: "₹40,000",
      detailedRequirements: "Lead female model for 4K Punjabi music video shoot.",
      requestedModelNames: ["Ananya Verma"],
      status: "Pending"
    },
    {
      id: "cb_2",
      companyName: "Rohan Beats Studio",
      organizationType: "Verified Content Creator",
      requestKind: "Audition Request",
      creatorCategory: "YouTube",
      eventType: "Advertisement",
      modelsCount: 1,
      modelRequirement: "Male Models",
      eventDate: "2026-12-22",
      eventLocation: "Chandigarh",
      budget: "₹20,000",
      detailedRequirements: "Audition & look-test for commercial reel.",
      adminNotes: "Approved! Slot confirmed for 3 PM.",
      status: "Approved"
    },
    {
      id: "cb_3",
      companyName: "Rohan Beats Studio",
      organizationType: "Verified Content Creator",
      requestKind: "Casting Inquiry",
      creatorCategory: "Instagram Reels / Shorts",
      eventType: "Photoshoot",
      modelsCount: 1,
      modelRequirement: "Female Models",
      eventDate: "2026-12-25",
      eventLocation: "Delhi",
      budget: "₹12,000",
      detailedRequirements: "Fashion reels collaboration inquiry.",
      status: "Rejected"
    }
  ];

  const reqsHtml = creatorMod.renderCreatorBookingRequestsHtml({
    requests: sampleCreatorBookings,
    t: tEn
  });
  assert.ok(reqsHtml.includes('data-creator-booking-status="Pending"'));
  assert.ok(reqsHtml.includes('data-creator-booking-status="Approved"'));
  assert.ok(reqsHtml.includes('data-creator-booking-status="Rejected"'));
  assert.ok(reqsHtml.includes("Audition Request"));
  assert.ok(reqsHtml.includes("Approved! Slot confirmed for 3 PM."));

  // 4. Admin Dashboard filter ("creators") + Registered Content Creators directory
  const mixedRequests = [
    ...sampleCreatorBookings,
    {
      id: "cb_corp",
      companyName: "Royal Textiles Ltd",
      organizationType: "Company",
      eventType: "Fashion Show",
      status: "Pending"
    }
  ];
  const creatorsOnly = companyMod.filterAdminCompanyRequests(mixedRequests, "creators");
  assert.equal(creatorsOnly.length, 3);

  const dirHtml = creatorMod.renderAdminContentCreatorsDirectoryHtml({
    creators: [goodRes.cleaned],
    t: tEn
  });
  const adminSectionHtml = companyMod.renderAdminCompanyRequestsSectionHtml({
    requests: mixedRequests,
    companies: [],
    filter: "creators",
    contentCreatorsHtml: dirHtml,
    t: tEn
  });
  assert.ok(adminSectionHtml.includes('data-adm-comp-filter="creators"'));
  assert.ok(adminSectionHtml.includes('data-admin-creators-directory="true"'));
  assert.ok(adminSectionHtml.includes("Rohan Beats Official"));

  // 5. HTML, Rules, Firebase & App wiring assertions (no duplicate collections/views)
  const indexHtml = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  const rulesText = fs.readFileSync(path.resolve(webDir, "../firestore.rules"), "utf8");
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  assert.ok(indexHtml.includes('id="view-creators"'));
  assert.ok(indexHtml.includes('id="authAccountCreatorBtn"'));
  assert.ok(indexHtml.includes('id="contentCreatorProfileForm"'));
  assert.ok(indexHtml.includes('id="creatorBookingForm"'));
  assert.ok(indexHtml.includes('id="creatorContactAdminChatBtn"'));
  assert.ok(rulesText.includes("match /contentCreators/{creatorId}"));
  assert.ok(firebaseJs.includes("export async function fetchMyContentCreatorProfile"));
  assert.ok(firebaseJs.includes("export async function saveContentCreatorProfile"));
  assert.ok(appJs.includes("renderContentCreatorDashboard"));
  assert.ok(appJs.includes("renderAdminContentCreatorsDirectoryHtml"));
});

test("web/js/modules/creator-registration.js hooks into Firebase Auth flows and updates Firestore creators collection", async () => {
  const regMod = await import(path.join(webDir, "js/modules/creator-registration.js"));
  assert.equal(regMod.CREATORS_COLLECTION, "creators");

  // 1. Email registration flow creates Firebase Auth user and initializes Firestore creators/{uid}
  const savedWrites = [];
  const fakeUser = {
    uid: "creator_uid_901",
    email: "priya.reels@example.com",
    displayName: "Priya Kapoor",
    isAnonymous: false,
    providerData: [{ providerId: "password" }]
  };
  const emailRegRes = await regMod.registerCreatorWithEmail(
    {
      fullName: "Priya Kapoor",
      email: "PRIYA.REELS@Example.com",
      password: "Password123",
      confirmPassword: "Password123"
    },
    {
      registerWithEmailPassword: async (email, password, opts) => {
        assert.equal(email, "priya.reels@example.com");
        assert.equal(password, "Password123");
        assert.equal(opts.fullName, "Priya Kapoor");
        return { user: fakeUser };
      },
      fetchCreatorProfile: async () => null,
      upsertCreatorProfile: async (payload, opts) => {
        savedWrites.push({ payload, opts });
        return { id: fakeUser.uid, userId: fakeUser.uid, ...payload };
      }
    }
  );
  assert.equal(emailRegRes.ok, true);
  assert.equal(emailRegRes.user.uid, "creator_uid_901");
  assert.equal(savedWrites.length, 1);
  assert.equal(savedWrites[0].opts.isAuthBootstrap, true);
  assert.equal(savedWrites[0].payload.profileCompleted, false);
  assert.equal(savedWrites[0].payload.email, "priya.reels@example.com");
  assert.equal(savedWrites[0].payload.authProvider, "password");

  // 2. Google Auth flow syncs creators/{uid} without overwriting an existing completed profile
  let googleUpsertCalled = false;
  const existingProfile = {
    id: "creator_uid_902",
    userId: "creator_uid_902",
    fullName: "Aman Gill",
    creatorName: "Aman Beats",
    city: "Sirsa",
    state: "Haryana",
    email: "aman@example.com",
    mobileNumber: "+91 9876543210",
    contentCategory: "YouTube",
    experience: "3-5 Years",
    portfolioLinks: ["https://youtube.com/@amanbeats"],
    profileCompleted: true
  };
  const googleRes = await regMod.authenticateCreatorWithGoogle(
    { mode: "login" },
    {
      signInWithGooglePopup: async ({ mode }) => {
        assert.equal(mode, "login");
        return {
          user: {
            uid: "creator_uid_902",
            email: "aman@example.com",
            displayName: "Aman Gill",
            isAnonymous: false
          }
        };
      },
      fetchCreatorProfile: async () => existingProfile,
      upsertCreatorProfile: async () => {
        googleUpsertCalled = true;
        return existingProfile;
      }
    }
  );
  assert.equal(googleRes.ok, true);
  assert.equal(googleRes.profile.creatorName, "Aman Beats");
  assert.equal(googleUpsertCalled, false);

  // 3. Profile management validates all 9 fields, blocks invalid/unsafe input, and saves profileCompleted: true
  const invalidSave = await regMod.saveCreatorProfileManagement(
    {
      fullName: "A",
      creatorName: "",
      city: "",
      state: "",
      email: "invalid",
      mobileNumber: "12",
      contentCategory: "Bad",
      experience: "Bad",
      portfolioLinks: "javascript:alert(1)"
    },
    { user: fakeUser, lang: "en" }
  );
  assert.equal(invalidSave.ok, false);
  assert.ok(invalidSave.errors.length >= 6);

  const validPhoto = `data:image/jpeg;base64,${"A".repeat(160)}==`;
  let fullSavedPayload = null;
  const validSave = await regMod.saveCreatorProfileManagement(
    {
      fullName: "Priya Kapoor",
      creatorName: "Priya Glam Reels",
      city: "Chandigarh",
      state: "Punjab",
      email: "priya.reels@example.com",
      mobileNumber: "+91 9811122233",
      contentCategory: "Instagram Reels / Shorts",
      experience: "1-2 Years",
      portfolioLinks: "https://instagram.com/priyaglam",
      profilePhotoUrl: validPhoto
    },
    { user: fakeUser, lang: "en" },
    {
      upsertCreatorProfile: async (payload, opts) => {
        assert.equal(opts.isAuthBootstrap, false);
        fullSavedPayload = payload;
        return { id: fakeUser.uid, userId: fakeUser.uid, ...payload };
      }
    }
  );
  assert.equal(validSave.ok, true);
  assert.equal(fullSavedPayload.profileCompleted, true);
  assert.equal(fullSavedPayload.creatorName, "Priya Glam Reels");
  assert.equal(fullSavedPayload.portfolioLinks[0], "https://instagram.com/priyaglam");

  // 4. Verify Firestore rules, firebase.js, and app.js all hook into `creators` & creator-registration.js
  const rulesText = fs.readFileSync(path.resolve(webDir, "../firestore.rules"), "utf8");
  const firebaseJs = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  const appJs = fs.readFileSync(path.join(webDir, "js/app.js"), "utf8");

  assert.ok(rulesText.includes("match /creators/{creatorId}"));
  assert.ok(firebaseJs.includes('export const CREATORS_COLLECTION = "creators";'));
  assert.ok(firebaseJs.includes("export async function upsertCreatorProfile"));
  assert.ok(firebaseJs.includes("export async function fetchCreatorProfile"));
  assert.ok(appJs.includes('./modules/creator-registration.js'));
  assert.ok(appJs.includes("registerCreatorWithEmail"));
  assert.ok(appJs.includes("authenticateCreatorWithGoogle"));
  assert.ok(appJs.includes("signInCreatorWithEmail"));
  assert.ok(appJs.includes("createCreatorRegistrationController"));
  assert.ok(appJs.includes("renderCreatorAuthStatusHtml"));

  // 5. Portfolio Links is strictly mandatory (empty string rejected)
  const missingLinksRes = regMod.validateContentCreatorRegistration(
    {
      fullName: "Priya Kapoor",
      creatorName: "Priya Glam Reels",
      city: "Chandigarh",
      state: "Punjab",
      email: "priya.reels@example.com",
      mobileNumber: "+91 9811122233",
      contentCategory: "YouTube",
      experience: "1-2 Years",
      portfolioLinks: ""
    },
    "en"
  );
  assert.equal(missingLinksRes.valid, false);
  assert.ok(missingLinksRes.errors.some((msg) => msg.toLowerCase().includes("portfolio")));

  // 6. Integrated Firebase Auth status strip renders authenticated and unauthenticated states safely
  const authedStripHtml = regMod.renderCreatorAuthStatusHtml({
    user: {
      uid: "creator_uid_901",
      email: 'creator+<script>@example.com',
      isAnonymous: false,
      providerData: [{ providerId: "google.com" }]
    },
    t: (k) => k
  });
  assert.ok(authedStripHtml.includes('data-creator-auth-state="authenticated"'));
  assert.ok(authedStripHtml.includes("Google Auth"));
  assert.equal(authedStripHtml.includes("<script>"), false);

  const unauthStripHtml = regMod.renderCreatorAuthStatusHtml({ user: null, t: (k) => k });
  assert.ok(unauthStripHtml.includes('data-creator-auth-state="unauthenticated"'));
  assert.ok(unauthStripHtml.includes('id="creatorInlineGoogleAuthBtn"'));
  assert.ok(unauthStripHtml.includes('id="creatorInlineEmailAuthBtn"'));

  // 7. Creator Dashboard registration form enforces required attributes on all mandatory fields
  const indexHtml = fs.readFileSync(path.join(webDir, "index.html"), "utf8");
  assert.ok(indexHtml.includes('id="creatorAuthStatusBar"'));
  assert.ok(indexHtml.includes('id="creatorRegFormAlert"'));
  assert.ok(indexHtml.includes('id="creatorFullName" class="input" type="text" required aria-required="true"'));
  assert.ok(indexHtml.includes('id="creatorBrandName" class="input" type="text" required aria-required="true"'));
  assert.ok(indexHtml.includes('id="creatorCity" class="input" type="text" required aria-required="true"'));
  assert.ok(indexHtml.includes('id="creatorState" class="input" type="text" required aria-required="true"'));
  assert.ok(indexHtml.includes('id="creatorMobile" class="input" type="tel" required aria-required="true"'));
  assert.ok(indexHtml.includes('id="creatorCategory" class="input" required aria-required="true"'));
  assert.ok(indexHtml.includes('id="creatorPortfolioLinks" rows="3" class="input" required aria-required="true"'));

  // 8. creator-registration.js explicitly declares and renders all mandatory fields and targets `creators` collection
  assert.equal(validSave.collection, "creators");
  const requiredKeys = regMod.CREATOR_REGISTRATION_REQUIRED_FIELDS.map((f) => f.key);
  for (const key of ["fullName", "creatorName", "city", "state", "mobileNumber", "contentCategory", "portfolioLinks"]) {
    assert.ok(requiredKeys.includes(key), `CREATOR_REGISTRATION_REQUIRED_FIELDS must include ${key}`);
  }
  const splitCityState = regMod.parseCreatorCityState({ cityState: "Sirsa, Haryana" });
  assert.deepEqual(splitCityState, { city: "Sirsa", state: "Haryana" });
  const builtFromCityState = regMod.buildCreatorProfilePayload({
    fullName: "Priya Kapoor",
    creatorName: "Priya Glam Reels",
    cityState: "Sirsa, Haryana",
    email: "priya.reels@example.com",
    mobileNumber: "+91 9811122233",
    contentCategory: "Instagram Reels / Shorts",
    experience: "1-2 Years",
    portfolioLinks: "https://instagram.com/priyaglam"
  });
  assert.equal(builtFromCityState.valid, true);
  assert.equal(builtFromCityState.payload.city, "Sirsa");
  assert.equal(builtFromCityState.payload.state, "Haryana");
  assert.equal("cityState" in builtFromCityState.payload, false);

  const renderedFormHtml = regMod.renderCreatorRegistrationFormHtml({
    profile: { fullName: 'Aarav <script>', creatorName: "Aarav Films", city: "Sirsa", state: "Haryana" },
    user: fakeUser,
    t: (k) => k
  });
  assert.ok(renderedFormHtml.includes('id="creatorFullName"'));
  assert.ok(renderedFormHtml.includes('id="creatorBrandName"'));
  assert.ok(renderedFormHtml.includes('id="creatorCity"'));
  assert.ok(renderedFormHtml.includes('id="creatorState"'));
  assert.ok(renderedFormHtml.includes('id="creatorMobile"'));
  assert.ok(renderedFormHtml.includes('id="creatorCategory"'));
  assert.ok(renderedFormHtml.includes('id="creatorPortfolioLinks"'));
  assert.equal(renderedFormHtml.includes("<script>"), false);
});

test("Booking status modal and #view-portal associated CSS components consistently use the studio Black and Gold theme tokens", () => {
  const css = fs.readFileSync(path.join(webDir, "styles.css"), "utf8");
  const html = fs.readFileSync(path.join(webDir, "index.html"), "utf8");

  // 1. Modal markup uses studio modal-card, eyebrow, icon-btn, and btn-gold primitives
  const modalBlockMatch = html.match(/id="bookingStatusInfoModal"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/);
  assert.ok(modalBlockMatch, "bookingStatusInfoModal markup must exist in web/index.html");
  const modalHtml = modalBlockMatch[0];
  assert.ok(modalHtml.includes('class="modal-card bst-info-modal-card"'));
  assert.ok(modalHtml.includes('class="eyebrow"'));
  assert.ok(modalHtml.includes('class="icon-btn bst-info-modal-close-btn"'));
  assert.ok(modalHtml.includes('class="btn-gold btn-sm bst-info-modal-confirm-btn"'));

  // 2. Modal & #view-portal CSS components use studio Black + Gold tokens (no off-palette cool navy backgrounds)
  const bstModalStart = css.indexOf("#bookingStatusInfoModal {");
  const bstModalEnd = css.indexOf(".bst-chart-mount {");
  assert.ok(bstModalStart > 0 && bstModalEnd > bstModalStart, "Booking status modal and #view-portal CSS block must exist");
  const scopedCss = css.slice(bstModalStart, bstModalEnd);

  assert.ok(scopedCss.includes("border: 1px solid var(--gold);"), "Modal card & tooltips must use studio --gold borders");
  assert.ok(scopedCss.includes("border-radius: var(--radius-lg);"), "Modal card must use studio --radius-lg");
  assert.ok(scopedCss.includes("border-radius: var(--radius-md);"), "Modal status cards and tooltips must use studio --radius-md");
  assert.ok(scopedCss.includes("var(--gold-container)"), "Buttons and badges must use studio --gold-container");
  assert.ok(scopedCss.includes("var(--on-gold-container)"), "Buttons and badges must use studio --on-gold-container");
  assert.ok(scopedCss.includes("var(--shadow-gold)"), "Cards and modal must use studio --shadow-gold");
  assert.ok(scopedCss.includes("linear-gradient(135deg, var(--gold-light), var(--gold))"), "Primary modal/portal buttons must match .btn-gold gradient");
  assert.equal(scopedCss.includes("rgba(14, 15, 22"), false, "Must not use off-palette navy-black rgba(14, 15, 22) backgrounds");
  assert.equal(scopedCss.includes("#f3d57a"), false, "Must use studio --gold-light token instead of off-palette #f3d57a");
});

test("Spark-Free (₹0) Gmail Apps Script Email Relay client enforces URL allowlist, zero secrets, and wires all 7 alert triggers", async () => {
  const relayMod = await import(pathToFileURL(path.join(webDir, "js/email-relay.js")).href);

  // 1. Strict Google Apps Script URL allowlist
  assert.equal(relayMod.isValidAppsScriptRelayUrl(""), true);
  assert.equal(relayMod.isValidAppsScriptRelayUrl("https://script.google.com/macros/s/AKfycbx1234567890abcd/exec"), true);
  assert.equal(relayMod.isValidAppsScriptRelayUrl("https://evil.example.com/macros/s/AKfycbx123456/exec"), false);
  assert.equal(relayMod.isValidAppsScriptRelayUrl("http://script.google.com/macros/s/AKfycbx123456/exec"), false);

  // 2. Dispatch uses text/plain + live Firebase ID token with zero passwords
  let capturedReq = null;
  const res = await relayMod.dispatchSparkEmailEvent({
    relayConfig: {
      enabled: true,
      relayUrl: "https://script.google.com/macros/s/AKfycbx1234567890abcd/exec",
      notifyPayments: true
    },
    eventType: "payment_submitted",
    docId: "pay_demo_101",
    idToken: "live_firebase_id_token_xyz",
    fetchImpl: async (url, opts) => {
      capturedReq = { url, opts };
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ ok: true, sent: true, remainingDailyQuota: 98 })
      };
    }
  });
  assert.equal(res.ok, true);
  assert.equal(res.sent, true);
  assert.equal(res.remainingDailyQuota, 98);
  assert.equal(capturedReq.opts.headers["Content-Type"], "text/plain;charset=utf-8");
  const parsedBody = JSON.parse(capturedReq.opts.body);
  assert.equal(parsedBody.eventType, "payment_submitted");
  assert.equal(parsedBody.docId, "pay_demo_101");
  assert.equal(parsedBody.idToken, "live_firebase_id_token_xyz");
  assert.equal("password" in parsedBody, false);
  assert.equal("secret" in parsedBody, false);

  // 3. Disabled category skips cleanly
  const skipped = await relayMod.dispatchSparkEmailEvent({
    relayConfig: {
      enabled: true,
      relayUrl: "https://script.google.com/macros/s/AKfycbx1234567890abcd/exec",
      notifyModelStatus: false
    },
    eventType: "model_status_changed",
    docId: "mdl_101",
    idToken: "token_123"
  });
  assert.equal(skipped.skipped, true);

  // 4. Admin panel renders all 7 toggle checkboxes & live test button
  const panelHtml = relayMod.renderSparkEmailRelayPanelHtml({
    relayConfig: {
      enabled: true,
      relayUrl: "https://script.google.com/macros/s/AKfycbx1234567890abcd/exec"
    },
    lastTestResult: { ok: true, sent: true, remainingDailyQuota: 97 }
  });
  for (const token of [
    'id="sparkEmailRelayForm"',
    'id="sparkRelayUrlInput"',
    'id="sparkRelayAdminNew"',
    'id="sparkRelayCreatorReg"',
    'id="sparkRelayModelStatus"',
    'id="sparkRelayWedding"',
    'id="sparkRelayProHiring"',
    'id="sparkRelayPayments"',
    'id="sparkRelayCreatorBooking"',
    'data-spark-relay-test="true"',
    "97 / 100"
  ]) {
    assert.ok(panelHtml.includes(token), `Spark relay Admin panel missing: ${token}`);
  }

  // 5. Verify all 12 event triggers are wired in web/js/firebase.js
  const fbSrc = fs.readFileSync(path.join(webDir, "js/firebase.js"), "utf8");
  for (const ev of [
    "new_booking",
    "booking_status_changed",
    "new_model_application",
    "model_status_changed",
    "creator_registered",
    "creator_booking_created",
    "creator_booking_status_changed",
    "professional_hiring_created",
    "outsourcing_request_created",
    "payment_submitted",
    "payment_status_changed",
    "admin_test_email"
  ]) {
    assert.ok(fbSrc.includes(`"${ev}"`), `web/js/firebase.js missing Spark relay trigger: ${ev}`);
  }

  // 6. Verify 15s AbortController timeout protection in web/js/email-relay.js
  assert.equal(relayMod.SPARK_RELAY_TIMEOUT_MS, 15000);
  const timedOut = await relayMod.dispatchSparkEmailEvent({
    relayConfig: {
      enabled: true,
      relayUrl: "https://script.google.com/macros/s/AKfycbx1234567890abcd/exec",
      notifyPayments: true
    },
    eventType: "payment_submitted",
    docId: "pay_timeout_101",
    idToken: "live_firebase_id_token_xyz",
    timeoutMs: 25,
    fetchImpl: (_url, opts) =>
      new Promise((_resolve, reject) => {
        assert.ok(opts.signal, "fetch must receive AbortController signal");
        opts.signal.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      })
  });
  assert.equal(timedOut.ok, false);
  assert.equal(timedOut.reason, "request_timeout");

  // 7. Verify adminSendSparkRelayTestEmail uses firestore.rules subject/isRead/source fields
  const testEmailBlock = fbSrc.slice(fbSrc.indexOf("export async function adminSendSparkRelayTestEmail"));
  assert.ok(testEmailBlock.includes('subject: "Spark-Free Gmail Relay Test Email"'));
  assert.ok(testEmailBlock.includes("isRead: true"));
  assert.ok(!testEmailBlock.includes('title: "Spark-Free Gmail Relay Test Email"'));
});


