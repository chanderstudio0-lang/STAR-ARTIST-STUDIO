export const HOME_FAVORITE_SERVICES_STORAGE_KEY = "star_artist_favorite_services_v1";

export const HOME_SERVICE_CATEGORIES = Object.freeze([
  { id: "all", labelEn: "All", labelHi: "सभी" },
  { id: "photography", labelEn: "Photography", labelHi: "फोटोग्राफी" },
  { id: "modeling", labelEn: "Modeling", labelHi: "मॉडलिंग" },
  { id: "production", labelEn: "Video Production", labelHi: "वीडियो प्रोडक्शन" }
]);

export const HOME_SERVICE_SORTS = Object.freeze([
  { id: "featured", labelEn: "Featured", labelHi: "लोकप्रिय" },
  { id: "price_asc", labelEn: "Price: Low → High", labelHi: "मूल्य: कम → अधिक" },
  { id: "price_desc", labelEn: "Price: High → Low", labelHi: "मूल्य: अधिक → कम" }
]);

export function loadFavoriteServiceIds(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  try {
    const raw = storage?.getItem?.(HOME_FAVORITE_SERVICES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.map((id) => String(id || "").trim()).filter(Boolean))];
  } catch {
    return [];
  }
}

export function saveFavoriteServiceIds(
  favoriteIds = [],
  storage = typeof localStorage !== "undefined" ? localStorage : null
) {
  const clean = [...new Set((favoriteIds || []).map((id) => String(id || "").trim()).filter(Boolean))];
  try {
    storage?.setItem?.(HOME_FAVORITE_SERVICES_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors in private browsing
  }
  return clean;
}

export function toggleFavoriteServiceId(favoriteIds = [], packageId = "") {
  const target = String(packageId || "").trim();
  if (!target) return [...(favoriteIds || [])];
  const current = new Set((favoriteIds || []).map((id) => String(id || "").trim()).filter(Boolean));
  if (current.has(target)) {
    current.delete(target);
  } else {
    current.add(target);
  }
  return [...current];
}

export function parseInrValue(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const digits = String(raw || "").replace(/[^0-9]/g, "");
  return digits ? Number.parseInt(digits, 10) : 0;
}

export function getPackageLowestPriceInr(pkg) {
  if (!pkg || typeof pkg !== "object") return 0;
  const direct = Number(pkg.startingPriceInr);
  const tierPrices = Array.isArray(pkg.tiers)
    ? pkg.tiers
        .map((tr) => (Number.isFinite(Number(tr?.priceInr)) ? Number(tr.priceInr) : parseInrValue(tr?.priceFormatted)))
        .filter((n) => n > 0)
    : [];
  if (tierPrices.length) {
    const minTier = Math.min(...tierPrices);
    if (Number.isFinite(direct) && direct > 0) {
      return Math.min(direct, minTier);
    }
    return minTier;
  }
  return Number.isFinite(direct) && direct > 0 ? direct : parseInrValue(pkg.priceFormatted);
}

export function countHomeServicesByCategory(services = []) {
  const list = Array.isArray(services) ? services : [];
  return {
    all: list.length,
    photography: list.filter((p) => p?.category === "photography").length,
    modeling: list.filter((p) => p?.category === "modeling").length,
    production: list.filter((p) => p?.category === "production").length
  };
}

export function filterAndSortHomeServices(
  services = [],
  {
    category = "all",
    favoritesOnly = false,
    favoriteIds = [],
    sortOrder = "featured",
    expanded = false,
    collapsedLimit = 3
  } = {}
) {
  const source = Array.isArray(services) ? [...services] : [];
  const favSet = new Set((favoriteIds || []).map((id) => String(id || "").trim()).filter(Boolean));
  const normalizedCategory = ["all", "photography", "modeling", "production"].includes(category) ? category : "all";
  const normalizedSort = ["featured", "price_asc", "price_desc"].includes(sortOrder) ? sortOrder : "featured";

  let matching = source.filter((pkg) => {
    const catOk = normalizedCategory === "all" || pkg?.category === normalizedCategory;
    if (!catOk) return false;
    if (favoritesOnly && !favSet.has(pkg?.id)) return false;
    return true;
  });

  if (normalizedSort === "price_asc") {
    matching.sort((a, b) => getPackageLowestPriceInr(a) - getPackageLowestPriceInr(b));
  } else if (normalizedSort === "price_desc") {
    matching.sort((a, b) => getPackageLowestPriceInr(b) - getPackageLowestPriceInr(a));
  } else {
    // Featured order puts isPopular packages first while keeping original relative order
    matching.sort((a, b) => Number(Boolean(b?.isPopular)) - Number(Boolean(a?.isPopular)));
  }

  const hasActiveFilterOrSort =
    normalizedCategory !== "all" || Boolean(favoritesOnly) || normalizedSort !== "featured";
  const shouldShowAll = Boolean(expanded) || hasActiveFilterOrSort || matching.length <= collapsedLimit;
  const visibleServices = shouldShowAll ? matching : matching.slice(0, collapsedLimit);

  return {
    visibleServices,
    allMatchingServices: matching,
    totalCatalogCount: source.length,
    hasActiveFilterOrSort,
    canExpandToggle: !hasActiveFilterOrSort && matching.length > collapsedLimit,
    isExpanded: Boolean(expanded),
    isShowingAll: visibleServices.length >= matching.length
  };
}

export function buildPackageWhatsAppUrl(pkg, activeTier, lang = "en", baseWhatsappUrl = "https://wa.me/919541024098") {
  const title = lang === "hi" ? pkg?.titleHi || pkg?.titleEn || "Studio Service" : pkg?.titleEn || "Studio Service";
  const tierName = lang === "hi"
    ? activeTier?.tierNameHi || activeTier?.tierNameEn || ""
    : activeTier?.tierNameEn || "";
  const price = activeTier?.priceFormatted || pkg?.priceFormatted || "";
  const msg =
    lang === "hi"
      ? `नमस्ते STAR ARTIST STUDIO, मुझे "${title}"${tierName ? ` (${tierName} टियर)` : ""}${price ? ` - ${price}` : ""} पैकेज की बुकिंग व उपलब्ध स्लॉट की जानकारी चाहिए।`
      : `Hello STAR ARTIST STUDIO, I would like details and booking availability for "${title}"${tierName ? ` (${tierName} tier)` : ""}${price ? ` - ${price}` : ""}.`;
  const cleanBase = String(baseWhatsappUrl || "https://wa.me/919541024098").split("?")[0];
  return `${cleanBase}?text=${encodeURIComponent(msg)}`;
}

export function buildPackageSharePayload(pkg, activeTier, lang = "en", pageUrl = "") {
  const title = lang === "hi" ? pkg?.titleHi || pkg?.titleEn || "STAR ARTIST STUDIO" : pkg?.titleEn || "STAR ARTIST STUDIO";
  const tierName = lang === "hi"
    ? activeTier?.tierNameHi || activeTier?.tierNameEn || ""
    : activeTier?.tierNameEn || "";
  const price = activeTier?.priceFormatted || pkg?.priceFormatted || "";
  const summary = lang === "hi" ? pkg?.summaryHi || pkg?.summaryEn || "" : pkg?.summaryEn || "";
  return {
    title: `${title} — STAR ARTIST STUDIO`,
    text:
      lang === "hi"
        ? `STAR ARTIST STUDIO: ${title}${tierName ? ` (${tierName})` : ""}${price ? ` • ${price}` : ""} — ${summary}`
        : `STAR ARTIST STUDIO: ${title}${tierName ? ` (${tierName})` : ""}${price ? ` • ${price}` : ""} — ${summary}`,
    url: pageUrl || "https://gen-lang-client-0548683163.web.app/#home"
  };
}

export function renderHomeServicesToolbarHtml({
  services = [],
  category = "all",
  favoritesOnly = false,
  favoriteIds = [],
  sortOrder = "featured",
  visibleCount = 0,
  totalMatchingCount = 0,
  totalCatalogCount = 0,
  canExpandToggle = false,
  isExpanded = false,
  lang = "en",
  escapeHtml = (s) => String(s ?? "")
} = {}) {
  const isHi = lang === "hi";
  const catCounts = countHomeServicesByCategory(services);
  const favCount = (favoriteIds || []).filter((id) => (services || []).some((s) => s?.id === id)).length;

  const categoryButtons = HOME_SERVICE_CATEGORIES.map((cat) => {
    const active = category === cat.id && !favoritesOnly;
    const count = catCounts[cat.id] ?? 0;
    const label = isHi ? cat.labelHi : cat.labelEn;
    return `
      <button
        type="button"
        class="chip-btn home-filter-chip ${active ? "active" : ""}"
        data-home-cat="${escapeHtml(cat.id)}"
        aria-pressed="${active ? "true" : "false"}"
      >
        <span>${escapeHtml(label)}</span>
        <span class="filter-count-badge">${count}</span>
      </button>`;
  }).join("");

  const favLabel = isHi ? "पसंदीदा" : "Favorites";
  const favChip = `
    <button
      type="button"
      class="chip-btn home-filter-chip home-fav-filter-chip ${favoritesOnly ? "active" : ""}"
      data-home-fav-filter="true"
      aria-pressed="${favoritesOnly ? "true" : "false"}"
    >
      <span aria-hidden="true">${favoritesOnly ? "♥" : "♡"}</span>
      <span>${escapeHtml(favLabel)}</span>
      <span class="filter-count-badge">${favCount}</span>
    </button>`;

  const sortButtons = HOME_SERVICE_SORTS.map((sortOpt) => {
    const active = sortOrder === sortOpt.id;
    const label = isHi ? sortOpt.labelHi : sortOpt.labelEn;
    return `
      <button
        type="button"
        class="home-sort-pill ${active ? "active" : ""}"
        data-home-sort="${escapeHtml(sortOpt.id)}"
        aria-pressed="${active ? "true" : "false"}"
      >
        ${escapeHtml(label)}
      </button>`;
  }).join("");

  const countText = isHi
    ? `दिखाए जा रहे हैं: ${visibleCount} / ${totalMatchingCount} पैकेज (कुल ${totalCatalogCount})`
    : `Showing ${visibleCount} of ${totalMatchingCount} package${totalMatchingCount === 1 ? "" : "s"} (${totalCatalogCount} total)`;

  const expandBtnHtml = canExpandToggle
    ? `<button
        type="button"
        class="chip-btn home-inline-expand-btn"
        data-home-services-expand="true"
        aria-expanded="${isExpanded ? "true" : "false"}"
      >
        ${escapeHtml(
          isExpanded
            ? isHi
              ? "मुख्य 3 दिखाएँ ▲"
              : "Show Top 3 ▲"
            : isHi
              ? `सभी ${totalMatchingCount} पैकेज देखें ▼`
              : `View All ${totalMatchingCount} ▼`
        )}
      </button>`
    : "";

  return `
    <div class="home-filter-scroll" role="tablist" aria-label="${escapeHtml(isHi ? "सेवा श्रेणी फ़िल्टर" : "Service Category Filter")}">
      ${categoryButtons}
      ${favChip}
    </div>
    <div class="home-sort-and-meta-row">
      <div class="home-sort-pills" role="group" aria-label="${escapeHtml(isHi ? "मूल्य क्रम" : "Price Sort")}">
        <span class="home-sort-label">${escapeHtml(isHi ? "क्रम:" : "Sort:")}</span>
        ${sortButtons}
      </div>
      <div class="home-results-meta">
        <span class="home-results-count">${escapeHtml(countText)}</span>
        ${expandBtnHtml}
      </div>
    </div>`;
}
