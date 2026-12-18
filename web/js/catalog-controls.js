import { getPackageLowestPriceInr } from "./home-services.js";
import { formatInrCurrency } from "./wedding-packages.js";

function defaultEscapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * 9 Quick Search Filter Pills matching Android APK StudioServicesData.quickSearchFilters
 */
export const CATALOG_QUICK_FILTERS = Object.freeze([
  { id: "photography", labelEn: "Photography", labelHi: "फोटोग्राफी", queryToken: "photography" },
  { id: "4k_video", labelEn: "4K Video", labelHi: "4K वीडियो", queryToken: "4K video" },
  { id: "music_video", labelEn: "Music Video", labelHi: "संगीत वीडियो", queryToken: "music video" },
  { id: "ad_film", labelEn: "Ad Film", labelHi: "विज्ञापन फिल्म", queryToken: "ad film" },
  { id: "bridal", labelEn: "Bridal", labelHi: "ब्राइडल", queryToken: "bridal" },
  { id: "editorial", labelEn: "Editorial", labelHi: "एडिटोरियल", queryToken: "editorial" },
  { id: "portrait", labelEn: "Portrait", labelHi: "पोर्ट्रेट", queryToken: "portrait" },
  { id: "reels", labelEn: "Reels", labelHi: "रील्स", queryToken: "reels" },
  { id: "ecommerce", labelEn: "E-Commerce", labelHi: "ई-कॉमर्स", queryToken: "catalog" }
]);

/**
 * Budget bracket filter chips matching Android APK CatalogBudgetFilter
 */
export const CATALOG_BUDGET_FILTERS = Object.freeze([
  { id: "all", labelEn: "Any Budget", labelHi: "सभी बजट" },
  { id: "under_15k", labelEn: "Under ₹15K", labelHi: "₹15K से कम" },
  { id: "15k_30k", labelEn: "₹15K – ₹30K", labelHi: "₹15K – ₹30K" },
  { id: "above_30k", labelEn: "₹30K+ Cinema", labelHi: "₹30K+ प्रीमियम" }
]);

/**
 * Price sorting options matching Android APK CatalogSortOrder
 */
export const CATALOG_SORT_OPTIONS = Object.freeze([
  { id: "featured", labelEn: "Featured", labelHi: "लोकप्रिय" },
  { id: "price_asc", labelEn: "Price: Low → High", labelHi: "मूल्य: कम → अधिक" },
  { id: "price_desc", labelEn: "Price: High → Low", labelHi: "मूल्य: अधिक → कम" }
]);

const QUERY_SEPARATOR_REGEX = /[\s,/+&]+/;

export function matchesCatalogBudget(priceInr, budgetId = "all") {
  const price = Number(priceInr) || 0;
  switch (budgetId) {
    case "under_15k":
      return price <= 15000;
    case "15k_30k":
      return price > 15000 && price <= 30000;
    case "above_30k":
      return price > 30000;
    default:
      return true;
  }
}

export function tokenizeCatalogQuery(query = "") {
  return String(query || "")
    .trim()
    .toLowerCase()
    .split(QUERY_SEPARATOR_REGEX)
    .filter(Boolean);
}

function categorySynonyms(category = "") {
  switch (String(category || "").toLowerCase()) {
    case "photography":
      return "photography photo shoot stills camera portrait";
    case "modeling":
      return "modeling model portfolio audition agency lookbook stills";
    case "production":
      return "video production cinema film commercial shoot 4k direction reels";
    default:
      return "";
  }
}

export function buildCatalogPackageCorpus(pkg) {
  if (!pkg || typeof pkg !== "object") return "";
  const parts = [
    pkg.titleEn,
    pkg.titleHi,
    pkg.category,
    categorySynonyms(pkg.category),
    pkg.tagEn,
    pkg.tagHi,
    pkg.summaryEn,
    pkg.summaryHi,
    pkg.durationEn,
    pkg.durationHi,
    pkg.recommendedServiceType,
    ...(pkg.highlightsEn || []),
    ...(pkg.highlightsHi || [])
  ];
  for (const tier of pkg.tiers || []) {
    parts.push(
      tier.tierNameEn,
      tier.tierNameHi,
      tier.durationEn,
      tier.durationHi,
      tier.turnaroundEn,
      tier.turnaroundHi,
      tier.priceFormatted,
      ...(tier.deliverablesEn || []),
      ...(tier.deliverablesHi || [])
    );
  }
  return parts.filter(Boolean).join(" ").toLowerCase();
}

function corpusMatchesToken(corpus, token) {
  if (corpus.includes(token)) return true;
  if (token === "reels" && corpus.includes("reel")) return true;
  if (token === "videos" && corpus.includes("video")) return true;
  if (token === "photos" && corpus.includes("photo")) return true;
  return false;
}

export function findCatalogMatchingSnippet(pkg, query = "", lang = "en") {
  const tokens = tokenizeCatalogQuery(query);
  if (!tokens.length || !pkg) return null;
  const isHi = lang === "hi";
  const localizedTitle = String(isHi ? pkg.titleHi || pkg.titleEn : pkg.titleEn || "").toLowerCase();
  if (tokens.every((tok) => localizedTitle.includes(tok))) return null;

  const candidateLines = [];
  const highlights = isHi && pkg.highlightsHi?.length ? pkg.highlightsHi : pkg.highlightsEn || [];
  for (const h of highlights) candidateLines.push(h);
  for (const tier of pkg.tiers || []) {
    const tierName = isHi ? tier.tierNameHi || tier.tierNameEn : tier.tierNameEn;
    const delivs = isHi && !tier.isCustomized && tier.deliverablesHi?.length
      ? tier.deliverablesHi
      : tier.deliverablesEn || [];
    for (const d of delivs) {
      candidateLines.push(`${tierName}: ${d}`);
    }
  }
  return candidateLines.find((line) => {
    const lower = String(line || "").toLowerCase();
    return tokens.some((tok) => corpusMatchesToken(lower, tok));
  }) || null;
}

export function filterAndSortCatalogPackages(
  services = [],
  {
    category = "all",
    searchQuery = "",
    budgetFilter = "all",
    sortOrder = "featured",
    favoritesOnly = false,
    favoriteIds = []
  } = {}
) {
  const list = Array.isArray(services) ? [...services] : [];
  const tokens = tokenizeCatalogQuery(searchQuery);
  const favSet = new Set((favoriteIds || []).map((id) => String(id || "").trim()).filter(Boolean));
  const safeCat = ["all", "photography", "modeling", "production"].includes(category) ? category : "all";
  const safeBudget = ["all", "under_15k", "15k_30k", "above_30k"].includes(budgetFilter) ? budgetFilter : "all";
  const safeSort = ["featured", "price_asc", "price_desc"].includes(sortOrder) ? sortOrder : "featured";

  const filtered = list.filter((pkg) => {
    if (safeCat !== "all" && pkg?.category !== safeCat) return false;
    const startPrice = getPackageLowestPriceInr(pkg);
    if (!matchesCatalogBudget(startPrice, safeBudget)) return false;
    if (favoritesOnly && !favSet.has(pkg?.id)) return false;
    if (!tokens.length) return true;
    const corpus = buildCatalogPackageCorpus(pkg);
    return tokens.every((tok) => corpusMatchesToken(corpus, tok));
  });

  if (safeSort === "price_asc") {
    filtered.sort((a, b) => getPackageLowestPriceInr(a) - getPackageLowestPriceInr(b));
  } else if (safeSort === "price_desc") {
    filtered.sort((a, b) => getPackageLowestPriceInr(b) - getPackageLowestPriceInr(a));
  }

  return filtered;
}

export function renderCatalogHeaderStatsHtml({
  services = [],
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const list = Array.isArray(services) ? services : [];
  const isHi = lang === "hi";
  const prices = list.map((s) => getPackageLowestPriceInr(s)).filter((n) => n > 0);
  const minPrice = prices.length ? Math.min(...prices) : 7999;
  const startingRate = `${formatInrCurrency(minPrice)}+`;

  return `
    <div class="catalog-stats-strip" role="list" aria-label="${escapeHtml(isHi ? "कैटलॉग सारांश" : "Catalog Overview Stats")}">
      <div class="catalog-stat-pill" role="listitem">
        <strong>${escapeHtml(String(list.length || 9))}</strong>
        <span>${escapeHtml(isHi ? "सेवा पैकेज" : "Offerings")}</span>
      </div>
      <div class="catalog-stat-pill" role="listitem">
        <strong>${escapeHtml(startingRate)}</strong>
        <span>${escapeHtml(isHi ? "शुरुआती दर" : "Starting Price")}</span>
      </div>
      <div class="catalog-stat-pill" role="listitem">
        <strong>3</strong>
        <span>${escapeHtml(isHi ? "टियर / प्रति सेवा" : "Tiers per Service")}</span>
      </div>
    </div>`;
}

export function renderCatalogQuickFiltersHtml({
  searchQuery = "",
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const isHi = lang === "hi";
  const normalizedQuery = String(searchQuery || "").trim().toLowerCase();

  const pillsHtml = CATALOG_QUICK_FILTERS.map((item) => {
    const isActive = normalizedQuery === item.queryToken.toLowerCase();
    const label = isHi ? item.labelHi : item.labelEn;
    return `
      <button
        type="button"
        class="chip-btn catalog-quick-pill ${isActive ? "active" : ""}"
        data-cat-quick="${escapeHtml(item.queryToken)}"
        aria-pressed="${isActive ? "true" : "false"}"
      >${escapeHtml(label)}</button>`;
  }).join("");

  return `
    <div class="catalog-quick-row-wrap">
      <span class="catalog-filter-mini-label">${escapeHtml(isHi ? "त्वरित खोज:" : "Quick Search:")}</span>
      <div class="catalog-horizontal-scroll" role="group" aria-label="${escapeHtml(isHi ? "त्वरित खोज फ़िल्टर" : "Quick Search Pills")}">
        ${pillsHtml}
      </div>
    </div>`;
}

export function renderCatalogBudgetAndSortHtml({
  services = [],
  favoriteIds = [],
  favoritesOnly = false,
  budgetFilter = "all",
  sortOrder = "featured",
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const isHi = lang === "hi";
  const favCount = (favoriteIds || []).filter((id) => (services || []).some((s) => s?.id === id)).length;

  const favChipHtml = `
    <button
      type="button"
      class="chip-btn catalog-fav-filter-chip ${favoritesOnly ? "active" : ""}"
      data-cat-fav-filter="true"
      aria-pressed="${favoritesOnly ? "true" : "false"}"
    >
      <span aria-hidden="true">${favoritesOnly ? "♥" : "♡"}</span>
      <span>${escapeHtml(isHi ? "पसंदीदा" : "Favorites")}</span>
      <span class="filter-count-badge">${favCount}</span>
    </button>`;

  const budgetHtml = CATALOG_BUDGET_FILTERS.map((b) => {
    const isActive = budgetFilter === b.id;
    const label = isHi ? b.labelHi : b.labelEn;
    return `
      <button
        type="button"
        class="chip-btn catalog-budget-chip ${isActive ? "active" : ""}"
        data-cat-budget="${escapeHtml(b.id)}"
        aria-pressed="${isActive ? "true" : "false"}"
      >${escapeHtml(label)}</button>`;
  }).join("");

  const sortHtml = CATALOG_SORT_OPTIONS.map((s) => {
    const isActive = sortOrder === s.id;
    const label = isHi ? s.labelHi : s.labelEn;
    return `
      <button
        type="button"
        class="home-sort-pill catalog-sort-pill ${isActive ? "active" : ""}"
        data-cat-sort="${escapeHtml(s.id)}"
        aria-pressed="${isActive ? "true" : "false"}"
      >${escapeHtml(label)}</button>`;
  }).join("");

  return `
    <div class="catalog-controls-row">
      <div class="catalog-horizontal-scroll" role="group" aria-label="${escapeHtml(isHi ? "बजट और पसंदीदा फ़िल्टर" : "Budget & Favorites Filters")}">
        ${favChipHtml}
        ${budgetHtml}
      </div>
      <div class="catalog-sort-row" role="group" aria-label="${escapeHtml(isHi ? "मूल्य क्रम" : "Price Sorting")}">
        <span class="catalog-filter-mini-label">${escapeHtml(isHi ? "क्रम:" : "Sort:")}</span>
        ${sortHtml}
      </div>
    </div>`;
}

export function renderCatalogHighlightsBlockHtml({
  pkg,
  isExpanded = false,
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  if (!pkg) return "";
  const isHi = lang === "hi";
  const highlights = isHi && Array.isArray(pkg.highlightsHi) && pkg.highlightsHi.length
    ? pkg.highlightsHi
    : Array.isArray(pkg.highlightsEn) ? pkg.highlightsEn : [];
  if (!highlights.length) return "";

  const toggleLabel = isExpanded
    ? isHi ? "स्टूडियो शामिल विवरण छिपाएँ ▲" : "Hide Base Studio Inclusions ▲"
    : isHi ? `स्टूडियो शामिल विवरण देखें (${highlights.length}) ▼` : `Base Studio Inclusions (${highlights.length}) ▼`;

  return `
    <div class="catalog-highlights-wrap">
      <button
        type="button"
        class="catalog-highlights-toggle ${isExpanded ? "is-open" : ""}"
        data-toggle-highlights="${escapeHtml(pkg.id)}"
        aria-expanded="${isExpanded ? "true" : "false"}"
      >
        <span>✦ ${escapeHtml(toggleLabel)}</span>
      </button>
      ${
        isExpanded
          ? `<ul class="catalog-highlights-list" data-highlights-list="${escapeHtml(pkg.id)}">
              ${highlights.map((item) => `<li>✓ ${escapeHtml(item)}</li>`).join("")}
            </ul>`
          : ""
      }
    </div>`;
}
