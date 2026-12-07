export const NEWSLETTER_STORAGE_KEY = "star_artist_workshop_newsletter_v1";

export const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export function normalizeSubscriberEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

export function evaluateNewsletterEmailInput(email, lang = "en", { allowEmpty = true } = {}) {
  const raw = String(email ?? "");
  const clean = normalizeSubscriberEmail(raw);
  const isHi = lang === "hi";

  if (!clean) {
    if (allowEmpty) {
      return {
        state: "idle",
        isValid: false,
        normalizedEmail: "",
        error: ""
      };
    }
    return {
      state: "invalid",
      isValid: false,
      normalizedEmail: "",
      error: isHi
        ? "कृपया वर्कशॉप अपडेट्स के लिए अपना ईमेल पता दर्ज करें।"
        : "Please enter your email address for studio workshop updates."
    };
  }

  if (/\s/.test(clean)) {
    return {
      state: "invalid",
      isValid: false,
      normalizedEmail: clean,
      error: isHi
        ? "ईमेल पते में खाली स्थान (space) नहीं होना चाहिए।"
        : "Email address cannot contain spaces."
    };
  }

  if (!clean.includes("@")) {
    return {
      state: "invalid",
      isValid: false,
      normalizedEmail: clean,
      error: isHi
        ? "कृपया ईमेल पते में '@' चिह्न शामिल करें (उदा. name@example.com)।"
        : "Include an '@' symbol in the email address (e.g., name@example.com)."
    };
  }

  if (clean.length > 128 || clean.includes("..") || !EMAIL_REGEX.test(clean)) {
    return {
      state: "invalid",
      isValid: false,
      normalizedEmail: clean,
      error: isHi
        ? "कृपया मान्य ईमेल प्रारूप दर्ज करें (जैसे: artist@studio.com)।"
        : "Please enter a valid email address (e.g., artist@studio.com)."
    };
  }

  return {
    state: "valid",
    isValid: true,
    normalizedEmail: clean,
    error: ""
  };
}

export function validateSubscriberEmail(email, lang = "en") {
  const evaluation = evaluateNewsletterEmailInput(email, lang, { allowEmpty: false });
  return evaluation.isValid ? null : evaluation.error;
}

function getDefaultStorage() {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch {
    // Storage disabled
  }
  return null;
}

export function loadNewsletterSubscribers(storage = getDefaultStorage()) {
  if (!storage || typeof storage.getItem !== "function") return [];
  try {
    const raw = storage.getItem(NEWSLETTER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNewsletterSubscription({
  email,
  lang = "en",
  source = "footer_newsletter",
  storage = getDefaultStorage()
} = {}) {
  const cleanEmail = normalizeSubscriberEmail(email);
  const error = validateSubscriberEmail(email, lang);
  if (error) {
    return {
      ok: false,
      alreadySubscribed: false,
      error,
      entry: null,
      subscribers: loadNewsletterSubscribers(storage)
    };
  }

  const existingList = loadNewsletterSubscribers(storage);
  const existingEntry = existingList.find(
    (item) => normalizeSubscriberEmail(item?.email) === cleanEmail
  );

  if (existingEntry) {
    return {
      ok: true,
      alreadySubscribed: true,
      error: null,
      entry: existingEntry,
      subscribers: existingList
    };
  }

  const entry = {
    email: cleanEmail,
    interest: "studio_workshops",
    source,
    lang: lang === "hi" ? "hi" : "en",
    subscribedAt: new Date().toISOString()
  };

  const nextSubscribers = [...existingList, entry];
  if (storage && typeof storage.setItem === "function") {
    try {
      storage.setItem(NEWSLETTER_STORAGE_KEY, JSON.stringify(nextSubscribers));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  return {
    ok: true,
    alreadySubscribed: false,
    error: null,
    entry,
    subscribers: nextSubscribers
  };
}

export const NEWSLETTER_SUCCESS_DURATION_MS = 5000;

let activeNewsletterSuccessTimer = null;

export function showTemporaryNewsletterSuccess({
  fieldsEl,
  successEl,
  detailEl = null,
  detailText = "",
  durationMs = NEWSLETTER_SUCCESS_DURATION_MS,
  scheduleTimeout = setTimeout,
  cancelTimeout = clearTimeout,
  onRestore = null
} = {}) {
  if (activeNewsletterSuccessTimer !== null) {
    cancelTimeout(activeNewsletterSuccessTimer);
    activeNewsletterSuccessTimer = null;
  }

  if (detailEl && detailText) {
    detailEl.textContent = detailText;
  }

  fieldsEl?.classList?.add("hidden");
  successEl?.classList?.remove("hidden");

  const restoreNow = () => {
    if (activeNewsletterSuccessTimer !== null) {
      cancelTimeout(activeNewsletterSuccessTimer);
      activeNewsletterSuccessTimer = null;
    }
    successEl?.classList?.add("hidden");
    fieldsEl?.classList?.remove("hidden");
    if (typeof onRestore === "function") {
      onRestore();
    }
  };

  const timerId = scheduleTimeout(() => {
    activeNewsletterSuccessTimer = null;
    successEl?.classList?.add("hidden");
    fieldsEl?.classList?.remove("hidden");
    if (typeof onRestore === "function") {
      onRestore();
    }
  }, durationMs);

  activeNewsletterSuccessTimer = timerId;

  return {
    timerId,
    restoreNow,
    cancel: () => {
      if (activeNewsletterSuccessTimer !== null) {
        cancelTimeout(activeNewsletterSuccessTimer);
        activeNewsletterSuccessTimer = null;
      }
    }
  };
}

/**
 * Computes a deterministic, zero-PII Firestore document ID (`sub_<64-char-sha256-hex>`)
 * from a normalized lowercase email address for atomic duplicate-email prevention.
 */
export async function buildNewsletterSubscriberDocId(email) {
  const cleanEmail = normalizeSubscriberEmail(email);
  if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 128) {
    throw new Error("Invalid email address for newsletter subscriber ID.");
  }
  const subtle = globalThis?.crypto?.subtle;
  if (!subtle || typeof subtle.digest !== "function") {
    throw new Error("Web Crypto SHA-256 is unavailable in this environment.");
  }
  const encoded = new TextEncoder().encode(cleanEmail);
  const hashBuf = await subtle.digest("SHA-256", encoded);
  const hex = Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `sub_${hex}`;
}

export function buildNewsletterCloudPayload({
  subscriberId,
  email,
  userId,
  lang = "en",
  source = "footer_newsletter"
} = {}) {
  const cleanEmail = normalizeSubscriberEmail(email);
  const cleanUid = String(userId || "").trim();
  const cleanSource = String(source || "footer_newsletter").trim().slice(0, 64) || "footer_newsletter";
  const cleanLang = lang === "hi" ? "hi" : "en";
  return {
    subscriberId: String(subscriberId || "").trim(),
    email: cleanEmail,
    userId: cleanUid,
    interest: "studio_workshops",
    source: cleanSource,
    lang: cleanLang,
    status: "active"
  };
}

export function renderAdminNewsletterSubscribersHtml({
  subscribers = [],
  lang = "en",
  escapeHtml = (v) => String(v ?? "")
} = {}) {
  const isHi = lang === "hi";
  const list = Array.isArray(subscribers) ? subscribers : [];
  const activeCount = list.filter((s) => String(s?.status || "active") === "active").length;

  const rowsHtml = list.length
    ? list
        .slice(0, 100)
        .map((sub) => {
          const email = escapeHtml(sub?.email || "");
          const status = escapeHtml(sub?.status || "active");
          const subLang = sub?.lang === "hi" ? "HI" : "EN";
          const rawTs = sub?.subscribedAt;
          let dateStr = "—";
          try {
            const d =
              rawTs && typeof rawTs.toDate === "function"
                ? rawTs.toDate()
                : rawTs
                ? new Date(rawTs)
                : null;
            if (d && !Number.isNaN(d.getTime())) {
              dateStr = d.toISOString().slice(0, 10);
            }
          } catch {
            dateStr = "—";
          }
          return `
            <div class="admin-list-row" style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--border);border-radius:10px;margin-bottom:6px;flex-wrap:wrap;">
              <div>
                <strong style="color:var(--text-primary);">${email}</strong>
                <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(sub?.source || "footer_newsletter")} • ${subLang} • ${escapeHtml(dateStr)}</div>
              </div>
              <span class="badge">${status}</span>
            </div>
          `;
        })
        .join("")
    : `<p style="color:var(--text-muted);margin:8px 0 0;">${
        isHi
          ? "अभी तक कोई क्लाउड न्यूज़लेटर सब्सक्राइबर रिकॉर्ड नहीं है।"
          : "No cloud newsletter subscribers recorded yet."
      }</p>`;

  return `
    <section id="adminNewsletterSubscribersSection" class="card" style="margin-top:16px;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        <div>
          <h4 style="margin:0;color:var(--gold);">
            ${isHi ? "न्यूज़लेटर सब्सक्राइबर्स (Firestore Cloud)" : "Newsletter Subscribers (Firestore Cloud)"}
          </h4>
          <p style="margin:4px 0 0;font-size:12.5px;color:var(--text-muted);">
            ${
              isHi
                ? "केवल सत्यापित Admin के लिए दृश्यमान • डुप्लीकेट ईमेल स्वतः अवरुद्ध"
                : "Visible to verified Admin only • Duplicate emails automatically blocked"
            }
          </p>
        </div>
        <span class="badge">${activeCount} / ${list.length} ${isHi ? "सक्रिय" : "Active"}</span>
      </div>
      <div>${rowsHtml}</div>
    </section>
  `;
}


