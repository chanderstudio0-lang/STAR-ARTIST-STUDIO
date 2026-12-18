import {
  ALBUM_BOX_TYPES,
  ALBUM_COVER_TYPES,
  ALBUM_PAPER_TYPES,
  ALBUM_SIZES,
  DEFAULT_WEDDING_ALBUM_PRICING,
  cloneWeddingAlbumPricing
} from "./wedding-album.js";
import { formatInrCurrency } from "./wedding-packages.js";

function defaultEscapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export const WEDDING_ALBUM_CATALOGUE_META = Object.freeze({
  brandName: "STAR ARTIST STUDIO",
  titleEn: "Wedding Album Catalogue",
  titleHi: "वेडिंग एल्बम कैटलॉग (Wedding Album Catalogue)",
  collectionEn: "STAR ARTIST STUDIO – Premium Wedding Album Collection",
  collectionHi: "STAR ARTIST STUDIO – प्रीमियम वेडिंग एल्बम कलेक्शन",
  taglineEn: "Handcrafted Luxury Wedding Albums • Archival Prints • Custom Covers & Boxes",
  taglineHi: "प्रीमियम वेडिंग एल्बम • आर्किवल पेपर प्रिंट्स • कस्टम कवर व बॉक्स",
  extraNoteEn: "Note: Album Designing, GST, and Delivery Charges are calculated separately and are NOT included in the rates below.",
  extraNoteHi: "नोट: एल्बम डिज़ाइनिंग, GST और डिलीवरी चार्ज अलग से लागू हैं — ये नीचे दी गई कीमतों में शामिल नहीं हैं।"
});

/**
 * Builds structured, read-only Catalogue rate tables for all 4 Wedding Album Sizes
 * directly from the active pricing matrix (defaults to official Studio rates).
 */
export function buildWeddingAlbumCatalogueData(pricing = DEFAULT_WEDDING_ALBUM_PRICING) {
  const safePricing = cloneWeddingAlbumPricing(pricing);
  return ALBUM_SIZES.map((sizeMeta) => {
    const table = safePricing[sizeMeta.id] || DEFAULT_WEDDING_ALBUM_PRICING[sizeMeta.id];
    const papers = ALBUM_PAPER_TYPES.map((paperMeta) => ({
      id: paperMeta.id,
      labelEn: paperMeta.labelEn,
      labelHi: paperMeta.labelHi,
      price: Number(table.papers[paperMeta.id] || 0)
    }));
    const covers = ALBUM_COVER_TYPES.map((coverMeta) => ({
      id: coverMeta.id,
      labelEn: coverMeta.labelEn,
      labelHi: coverMeta.labelHi,
      price: Number(table.covers[coverMeta.id] || 0)
    }));
    const boxes = ALBUM_BOX_TYPES.map((boxMeta) => ({
      id: boxMeta.id,
      labelEn: boxMeta.labelEn,
      labelHi: boxMeta.labelHi,
      price: Number(table.boxes[boxMeta.id] || 0)
    }));
    const minSheetPrice = Math.min(...papers.map((p) => p.price));
    const maxSheetPrice = Math.max(...papers.map((p) => p.price));
    const minCoverPrice = Math.min(...covers.map((c) => c.price));
    const minBoxPrice = Math.min(...boxes.map((b) => b.price));

    return {
      sizeId: sizeMeta.id,
      labelEn: sizeMeta.labelEn,
      labelHi: sizeMeta.labelHi,
      papers,
      covers,
      boxes,
      minSheetPrice,
      maxSheetPrice,
      minCoverPrice,
      minBoxPrice
    };
  });
}

/**
 * Renders the crisp, responsive Black & Gold STAR ARTIST STUDIO Wedding Album Catalogue:
 *  - Royal Black & Gold HTML Poster Banner
 *  - Quick Size Filter Tabs (All 4 Sizes / 12×18 / 12×24 / 14×18 / 12×36)
 *  - Complete 4-Size Price List (Paper Per Sheet, Album Cover, Album Box separated clearly)
 *  - Dedicated "Order Now" button per size linking directly to the existing Album Calculator
 */
export function renderWeddingAlbumCatalogueHtml({
  pricing = DEFAULT_WEDDING_ALBUM_PRICING,
  activeSizeId = "all",
  isCollapsed = false,
  lang = "en",
  escapeHtml = defaultEscapeHtml
} = {}) {
  const isHi = lang === "hi";
  const allSizes = buildWeddingAlbumCatalogueData(pricing);
  const validSizeIds = new Set(ALBUM_SIZES.map((s) => s.id));
  const safeFilter = validSizeIds.has(activeSizeId) ? activeSizeId : "all";
  const visibleSizes =
    safeFilter === "all" ? allSizes : allSizes.filter((item) => item.sizeId === safeFilter);

  const filterTabsHtml = [
    {
      id: "all",
      label: isHi ? "सभी 4 साइज़ (All)" : "All 4 Sizes"
    },
    ...ALBUM_SIZES.map((s) => ({
      id: s.id,
      label: isHi ? s.labelHi : s.labelEn
    }))
  ]
    .map(
      (tab) => `
      <button
        type="button"
        class="chip-btn album-cat-filter-btn ${safeFilter === tab.id ? "active" : ""}"
        data-catalogue-size-tab="${escapeHtml(tab.id)}"
        aria-pressed="${safeFilter === tab.id ? "true" : "false"}"
      >${escapeHtml(tab.label)}</button>`
    )
    .join("");

  const sizeCardsHtml = visibleSizes
    .map((sz) => {
      const paperRowsHtml = sz.papers
        .map(
          (p) => `
          <div class="album-cat-rate-row" data-catalogue-paper="${escapeHtml(sz.sizeId)}:${escapeHtml(p.id)}">
            <span class="album-cat-rate-name">${escapeHtml(isHi ? p.labelHi : p.labelEn)}</span>
            <strong class="album-cat-rate-val">${escapeHtml(formatInrCurrency(p.price))}<small>/${escapeHtml(isHi ? "शीट" : "sheet")}</small></strong>
          </div>`
        )
        .join("");

      const coverRowsHtml = sz.covers
        .map(
          (c) => `
          <div class="album-cat-rate-row" data-catalogue-cover="${escapeHtml(sz.sizeId)}:${escapeHtml(c.id)}">
            <span class="album-cat-rate-name">${escapeHtml(isHi ? c.labelHi : c.labelEn)}</span>
            <strong class="album-cat-rate-val">${escapeHtml(formatInrCurrency(c.price))}</strong>
          </div>`
        )
        .join("");

      const boxRowsHtml = sz.boxes
        .map(
          (b) => `
          <div class="album-cat-rate-row" data-catalogue-box="${escapeHtml(sz.sizeId)}:${escapeHtml(b.id)}">
            <span class="album-cat-rate-name">${escapeHtml(isHi ? b.labelHi : b.labelEn)}</span>
            <strong class="album-cat-rate-val">${escapeHtml(formatInrCurrency(b.price))}</strong>
          </div>`
        )
        .join("");

      return `
        <article class="album-cat-size-card" data-catalogue-size-card="${escapeHtml(sz.sizeId)}" data-testid="catalogue-size-card-${escapeHtml(sz.sizeId)}">
          <div class="album-cat-size-head">
            <div>
              <span class="album-cat-size-eyebrow">${escapeHtml(isHi ? "एल्बम साइज़" : "ALBUM SIZE")}</span>
              <h4 class="album-cat-size-title">${escapeHtml(isHi ? sz.labelHi : sz.labelEn)}</h4>
            </div>
            <div class="album-cat-size-range">
              <span>${escapeHtml(isHi ? "पेपर शुरुआत" : "Sheets From")}</span>
              <strong>${escapeHtml(formatInrCurrency(sz.minSheetPrice))}/${escapeHtml(isHi ? "शीट" : "sh")}</strong>
            </div>
          </div>

          <div class="album-cat-section-block">
            <div class="album-cat-block-label">
              <span>📄 ${escapeHtml(isHi ? "पेपर कीमत प्रति शीट (8 विकल्प)" : "Paper Price Per Sheet (8 Qualities)")}</span>
            </div>
            <div class="album-cat-rate-list album-cat-rate-list-two-col">
              ${paperRowsHtml}
            </div>
          </div>

          <div class="album-cat-section-block">
            <div class="album-cat-block-label">
              <span>📕 ${escapeHtml(isHi ? "एल्बम कवर (6 विकल्प)" : "Album Cover (6 Options)")}</span>
            </div>
            <div class="album-cat-rate-list album-cat-rate-list-two-col">
              ${coverRowsHtml}
            </div>
          </div>

          <div class="album-cat-section-block">
            <div class="album-cat-block-label">
              <span>🎁 ${escapeHtml(isHi ? "एल्बम बॉक्स (3 विकल्प)" : "Album Box (3 Options)")}</span>
            </div>
            <div class="album-cat-rate-list album-cat-rate-list-three-col">
              ${boxRowsHtml}
            </div>
          </div>

          <div class="album-cat-card-footer">
            <button
              type="button"
              class="btn-gold album-cat-order-btn"
              data-catalogue-order-now="${escapeHtml(sz.sizeId)}"
              data-testid="catalogue-order-now-${escapeHtml(sz.sizeId)}"
            >📖 ${escapeHtml(
              isHi
                ? `Order Now — ${sz.labelEn} कैलकुलेटर खोलें`
                : `Order Now — ${sz.labelEn}`
            )}</button>
          </div>
        </article>`;
    })
    .join("");

  const compactSummaryCardsHtml = allSizes
    .map(
      (sz) => `
      <div class="album-cat-compact-card" data-catalogue-compact-size="${escapeHtml(sz.sizeId)}">
        <div class="album-cat-compact-top">
          <strong>${escapeHtml(isHi ? sz.labelHi : sz.labelEn)}</strong>
          <span>${escapeHtml(formatInrCurrency(sz.minSheetPrice))}/${escapeHtml(isHi ? "शीट से" : "sh+")}</span>
        </div>
        <div class="album-cat-compact-meta">
          <span>${escapeHtml(isHi ? `कवर ${formatInrCurrency(sz.minCoverPrice)}+` : `Cover ${formatInrCurrency(sz.minCoverPrice)}+`)}</span>
          <span>•</span>
          <span>${escapeHtml(isHi ? `बॉक्स ${formatInrCurrency(sz.minBoxPrice)}+` : `Box ${formatInrCurrency(sz.minBoxPrice)}+`)}</span>
        </div>
        <div class="album-cat-compact-actions">
          <button type="button" class="chip-btn album-cat-compact-view-btn" data-catalogue-size-tab="${escapeHtml(sz.sizeId)}">${escapeHtml(
            isHi ? "रेट देखें" : "View Rates"
          )}</button>
          <button type="button" class="btn-gold album-cat-compact-order-btn" data-catalogue-order-now="${escapeHtml(sz.sizeId)}">${escapeHtml(
            isHi ? "ऑर्डर" : "Order"
          )}</button>
        </div>
      </div>`
    )
    .join("");

  const collapseToggleLabel = isCollapsed
    ? isHi
      ? "सभी 4 साइज़ के पूरे रेट कार्ड देखें ▼"
      : "Expand Full 4-Size Rate List ▼"
    : isHi
      ? "संक्षिप्त दृश्य (रेट कार्ड समेटें) ▲"
      : "Compact View (Collapse Rates) ▲";

  return `
    <section class="album-catalogue-shell ${isCollapsed ? "is-collapsed" : ""}" data-testid="wedding-album-catalogue-section" aria-label="${escapeHtml(WEDDING_ALBUM_CATALOGUE_META.titleEn)}">
      <!-- CRISP RESPONSIVE BLACK & GOLD HTML POSTER -->
      <div class="album-catalogue-poster" data-testid="wedding-album-catalogue-poster">
        <div class="album-poster-inner">
          <div class="album-poster-top-bar">
            <span class="album-poster-brand-pill">✦ ${escapeHtml(WEDDING_ALBUM_CATALOGUE_META.brandName)} ✦</span>
            <span class="album-poster-edition-pill">${escapeHtml(isHi ? "आधिकारिक रेट कार्ड" : "OFFICIAL RATE CARD")}</span>
          </div>

          <div class="album-poster-hero-body">
            <p class="album-poster-kicker">${escapeHtml(isHi ? "वेडिंग एल्बम कैटलॉग • लक्ज़री कलेक्शन" : "WEDDING ALBUM CATALOGUE • LUXURY COLLECTION")}</p>
            <h3 class="album-poster-headline">${escapeHtml(
              isHi ? WEDDING_ALBUM_CATALOGUE_META.collectionHi : WEDDING_ALBUM_CATALOGUE_META.collectionEn
            )}</h3>
            <p class="album-poster-tagline">${escapeHtml(
              isHi ? WEDDING_ALBUM_CATALOGUE_META.taglineHi : WEDDING_ALBUM_CATALOGUE_META.taglineEn
            )}</p>
          </div>

          <div class="album-poster-highlights-grid" role="list">
            <div class="album-poster-stat" role="listitem">
              <strong>4 ${escapeHtml(isHi ? "साइज़" : "Sizes")}</strong>
              <span>12×18 • 12×24 • 14×18 • 12×36</span>
            </div>
            <div class="album-poster-stat" role="listitem">
              <strong>8 ${escapeHtml(isHi ? "पेपर क्वालिटी" : "Paper Types")}</strong>
              <span>Glossy ${escapeHtml(isHi ? "से" : "to")} Embossed</span>
            </div>
            <div class="album-poster-stat" role="listitem">
              <strong>6 ${escapeHtml(isHi ? "लक्ज़री कवर" : "Album Covers")}</strong>
              <span>Normal ${escapeHtml(isHi ? "से" : "to")} Luxury</span>
            </div>
            <div class="album-poster-stat" role="listitem">
              <strong>3 ${escapeHtml(isHi ? "एल्बम बॉक्स" : "Album Boxes")}</strong>
              <span>Normal • Premium • Luxury</span>
            </div>
          </div>

          <div class="album-poster-formula-strip">
            <span>🧮 <strong>${escapeHtml(isHi ? "कीमत फ़ॉर्मूला:" : "Price Formula:")}</strong> ${escapeHtml(
              isHi
                ? "(प्रति शीट कीमत × शीट्स) + कवर कीमत + बॉक्स कीमत"
                : "(Per Sheet Price × Sheets) + Cover Price + Box Price"
            )}</span>
          </div>

          <div class="album-poster-actions">
            <button type="button" class="btn-gold" data-catalogue-order-now="12x18">
              📖 ${escapeHtml(isHi ? "अभी एल्बम ऑर्डर / कीमत कैलकुलेट करें" : "Order Now / Open Price Calculator")}
            </button>
            <button
              type="button"
              class="btn-outline album-cat-collapse-btn"
              data-catalogue-collapse-toggle="true"
              aria-expanded="${isCollapsed ? "false" : "true"}"
            >${escapeHtml(collapseToggleLabel)}</button>
            <span class="album-poster-extra-note">ℹ️ ${escapeHtml(
              isHi ? WEDDING_ALBUM_CATALOGUE_META.extraNoteHi : WEDDING_ALBUM_CATALOGUE_META.extraNoteEn
            )}</span>
          </div>
        </div>
      </div>

      <!-- SIZE FILTER BAR -->
      <div class="album-cat-filter-bar" role="tablist" aria-label="${escapeHtml(isHi ? "एल्बम साइज़ चुनें" : "Filter Wedding Album Sizes")}">
        <span class="album-cat-filter-label">${escapeHtml(isHi ? "साइज़ के अनुसार कीमत देखें:" : "Browse Prices by Size:")}</span>
        <div class="album-cat-filter-chips">
          ${filterTabsHtml}
        </div>
      </div>

      ${
        isCollapsed
          ? `<div class="album-cat-compact-strip" data-testid="wedding-album-compact-strip">
              ${compactSummaryCardsHtml}
            </div>`
          : `<!-- COMPLETE 4-SIZE PRICE LIST CARDS -->
            <div class="album-cat-grid" data-testid="wedding-album-catalogue-grid">
              ${sizeCardsHtml}
            </div>`
      }
    </section>`;
}
