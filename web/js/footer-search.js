/**
 * Footer Contact & Support Quick-Search Module
 * Indexes direct STAR ARTIST STUDIO contact methods, support links, and live
 * bilingual content sections from About Us, Privacy Policy, and Terms & Conditions
 * (including Wedding Data Storage Policy and Cancellation & Refund Policy).
 */

import { TRANSLATIONS } from "./i18n.js";
import {
  PRIVACY_POLICY_CONTENT,
  TERMS_GENERAL_CONTENT,
  WEDDING_DATA_STORAGE_POLICY,
  CANCELLATION_REFUND_POLICY
} from "./legal-pages.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function truncateText(text, maxLen = 118) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function buildContextSnippet(text, tokens, maxLen = 124) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= maxLen) return clean;
  const lower = clean.toLowerCase();
  let matchIdx = -1;
  for (const token of tokens) {
    const idx = lower.indexOf(token);
    if (idx !== -1 && (matchIdx === -1 || idx < matchIdx)) {
      matchIdx = idx;
    }
  }
  if (matchIdx === -1 || matchIdx < 40) {
    return truncateText(clean, maxLen);
  }
  const start = Math.max(0, matchIdx - 32);
  const end = Math.min(clean.length, start + maxLen);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < clean.length ? "…" : "";
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

export const FOOTER_SUPPORT_ITEMS = Object.freeze([
  {
    id: "call-studio",
    category: "contact",
    icon: "☎",
    href: "tel:+919812890081",
    external: false,
    route: null,
    sectionId: null,
    featured: true,
    en: {
      title: "Call Studio Desk",
      subtitle: "+91 9812890081 • Open Everyday 10 AM – 8 PM",
      badge: "Phone"
    },
    hi: {
      title: "स्टूडियो कॉल डेस्क",
      subtitle: "+91 9812890081 • प्रतिदिन सुबह 10 – रात 8",
      badge: "फ़ोन"
    },
    keywords: "call phone mobile telephone helpline number studio desk 9812890081 +919812890081 contact support फोन कॉल नंबर संपर्क"
  },
  {
    id: "whatsapp-desk",
    category: "contact",
    icon: "💬",
    href: "https://wa.me/919541024098",
    external: true,
    route: null,
    sectionId: null,
    featured: true,
    en: {
      title: "WhatsApp Support Desk",
      subtitle: "+91 9541024098 • Instant chat for bookings & queries",
      badge: "WhatsApp"
    },
    hi: {
      title: "व्हाट्सएप सहायता डेस्क",
      subtitle: "+91 9541024098 • बुकिंग व सहायता के लिए तुरंत चैट",
      badge: "व्हाट्सएप"
    },
    keywords: "whatsapp chat message support desk booking inquiry 9541024098 +919541024098 व्हाट्सएप चैट संदेश मदद"
  },
  {
    id: "official-email",
    category: "contact",
    icon: "✉",
    href: "mailto:chanderstudio0@gmail.com",
    external: false,
    route: null,
    sectionId: null,
    featured: true,
    en: {
      title: "Official Studio Email",
      subtitle: "chanderstudio0@gmail.com • Support & formal requests",
      badge: "Email"
    },
    hi: {
      title: "आधिकारिक स्टूडियो ईमेल",
      subtitle: "chanderstudio0@gmail.com • सहायता और आधिकारिक संपर्क",
      badge: "ईमेल"
    },
    keywords: "email mail gmail contact support inquiry chanderstudio0 chanderstudio0@gmail.com ईमेल मेल संपर्क"
  },
  {
    id: "studio-maps",
    category: "contact",
    icon: "📍",
    href: "https://www.google.com/maps/search/?api=1&query=Star%20Artist%20Studio%2C%20Talwara%20Khurd%2C%20Tehsil%20Ellenabad%2C%20District%20Sirsa%2C%20Haryana%2C%20India%20-%20125102.",
    external: true,
    route: null,
    sectionId: null,
    featured: true,
    en: {
      title: "Studio Address & Google Maps",
      subtitle: "Talwara Khurd, Tehsil Ellenabad, Sirsa, Haryana - 125102",
      badge: "Location"
    },
    hi: {
      title: "स्टूडियो पता और गूगल मैप्स",
      subtitle: "तलवाड़ा खुर्द, तहसील ऐलनाबाद, सिरसा, हरियाणा - 125102",
      badge: "लोकेशन"
    },
    keywords: "address location map maps directions visit office studio talwara khurd ellenabad sirsa haryana 125102 पता लोकेशन मैप रास्ता"
  },
  {
    id: "about-us",
    category: "support",
    icon: "ⓘ",
    href: "#about",
    external: false,
    route: "about",
    sectionId: null,
    featured: false,
    en: {
      title: "About Us & Studio Timings",
      subtitle: "Studio mission, signature services, hours & direct contact",
      badge: "About Us"
    },
    hi: {
      title: "हमारे बारे में और स्टूडियो समय",
      subtitle: "स्टूडियो का परिचय, प्रमुख सेवाएँ, समय और सीधा संपर्क",
      badge: "हमारे बारे में"
    },
    keywords: "about us info mission services timings hours opening studio contact हमारे बारे में समय सेवाएं"
  },
  {
    id: "privacy-policy",
    category: "support",
    icon: "🛡",
    href: "#privacy",
    external: false,
    route: "privacy",
    sectionId: null,
    featured: false,
    en: {
      title: "Privacy Policy",
      subtitle: "Data safety, model privacy & secure UPI handling",
      badge: "Privacy Policy"
    },
    hi: {
      title: "गोपनीयता नीति",
      subtitle: "डेटा सुरक्षा, मॉडल प्राइवेसी और सुरक्षित UPI जानकारी",
      badge: "गोपनीयता नीति"
    },
    keywords: "privacy policy data safety security protection legal support गोपनीयता नीति सुरक्षा"
  },
  {
    id: "terms-conditions",
    category: "support",
    icon: "📄",
    href: "#terms",
    external: false,
    route: "terms",
    sectionId: null,
    featured: false,
    en: {
      title: "Terms, Wedding Storage & Refund Policy",
      subtitle: "Booking rules, data storage policy & cancellation/refund terms",
      badge: "Terms"
    },
    hi: {
      title: "नियम, वेडिंग स्टोरेज और रिफंड नीति",
      subtitle: "बुकिंग नियम, वेडिंग डेटा स्टोरेज और रद्दीकरण/रिफंड शर्तें",
      badge: "नियम व शर्तें"
    },
    keywords: "terms conditions refund cancellation wedding storage policy legal rules नियम शर्तें रिफंड रद्दीकरण स्टोरेज"
  },
  {
    id: "book-shoot",
    category: "support",
    icon: "◷",
    href: "#booking",
    external: false,
    route: "booking",
    sectionId: null,
    featured: false,
    en: {
      title: "Book a Shoot",
      subtitle: "Schedule wedding, portfolio, cinema or editorial sessions",
      badge: "Booking"
    },
    hi: {
      title: "शूट बुक करें",
      subtitle: "वेडिंग, पोर्टफोलियो, 4K सिनेमा या एडिटोरियल शूट बुक करें",
      badge: "बुकिंग"
    },
    keywords: "book booking shoot schedule appointment wedding photography video बुकिंग शूट अपॉइंटमेंट"
  },
  {
    id: "customer-portal",
    category: "support",
    icon: "🔒",
    href: "#portal",
    external: false,
    route: "portal",
    sectionId: null,
    featured: false,
    en: {
      title: "My Portal & UPI Payment Support",
      subtitle: "Track bookings, invoices, UTR status & official UPI payments",
      badge: "Portal"
    },
    hi: {
      title: "मेरा पोर्टल और UPI भुगतान सहायता",
      subtitle: "बुकिंग स्थिति, इनवॉइस, UTR और आधिकारिक UPI भुगतान देखें",
      badge: "पोर्टल"
    },
    keywords: "portal payment upi utr invoice receipt status pay track bookings पोर्टल भुगतान पेमेंट रसीद"
  },
  {
    id: "service-catalog",
    category: "support",
    icon: "◈",
    href: "#catalog",
    external: false,
    route: "catalog",
    sectionId: null,
    featured: false,
    en: {
      title: "Service Catalog & Packages",
      subtitle: "Explore photography, bridal, modeling & 4K cinema packages",
      badge: "Catalog"
    },
    hi: {
      title: "सेवा कैटलॉग और पैकेज",
      subtitle: "फोटोग्राफी, ब्राइडल, मॉडलिंग और 4K सिनेमा पैकेज देखें",
      badge: "कैटलॉग"
    },
    keywords: "catalog packages prices rates services photography wedding cinema कैटलॉग पैकेज कीमतें सेवाएं"
  }
]);

function buildAboutPageIndexItems() {
  const en = TRANSLATIONS.en || {};
  const hi = TRANSLATIONS.hi || {};
  return [
    {
      id: "page-about-mission",
      category: "page-content",
      sourcePage: "about",
      icon: "ⓘ",
      href: "#about",
      external: false,
      route: "about",
      sectionId: "aboutMissionCard",
      featured: false,
      en: {
        title: en.aboutMissionTitle || "Our Mission",
        subtitle: truncateText(en.aboutMissionBody || ""),
        body: [
          en.aboutHeading,
          en.aboutSubheading,
          en.aboutMissionBadge,
          en.aboutMissionTitle,
          en.aboutMissionBody,
          en.aboutMissionSecondary,
          en.aboutHighlightCinema,
          en.aboutHighlightTalent,
          en.aboutHighlightBooking,
          en.aboutHighlightHours
        ].filter(Boolean).join(" "),
        badge: "About Us"
      },
      hi: {
        title: hi.aboutMissionTitle || "हमारा मिशन",
        subtitle: truncateText(hi.aboutMissionBody || ""),
        body: [
          hi.aboutHeading,
          hi.aboutSubheading,
          hi.aboutMissionBadge,
          hi.aboutMissionTitle,
          hi.aboutMissionBody,
          hi.aboutMissionSecondary,
          hi.aboutHighlightCinema,
          hi.aboutHighlightTalent,
          hi.aboutHighlightBooking,
          hi.aboutHighlightHours
        ].filter(Boolean).join(" "),
        badge: "हमारे बारे में"
      },
      keywords: "about mission story vision studio highlights editorial lighting 4k cinema 18+ modeling हमारे बारे में मिशन"
    },
    {
      id: "page-about-services",
      category: "page-content",
      sourcePage: "about",
      icon: "📸",
      href: "#about",
      external: false,
      route: "about",
      sectionId: "aboutServicesGrid",
      featured: false,
      en: {
        title: en.aboutServicesHeading || "Our Signature Studio Services",
        subtitle: truncateText(
          [en.aboutSvcPhotoTitle, en.aboutSvcCinemaTitle, en.aboutSvcModelTitle, en.aboutSvcBrandTitle]
            .filter(Boolean)
            .join(" • ")
        ),
        body: [
          en.aboutServicesEyebrow,
          en.aboutServicesHeading,
          en.aboutSvcPhotoTitle,
          en.aboutSvcPhotoDesc,
          en.aboutSvcCinemaTitle,
          en.aboutSvcCinemaDesc,
          en.aboutSvcModelTitle,
          en.aboutSvcModelDesc,
          en.aboutSvcBrandTitle,
          en.aboutSvcBrandDesc
        ].filter(Boolean).join(" "),
        badge: "About Us"
      },
      hi: {
        title: hi.aboutServicesHeading || "स्टूडियो की प्रमुख सेवाएँ",
        subtitle: truncateText(
          [hi.aboutSvcPhotoTitle, hi.aboutSvcCinemaTitle, hi.aboutSvcModelTitle, hi.aboutSvcBrandTitle]
            .filter(Boolean)
            .join(" • ")
        ),
        body: [
          hi.aboutServicesEyebrow,
          hi.aboutServicesHeading,
          hi.aboutSvcPhotoTitle,
          hi.aboutSvcPhotoDesc,
          hi.aboutSvcCinemaTitle,
          hi.aboutSvcCinemaDesc,
          hi.aboutSvcModelTitle,
          hi.aboutSvcModelDesc,
          hi.aboutSvcBrandTitle,
          hi.aboutSvcBrandDesc
        ].filter(Boolean).join(" "),
        badge: "हमारे बारे में"
      },
      keywords: "about services photography wedding films drone retouching maternity lookbooks music videos fashion shows casting सेवाएं ड्रोन"
    },
    {
      id: "page-about-address",
      category: "page-content",
      sourcePage: "about",
      icon: "📍",
      href: "#about",
      external: false,
      route: "about",
      sectionId: "aboutAddressCard",
      featured: false,
      en: {
        title: en.aboutVisitTitle || "Studio Address & Timings",
        subtitle: truncateText(`${en.aboutAddressFull || ""} • ${en.aboutHoursValue || ""}`),
        body: [en.aboutVisitTitle, en.aboutAddressLabel, en.aboutAddressFull, en.aboutHoursLabel, en.aboutHoursValue].filter(Boolean).join(" "),
        badge: "About Us"
      },
      hi: {
        title: hi.aboutVisitTitle || "स्टूडियो पता और समय",
        subtitle: truncateText(`${hi.aboutAddressFull || ""} • ${hi.aboutHoursValue || ""}`),
        body: [hi.aboutVisitTitle, hi.aboutAddressLabel, hi.aboutAddressFull, hi.aboutHoursLabel, hi.aboutHoursValue].filter(Boolean).join(" "),
        badge: "हमारे बारे में"
      },
      keywords: "about address timings hours open everyday 10 am 8 pm talwara khurd ellenabad sirsa haryana 125102 पता समय"
    }
  ];
}

function buildPrivacyPageIndexItems() {
  const enSections = PRIVACY_POLICY_CONTENT.en?.sections || [];
  const hiById = new Map((PRIVACY_POLICY_CONTENT.hi?.sections || []).map((s) => [s.id, s]));

  return enSections.map((enSec) => {
    const hiSec = hiById.get(enSec.id) || enSec;
    const enBody = [PRIVACY_POLICY_CONTENT.en?.intro, enSec.title, ...(enSec.paragraphs || [])].filter(Boolean).join(" ");
    const hiBody = [PRIVACY_POLICY_CONTENT.hi?.intro, hiSec.title, ...(hiSec.paragraphs || [])].filter(Boolean).join(" ");
    return {
      id: `page-${enSec.id}`,
      category: "page-content",
      sourcePage: "privacy",
      icon: "🛡",
      href: "#privacy",
      external: false,
      route: "privacy",
      sectionId: enSec.id,
      featured: false,
      en: {
        title: enSec.title,
        subtitle: truncateText((enSec.paragraphs || [])[0] || ""),
        body: enBody,
        badge: "Privacy Policy"
      },
      hi: {
        title: hiSec.title,
        subtitle: truncateText((hiSec.paragraphs || [])[0] || ""),
        body: hiBody,
        badge: "गोपनीयता नीति"
      },
      keywords: `privacy policy data safety security ${enSec.id} गोपनीयता नीति सुरक्षा`
    };
  });
}

function buildTermsGroupItems(groupContent, { icon, groupEnBadge, groupHiBadge, extraKeywords }) {
  const enClauses = groupContent.en?.clauses || [];
  const hiById = new Map((groupContent.hi?.clauses || []).map((c) => [c.id, c]));

  return enClauses.map((enClause) => {
    const hiClause = hiById.get(enClause.id) || enClause;
    const enBody = [groupContent.en?.heading, groupContent.en?.intro, enClause.title, ...(enClause.paragraphs || [])].filter(Boolean).join(" ");
    const hiBody = [groupContent.hi?.heading, groupContent.hi?.intro, hiClause.title, ...(hiClause.paragraphs || [])].filter(Boolean).join(" ");
    return {
      id: `page-${enClause.id}`,
      category: "page-content",
      sourcePage: "terms",
      icon,
      href: "#terms",
      external: false,
      route: "terms",
      sectionId: enClause.id,
      featured: false,
      en: {
        title: enClause.title,
        subtitle: truncateText((enClause.paragraphs || [])[0] || ""),
        body: enBody,
        badge: groupEnBadge
      },
      hi: {
        title: hiClause.title,
        subtitle: truncateText((hiClause.paragraphs || [])[0] || ""),
        body: hiBody,
        badge: groupHiBadge
      },
      keywords: `terms conditions legal policy ${extraKeywords} ${enClause.id} नियम शर्तें नीति`
    };
  });
}

export const FOOTER_PAGE_CONTENT_ITEMS = Object.freeze([
  ...buildAboutPageIndexItems(),
  ...buildPrivacyPageIndexItems(),
  ...buildTermsGroupItems(TERMS_GENERAL_CONTENT, {
    icon: "📄",
    groupEnBadge: "Terms & Conditions",
    groupHiBadge: "नियम और शर्तें",
    extraKeywords: "general booking upi utr casting copyright"
  }),
  ...buildTermsGroupItems(WEDDING_DATA_STORAGE_POLICY, {
    icon: "💾",
    groupEnBadge: "Wedding Storage",
    groupHiBadge: "वेडिंग स्टोरेज",
    extraKeywords: "wedding data storage backup footage hard drive deliverables raw video photos वेडिंग डेटा स्टोरेज बैकअप"
  }),
  ...buildTermsGroupItems(CANCELLATION_REFUND_POLICY, {
    icon: "↩",
    groupEnBadge: "Refund Policy",
    groupHiBadge: "रिफंड नीति",
    extraKeywords: "cancellation refund reschedule booking advance payment रद्दीकरण रिफंड रीशेड्यूल"
  })
]);

export const ALL_FOOTER_SEARCH_ITEMS = Object.freeze([
  ...FOOTER_SUPPORT_ITEMS,
  ...FOOTER_PAGE_CONTENT_ITEMS
]);

export function filterFooterSupportItems(query = "", lang = "en", { maxResults = 12 } = {}) {
  const safeLang = lang === "hi" ? "hi" : "en";
  const normalizedQuery = String(query || "").trim().toLowerCase();
  if (!normalizedQuery) {
    return FOOTER_SUPPORT_ITEMS.filter((item) => item.featured);
  }
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const scored = [];

  for (const item of ALL_FOOTER_SEARCH_ITEMS) {
    const enCopy = item.en;
    const hiCopy = item.hi;
    const titleHaystack = [enCopy.title, hiCopy.title, enCopy.badge, hiCopy.badge].join(" ").toLowerCase();
    const fullHaystack = [
      titleHaystack,
      enCopy.subtitle,
      hiCopy.subtitle,
      enCopy.body || "",
      hiCopy.body || "",
      item.keywords,
      item.href
    ]
      .join(" ")
      .toLowerCase();

    if (!tokens.every((token) => fullHaystack.includes(token))) {
      continue;
    }

    // Score relevance so direct contacts and title matches rank above body-only matches
    let score = 0;
    if (item.category === "contact") score += 20;
    else if (item.category === "support") score += 12;
    else score += 6;

    if (tokens.every((token) => titleHaystack.includes(token))) score += 25;
    else if (tokens.some((token) => titleHaystack.includes(token))) score += 10;

    const activeCopy = item[safeLang] || item.en;
    const bodyText = activeCopy.body || activeCopy.subtitle || "";
    const snippet =
      item.category === "page-content"
        ? buildContextSnippet(bodyText, tokens)
        : activeCopy.subtitle;

    scored.push({
      score,
      item: {
        ...item,
        matchedSnippet: snippet
      }
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxResults).map((entry) => entry.item);
}

export function renderFooterSupportResultsHtml(items, { lang = "en", query = "" } = {}) {
  const safeLang = lang === "hi" ? "hi" : "en";
  const trimmedQuery = String(query || "").trim();

  if (!Array.isArray(items) || items.length === 0) {
    const emptyMsg =
      safeLang === "hi"
        ? `"${escapeHtml(trimmedQuery)}" के लिए कोई संपर्क, सहायता या नीति अनुभाग नहीं मिला।`
        : `No contact method, support link, or policy section matched "${escapeHtml(trimmedQuery)}".`;
    const resetLabel = safeLang === "hi" ? "सभी संपर्क दिखाएँ" : "Show all contact links";
    return `
      <div id="footerSupportSearchEmpty" class="footer-search-empty" role="status">
        <p>${emptyMsg}</p>
        <button type="button" class="chip-btn footer-search-reset-btn" data-footer-search-reset="true">${resetLabel}</button>
      </div>
    `;
  }

  return items
    .map((item) => {
      const copy = item[safeLang] || item.en;
      const routeAttr = item.route ? ` data-route="${escapeHtml(item.route)}"` : "";
      const sectionAttr = item.sectionId ? ` data-footer-section-id="${escapeHtml(item.sectionId)}"` : "";
      const targetAttrs = item.external ? ' target="_blank" rel="noopener noreferrer"' : "";
      const subtitleText = item.matchedSnippet || copy.subtitle;
      return `
        <a
          class="footer-search-item${item.category === "page-content" ? " is-page-match" : ""}"
          href="${escapeHtml(item.href)}"
          data-footer-support-id="${escapeHtml(item.id)}"${routeAttr}${sectionAttr}${targetAttrs}
        >
          <span class="footer-search-item-icon" aria-hidden="true">${escapeHtml(item.icon)}</span>
          <span class="footer-search-item-copy">
            <strong>${escapeHtml(copy.title)}</strong>
            <small>${escapeHtml(subtitleText)}</small>
          </span>
          <span class="footer-search-item-badge">${escapeHtml(copy.badge)}</span>
        </a>
      `;
    })
    .join("");
}
