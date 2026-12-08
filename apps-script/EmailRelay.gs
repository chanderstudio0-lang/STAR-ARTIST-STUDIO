/**
 * STAR ARTIST STUDIO — Spark Free Plan (₹0) Secure Gmail Email Relay
 * =====================================================================
 * Deploy this script in Google Apps Script (https://script.google.com)
 * logged in as the Studio Admin Gmail account (chanderstudio0@gmail.com).
 *
 * SECURITY ARCHITECTURE (ZERO SECRETS IN FRONTEND OR ANDROID APP):
 * 1. No Gmail password or shared API secret is ever stored in Web/Android code.
 * 2. Every POST request must include a live Firebase Auth ID Token (`idToken`).
 * 3. This script verifies `idToken` live with Firebase Auth (`accounts:lookup`).
 * 4. This script fetches the real document directly from Firestore REST API using
 *    the caller's own Bearer `idToken` (so Firestore Security Rules enforce access).
 * 5. Admin-only status emails (Model/Booking/Payment/Creator Booking Approve/Reject
 *    & Test Email) strictly require verified email === `chanderstudio0@gmail.com`.
 * 6. Strict event allowlist (no open-relay arbitrary recipients/subjects/HTML),
 *    per-UID rate limiting, deduplication cache, and Gmail daily quota guard.
 */

var STUDIO_CONFIG = {
  PROJECT_ID: "gen-lang-client-0548683163",
  DATABASE_ID: "ai-studio-android-stararti-4ffde0d6-02fd-4194-8e31-3359a6b9588b",
  ADMIN_EMAIL: "chanderstudio0@gmail.com",
  STUDIO_NAME: "STAR ARTIST STUDIO",
  STUDIO_TAGLINE: "Luxury Fashion • Modeling • Bridal & 4K Cinema Production",
  STUDIO_LOCATION: "Talwara Khurd, Tehsil Ellenabad, District Sirsa, Haryana - 125102",
  STUDIO_PHONE: "+91 9812890081",
  STUDIO_WHATSAPP: "+91 9541024098",
  DASHBOARD_URL: "https://gen-lang-client-0548683163.web.app/#admin",
  PORTAL_URL: "https://gen-lang-client-0548683163.web.app/#portal",
  CREATORS_URL: "https://gen-lang-client-0548683163.web.app/#creators",
  // Public Firebase Web API Key (non-secret identifier; can also be overridden in Script Properties as FIREBASE_WEB_API_KEY)
  DEFAULT_FIREBASE_WEB_API_KEY: "",
  RATE_LIMIT_PER_MIN: 6,
  RATE_LIMIT_PER_HOUR_USER: 15,
  DEDUP_TTL_SECONDS: 600
};

var ALLOWED_EVENTS = {
  new_booking: { collection: "bookings", adminOnly: false },
  booking_status_changed: { collection: "bookings", adminOnly: true },
  new_model_application: { collection: "models", adminOnly: false },
  model_status_changed: { collection: "models", adminOnly: true },
  creator_registered: { collection: "creators", adminOnly: false },
  creator_booking_created: { collection: "companyBookings", adminOnly: false },
  creator_booking_status_changed: { collection: "companyBookings", adminOnly: true },
  professional_hiring_created: { collection: "professionalHiringRequests", adminOnly: false },
  outsourcing_request_created: { collection: "outsourcingRequests", adminOnly: false },
  payment_submitted: { collection: "bookingPayments", adminOnly: false },
  payment_status_changed: { collection: "bookingPayments", adminOnly: true },
  admin_test_email: { collection: "", adminOnly: true }
};

function doGet() {
  var remaining = safeRemainingQuota_();
  return jsonResponse_({
    ok: true,
    service: "STAR ARTIST STUDIO Spark-Free Email Relay",
    status: "ready",
    remainingDailyQuota: remaining
  });
}

function doPost(e) {
  try {
    var rawBody = (e && e.postData && e.postData.contents) ? String(e.postData.contents) : "";
    if (!rawBody || rawBody.length > 16384) {
      return jsonResponse_({ ok: false, status: 400, reason: "invalid_payload_size" });
    }

    var body = JSON.parse(rawBody);
    var eventType = String(body.eventType || "").trim();
    var docId = String(body.docId || "").trim();
    var idToken = String(body.idToken || "").trim();

    if (!ALLOWED_EVENTS[eventType]) {
      return jsonResponse_({ ok: false, status: 400, reason: "unsupported_event_type" });
    }
    if (!idToken || idToken.length < 50 || idToken.length > 8192) {
      return jsonResponse_({ ok: false, status: 401, reason: "missing_or_invalid_token" });
    }
    if (eventType !== "admin_test_email" && !/^[a-zA-Z0-9_-]{3,128}$/.test(docId)) {
      return jsonResponse_({ ok: false, status: 400, reason: "invalid_document_id" });
    }

    // 1. Verify caller's Firebase Auth ID Token live
    var verifiedUser = verifyFirebaseIdToken_(idToken);
    if (!verifiedUser || !verifiedUser.uid) {
      return jsonResponse_({ ok: false, status: 401, reason: "unauthorized_token" });
    }

    var isAdmin =
      verifiedUser.email === STUDIO_CONFIG.ADMIN_EMAIL.toLowerCase() &&
      verifiedUser.emailVerified === true;

    if (ALLOWED_EVENTS[eventType].adminOnly && !isAdmin) {
      return jsonResponse_({ ok: false, status: 403, reason: "admin_only_event" });
    }

    // 2. Anti-Spam Rate Limiting per UID
    var rateCheck = checkRateLimit_(verifiedUser.uid, isAdmin);
    if (!rateCheck.allowed) {
      return jsonResponse_({ ok: false, status: 429, reason: rateCheck.reason });
    }

    // 3. Check remaining free Gmail daily quota before processing
    var remainingQuota = safeRemainingQuota_();
    if (remainingQuota <= 0) {
      return jsonResponse_({
        ok: false,
        status: 429,
        reason: "daily_quota_exhausted",
        remainingDailyQuota: 0
      });
    }

    // 4. Handle Admin Test Email directly
    if (eventType === "admin_test_email") {
      var testEmail = buildBrandedEmail_({
        eyebrow: "SPARK-FREE EMAIL RELAY TEST",
        heading: "Email Relay Connected & Active",
        badge: "VERIFIED • ₹0 SPARK PLAN",
        intro: "Your STAR ARTIST STUDIO Google Apps Script Gmail Relay is active and verified for all 7 automated email alerts.",
        rows: [
          ["Relay Account", STUDIO_CONFIG.ADMIN_EMAIL],
          ["Verified By", verifiedUser.email],
          ["Remaining Gmail Quota Today", String(remainingQuota) + " email(s)"],
          ["Supported Alerts", "All 7 Studio Categories (Admin + Users)"],
          ["Timestamp (IST)", formatIstNow_()]
        ],
        ctaLabel: "Open Admin Dashboard",
        ctaUrl: STUDIO_CONFIG.DASHBOARD_URL
      });
      MailApp.sendEmail({
        to: STUDIO_CONFIG.ADMIN_EMAIL,
        subject: "[TEST] STAR ARTIST STUDIO — Spark-Free Email Relay Active",
        body: testEmail.text,
        htmlBody: testEmail.html,
        name: STUDIO_CONFIG.STUDIO_NAME
      });
      return jsonResponse_({
        ok: true,
        sent: true,
        eventType: eventType,
        recipients: [STUDIO_CONFIG.ADMIN_EMAIL],
        remainingDailyQuota: safeRemainingQuota_()
      });
    }

    // 5. Fetch the authoritative Firestore document using caller's own Bearer idToken
    var collectionName = ALLOWED_EVENTS[eventType].collection;
    var record = fetchFirestoreDocument_(collectionName, docId, idToken);
    if (!record) {
      return jsonResponse_({ ok: false, status: 404, reason: "document_not_found_or_denied" });
    }

    // 6. Enforce record ownership for non-admin events
    if (!ALLOWED_EVENTS[eventType].adminOnly && !isAdmin) {
      var ownerUid = String(record.userId || record.customerUid || "").trim();
      var matchesOwner = ownerUid === verifiedUser.uid || (collectionName === "creators" && docId === verifiedUser.uid);
      if (!matchesOwner) {
        return jsonResponse_({ ok: false, status: 403, reason: "ownership_mismatch" });
      }
    }

    // 6B. Enforce authoritative payment state before firing payment_submitted alerts
    if (eventType === "payment_submitted") {
      var payStateLower = String(record.paymentStatus || "").trim().toLowerCase();
      var payUtrVal = String(record.utrNumber || record.utrKey || "").trim();
      if (payStateLower.indexOf("submitted") === -1 || payUtrVal.length < 6) {
        return jsonResponse_({ ok: false, status: 400, reason: "invalid_payment_state" });
      }
    }

    // 7. Deduplication check so duplicate triggers/double-clicks do not spam
    var stateStamp = String(record.status || record.paymentStatus || record.accountStatus || "created").trim().toLowerCase();
    var dedupKey = "dedup:" + eventType + ":" + docId + ":" + stateStamp;
    var cache = CacheService.getScriptCache();
    if (cache.get(dedupKey)) {
      return jsonResponse_({
        ok: true,
        sent: false,
        skipped: true,
        reason: "duplicate_suppressed",
        remainingDailyQuota: remainingQuota
      });
    }

    // 8. Resolve user email (prefer record fields, then caller email for own actions, then users/{uid} for Admin actions)
    var userEmail = resolveTargetUserEmail_(record, verifiedUser, isAdmin, idToken);

    // 9. Build email messages (Admin and/or User depending on event type)
    var messages = buildMessagesForEvent_(eventType, docId, record, userEmail);
    if (!messages || !messages.length) {
      return jsonResponse_({ ok: true, sent: false, skipped: true, reason: "no_eligible_recipient" });
    }

    // Ensure enough daily quota remains for all recipients in this batch
    if (remainingQuota < messages.length) {
      return jsonResponse_({
        ok: false,
        status: 429,
        reason: "daily_quota_insufficient",
        remainingDailyQuota: remainingQuota
      });
    }

    var sentRecipients = [];
    for (var i = 0; i < messages.length; i++) {
      var msg = messages[i];
      if (!isValidEmail_(msg.to)) continue;
      MailApp.sendEmail({
        to: msg.to,
        subject: sanitizeLine_(msg.subject, 160),
        body: msg.text,
        htmlBody: msg.html,
        name: STUDIO_CONFIG.STUDIO_NAME,
        replyTo: STUDIO_CONFIG.ADMIN_EMAIL
      });
      sentRecipients.push(msg.to);
    }

    cache.put(dedupKey, "1", STUDIO_CONFIG.DEDUP_TTL_SECONDS);

    return jsonResponse_({
      ok: true,
      sent: sentRecipients.length > 0,
      eventType: eventType,
      docId: docId,
      recipients: sentRecipients,
      remainingDailyQuota: safeRemainingQuota_()
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      status: 500,
      reason: "internal_error",
      message: String(err && err.message ? err.message : err).slice(0, 200)
    });
  }
}

function getFirebaseWebApiKey_() {
  var props = PropertiesService.getScriptProperties();
  var key = String(props.getProperty("FIREBASE_WEB_API_KEY") || STUDIO_CONFIG.DEFAULT_FIREBASE_WEB_API_KEY || "").trim();
  if (!key) {
    throw new Error("FIREBASE_WEB_API_KEY Script Property is not configured in Apps Script.");
  }
  return key;
}

function verifyFirebaseIdToken_(idToken) {
  var apiKey = getFirebaseWebApiKey_();
  var url = "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(apiKey);
  var res = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify({ idToken: idToken }),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) return null;
  var parsed = JSON.parse(res.getContentText());
  var user = parsed && parsed.users && parsed.users[0];
  if (!user || !user.localId || user.disabled === true) return null;
  return {
    uid: String(user.localId),
    email: String(user.email || "").trim().toLowerCase(),
    emailVerified: user.emailVerified === true,
    displayName: String(user.displayName || "").trim()
  };
}

function fetchFirestoreDocument_(collectionName, docId, idToken) {
  var url =
    "https://firestore.googleapis.com/v1/projects/" +
    encodeURIComponent(STUDIO_CONFIG.PROJECT_ID) +
    "/databases/" +
    encodeURIComponent(STUDIO_CONFIG.DATABASE_ID) +
    "/documents/" +
    encodeURIComponent(collectionName) +
    "/" +
    encodeURIComponent(docId);

  var res = UrlFetchApp.fetch(url, {
    method: "get",
    headers: { Authorization: "Bearer " + idToken },
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) return null;
  var parsed = JSON.parse(res.getContentText());
  return decodeFirestoreFields_(parsed && parsed.fields ? parsed.fields : {});
}

function decodeFirestoreFields_(fields) {
  var out = {};
  for (var k in fields) {
    if (!Object.prototype.hasOwnProperty.call(fields, k)) continue;
    out[k] = decodeFirestoreValue_(fields[k]);
  }
  return out;
}

function decodeFirestoreValue_(v) {
  if (!v || typeof v !== "object") return "";
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return Boolean(v.booleanValue);
  if ("timestampValue" in v) return v.timestampValue;
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) {
    var vals = (v.arrayValue && v.arrayValue.values) || [];
    return vals.map(decodeFirestoreValue_);
  }
  if ("mapValue" in v) {
    return decodeFirestoreFields_((v.mapValue && v.mapValue.fields) || {});
  }
  return "";
}

function resolveTargetUserEmail_(record, verifiedUser, isAdmin, idToken) {
  var directCandidates = [
    record.email,
    record.contactEmail,
    record.customerEmail,
    record.clientEmail,
    record.userEmail
  ];
  for (var i = 0; i < directCandidates.length; i++) {
    var candidate = String(directCandidates[i] || "").trim().toLowerCase();
    if (isValidEmail_(candidate)) return candidate;
  }
  if (!isAdmin && isValidEmail_(verifiedUser.email)) {
    return verifiedUser.email;
  }
  var ownerUid = String(record.userId || record.customerUid || "").trim();
  if (ownerUid && isAdmin) {
    var userDoc = fetchFirestoreDocument_("users", ownerUid, idToken);
    var profileEmail = String((userDoc && userDoc.email) || "").trim().toLowerCase();
    if (isValidEmail_(profileEmail)) return profileEmail;
  }
  return "";
}

function checkRateLimit_(uid, isAdmin) {
  var lock = (typeof LockService !== "undefined" && LockService && typeof LockService.getScriptLock === "function")
    ? LockService.getScriptLock()
    : null;
  var lockAcquired = false;
  if (lock) {
    try {
      lockAcquired = Boolean(lock.tryLock(3000));
    } catch (e) {
      lockAcquired = false;
    }
  }
  try {
    var cache = CacheService.getScriptCache();
    var minKey = "rl_m:" + uid;
    var minCount = Number(cache.get(minKey) || "0");
    var maxPerMin = isAdmin ? 20 : STUDIO_CONFIG.RATE_LIMIT_PER_MIN;
    if (minCount >= maxPerMin) {
      return { allowed: false, reason: "rate_limit_minute_exceeded" };
    }
    cache.put(minKey, String(minCount + 1), 60);

    if (!isAdmin) {
      var hrKey = "rl_h:" + uid;
      var hrCount = Number(cache.get(hrKey) || "0");
      if (hrCount >= STUDIO_CONFIG.RATE_LIMIT_PER_HOUR_USER) {
        return { allowed: false, reason: "rate_limit_hour_exceeded" };
      }
      cache.put(hrKey, String(hrCount + 1), 3600);
    }
    return { allowed: true };
  } finally {
    if (lock && lockAcquired) {
      try {
        lock.releaseLock();
      } catch (e) {
        // Ignore lock release failure
      }
    }
  }
}

function buildMessagesForEvent_(eventType, docId, record, userEmail) {
  var messages = [];
  var admin = STUDIO_CONFIG.ADMIN_EMAIL;

  // 1 & 4. New Shoot / Wedding Booking -> Admin Alert + Customer Receipt
  if (eventType === "new_booking") {
    var serviceType = String(record.serviceType || "Studio Shoot");
    var isWedding = /wedding|bridal|pre-wedding/i.test(serviceType) || String(record.categoryId || "") === "wedding";
    var rows = [
      ["Booking ID", docId],
      ["Client Name", record.clientName || "Client"],
      ["Phone", record.contactNumber || "Not provided"],
      ["Service", serviceType],
      ["Preferred Date", record.preferredDate || "TBD"],
      ["Preferred Time", record.preferredTime || "Flexible"],
      ["Location", record.location || "Studio (Talwara Khurd)"],
      ["Status", record.status || "Pending"],
      ["Notes", record.notes || "None"]
    ];

    var adminMsg = buildBrandedEmail_({
      eyebrow: isWedding ? "NEW WEDDING BOOKING ALERT" : "NEW SHOOT BOOKING ALERT",
      heading: isWedding ? "New Wedding Booking Received" : "New Studio Booking Request",
      badge: String(record.status || "PENDING").toUpperCase(),
      intro: (record.clientName || "A client") + " submitted a new booking request for " + serviceType + ".",
      rows: rows,
      ctaLabel: "Open Admin Bookings",
      ctaUrl: STUDIO_CONFIG.DASHBOARD_URL
    });
    messages.push({
      to: admin,
      subject: (isWedding ? "[New Wedding Booking] " : "[New Booking] ") + (record.clientName || "Client") + " — " + serviceType,
      text: adminMsg.text,
      html: adminMsg.html
    });

    if (userEmail && userEmail !== admin) {
      var custMsg = buildBrandedEmail_({
        eyebrow: isWedding ? "WEDDING BOOKING RECEIVED" : "SHOOT BOOKING RECEIVED",
        heading: isWedding ? "Wedding Booking Request Confirmed" : "Booking Request Received",
        badge: "PENDING ADMIN CONFIRMATION",
        intro: "Thank you, " + (record.clientName || "Valued Client") + "! We have received your booking request at STAR ARTIST STUDIO.",
        rows: rows,
        ctaLabel: "View My Portal",
        ctaUrl: STUDIO_CONFIG.PORTAL_URL
      });
      messages.push({
        to: userEmail,
        subject: (isWedding ? "Wedding Booking Request Received — " : "Booking Request Received — ") + STUDIO_CONFIG.STUDIO_NAME,
        text: custMsg.text,
        html: custMsg.html
      });
    }
    return messages;
  }

  // 4. Admin Confirmed / Updated Wedding or Shoot Booking -> Customer Confirmation Email
  if (eventType === "booking_status_changed") {
    var bkStatus = String(record.status || "Pending");
    var bkService = String(record.serviceType || "Studio Shoot");
    var isWedBk = /wedding|bridal|pre-wedding/i.test(bkService) || String(record.categoryId || "") === "wedding";
    var bkRows = [
      ["Booking ID", docId],
      ["Client Name", record.clientName || "Client"],
      ["Service", bkService],
      ["Shoot Date", record.preferredDate || "TBD"],
      ["Session Time", record.preferredTime || "Flexible"],
      ["Location", record.location || "Studio (Talwara Khurd)"],
      ["Updated Status", bkStatus]
    ];
    if (userEmail) {
      var statusHeading = isWedBk
        ? ("Wedding Booking " + bkStatus)
        : ("Shoot Booking " + bkStatus);
      var custUpdate = buildBrandedEmail_({
        eyebrow: isWedBk ? "WEDDING BOOKING CONFIRMATION" : "BOOKING STATUS UPDATE",
        heading: statusHeading,
        badge: bkStatus.toUpperCase(),
        intro: "Your booking status at STAR ARTIST STUDIO has been updated to: " + bkStatus + ".",
        rows: bkRows,
        ctaLabel: "Open My Booking Portal",
        ctaUrl: STUDIO_CONFIG.PORTAL_URL
      });
      messages.push({
        to: userEmail,
        subject: statusHeading + " — " + bkService + " (" + STUDIO_CONFIG.STUDIO_NAME + ")",
        text: custUpdate.text,
        html: custUpdate.html
      });
    }
    return messages;
  }

  // 1. New 18+ Model Application -> Admin Alert (+ Applicant Receipt)
  if (eventType === "new_model_application") {
    var modelRows = [
      ["Application ID", docId],
      ["Full Name", record.fullName || "Applicant"],
      ["Age", String(record.age || "18+") + " yrs"],
      ["Gender", record.gender || "Not specified"],
      ["City", record.city || "Not specified"],
      ["Phone", record.phoneNumber || "Not provided"],
      ["Skills", record.skills || "Not specified"],
      ["Status", record.status || "pending"]
    ];
    var mAdmin = buildBrandedEmail_({
      eyebrow: "NEW 18+ MODEL REGISTRATION",
      heading: "New Model Application Received",
      badge: "REVIEW REQUIRED",
      intro: (record.fullName || "An applicant") + " applied to join the STAR ARTIST STUDIO 18+ Model Roster.",
      rows: modelRows,
      ctaLabel: "Review Model Application",
      ctaUrl: STUDIO_CONFIG.DASHBOARD_URL
    });
    messages.push({
      to: admin,
      subject: "[New 18+ Model Registration] " + (record.fullName || "Applicant") + " — " + (record.city || "India"),
      text: mAdmin.text,
      html: mAdmin.html
    });
    return messages;
  }

  // 3. Model Approval / Rejection Email -> Model Applicant
  if (eventType === "model_status_changed") {
    var mStatus = String(record.status || "pending").toLowerCase();
    if (mStatus !== "approved" && mStatus !== "rejected") return messages;
    var isApproved = mStatus === "approved";
    var mRows = [
      ["Application ID", docId],
      ["Model Name", record.fullName || "Artist"],
      ["City", record.city || "India"],
      ["Roster Status", isApproved ? "APPROVED (Official 18+ Roster)" : "NOT APPROVED / REJECTED"],
      ["Studio Notes", record.adminNotes || (isApproved ? "Welcome to STAR ARTIST STUDIO!" : "Please review portfolio details and re-apply.")]
    ];
    if (userEmail) {
      var mUser = buildBrandedEmail_({
        eyebrow: "18+ MODEL ROSTER DECISION",
        heading: isApproved ? "Congratulations! Your Model Profile is Approved" : "Update on Your Model Registration",
        badge: isApproved ? "APPROVED" : "REJECTED",
        intro: isApproved
          ? "Dear " + (record.fullName || "Artist") + ", your 18+ model profile has been approved and added to the STAR ARTIST STUDIO verified roster."
          : "Dear " + (record.fullName || "Artist") + ", thank you for applying to STAR ARTIST STUDIO. Unfortunately, your application was not approved at this time.",
        rows: mRows,
        ctaLabel: "Open Studio Portal",
        ctaUrl: STUDIO_CONFIG.PORTAL_URL
      });
      messages.push({
        to: userEmail,
        subject: (isApproved ? "Model Profile Approved — " : "Model Application Update — ") + STUDIO_CONFIG.STUDIO_NAME,
        text: mUser.text,
        html: mUser.html
      });
    }
    return messages;
  }

  // 1 & 2. Content Creator Registration -> Admin Alert + Creator Confirmation Email
  if (eventType === "creator_registered") {
    var linksStr = Array.isArray(record.portfolioLinks) ? record.portfolioLinks.join(", ") : String(record.portfolioLinks || "Not provided");
    var cRows = [
      ["Creator ID", docId],
      ["Full Name", record.fullName || "Creator"],
      ["Creator / Company", record.creatorName || "Independent Creator"],
      ["City / State", [record.city, record.state].filter(Boolean).join(", ") || "India"],
      ["Email", record.email || userEmail || "Not provided"],
      ["Mobile", record.mobileNumber || "Not provided"],
      ["Content Category", record.contentCategory || "Not specified"],
      ["Experience", record.experience || "Not specified"],
      ["Portfolio Links", linksStr]
    ];

    var cAdmin = buildBrandedEmail_({
      eyebrow: "NEW CONTENT CREATOR REGISTRATION",
      heading: "New Content Creator Joined",
      badge: "CREATOR REGISTERED",
      intro: (record.fullName || "A content creator") + " (" + (record.creatorName || "Studio Creator") + ") registered on STAR ARTIST STUDIO.",
      rows: cRows,
      ctaLabel: "Open Admin Creators",
      ctaUrl: STUDIO_CONFIG.DASHBOARD_URL
    });
    messages.push({
      to: admin,
      subject: "[New Content Creator] " + (record.creatorName || record.fullName || "Creator") + " — " + (record.contentCategory || "Creator"),
      text: cAdmin.text,
      html: cAdmin.html
    });

    if (userEmail && userEmail !== admin) {
      var cUser = buildBrandedEmail_({
        eyebrow: "CONTENT CREATOR REGISTRATION CONFIRMED",
        heading: "Welcome to STAR ARTIST STUDIO Creators Hub",
        badge: "ACTIVE CREATOR PROFILE",
        intro: "Hello " + (record.fullName || "Creator") + ", your Content Creator profile is now registered! You can browse verified 18+ models and send casting, audition, or shoot booking requests.",
        rows: cRows,
        ctaLabel: "Open Creator Dashboard",
        ctaUrl: STUDIO_CONFIG.CREATORS_URL
      });
      messages.push({
        to: userEmail,
        subject: "Content Creator Registration Confirmed — " + STUDIO_CONFIG.STUDIO_NAME,
        text: cUser.text,
        html: cUser.html
      });
    }
    return messages;
  }

  // 1. New Creator / Company Model Shoot Booking -> Admin Alert + Creator Receipt
  if (eventType === "creator_booking_created") {
    var isCreatorReq = String(record.organizationType || "").toLowerCase().indexOf("creator") !== -1;
    var reqModels = Array.isArray(record.requestedModelNames) && record.requestedModelNames.length
      ? record.requestedModelNames.join(", ")
      : "Any Suitable Verified Models";
    var cbRows = [
      ["Request ID", docId],
      ["Creator / Company", (record.companyName || "Creator") + " (" + (record.organizationType || "Verified Content Creator") + ")"],
      ["Contact Person", record.contactPerson || "Representative"],
      ["Mobile", record.mobileNumber || "Not provided"],
      ["Email", record.email || userEmail || "Not provided"],
      ["Event / Shoot Type", record.eventType || "Shoot"],
      ["Models Required", String(record.modelsCount || 1) + " × " + (record.modelRequirement || "Models")],
      ["Requested Models", reqModels],
      ["Shoot Date", record.eventDate || "TBD"],
      ["Location", record.eventLocation || "TBD"],
      ["Budget", record.budget || "TBD"],
      ["Status", record.status || "Pending"]
    ];

    var cbAdmin = buildBrandedEmail_({
      eyebrow: isCreatorReq ? "NEW CREATOR MODEL BOOKING" : "NEW COMPANY BOOKING REQUEST",
      heading: isCreatorReq ? "New Content Creator Booking Request" : "New Company Model Requirement",
      badge: "PENDING APPROVAL",
      intro: (record.companyName || "A creator") + " submitted a model/shoot booking request for " + (record.eventType || "a shoot") + ".",
      rows: cbRows,
      ctaLabel: "Review in Admin Dashboard",
      ctaUrl: STUDIO_CONFIG.DASHBOARD_URL
    });
    messages.push({
      to: admin,
      subject: (isCreatorReq ? "[Creator Booking] " : "[Company Booking] ") + (record.companyName || "Creator") + " — " + (record.eventType || "Shoot"),
      text: cbAdmin.text,
      html: cbAdmin.html
    });

    if (userEmail && userEmail !== admin) {
      var cbUser = buildBrandedEmail_({
        eyebrow: "BOOKING REQUEST RECEIVED",
        heading: "Your Model / Shoot Booking Request is Submitted",
        badge: "PENDING",
        intro: "Thank you, " + (record.contactPerson || record.companyName || "Creator") + "! Studio Admin will review your request and notify you once Approved or Rejected.",
        rows: cbRows,
        ctaLabel: "Track My Requests",
        ctaUrl: STUDIO_CONFIG.CREATORS_URL
      });
      messages.push({
        to: userEmail,
        subject: "Booking Request Received — " + STUDIO_CONFIG.STUDIO_NAME,
        text: cbUser.text,
        html: cbUser.html
      });
    }
    return messages;
  }

  // 7. Creator / Company Booking Approval / Rejection -> Creator Email
  if (eventType === "creator_booking_status_changed") {
    var cbSt = String(record.status || "Pending");
    var cbLower = cbSt.toLowerCase();
    if (cbLower !== "approved" && cbLower !== "confirmed" && cbLower !== "rejected") return messages;
    var cbOk = cbLower === "approved" || cbLower === "confirmed";
    var cbDecRows = [
      ["Request ID", docId],
      ["Creator / Company", record.companyName || "Creator"],
      ["Event / Shoot Type", record.eventType || "Shoot"],
      ["Shoot Date", record.eventDate || "TBD"],
      ["Location", record.eventLocation || "TBD"],
      ["Decision", cbSt.toUpperCase()],
      ["Admin Notes", record.adminNotes || (cbOk ? "Our team will coordinate shoot logistics shortly." : "Please contact Studio Admin for alternate availability.")]
    ];
    if (userEmail) {
      var cbDecMsg = buildBrandedEmail_({
        eyebrow: "CREATOR BOOKING DECISION",
        heading: cbOk ? "Your Model Shoot Booking is Approved!" : "Update on Your Model Shoot Booking",
        badge: cbSt.toUpperCase(),
        intro: cbOk
          ? "Great news! STAR ARTIST STUDIO Admin has approved your booking request for " + (record.eventType || "your shoot") + "."
          : "Your booking request for " + (record.eventType || "your shoot") + " was not approved at this time.",
        rows: cbDecRows,
        ctaLabel: "Open Creator Dashboard",
        ctaUrl: STUDIO_CONFIG.CREATORS_URL
      });
      messages.push({
        to: userEmail,
        subject: (cbOk ? "Creator Booking Approved — " : "Creator Booking Rejected — ") + STUDIO_CONFIG.STUDIO_NAME,
        text: cbDecMsg.text,
        html: cbDecMsg.html
      });
    }
    return messages;
  }

  // 5A. Professional Hiring Request -> Admin + Customer
  if (eventType === "professional_hiring_created") {
    var hRows = [
      ["Hiring Request ID", docId],
      ["Customer Name", record.customerName || "Client"],
      ["Contact", record.contactNumber || "Not provided"],
      ["Event Type", record.eventType || "Event"],
      ["Required Service", record.requiredService || "Photography"],
      ["Date & Time", (record.eventDate || "TBD") + " • " + (record.eventTime || "TBD")],
      ["Location", record.eventLocation || "TBD"],
      ["Duration", record.workingDuration || "TBD"],
      ["Budget Range", record.budgetRange || "TBD"],
      ["Status", record.status || "Pending"]
    ];
    var hAdmin = buildBrandedEmail_({
      eyebrow: "PRO NETWORK HIRING REQUEST",
      heading: "New Photographer / Crew Hiring Request",
      badge: "NEW HIRING REQUEST",
      intro: (record.customerName || "A client") + " requested a verified " + (record.requiredService || "professional") + " for " + (record.eventType || "an event") + ".",
      rows: hRows,
      ctaLabel: "Manage Pro Hiring",
      ctaUrl: STUDIO_CONFIG.DASHBOARD_URL
    });
    messages.push({
      to: admin,
      subject: "[Pro Hiring Request] " + (record.customerName || "Client") + " — " + (record.requiredService || "Crew"),
      text: hAdmin.text,
      html: hAdmin.html
    });
    if (userEmail && userEmail !== admin) {
      var hUser = buildBrandedEmail_({
        eyebrow: "HIRING REQUEST SUBMITTED",
        heading: "Your Photographer / Crew Request is Received",
        badge: "PENDING",
        intro: "Thank you, " + (record.customerName || "Client") + "! Our Studio Admin is matching verified professionals for your event.",
        rows: hRows,
        ctaLabel: "Open Studio Portal",
        ctaUrl: STUDIO_CONFIG.PORTAL_URL
      });
      messages.push({
        to: userEmail,
        subject: "Professional Hiring Request Received — " + STUDIO_CONFIG.STUDIO_NAME,
        text: hUser.text,
        html: hUser.html
      });
    }
    return messages;
  }

  // 5B. Outsourcing Request -> Admin + Requester
  if (eventType === "outsourcing_request_created") {
    var outRequester = record.studioOrName || record.requesterName || record.studioName || "Partner";
    var outContact = record.contactInfo || record.contactNumber || "Not provided";
    var outWorkType = record.workType || record.requiredRole || "Production Outsourcing";
    var outDeadline = record.workDeadline || record.eventDate || "TBD";
    var outCity = record.city || record.location || record.eventLocation || "TBD";
    var outBudget = record.budget || record.budgetRange || "TBD";
    var outBrief = record.projectDescription || record.additionalMessage || "Not provided";
    var oRows = [
      ["Outsourcing ID", docId],
      ["Studio / Requester", outRequester],
      ["Contact Info", outContact],
      ["Work Type", outWorkType],
      ["Work Deadline", outDeadline],
      ["City / Location", outCity],
      ["Budget", outBudget],
      ["Project Brief", outBrief],
      ["Status", record.status || "Pending Admin Review"]
    ];
    var oAdmin = buildBrandedEmail_({
      eyebrow: "PRO NETWORK OUTSOURCING REQUEST",
      heading: "New Studio Outsourcing Request",
      badge: "OUTSOURCING",
      intro: outRequester + " submitted a new " + outWorkType + " outsourcing request in the Pro Network.",
      rows: oRows,
      ctaLabel: "Manage Outsourcing",
      ctaUrl: STUDIO_CONFIG.DASHBOARD_URL
    });
    messages.push({
      to: admin,
      subject: "[Outsourcing Request] " + outRequester + " — " + outWorkType,
      text: oAdmin.text,
      html: oAdmin.html
    });
    if (userEmail && userEmail !== admin) {
      var oUser = buildBrandedEmail_({
        eyebrow: "OUTSOURCING REQUEST RECEIVED",
        heading: "Your Outsourcing Request is Logged",
        badge: "PENDING",
        intro: "Thank you, " + outRequester + "! Studio Admin has received your outsourcing request and will review crew availability.",
        rows: oRows,
        ctaLabel: "Open Studio Portal",
        ctaUrl: STUDIO_CONFIG.PORTAL_URL
      });
      messages.push({
        to: userEmail,
        subject: "Outsourcing Request Received — " + STUDIO_CONFIG.STUDIO_NAME,
        text: oUser.text,
        html: oUser.html
      });
    }
    return messages;
  }

  // 6A. Payment Submitted (UTR) -> Admin + Customer
  if (eventType === "payment_submitted") {
    var payStatusCheck = String(record.paymentStatus || "").trim().toLowerCase();
    var payUtrCheck = String(record.utrNumber || record.utrKey || "").trim();
    if (payStatusCheck.indexOf("submitted") === -1 || payUtrCheck.length < 6) {
      return messages;
    }
    var payAmt = record.requiredAdvance || record.advanceAmount || record.totalPrice || record.totalAmount || 0;
    var pRows = [
      ["Payment ID", docId],
      ["Customer Name", record.customerName || "Client"],
      ["Service", record.serviceType || record.paymentCategory || "Studio Booking"],
      ["Amount (INR)", "₹" + String(payAmt)],
      ["UPI UTR / Reference", payUtrCheck],
      ["Payment Status", record.paymentStatus || "Submitted for Verification"]
    ];
    var pAdmin = buildBrandedEmail_({
      eyebrow: "UPI PAYMENT SUBMITTED",
      heading: "New UPI UTR Submitted for Verification",
      badge: "VERIFY UTR",
      intro: (record.customerName || "A customer") + " submitted UPI transaction UTR " + (record.utrNumber || "") + " for verification.",
      rows: pRows,
      ctaLabel: "Verify Payment in Admin",
      ctaUrl: STUDIO_CONFIG.DASHBOARD_URL
    });
    messages.push({
      to: admin,
      subject: "[UPI Payment Submitted] " + (record.customerName || "Client") + " — UTR " + (record.utrNumber || docId),
      text: pAdmin.text,
      html: pAdmin.html
    });
    if (userEmail && userEmail !== admin) {
      var pUser = buildBrandedEmail_({
        eyebrow: "PAYMENT SUBMITTED",
        heading: "Your UPI Payment Reference is Under Verification",
        badge: "UNDER VERIFICATION",
        intro: "We received your UPI UTR submission. Studio Admin will verify it and send your confirmation email shortly.",
        rows: pRows,
        ctaLabel: "Check Payment Status",
        ctaUrl: STUDIO_CONFIG.PORTAL_URL
      });
      messages.push({
        to: userEmail,
        subject: "Payment Submitted for Verification — " + STUDIO_CONFIG.STUDIO_NAME,
        text: pUser.text,
        html: pUser.html
      });
    }
    return messages;
  }

  // 6B. Payment Approved / Rejected -> Customer (+ Admin confirmation)
  if (eventType === "payment_status_changed") {
    var paySt = String(record.paymentStatus || record.status || "");
    var payLower = paySt.toLowerCase();
    var isPayApproved = payLower.indexOf("verified") !== -1 || payLower.indexOf("approved") !== -1 || payLower.indexOf("paid") !== -1;
    var isPayRejected = payLower.indexOf("reject") !== -1 || payLower.indexOf("failed") !== -1;
    if (!isPayApproved && !isPayRejected) return messages;

    var resolvedAmt = record.verifiedAmount || record.paidAmount || record.requiredAdvance || record.advanceAmount || record.totalPrice || record.totalAmount || 0;
    var pdRows = [
      ["Payment ID", docId],
      ["Customer Name", record.customerName || "Client"],
      ["Service", record.serviceType || record.paymentCategory || "Studio Booking"],
      ["Amount (INR)", "₹" + String(resolvedAmt)],
      ["UPI UTR", record.utrNumber || record.utrKey || "N/A"],
      ["Verification Result", isPayApproved ? "APPROVED / VERIFIED" : "REJECTED"],
      ["Admin Remarks", record.adminRemarks || record.rejectionReason || (isPayApproved ? "Payment verified successfully." : "Please verify UTR details or contact Studio Admin.")]
    ];
    if (userEmail) {
      var pdUser = buildBrandedEmail_({
        eyebrow: "UPI PAYMENT STATUS UPDATE",
        heading: isPayApproved ? "Payment Approved & Verified!" : "Payment Verification Rejected",
        badge: isPayApproved ? "PAYMENT APPROVED" : "PAYMENT REJECTED",
        intro: isPayApproved
          ? "Your UPI payment to STAR ARTIST STUDIO has been verified and approved by Studio Admin."
          : "Your UPI payment submission could not be verified. Please review the Admin remarks below.",
        rows: pdRows,
        ctaLabel: "View My Portal",
        ctaUrl: STUDIO_CONFIG.PORTAL_URL
      });
      messages.push({
        to: userEmail,
        subject: (isPayApproved ? "Payment Approved — " : "Payment Rejected — ") + STUDIO_CONFIG.STUDIO_NAME,
        text: pdUser.text,
        html: pdUser.html
      });
    }
    return messages;
  }

  return messages;
}

function buildBrandedEmail_(opts) {
  var rowsHtml = (opts.rows || []).map(function (pair, idx) {
    var bg = idx % 2 === 1 ? "background:#171511;" : "";
    return (
      '<tr style="' + bg + '">' +
      '<td style="padding:10px 14px;border-bottom:1px solid #2b2414;color:#c9c2b5;font-size:12px;font-weight:700;width:36%;">' +
      escapeHtml_(pair[0]) +
      "</td>" +
      '<td style="padding:10px 14px;border-bottom:1px solid #2b2414;color:#f8f8f8;font-size:13.5px;word-break:break-word;">' +
      escapeHtml_(pair[1]) +
      "</td>" +
      "</tr>"
    );
  }).join("");

  var html =
    '<!DOCTYPE html><html><body style="margin:0;padding:20px;background:#0c0c0c;font-family:Arial,Helvetica,sans-serif;color:#f8f8f8;">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#151412;border:1px solid #d4af37;border-radius:16px;overflow:hidden;">' +
    '<tr><td style="padding:22px 24px;background:linear-gradient(135deg,#1b170d,#0e0d0b);border-bottom:1px solid #2f2612;">' +
    '<div style="font-size:11px;font-weight:800;letter-spacing:0.14em;color:#d4af37;text-transform:uppercase;">' + escapeHtml_(STUDIO_CONFIG.STUDIO_NAME) + " • " + escapeHtml_(opts.eyebrow) + "</div>" +
    '<h2 style="margin:8px 0 6px;color:#f3d87c;font-size:20px;">' + escapeHtml_(opts.heading) + "</h2>" +
    '<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#2a2210;border:1px solid #d4af37;color:#f3d87c;font-size:11px;font-weight:700;">' + escapeHtml_(opts.badge) + "</span>" +
    "</td></tr>" +
    '<tr><td style="padding:20px 24px;">' +
    '<p style="margin:0 0 16px;color:#e7e3da;font-size:14px;line-height:1.55;">' + escapeHtml_(opts.intro) + "</p>" +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#100f0d;border:1px solid #2b2414;border-radius:10px;overflow:hidden;">' +
    rowsHtml +
    "</table>" +
    '<div style="margin-top:20px;text-align:center;">' +
    '<a href="' + escapeHtml_(opts.ctaUrl || STUDIO_CONFIG.DASHBOARD_URL) + '" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#d4af37;color:#12100a;font-size:13px;font-weight:800;text-decoration:none;">' +
    escapeHtml_(opts.ctaLabel || "Open STAR ARTIST STUDIO") +
    "</a></div>" +
    "</td></tr>" +
    '<tr><td style="padding:14px 24px;background:#0e0d0b;border-top:1px solid #262014;color:#9d9585;font-size:11px;text-align:center;">' +
    escapeHtml_(STUDIO_CONFIG.STUDIO_NAME + " • " + STUDIO_CONFIG.STUDIO_LOCATION) + "<br/>" +
    "Call: " + escapeHtml_(STUDIO_CONFIG.STUDIO_PHONE) + " • WhatsApp: " + escapeHtml_(STUDIO_CONFIG.STUDIO_WHATSAPP) +
    "</td></tr></table></body></html>";

  var textLines = [
    STUDIO_CONFIG.STUDIO_NAME + " — " + opts.heading,
    "",
    opts.intro,
    ""
  ].concat((opts.rows || []).map(function (pair) { return pair[0] + ": " + pair[1]; })).concat([
    "",
    "Open: " + (opts.ctaUrl || STUDIO_CONFIG.DASHBOARD_URL),
    STUDIO_CONFIG.STUDIO_LOCATION + " | Call: " + STUDIO_CONFIG.STUDIO_PHONE
  ]);

  return { html: html, text: textLines.join("\n") };
}

function escapeHtml_(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeLine_(str, maxLen) {
  return String(str || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, maxLen || 160);
}

function isValidEmail_(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function formatIstNow_() {
  try {
    return Utilities.formatDate(new Date(), "Asia/Kolkata", "dd MMM yyyy, hh:mm a") + " IST";
  } catch (e) {
    return new Date().toISOString();
  }
}

function safeRemainingQuota_() {
  try {
    return MailApp.getRemainingDailyQuota();
  } catch (e) {
    return 0;
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
