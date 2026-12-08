/**
 * Automated verification suite for the Spark-Free Google Apps Script Email Relay (`apps-script/EmailRelay.gs`).
 * Executes EmailRelay.gs inside an isolated Node VM sandbox with mocked UrlFetchApp, MailApp,
 * CacheService, PropertiesService, ContentService, and Utilities to verify:
 * - Zero hardcoded passwords/secrets
 * - Firebase Auth ID Token enforcement (401 on invalid/missing token)
 * - Strict Admin-only gating on approval/rejection & test events (403 for non-admin)
 * - Ownership verification on user events (403 when UID mismatches document userId)
 * - All 7 Email Alert categories (Admin + User recipients, Black & Gold HTML + text)
 * - Anti-spam rate limiting (429), duplicate suppression, and daily quota guard
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const SCRIPT_PATH = path.resolve("apps-script/EmailRelay.gs");
const SCRIPT_SOURCE = fs.readFileSync(SCRIPT_PATH, "utf8");

function toFsValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === "boolean") return { booleanValue: val };
  if (typeof val === "number") return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  if (Array.isArray(val)) return { arrayValue: { values: val.map(toFsValue) } };
  if (typeof val === "object") {
    const fields = {};
    for (const [k, v] of Object.entries(val)) fields[k] = toFsValue(v);
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function toFsDoc(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) fields[k] = toFsValue(v);
  return { fields };
}

function createAppsScriptHarness({
  tokens = {},
  docs = {},
  remainingQuota = 100
} = {}) {
  const sentEmails = [];
  const cacheStore = new Map();
  let quota = remainingQuota;
  const lockCalls = { tryLock: 0, releaseLock: 0 };

  const sandbox = {
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (k === "FIREBASE_WEB_API_KEY" ? "TEST_PUBLIC_WEB_API_KEY" : "")
      })
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => {
          lockCalls.tryLock += 1;
          return true;
        },
        releaseLock: () => {
          lockCalls.releaseLock += 1;
        }
      })
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (cacheStore.has(k) ? cacheStore.get(k) : null),
        put: (k, v) => cacheStore.set(k, String(v))
      })
    },
    MailApp: {
      getRemainingDailyQuota: () => quota,
      sendEmail: (opts) => {
        if (quota <= 0) throw new Error("Quota exceeded");
        quota -= 1;
        sentEmails.push(opts);
      }
    },
    ContentService: {
      MimeType: { JSON: "application/json" },
      createTextOutput: (txt) => ({
        _txt: txt,
        setMimeType() {
          return this;
        },
        getContent() {
          return this._txt;
        }
      })
    },
    Utilities: {
      formatDate: () => "07 Dec 2026, 05:45 PM"
    },
    UrlFetchApp: {
      fetch: (url, opts = {}) => {
        if (url.includes("identitytoolkit.googleapis.com/v1/accounts:lookup")) {
          const parsed = JSON.parse(opts.payload || "{}");
          const user = tokens[parsed.idToken];
          if (!user) {
            return { getResponseCode: () => 400, getContentText: () => JSON.stringify({ error: { message: "INVALID_ID_TOKEN" } }) };
          }
          return {
            getResponseCode: () => 200,
            getContentText: () => JSON.stringify({ users: [user] })
          };
        }
        if (url.includes("firestore.googleapis.com/v1/projects/")) {
          const m = url.match(/\/documents\/([^/]+)\/([^/?]+)$/);
          const key = m ? `${decodeURIComponent(m[1])}/${decodeURIComponent(m[2])}` : "";
          const doc = docs[key];
          if (!doc) {
            return { getResponseCode: () => 404, getContentText: () => "{}" };
          }
          return {
            getResponseCode: () => 200,
            getContentText: () => JSON.stringify(toFsDoc(doc))
          };
        }
        return { getResponseCode: () => 500, getContentText: () => "{}" };
      }
    }
  };

  vm.createContext(sandbox);
  vm.runInContext(SCRIPT_SOURCE, sandbox);

  const post = (payload) => {
    const out = sandbox.doPost({
      postData: { contents: JSON.stringify(payload) }
    });
    return JSON.parse(out.getContent());
  };

  return { sandbox, post, sentEmails, cacheStore, lockCalls };
}

const VALID_USER_TOKEN = "u".repeat(80);
const VALID_ADMIN_TOKEN = "a".repeat(80);
const OTHER_USER_TOKEN = "x".repeat(80);
const DISABLED_USER_TOKEN = "d".repeat(80);

const BASE_TOKENS = {
  [VALID_USER_TOKEN]: {
    localId: "uid_user_1",
    email: "creator@example.com",
    emailVerified: true,
    displayName: "Rohan Creator"
  },
  [OTHER_USER_TOKEN]: {
    localId: "uid_attacker",
    email: "attacker@example.com",
    emailVerified: true,
    displayName: "Attacker"
  },
  [DISABLED_USER_TOKEN]: {
    localId: "uid_disabled",
    email: "disabled@example.com",
    emailVerified: true,
    disabled: true,
    displayName: "Disabled Account"
  },
  [VALID_ADMIN_TOKEN]: {
    localId: "uid_admin",
    email: "chanderstudio0@gmail.com",
    emailVerified: true,
    displayName: "Studio Admin"
  }
};

test("Security: EmailRelay.gs contains zero hardcoded passwords or API keys", () => {
  assert.ok(!/AIza[0-9A-Za-z_-]{20,}/.test(SCRIPT_SOURCE), "Must not hardcode Google API key");
  assert.ok(!/SMTP_PASS\s*=\s*['"][^'"]+['"]/.test(SCRIPT_SOURCE), "Must not hardcode SMTP password");
  assert.ok(SCRIPT_SOURCE.includes("verifyFirebaseIdToken_"), "Must verify Firebase ID token");
  assert.ok(SCRIPT_SOURCE.includes("fetchFirestoreDocument_"), "Must verify record via Firestore REST");
});

test("Security: rejects missing/invalid/disabled token, unauthorized admin event, ownership mismatch, and unsubmitted payment state", () => {
  const { post, sentEmails } = createAppsScriptHarness({
    tokens: BASE_TOKENS,
    docs: {
      "creators/uid_user_1": {
        userId: "uid_user_1",
        fullName: "Rohan",
        creatorName: "Rohan Films",
        email: "creator@example.com"
      },
      "bookingPayments/pay_pending_only": {
        userId: "uid_user_1",
        customerName: "Rohan",
        paymentStatus: "Payment Pending",
        utrNumber: "",
        utrKey: ""
      }
    }
  });

  const noTok = post({ eventType: "creator_registered", docId: "uid_user_1", idToken: "short" });
  assert.equal(noTok.ok, false);
  assert.equal(noTok.status, 401);

  const disabledTok = post({ eventType: "creator_registered", docId: "uid_disabled", idToken: DISABLED_USER_TOKEN });
  assert.equal(disabledTok.ok, false);
  assert.equal(disabledTok.status, 401);
  assert.equal(disabledTok.reason, "unauthorized_token");

  const badAdmin = post({ eventType: "model_status_changed", docId: "mdl_123", idToken: VALID_USER_TOKEN });
  assert.equal(badAdmin.ok, false);
  assert.equal(badAdmin.status, 403);
  assert.equal(badAdmin.reason, "admin_only_event");

  const wrongOwner = post({ eventType: "creator_registered", docId: "uid_user_1", idToken: OTHER_USER_TOKEN });
  assert.equal(wrongOwner.ok, false);
  assert.equal(wrongOwner.status, 403);
  assert.equal(wrongOwner.reason, "ownership_mismatch");

  const fakePaySubmit = post({ eventType: "payment_submitted", docId: "pay_pending_only", idToken: VALID_USER_TOKEN });
  assert.equal(fakePaySubmit.ok, false);
  assert.equal(fakePaySubmit.status, 400);
  assert.equal(fakePaySubmit.reason, "invalid_payment_state");

  assert.equal(sentEmails.length, 0);
});

test("All 7 Email Alert Categories deliver correctly to Admin & Users with deduplication", () => {
  const { post, sentEmails } = createAppsScriptHarness({
    tokens: BASE_TOKENS,
    docs: {
      "users/uid_user_1": { email: "creator@example.com", displayName: "Rohan" },
      "bookings/bk_wedding_1": {
        userId: "uid_user_1",
        clientName: "Aman & Priya",
        contactNumber: "+91 9812800001",
        serviceType: "Complete Wedding Photography & Cinema",
        categoryId: "wedding",
        preferredDate: "2026-12-25",
        preferredTime: "10:00 AM",
        location: "Sirsa Palace",
        status: "Confirmed"
      },
      "creators/uid_user_1": {
        userId: "uid_user_1",
        fullName: "Rohan Sharma",
        creatorName: "Rohan Reels Studio",
        city: "Sirsa",
        state: "Haryana",
        email: "creator@example.com",
        mobileNumber: "9812800002",
        contentCategory: "YouTube",
        experience: "3-5 Years",
        portfolioLinks: ["https://youtube.com/@rohan"],
        accountStatus: "active"
      },
      "models/mdl_101": {
        userId: "uid_user_1",
        fullName: "Simran Kaur",
        age: 22,
        city: "Sirsa",
        contactEmail: "model@example.com",
        status: "approved",
        adminNotes: "Welcome to official roster!"
      },
      "professionalHiringRequests/hire_101": {
        userId: "uid_user_1",
        customerName: "Rajesh Verma",
        contactNumber: "9812800003",
        eventType: "Wedding",
        requiredService: "Both",
        eventDate: "2026-12-28",
        eventTime: "06:00 PM",
        eventLocation: "Ellenabad",
        workingDuration: "6 Hours",
        budgetRange: "₹25,000",
        status: "Pending"
      },
      "outsourcingRequests/out_101": {
        userId: "uid_user_1",
        studioOrName: "Star Partner Films",
        contactInfo: "+91 9812800004",
        city: "Hisar",
        workType: "Drone Shooting",
        projectDescription: "Full 4K aerial coverage for a 2-day destination wedding.",
        workDeadline: "2026-12-29",
        budget: "₹12,000",
        status: "Pending Admin Review"
      },
      "bookingPayments/pay_submitted_101": {
        userId: "uid_user_1",
        customerName: "Aman & Priya",
        serviceType: "Wedding Cinema",
        advanceAmount: 15000,
        utrNumber: "UTR412345678901",
        utrKey: "UTR412345678901",
        paymentStatus: "Submitted for Verification"
      },
      "bookingPayments/pay_verified_101": {
        userId: "uid_user_1",
        customerName: "Aman & Priya",
        serviceType: "Wedding Cinema",
        advanceAmount: 15000,
        utrNumber: "UTR412345678901",
        utrKey: "UTR412345678901",
        paymentStatus: "Payment Verified",
        adminRemarks: "Received in studio bank."
      },
      "companyBookings/cb_creator_1": {
        userId: "uid_user_1",
        companyName: "Rohan Reels Studio",
        organizationType: "Verified Content Creator",
        contactPerson: "Rohan Sharma",
        mobileNumber: "9812800002",
        email: "creator@example.com",
        eventType: "Music Video",
        modelsCount: 2,
        modelRequirement: "Female Models",
        requestedModelNames: ["Simran Kaur"],
        eventDate: "2026-12-30",
        eventLocation: "Studio Sirsa",
        budget: "₹40,000",
        status: "Approved",
        adminNotes: "Confirmed for morning bay."
      }
    }
  });

  // 1 & 4. New Wedding Booking (Admin + Customer)
  const r1 = post({ eventType: "new_booking", docId: "bk_wedding_1", idToken: VALID_USER_TOKEN });
  assert.equal(r1.ok, true);
  assert.deepEqual(r1.recipients, ["chanderstudio0@gmail.com", "creator@example.com"]);

  // Duplicate suppression check
  const r1Dup = post({ eventType: "new_booking", docId: "bk_wedding_1", idToken: VALID_USER_TOKEN });
  assert.equal(r1Dup.skipped, true);
  assert.equal(r1Dup.reason, "duplicate_suppressed");

  // 2. Content Creator Registration Confirmation (Admin + Creator)
  const r2 = post({ eventType: "creator_registered", docId: "uid_user_1", idToken: VALID_USER_TOKEN });
  assert.equal(r2.ok, true);
  assert.deepEqual(r2.recipients, ["chanderstudio0@gmail.com", "creator@example.com"]);

  // 3. Model Approval Email (Admin -> Model)
  const r3 = post({ eventType: "model_status_changed", docId: "mdl_101", idToken: VALID_ADMIN_TOKEN });
  assert.equal(r3.ok, true);
  assert.deepEqual(r3.recipients, ["model@example.com"]);

  // 4. Wedding Booking Confirmation Email (Admin -> Customer)
  const r4 = post({ eventType: "booking_status_changed", docId: "bk_wedding_1", idToken: VALID_ADMIN_TOKEN });
  assert.equal(r4.ok, true);
  assert.deepEqual(r4.recipients, ["creator@example.com"]);

  // 5A & 5B. Professional Hiring + Outsourcing (Admin + User)
  const r5a = post({ eventType: "professional_hiring_created", docId: "hire_101", idToken: VALID_USER_TOKEN });
  assert.equal(r5a.ok, true);
  assert.deepEqual(r5a.recipients, ["chanderstudio0@gmail.com", "creator@example.com"]);

  const r5b = post({ eventType: "outsourcing_request_created", docId: "out_101", idToken: VALID_USER_TOKEN });
  assert.equal(r5b.ok, true);
  assert.deepEqual(r5b.recipients, ["chanderstudio0@gmail.com", "creator@example.com"]);
  const outAdminEmail = sentEmails.find((m) => m.subject.includes("[Outsourcing Request]"));
  assert.ok(outAdminEmail, "Outsourcing Admin email must be sent");
  assert.ok(outAdminEmail.subject.includes("Star Partner Films"), "Must map real Firestore studioOrName field");
  assert.ok(outAdminEmail.body.includes("+91 9812800004"), "Must map real Firestore contactInfo field");
  assert.ok(outAdminEmail.body.includes("Hisar"), "Must map real Firestore city field");
  assert.ok(outAdminEmail.body.includes("2026-12-29"), "Must map real Firestore workDeadline field");
  assert.ok(outAdminEmail.body.includes("Full 4K aerial coverage"), "Must map real Firestore projectDescription field");

  // 6A & 6B. Payment Submitted + Payment Approved (Admin + Customer)
  const r6a = post({ eventType: "payment_submitted", docId: "pay_submitted_101", idToken: VALID_USER_TOKEN });
  assert.equal(r6a.ok, true);
  assert.deepEqual(r6a.recipients, ["chanderstudio0@gmail.com", "creator@example.com"]);

  const r6b = post({ eventType: "payment_status_changed", docId: "pay_verified_101", idToken: VALID_ADMIN_TOKEN });
  assert.equal(r6b.ok, true);
  assert.deepEqual(r6b.recipients, ["creator@example.com"]);

  // 7. Creator Booking Approval Email (Admin -> Creator)
  const r7 = post({ eventType: "creator_booking_status_changed", docId: "cb_creator_1", idToken: VALID_ADMIN_TOKEN });
  assert.equal(r7.ok, true);
  assert.deepEqual(r7.recipients, ["creator@example.com"]);

  // Admin Test Email
  const rTest = post({ eventType: "admin_test_email", idToken: VALID_ADMIN_TOKEN });
  assert.equal(rTest.ok, true);
  assert.deepEqual(rTest.recipients, ["chanderstudio0@gmail.com"]);

  assert.equal(sentEmails.length, 15);
  assert.ok(sentEmails.every((m) => m.htmlBody.includes("STAR ARTIST STUDIO") && m.htmlBody.includes("#d4af37")));
});

test("Anti-spam: enforces LockService-guarded per-minute rate limit and daily quota exhaustion guard", () => {
  const { post, lockCalls } = createAppsScriptHarness({
    tokens: BASE_TOKENS,
    docs: {
      "creators/uid_user_1": { userId: "uid_user_1", fullName: "Rohan", email: "creator@example.com" }
    },
    remainingQuota: 100
  });

  // Trigger 6 requests within 1 minute (all allowed or deduped), 7th must hit 429 rate_limit_minute_exceeded
  for (let i = 0; i < 6; i++) {
    const res = post({ eventType: "creator_registered", docId: "uid_user_1", idToken: VALID_USER_TOKEN });
    assert.equal(res.ok, true);
  }
  const blocked = post({ eventType: "creator_registered", docId: "uid_user_1", idToken: VALID_USER_TOKEN });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.reason, "rate_limit_minute_exceeded");
  assert.equal(lockCalls.tryLock, 7);
  assert.equal(lockCalls.releaseLock, 7);

  // Daily quota guard
  const exhausted = createAppsScriptHarness({
    tokens: BASE_TOKENS,
    remainingQuota: 0
  });
  const qRes = exhausted.post({ eventType: "admin_test_email", idToken: VALID_ADMIN_TOKEN });
  assert.equal(qRes.ok, false);
  assert.equal(qRes.status, 429);
  assert.equal(qRes.reason, "daily_quota_exhausted");
});
