/**
 * STAR ARTIST STUDIO — Automated Firebase Storage Security Rules Test Suite
 *
 * Verifies against the real Firebase Storage Rules Emulator that `storage.rules`:
 *  1. Blocks all unauthenticated & anonymous read, list, upload, and delete attempts.
 *  2. Allows authenticated members to upload valid raster images (<= 15 MB) strictly
 *     into their own `gallery_uploads/{uid}/{fileName}` path.
 *  3. Blocks cross-user read, list, upload, overwrite, and delete of another user's files.
 *  4. Blocks dangerous content types (SVG/HTML/JS), empty files, and > 15 MB payloads.
 *  5. Blocks regular users from overwriting existing uploaded files (`update`).
 *  6. Blocks spoofed/unverified Admin emails while preserving verified Admin
 *     (`chanderstudio0@gmail.com` with `email_verified: true`) moderation permissions.
 *  7. Denies every unknown/non-gallery path in the bucket by default.
 *
 * Run locally with the Storage Emulator:
 *   firebase emulators:exec --only storage --project demo-star-artist "node --test storage_security_tests.js"
 */

"use strict";

const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");

const PROJECT_ID = process.env.GCP_PROJECT || "demo-star-artist";
const USER_A_UID = "member_a_uid_001";
const USER_B_UID = "member_b_uid_002";
const ADMIN_UID = "authorized_admin_uid";
const SPOOF_ADMIN_UID = "spoof_unverified_admin_uid";
const ANON_UID = "anonymous_guest_uid";
const AUTHORIZED_ADMIN_EMAIL = "chanderstudio0@gmail.com";

const [storageHost, storagePortStr] = (
  process.env.FIREBASE_STORAGE_EMULATOR_HOST || "127.0.0.1:9199"
).split(":");
const storagePort = Number(storagePortStr || 9199);

let testEnv;

const SAMPLE_JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const SAMPLE_PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const SAMPLE_SVG_BYTES = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
const SAMPLE_HTML_BYTES = new TextEncoder().encode("<html><body>bad</body></html>");

function memberCtx(uid, email = `${uid}@example.com`) {
  return testEnv.authenticatedContext(uid, {
    email,
    email_verified: true,
    firebase: { sign_in_provider: "password" },
  });
}

function adminCtx() {
  return testEnv.authenticatedContext(ADMIN_UID, {
    email: AUTHORIZED_ADMIN_EMAIL,
    email_verified: true,
    firebase: { sign_in_provider: "google.com" },
  });
}

function unverifiedAdminCtx() {
  return testEnv.authenticatedContext(SPOOF_ADMIN_UID, {
    email: AUTHORIZED_ADMIN_EMAIL,
    email_verified: false,
    firebase: { sign_in_provider: "password" },
  });
}

function anonCtx() {
  return testEnv.authenticatedContext(ANON_UID, {
    firebase: { sign_in_provider: "anonymous" },
  });
}

before(async () => {
  const rules = fs.readFileSync(path.join(__dirname, "storage.rules"), "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    storage: {
      host: storageHost,
      port: storagePort,
      rules,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearStorage();
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

test("1. Unauthenticated and anonymous users are denied all read, list, upload, and delete operations", async () => {
  const objectPath = `gallery_uploads/${USER_A_UID}/1700000001-portrait.jpg`;
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.storage().ref(objectPath).put(SAMPLE_JPEG_BYTES, { contentType: "image/jpeg" });
  });

  const guestStorage = testEnv.unauthenticatedContext().storage();
  await assertFails(guestStorage.ref(objectPath).getDownloadURL());
  await assertFails(guestStorage.ref(`gallery_uploads/${USER_A_UID}`).listAll());
  await assertFails(
    guestStorage.ref(`gallery_uploads/${USER_A_UID}/1700000002-guest.jpg`).put(SAMPLE_JPEG_BYTES, {
      contentType: "image/jpeg",
    })
  );
  await assertFails(guestStorage.ref(objectPath).delete());

  const anonStorage = anonCtx().storage();
  await assertFails(anonStorage.ref(objectPath).getDownloadURL());
  await assertFails(
    anonStorage.ref(`gallery_uploads/${ANON_UID}/1700000003-anon.jpg`).put(SAMPLE_JPEG_BYTES, {
      contentType: "image/jpeg",
    })
  );
  await assertFails(anonStorage.ref(objectPath).delete());
});

test("2. Authenticated owner can upload valid image, read/list own folder, and delete own file", async () => {
  const userAStorage = memberCtx(USER_A_UID).storage();
  const ownPath = `gallery_uploads/${USER_A_UID}/1700000100-bridal-shoot.png`;

  await assertSucceeds(
    userAStorage.ref(ownPath).put(SAMPLE_PNG_BYTES, { contentType: "image/png" })
  );
  await assertSucceeds(userAStorage.ref(ownPath).getDownloadURL());
  await assertSucceeds(userAStorage.ref(`gallery_uploads/${USER_A_UID}`).listAll());
  await assertSucceeds(userAStorage.ref(ownPath).delete());
});

test("3. Cross-user isolation blocks User B from reading, listing, uploading, or deleting User A files", async () => {
  const userAPath = `gallery_uploads/${USER_A_UID}/1700000200-private-raw.jpg`;
  await assertSucceeds(
    memberCtx(USER_A_UID).storage().ref(userAPath).put(SAMPLE_JPEG_BYTES, { contentType: "image/jpeg" })
  );

  const userBStorage = memberCtx(USER_B_UID).storage();
  await assertFails(userBStorage.ref(userAPath).getDownloadURL());
  await assertFails(userBStorage.ref(`gallery_uploads/${USER_A_UID}`).listAll());
  await assertFails(
    userBStorage.ref(`gallery_uploads/${USER_A_UID}/1700000201-spoof.jpg`).put(SAMPLE_JPEG_BYTES, {
      contentType: "image/jpeg",
    })
  );
  await assertFails(userBStorage.ref(userAPath).delete());
});

test("4. Blocks unsafe MIME types (SVG, HTML), empty uploads, oversized files (>15MB), and non-admin overwrites", async () => {
  const userAStorage = memberCtx(USER_A_UID).storage();

  // Block SVG XSS & HTML
  await assertFails(
    userAStorage.ref(`gallery_uploads/${USER_A_UID}/1700000300-xss.svg`).put(SAMPLE_SVG_BYTES, {
      contentType: "image/svg+xml",
    })
  );
  await assertFails(
    userAStorage.ref(`gallery_uploads/${USER_A_UID}/1700000301-page.html`).put(SAMPLE_HTML_BYTES, {
      contentType: "text/html",
    })
  );

  // Block empty file
  await assertFails(
    userAStorage.ref(`gallery_uploads/${USER_A_UID}/1700000302-empty.jpg`).put(new Uint8Array(0), {
      contentType: "image/jpeg",
    })
  );

  // Block > 15 MB file
  const overLimit = new Uint8Array(15 * 1024 * 1024 + 16);
  await assertFails(
    userAStorage.ref(`gallery_uploads/${USER_A_UID}/1700000303-huge.jpg`).put(overLimit, {
      contentType: "image/jpeg",
    })
  );

  // Block non-admin overwrite (update) of an already uploaded file
  const existingPath = `gallery_uploads/${USER_A_UID}/1700000304-locked.jpg`;
  await assertSucceeds(
    userAStorage.ref(existingPath).put(SAMPLE_JPEG_BYTES, { contentType: "image/jpeg" })
  );
  await assertFails(
    userAStorage.ref(existingPath).put(SAMPLE_PNG_BYTES, { contentType: "image/png" })
  );
});

test("5. Verified Admin can moderate any gallery_uploads file; unverified Admin email is denied", async () => {
  const userAPath = `gallery_uploads/${USER_A_UID}/1700000400-editorial.jpg`;
  await assertSucceeds(
    memberCtx(USER_A_UID).storage().ref(userAPath).put(SAMPLE_JPEG_BYTES, { contentType: "image/jpeg" })
  );

  // Unverified spoofed Admin email MUST be blocked
  const spoofStorage = unverifiedAdminCtx().storage();
  await assertFails(spoofStorage.ref(userAPath).getDownloadURL());
  await assertFails(spoofStorage.ref(userAPath).delete());

  // Verified Admin (`chanderstudio0@gmail.com`) can read, list, update, and delete
  const verifiedAdminStorage = adminCtx().storage();
  await assertSucceeds(verifiedAdminStorage.ref(userAPath).getDownloadURL());
  await assertSucceeds(verifiedAdminStorage.ref(`gallery_uploads/${USER_A_UID}`).listAll());
  await assertSucceeds(
    verifiedAdminStorage.ref(userAPath).put(SAMPLE_PNG_BYTES, { contentType: "image/png" })
  );
  await assertSucceeds(verifiedAdminStorage.ref(userAPath).delete());
});

test("6. Default deny-all rule blocks every unknown path outside gallery_uploads/{uid}/{fileName}", async () => {
  const userAStorage = memberCtx(USER_A_UID).storage();
  const verifiedAdminStorage = adminCtx().storage();

  await assertFails(
    userAStorage.ref("public_dump/leak.jpg").put(SAMPLE_JPEG_BYTES, { contentType: "image/jpeg" })
  );
  await assertFails(
    userAStorage.ref(`gallery_uploads/${USER_A_UID}/nested/sub/file.jpg`).put(SAMPLE_JPEG_BYTES, {
      contentType: "image/jpeg",
    })
  );
  await assertFails(
    verifiedAdminStorage.ref("arbitrary_bucket_root/secret.png").put(SAMPLE_PNG_BYTES, {
      contentType: "image/png",
    })
  );
});
