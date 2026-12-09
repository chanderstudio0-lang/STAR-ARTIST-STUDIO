import {
  loadRechartsRuntime,
  normalizeApplicationDate
} from "./admin-model-growth.js";
import {
  classifyPaymentOutcome,
  formatCompactInrAxis,
  getPaymentTrendsPalette,
  resolvePaymentTrendDate
} from "./admin-payment-trends.js";
import { formatInrAmount } from "./payment-system.js";

export const MONTHLY_ANALYTICS_DEFAULT_MONTHS = 6;
export const MONTHLY_ANALYTICS_MONTH_OPTIONS = [6, 12];
export const MONTHLY_ANALYTICS_DEFAULT_MODE = "combined";
export const MONTHLY_ANALYTICS_VIEW_MODES = ["combined", "split"];

const monthlyAnalyticsRoots = new WeakMap();

function defaultEscapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function toMonthKey(date, { utc = false } = {}) {
  const y = utc ? date.getUTCFullYear() : date.getFullYear();
  const m = (utc ? date.getUTCMonth() : date.getMonth()) + 1;
  return `${y}-${String(m).padStart(2, "0")}`;
}

function formatShortMonthLabel(date, lang = "en", { utc = false } = {}) {
  try {
    return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-US", {
      month: "short",
      timeZone: utc ? "UTC" : undefined
    }).format(date);
  } catch {
    return toMonthKey(date, { utc });
  }
}

function formatFullMonthLabel(date, lang = "en", { utc = false } = {}) {
  try {
    return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-US", {
      month: "long",
      year: "numeric",
      timeZone: utc ? "UTC" : undefined
    }).format(date);
  } catch {
    return toMonthKey(date, { utc });
  }
}

export function resolveBookingAnalyticsDate(booking) {
  if (!booking || typeof booking !== "object") return null;
  const candidates = [booking.createdAt, booking.shootDate, booking.preferredDate, booking.updatedAt];
  for (const candidate of candidates) {
    const dt = normalizeApplicationDate(candidate);
    if (dt) return dt;
  }
  return null;
}

export function resolveNetPaymentRevenueInr(payment) {
  if (classifyPaymentOutcome(payment) !== "successful") return 0;
  const verified = Number(payment?.verifiedAmount || 0);
  const paid = Number(payment?.paidAmount || 0);
  const gross = verified > 0 ? verified : paid > 0 ? paid : 0;
  const refundProcessed =
    String(payment?.refundStatus || "").trim().toLowerCase() === "refund processed";
  const refund = refundProcessed ? Math.max(0, Number(payment?.refundAmount || 0)) : 0;
  return Math.max(0, Math.round(gross - refund));
}

/**
 * Aggregates Firestore bookings and bookingPayments into a contiguous N-month series
 * tracking Monthly Revenue (INR) and Monthly Booking Volume (Confirmed vs Pending).
 */
export function buildMonthlyRevenueAndBookingSeries(
  bookings = [],
  payments = [],
  { months = MONTHLY_ANALYTICS_DEFAULT_MONTHS, now = new Date(), lang = "en", utc = false } = {}
) {
  const safeMonths = Math.max(3, Math.min(12, Math.floor(Number(months) || MONTHLY_ANALYTICS_DEFAULT_MONTHS)));
  const anchor = normalizeApplicationDate(now) || new Date();
  const baseYear = utc ? anchor.getUTCFullYear() : anchor.getFullYear();
  const baseMonth = utc ? anchor.getUTCMonth() : anchor.getMonth();

  const buckets = [];
  const byKey = new Map();

  for (let offset = safeMonths - 1; offset >= 0; offset -= 1) {
    const monthDate = utc
      ? new Date(Date.UTC(baseYear, baseMonth - offset, 1))
      : new Date(baseYear, baseMonth - offset, 1);
    const key = toMonthKey(monthDate, { utc });
    const entry = {
      monthKey: key,
      label: formatShortMonthLabel(monthDate, lang, { utc }),
      fullMonth: formatFullMonthLabel(monthDate, lang, { utc }),
      revenueInr: 0,
      bookingVolume: 0,
      confirmedBookings: 0,
      pendingBookings: 0,
      cancelledBookings: 0,
      verifiedPayments: 0
    };
    buckets.push(entry);
    byKey.set(key, entry);
  }

  for (const booking of Array.isArray(bookings) ? bookings : []) {
    const dt = resolveBookingAnalyticsDate(booking);
    if (!dt) continue;
    const bucket = byKey.get(toMonthKey(dt, { utc }));
    if (!bucket) continue;

    const status = String(booking?.status || "").trim().toLowerCase();
    if (status === "cancelled" || status === "canceled" || status === "rejected") {
      bucket.cancelledBookings += 1;
    } else if (status === "confirmed" || status === "approved" || status === "completed") {
      bucket.confirmedBookings += 1;
      bucket.bookingVolume += 1;
    } else {
      bucket.pendingBookings += 1;
      bucket.bookingVolume += 1;
    }
  }

  for (const payment of Array.isArray(payments) ? payments : []) {
    const netInr = resolveNetPaymentRevenueInr(payment);
    if (netInr <= 0) continue;
    const dt = resolvePaymentTrendDate(payment);
    if (!dt) continue;
    const bucket = byKey.get(toMonthKey(dt, { utc }));
    if (!bucket) continue;

    bucket.revenueInr += netInr;
    bucket.verifiedPayments += 1;
  }

  return buckets;
}

export function summarizeMonthlyAnalytics(series = []) {
  const list = Array.isArray(series) ? series : [];
  const totalRevenue = list.reduce((sum, pt) => sum + Math.max(0, Number(pt?.revenueInr || 0)), 0);
  const totalBookings = list.reduce((sum, pt) => sum + Math.max(0, Number(pt?.bookingVolume || 0)), 0);
  const avgRevenuePerBooking = totalBookings > 0 ? Math.round(totalRevenue / totalBookings) : 0;

  let peakRevenueMonth = null;
  let peakBookingMonth = null;
  for (const pt of list) {
    if (!peakRevenueMonth || pt.revenueInr > peakRevenueMonth.revenueInr) {
      peakRevenueMonth = pt;
    }
    if (!peakBookingMonth || pt.bookingVolume > peakBookingMonth.bookingVolume) {
      peakBookingMonth = pt;
    }
  }
  if (peakRevenueMonth && peakRevenueMonth.revenueInr <= 0) peakRevenueMonth = null;
  if (peakBookingMonth && peakBookingMonth.bookingVolume <= 0) peakBookingMonth = null;

  let momPercent = 0;
  let momDirection = "flat";
  if (list.length >= 2) {
    const curr = Number(list[list.length - 1]?.revenueInr || 0);
    const prev = Number(list[list.length - 2]?.revenueInr || 0);
    if (prev === 0 && curr > 0) {
      momPercent = 100;
      momDirection = "up";
    } else if (prev > 0) {
      momPercent = Math.round(((curr - prev) / prev) * 100);
      momDirection = momPercent > 0 ? "up" : momPercent < 0 ? "down" : "flat";
    }
  }

  return {
    months: list.length,
    totalRevenue,
    totalBookings,
    avgRevenuePerBooking,
    peakRevenueMonth,
    peakBookingMonth,
    momPercent,
    momDirection
  };
}

/**
 * Builds Recharts Monthly Revenue + Monthly Booking Volume element tree using
 * React.createElement (no JSX transpilation step required).
 * - viewMode === "combined" (default): Dual-axis ComposedChart (Left Y-Axis: ₹ Revenue Area, Right Y-Axis: Stacked Confirmed/Pending Booking Bars)
 * - viewMode === "split": Dual panels (Revenue AreaChart + Booking Volume BarChart)
 */
export function createRechartsMonthlyAnalyticsElement(
  React,
  Recharts,
  { series = [], theme = "dark", labels = {}, viewMode = MONTHLY_ANALYTICS_DEFAULT_MODE } = {}
) {
  const h = React.createElement;
  const {
    ResponsiveContainer,
    ComposedChart,
    AreaChart,
    Area,
    BarChart,
    Bar,
    CartesianGrid,
    XAxis,
    YAxis,
    Tooltip,
    Legend
  } = Recharts;

  const palette = getPaymentTrendsPalette(theme);
  const combinedTitle = labels.combinedChartTitle || "Revenue (₹) vs. Booking Volume";
  const revenueTitle = labels.revenueChartTitle || "Monthly Revenue (₹)";
  const volumeTitle = labels.volumeChartTitle || "Monthly Booking Volume";
  const revenueSeriesLabel = labels.revenueSeries || "Monthly Revenue";
  const confirmedSeriesLabel = labels.confirmedSeries || "Confirmed";
  const pendingSeriesLabel = labels.pendingSeries || "Pending";
  const pendingColor = theme === "light" ? "#2563EB" : "#60A5FA";

  const tooltipStyle = {
    backgroundColor: palette.tooltipBg,
    border: `1px solid ${palette.tooltipBorder}`,
    borderRadius: "12px",
    color: palette.tooltipText,
    fontSize: "12px",
    boxShadow: "0 10px 28px rgba(0, 0, 0, 0.35)"
  };

  const resolvedMode = viewMode === "split" || !ComposedChart ? "split" : "combined";

  if (resolvedMode === "combined") {
    const composedChart = h(
      ResponsiveContainer,
      { width: "100%", height: 280, minWidth: 220 },
      h(
        ComposedChart,
        { data: series, margin: { top: 14, right: 10, left: 4, bottom: 4 } },
        h(
          "defs",
          { key: "defs-composed" },
          h(
            "linearGradient",
            { id: "monthlyComposedGoldFill", x1: "0", y1: "0", x2: "0", y2: "1" },
            h("stop", { offset: "5%", stopColor: palette.gold, stopOpacity: 0.42 }),
            h("stop", { offset: "95%", stopColor: palette.gold, stopOpacity: 0.03 })
          )
        ),
        h(CartesianGrid, { key: "grid-comp", strokeDasharray: "3 3", vertical: false, stroke: palette.grid }),
        h(XAxis, {
          key: "x-comp",
          dataKey: "label",
          stroke: palette.axis,
          tick: { fill: palette.axis, fontSize: 11 },
          tickLine: false,
          axisLine: { stroke: palette.grid }
        }),
        h(YAxis, {
          key: "y-comp-rev",
          yAxisId: "revenue",
          width: 58,
          stroke: palette.gold,
          tickFormatter: formatCompactInrAxis,
          tick: { fill: palette.gold, fontSize: 11 },
          tickLine: false,
          axisLine: false
        }),
        h(YAxis, {
          key: "y-comp-vol",
          yAxisId: "volume",
          orientation: "right",
          width: 34,
          allowDecimals: false,
          stroke: palette.emerald,
          tick: { fill: palette.emerald, fontSize: 11 },
          tickLine: false,
          axisLine: false
        }),
        h(Tooltip, {
          key: "tip-comp",
          cursor: { fill: "rgba(212, 175, 55, 0.08)" },
          contentStyle: tooltipStyle,
          labelStyle: { color: palette.gold, fontWeight: 700, marginBottom: "4px" },
          formatter: (value, name, item) => {
            if (item?.dataKey === "revenueInr") {
              return [formatInrAmount(value), revenueSeriesLabel];
            }
            return [value, name];
          },
          labelFormatter: (_label, payload) => payload?.[0]?.payload?.fullMonth || _label
        }),
        h(Legend, {
          key: "legend-comp",
          wrapperStyle: { fontSize: "11px", color: palette.axis }
        }),
        h(Bar, {
          key: "bar-comp-confirmed",
          yAxisId: "volume",
          dataKey: "confirmedBookings",
          stackId: "volume",
          name: confirmedSeriesLabel,
          fill: palette.emerald,
          barSize: 18,
          radius: [0, 0, 4, 4]
        }),
        h(Bar, {
          key: "bar-comp-pending",
          yAxisId: "volume",
          dataKey: "pendingBookings",
          stackId: "volume",
          name: pendingSeriesLabel,
          fill: pendingColor,
          barSize: 18,
          radius: [6, 6, 0, 0]
        }),
        h(Area, {
          key: "area-comp-rev",
          yAxisId: "revenue",
          type: "monotone",
          dataKey: "revenueInr",
          name: revenueSeriesLabel,
          stroke: palette.gold,
          strokeWidth: 2.5,
          fill: "url(#monthlyComposedGoldFill)",
          dot: { r: 3.5, fill: palette.gold, strokeWidth: 0 },
          activeDot: { r: 5.5, fill: palette.goldLight, stroke: palette.gold, strokeWidth: 2 }
        })
      )
    );

    return h(
      "div",
      { className: "payment-trends-chart-panel", "data-monthly-chart": "combined" },
      h("div", { className: "payment-trends-panel-title" }, combinedTitle),
      composedChart
    );
  }

  const revenueChart = h(
    ResponsiveContainer,
    { width: "100%", height: 245, minWidth: 200 },
    h(
      AreaChart,
      { data: series, margin: { top: 12, right: 12, left: 4, bottom: 4 } },
      h(
        "defs",
        { key: "defs" },
        h(
          "linearGradient",
          { id: "monthlyRevenueGoldFill", x1: "0", y1: "0", x2: "0", y2: "1" },
          h("stop", { offset: "5%", stopColor: palette.gold, stopOpacity: 0.45 }),
          h("stop", { offset: "95%", stopColor: palette.gold, stopOpacity: 0.03 })
        )
      ),
      h(CartesianGrid, { key: "grid-rev", strokeDasharray: "3 3", vertical: false, stroke: palette.grid }),
      h(XAxis, {
        key: "x-rev",
        dataKey: "label",
        stroke: palette.axis,
        tick: { fill: palette.axis, fontSize: 11 },
        tickLine: false,
        axisLine: { stroke: palette.grid }
      }),
      h(YAxis, {
        key: "y-rev",
        width: 56,
        stroke: palette.axis,
        tickFormatter: formatCompactInrAxis,
        tick: { fill: palette.axis, fontSize: 11 },
        tickLine: false,
        axisLine: false
      }),
      h(Tooltip, {
        key: "tip-rev",
        contentStyle: tooltipStyle,
        labelStyle: { color: palette.gold, fontWeight: 700, marginBottom: "4px" },
        formatter: (value) => [formatInrAmount(value), revenueSeriesLabel],
        labelFormatter: (_label, payload) => payload?.[0]?.payload?.fullMonth || _label
      }),
      h(Area, {
        key: "area-rev",
        type: "monotone",
        dataKey: "revenueInr",
        name: revenueSeriesLabel,
        stroke: palette.gold,
        strokeWidth: 2.5,
        fill: "url(#monthlyRevenueGoldFill)",
        dot: { r: 3.5, fill: palette.gold, strokeWidth: 0 },
        activeDot: { r: 5.5, fill: palette.goldLight, stroke: palette.gold, strokeWidth: 2 }
      })
    )
  );

  const volumeChart = h(
    ResponsiveContainer,
    { width: "100%", height: 245, minWidth: 200 },
    h(
      BarChart,
      { data: series, margin: { top: 12, right: 12, left: 0, bottom: 4 } },
      h(CartesianGrid, { key: "grid-vol", strokeDasharray: "3 3", vertical: false, stroke: palette.grid }),
      h(XAxis, {
        key: "x-vol",
        dataKey: "label",
        stroke: palette.axis,
        tick: { fill: palette.axis, fontSize: 11 },
        tickLine: false,
        axisLine: { stroke: palette.grid }
      }),
      h(YAxis, {
        key: "y-vol",
        width: 34,
        allowDecimals: false,
        stroke: palette.axis,
        tick: { fill: palette.axis, fontSize: 11 },
        tickLine: false,
        axisLine: false
      }),
      h(Tooltip, {
        key: "tip-vol",
        contentStyle: tooltipStyle,
        labelStyle: { color: palette.gold, fontWeight: 700, marginBottom: "4px" },
        labelFormatter: (_label, payload) => payload?.[0]?.payload?.fullMonth || _label
      }),
      h(Legend, {
        key: "legend-vol",
        wrapperStyle: { fontSize: "11px", color: palette.axis }
      }),
      h(Bar, {
        key: "bar-confirmed",
        dataKey: "confirmedBookings",
        stackId: "volume",
        name: confirmedSeriesLabel,
        fill: palette.emerald,
        radius: [0, 0, 4, 4]
      }),
      h(Bar, {
        key: "bar-pending",
        dataKey: "pendingBookings",
        stackId: "volume",
        name: pendingSeriesLabel,
        fill: palette.gold,
        radius: [6, 6, 0, 0]
      })
    )
  );

  return h(
    "div",
    { className: "payment-trends-grid" },
    h(
      "div",
      { className: "payment-trends-chart-panel", "data-monthly-chart": "revenue" },
      h("div", { className: "payment-trends-panel-title" }, revenueTitle),
      revenueChart
    ),
    h(
      "div",
      { className: "payment-trends-chart-panel", "data-monthly-chart": "volume" },
      h("div", { className: "payment-trends-panel-title" }, volumeTitle),
      volumeChart
    )
  );
}

export function renderMonthlyAnalyticsFallbackSvg(
  series = [],
  { theme = "dark", labels = {}, viewMode = MONTHLY_ANALYTICS_DEFAULT_MODE } = {}
) {
  const palette = getPaymentTrendsPalette(theme);
  const combinedTitle = defaultEscapeHtml(labels.combinedChartTitle || "Revenue (₹) vs. Booking Volume");
  const revenueTitle = defaultEscapeHtml(labels.revenueChartTitle || "Monthly Revenue (₹)");
  const volumeTitle = defaultEscapeHtml(labels.volumeChartTitle || "Monthly Booking Volume");
  const pendingColor = theme === "light" ? "#2563EB" : "#60A5FA";
  const width = viewMode === "combined" ? 640 : 480;
  const height = viewMode === "combined" ? 235 : 210;
  const pad = { top: 18, right: viewMode === "combined" ? 40 : 16, bottom: 28, left: 54 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxRev = Math.max(1000, ...series.map((p) => Number(p.revenueInr || 0)));
  const maxVol = Math.max(4, ...series.map((p) => Number(p.bookingVolume || 0)));
  const slotW = plotW / Math.max(1, series.length);
  const xCenterAt = (idx) => pad.left + idx * slotW + slotW / 2;
  const xAt = (idx) =>
    series.length > 1 ? pad.left + (idx / (series.length - 1)) * plotW : pad.left + plotW / 2;
  const yRev = (val) => pad.top + plotH - (Math.max(0, Number(val || 0)) / maxRev) * plotH;

  const labelStep = series.length > 6 ? 2 : 1;
  const tickIndices = series
    .map((_, idx) => idx)
    .filter((idx) => idx % labelStep === 0 || idx === series.length - 1);

  if (viewMode === "combined") {
    const barW = Math.min(24, Math.max(10, slotW * 0.44));
    const combinedBarsSvg = series
      .map((pt, idx) => {
        const bx = xCenterAt(idx) - barW / 2;
        const confH = (Math.max(0, pt.confirmedBookings) / maxVol) * plotH;
        const pendH = (Math.max(0, pt.pendingBookings) / maxVol) * plotH;
        const baseY = pad.top + plotH;
        return `
          <rect x="${bx.toFixed(1)}" y="${(baseY - confH).toFixed(1)}" width="${barW.toFixed(1)}" height="${confH.toFixed(1)}" rx="3" fill="${palette.emerald}" fill-opacity="0.85" />
          <rect x="${bx.toFixed(1)}" y="${(baseY - confH - pendH).toFixed(1)}" width="${barW.toFixed(1)}" height="${pendH.toFixed(1)}" rx="3" fill="${pendingColor}" fill-opacity="0.85" />`;
      })
      .join("");
    const combinedLinePoints = series
      .map((pt, idx) => `${xCenterAt(idx).toFixed(1)},${yRev(pt.revenueInr).toFixed(1)}`)
      .join(" ");
    const combinedDotsSvg = series
      .map(
        (pt, idx) =>
          `<circle cx="${xCenterAt(idx).toFixed(1)}" cy="${yRev(pt.revenueInr).toFixed(1)}" r="3.5" fill="${palette.gold}" />`
      )
      .join("");

    return `
      <div class="payment-trends-chart-panel" data-monthly-chart="combined">
        <div class="payment-trends-panel-title">${combinedTitle}</div>
        <svg class="payment-trends-fallback-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${combinedTitle}">
          <line x1="${pad.left}" y1="${pad.top}" x2="${width - pad.right}" y2="${pad.top}" stroke="${palette.grid}" stroke-dasharray="3 3" />
          <line x1="${pad.left}" y1="${(pad.top + plotH / 2).toFixed(1)}" x2="${width - pad.right}" y2="${(pad.top + plotH / 2).toFixed(1)}" stroke="${palette.grid}" stroke-dasharray="3 3" />
          <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${width - pad.right}" y2="${pad.top + plotH}" stroke="${palette.grid}" />
          ${combinedBarsSvg}
          <polyline fill="none" stroke="${palette.gold}" stroke-width="2.5" points="${combinedLinePoints}" />
          ${combinedDotsSvg}
          <text x="${pad.left - 8}" y="${pad.top + 4}" text-anchor="end" font-size="11" fill="${palette.gold}">${defaultEscapeHtml(formatCompactInrAxis(maxRev))}</text>
          <text x="${pad.left - 8}" y="${pad.top + plotH + 4}" text-anchor="end" font-size="11" fill="${palette.gold}">₹0</text>
          <text x="${width - pad.right + 8}" y="${pad.top + 4}" text-anchor="start" font-size="11" fill="${palette.emerald}">${maxVol}</text>
          <text x="${width - pad.right + 8}" y="${pad.top + plotH + 4}" text-anchor="start" font-size="11" fill="${palette.emerald}">0</text>
          ${tickIndices.map((idx) => `<text x="${xCenterAt(idx).toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="11" fill="${palette.axis}">${defaultEscapeHtml(series[idx].label)}</text>`).join("")}
        </svg>
      </div>`;
  }

  const linePoints = series.map((pt, idx) => `${xAt(idx).toFixed(1)},${yRev(pt.revenueInr).toFixed(1)}`).join(" ");
  const barW = Math.min(28, Math.max(10, slotW * 0.52));

  const barsSvg = series
    .map((pt, idx) => {
      const bx = pad.left + idx * slotW + (slotW - barW) / 2;
      const confH = (Math.max(0, pt.confirmedBookings) / maxVol) * plotH;
      const pendH = (Math.max(0, pt.pendingBookings) / maxVol) * plotH;
      const baseY = pad.top + plotH;
      return `
        <rect x="${bx.toFixed(1)}" y="${(baseY - confH).toFixed(1)}" width="${barW.toFixed(1)}" height="${confH.toFixed(1)}" rx="3" fill="${palette.emerald}" />
        <rect x="${bx.toFixed(1)}" y="${(baseY - confH - pendH).toFixed(1)}" width="${barW.toFixed(1)}" height="${pendH.toFixed(1)}" rx="3" fill="${palette.gold}" />`;
    })
    .join("");

  return `
    <div class="payment-trends-grid">
      <div class="payment-trends-chart-panel" data-monthly-chart="revenue">
        <div class="payment-trends-panel-title">${revenueTitle}</div>
        <svg class="payment-trends-fallback-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${revenueTitle}">
          <line x1="${pad.left}" y1="${pad.top}" x2="${width - pad.right}" y2="${pad.top}" stroke="${palette.grid}" stroke-dasharray="3 3" />
          <line x1="${pad.left}" y1="${(pad.top + plotH / 2).toFixed(1)}" x2="${width - pad.right}" y2="${(pad.top + plotH / 2).toFixed(1)}" stroke="${palette.grid}" stroke-dasharray="3 3" />
          <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${width - pad.right}" y2="${pad.top + plotH}" stroke="${palette.grid}" />
          <polyline fill="none" stroke="${palette.gold}" stroke-width="2.5" points="${linePoints}" />
          <text x="${pad.left - 8}" y="${pad.top + 4}" text-anchor="end" font-size="11" fill="${palette.axis}">${defaultEscapeHtml(formatCompactInrAxis(maxRev))}</text>
          <text x="${pad.left - 8}" y="${pad.top + plotH + 4}" text-anchor="end" font-size="11" fill="${palette.axis}">₹0</text>
          ${tickIndices.map((idx) => `<text x="${xAt(idx).toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="11" fill="${palette.axis}">${defaultEscapeHtml(series[idx].label)}</text>`).join("")}
        </svg>
      </div>
      <div class="payment-trends-chart-panel" data-monthly-chart="volume">
        <div class="payment-trends-panel-title">${volumeTitle}</div>
        <svg class="payment-trends-fallback-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${volumeTitle}">
          <line x1="${pad.left}" y1="${pad.top}" x2="${width - pad.right}" y2="${pad.top}" stroke="${palette.grid}" stroke-dasharray="3 3" />
          <line x1="${pad.left}" y1="${(pad.top + plotH / 2).toFixed(1)}" x2="${width - pad.right}" y2="${(pad.top + plotH / 2).toFixed(1)}" stroke="${palette.grid}" stroke-dasharray="3 3" />
          <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${width - pad.right}" y2="${pad.top + plotH}" stroke="${palette.grid}" />
          ${barsSvg}
          <text x="${pad.left - 8}" y="${pad.top + 4}" text-anchor="end" font-size="11" fill="${palette.axis}">${maxVol}</text>
          <text x="${pad.left - 8}" y="${pad.top + plotH + 4}" text-anchor="end" font-size="11" fill="${palette.axis}">0</text>
          ${tickIndices.map((idx) => `<text x="${(pad.left + idx * slotW + slotW / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="11" fill="${palette.axis}">${defaultEscapeHtml(series[idx].label)}</text>`).join("")}
        </svg>
      </div>
    </div>`;
}

export function renderMonthlyAnalyticsMetricsHtml(
  summary,
  { t = (k) => k, escapeHtml = defaultEscapeHtml } = {}
) {
  const trendSign = summary.momDirection === "up" ? "+" : "";
  const trendLabel = summary.momDirection === "flat" ? "0%" : `${trendSign}${summary.momPercent}%`;
  const trendCls =
    summary.momDirection === "up"
      ? "is-up"
      : summary.momDirection === "down"
      ? "is-down"
      : "is-flat";
  const peakRevText = summary.peakRevenueMonth
    ? `${formatInrAmount(summary.peakRevenueMonth.revenueInr)} (${summary.peakRevenueMonth.label})`
    : "₹0";

  return `
    <div class="payment-trends-kpi is-gold">
      <span class="payment-trends-kpi-label">${escapeHtml(t("adminMonthlyTotalRevenue"))}</span>
      <div class="payment-trends-kpi-row">
        <strong class="payment-trends-kpi-value">${escapeHtml(formatInrAmount(summary.totalRevenue))}</strong>
        <span class="model-growth-trend ${trendCls}">${escapeHtml(trendLabel)}</span>
      </div>
    </div>
    <div class="payment-trends-kpi is-success">
      <span class="payment-trends-kpi-label">${escapeHtml(t("adminMonthlyTotalBookings"))}</span>
      <strong class="payment-trends-kpi-value">${escapeHtml(summary.totalBookings)}</strong>
    </div>
    <div class="payment-trends-kpi">
      <span class="payment-trends-kpi-label">${escapeHtml(t("adminMonthlyAvgOrder"))}</span>
      <strong class="payment-trends-kpi-value">${escapeHtml(formatInrAmount(summary.avgRevenuePerBooking))}</strong>
    </div>
    <div class="payment-trends-kpi">
      <span class="payment-trends-kpi-label">${escapeHtml(t("adminMonthlyPeakMonth"))}</span>
      <strong class="payment-trends-kpi-value">${escapeHtml(peakRevText)}</strong>
    </div>`;
}

export function unmountMonthlyAnalyticsChart(chartHostEl) {
  if (!chartHostEl) return;
  const existingRoot = monthlyAnalyticsRoots.get(chartHostEl);
  if (existingRoot && typeof existingRoot.unmount === "function") {
    try {
      existingRoot.unmount();
    } catch {
      // Ignore unmount errors on detached nodes
    }
    monthlyAnalyticsRoots.delete(chartHostEl);
  }
  chartHostEl.innerHTML = "";
}

export async function mountMonthlyAnalyticsChart(
  chartHostEl,
  {
    bookings = [],
    payments = [],
    metricsEl = null,
    statusEl = null,
    months = MONTHLY_ANALYTICS_DEFAULT_MONTHS,
    viewMode = MONTHLY_ANALYTICS_DEFAULT_MODE,
    theme = "dark",
    lang = "en",
    now = new Date(),
    t = (k) => k,
    escapeHtml = defaultEscapeHtml,
    loaders = null
  } = {}
) {
  const safeViewMode = MONTHLY_ANALYTICS_VIEW_MODES.includes(viewMode)
    ? viewMode
    : MONTHLY_ANALYTICS_DEFAULT_MODE;
  const series = buildMonthlyRevenueAndBookingSeries(bookings, payments, { months, now, lang });
  const summary = summarizeMonthlyAnalytics(series);

  if (metricsEl) {
    metricsEl.innerHTML = renderMonthlyAnalyticsMetricsHtml(summary, { t, escapeHtml });
  }

  const labels = {
    combinedChartTitle: t("adminMonthlyCombinedChartTitle"),
    revenueChartTitle: t("adminMonthlyRevenueChartTitle"),
    volumeChartTitle: t("adminMonthlyVolumeChartTitle"),
    revenueSeries: t("adminMonthlySeriesRevenue"),
    confirmedSeries: t("adminMonthlySeriesConfirmed"),
    pendingSeries: t("adminMonthlySeriesPending")
  };

  if (!chartHostEl) {
    return { engine: "none", series, summary };
  }

  try {
    const { React, createRoot, Recharts } = await loadRechartsRuntime(loaders);
    if (!Recharts?.AreaChart || !Recharts?.BarChart) {
      throw new Error("Recharts AreaChart/BarChart exports missing");
    }
    let root = monthlyAnalyticsRoots.get(chartHostEl);
    if (!root) {
      chartHostEl.innerHTML = "";
      root = createRoot(chartHostEl);
      monthlyAnalyticsRoots.set(chartHostEl, root);
    }
    const element = createRechartsMonthlyAnalyticsElement(React, Recharts, {
      series,
      theme,
      labels,
      viewMode: safeViewMode
    });
    root.render(element);
    if (statusEl) {
      statusEl.textContent =
        summary.totalRevenue > 0 || summary.totalBookings > 0
          ? t("adminMonthlyPoweredBy")
          : t("adminMonthlyEmptyHint");
    }
    return { engine: "recharts", series, summary };
  } catch {
    unmountMonthlyAnalyticsChart(chartHostEl);
    chartHostEl.innerHTML = renderMonthlyAnalyticsFallbackSvg(series, {
      theme,
      labels,
      viewMode: safeViewMode
    });
    if (statusEl) {
      statusEl.textContent = t("adminMonthlyOfflineFallback");
    }
    return { engine: "svg-fallback", series, summary };
  }
}
