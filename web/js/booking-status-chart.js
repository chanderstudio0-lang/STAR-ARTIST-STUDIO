/**
 * Recharts 30-day stacked BarChart visualization for the 'Booking Status' tracker
 * inside the 'My Portal' view (#view-portal).
 * Displays daily Confirmed, Pending, and Completed booking counts over the last 30 days
 * using React + Recharts (with an offline-safe SVG fallback).
 *
 * Pure ES module (safe in Browser and Node.js 20).
 */

import {
  loadRechartsRuntime,
  normalizeApplicationDate,
  toDateKey
} from "./admin-model-growth.js";
import { normalizeBookingStatus } from "./booking-status.js";

export const BOOKING_STATUS_CHART_DAYS = 30;
export const BOOKING_STATUS_CHART_MODES = Object.freeze(["daily", "distribution"]);

const bookingStatusChartRoots = new WeakMap();
const bookingStatusChartMountSeq = new WeakMap();

export function normalizeBookingChartMode(mode = "daily") {
  const clean = String(mode || "").trim().toLowerCase();
  return BOOKING_STATUS_CHART_MODES.includes(clean) ? clean : "daily";
}

function defaultEscapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatShortDayLabel(date, lang = "en", { utc = false } = {}) {
  try {
    return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-US", {
      month: "short",
      day: "numeric",
      timeZone: utc ? "UTC" : undefined
    }).format(date);
  } catch {
    return toDateKey(date, { utc }).slice(5);
  }
}

function formatFullDayLabel(date, lang = "en", { utc = false } = {}) {
  try {
    return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: utc ? "UTC" : undefined
    }).format(date);
  } catch {
    return toDateKey(date, { utc });
  }
}

/**
 * Resolves a booking's date from Firestore timestamps or ISO/YYYY-MM-DD fields.
 */
export function resolveBookingChartDate(booking) {
  if (!booking || typeof booking !== "object") return null;
  const candidates = [
    booking.createdAt,
    booking.updatedAt,
    booking.preferredDate,
    booking.eventDate
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (typeof candidate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(candidate.trim())) {
      const parsed = new Date(`${candidate.trim()}T12:00:00Z`);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    const dt = normalizeApplicationDate(candidate);
    if (dt) return dt;
  }
  return null;
}

/**
 * Builds a contiguous 30-day daily series tracking Confirmed, Pending, and Completed
 * booking counts from the customer's 'bookings' collection records.
 */
export function buildBookingStatus30DaySeries(
  bookings = [],
  { days = BOOKING_STATUS_CHART_DAYS, now = new Date(), lang = "en", utc = false } = {}
) {
  const safeDays = Math.max(1, Math.min(90, Math.floor(Number(days) || BOOKING_STATUS_CHART_DAYS)));
  const anchor = normalizeApplicationDate(now) || new Date();
  const anchorStart = utc
    ? new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), anchor.getUTCDate()))
    : new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());

  const buckets = [];
  const byKey = new Map();

  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    const dayDate = utc
      ? new Date(Date.UTC(anchorStart.getUTCFullYear(), anchorStart.getUTCMonth(), anchorStart.getUTCDate() - offset))
      : new Date(anchorStart.getFullYear(), anchorStart.getMonth(), anchorStart.getDate() - offset);
    const key = toDateKey(dayDate, { utc });
    const entry = {
      dateKey: key,
      label: formatShortDayLabel(dayDate, lang, { utc }),
      fullDate: formatFullDayLabel(dayDate, lang, { utc }),
      confirmed: 0,
      pending: 0,
      completed: 0,
      total: 0
    };
    buckets.push(entry);
    byKey.set(key, entry);
  }

  for (const booking of Array.isArray(bookings) ? bookings : []) {
    if (!booking || typeof booking !== "object") continue;
    const dt = resolveBookingChartDate(booking);
    if (!dt) continue;
    const key = toDateKey(dt, { utc });
    const bucket = byKey.get(key);
    if (!bucket) continue;

    const status = normalizeBookingStatus(booking.status);
    if (status === "Confirmed") {
      bucket.confirmed += 1;
      bucket.total += 1;
    } else if (status === "Pending") {
      bucket.pending += 1;
      bucket.total += 1;
    } else if (status === "Completed") {
      bucket.completed += 1;
      bucket.total += 1;
    }
  }

  return buckets;
}

/**
 * Summarizes 30-day Confirmed, Pending, and Completed totals and distribution shares.
 */
export function summarizeBookingStatus30DaySeries(series = []) {
  const list = Array.isArray(series) ? series : [];
  let confirmed = 0;
  let pending = 0;
  let completed = 0;
  let activeDays = 0;
  let peakDay = null;

  for (const pt of list) {
    const c = Math.max(0, Number(pt?.confirmed || 0));
    const p = Math.max(0, Number(pt?.pending || 0));
    const done = Math.max(0, Number(pt?.completed || 0));
    const dayTotal = c + p + done;
    confirmed += c;
    pending += p;
    completed += done;
    if (dayTotal > 0) {
      activeDays += 1;
      if (!peakDay || dayTotal > peakDay.total) {
        peakDay = { dateKey: pt.dateKey, label: pt.label, total: dayTotal };
      }
    }
  }

  const total = confirmed + pending + completed;
  const pct = (count) => (total > 0 ? Math.round((count / total) * 100) : 0);

  return {
    days: list.length,
    total,
    confirmed,
    pending,
    completed,
    confirmedPct: pct(confirmed),
    pendingPct: pct(pending),
    completedPct: pct(completed),
    activeDays,
    peakDay
  };
}

/**
 * Builds the 3-category status distribution dataset (Confirmed, Pending, Completed)
 * over the 30-day window for Recharts BarChart distribution view.
 */
export function buildBookingStatus30DayDistribution(
  series = [],
  { theme = "dark", labels = {} } = {}
) {
  const summary = summarizeBookingStatus30DaySeries(series);
  const palette = getBookingStatusChartPalette(theme);
  return [
    {
      key: "confirmed",
      status: labels.confirmed || "Confirmed",
      count: summary.confirmed,
      sharePct: summary.confirmedPct,
      fill: palette.confirmed
    },
    {
      key: "pending",
      status: labels.pending || "Pending",
      count: summary.pending,
      sharePct: summary.pendingPct,
      fill: palette.pending
    },
    {
      key: "completed",
      status: labels.completed || "Completed",
      count: summary.completed,
      sharePct: summary.completedPct,
      fill: palette.completed
    }
  ];
}

export function getBookingStatusChartPalette(theme = "dark") {
  if (theme === "light") {
    return {
      confirmed: "#15803D",
      pending: "#D97706",
      completed: "#0284C7",
      gold: "#9A6E00",
      grid: "rgba(139, 98, 0, 0.16)",
      axis: "#57534E",
      tooltipBg: "#FFFFFF",
      tooltipBorder: "rgba(154, 110, 0, 0.36)",
      tooltipText: "#1C1917"
    };
  }
  return {
    confirmed: "#22C55E",
    pending: "#F59E0B",
    completed: "#38BDF8",
    gold: "#D4AF37",
    grid: "rgba(212, 175, 55, 0.18)",
    axis: "#B8B0A0",
    tooltipBg: "#141414",
    tooltipBorder: "rgba(212, 175, 55, 0.48)",
    tooltipText: "#F5F5F4"
  };
}

/**
 * Builds descriptive legend items with exact 30-day counts, percentage shares,
 * color swatches, and clear user-facing descriptions for Confirmed, Pending, and Completed.
 */
export function buildBookingStatusLegendItems(
  summary = {},
  { theme = "dark", labels = {} } = {}
) {
  const palette = getBookingStatusChartPalette(theme);
  const total = Math.max(0, Number(summary?.total || 0));
  const confirmed = Math.max(0, Number(summary?.confirmed || 0));
  const pending = Math.max(0, Number(summary?.pending || 0));
  const completed = Math.max(0, Number(summary?.completed || 0));
  const pct = (count, fallback) =>
    fallback !== undefined ? fallback : total > 0 ? Math.round((count / total) * 100) : 0;

  return [
    {
      key: "confirmed",
      label: labels.confirmed || "Confirmed",
      description: labels.confirmedDesc || "Approved by Studio Admin & slot reserved",
      count: confirmed,
      sharePct: pct(confirmed, summary?.confirmedPct),
      color: palette.confirmed
    },
    {
      key: "pending",
      label: labels.pending || "Pending",
      description: labels.pendingDesc || "Submitted & awaiting admin review",
      count: pending,
      sharePct: pct(pending, summary?.pendingPct),
      color: palette.pending
    },
    {
      key: "completed",
      label: labels.completed || "Completed",
      description: labels.completedDesc || "Event or session successfully completed",
      count: completed,
      sharePct: pct(completed, summary?.completedPct),
      color: palette.completed
    }
  ];
}

/**
 * Formats interactive tooltip rows with exact counts and percentage breakdowns
 * for both daily stacked segments and 30-day status distribution bars.
 */
export function buildBookingStatusTooltipData(
  { active = false, payload = [], label = "", chartMode = "daily", summary = {}, theme = "dark", labels = {} } = {}
) {
  if (!active || !Array.isArray(payload) || payload.length === 0) {
    return null;
  }
  const safeMode = normalizeBookingChartMode(chartMode);
  const palette = getBookingStatusChartPalette(theme);
  const legendItems = buildBookingStatusLegendItems(summary, { theme, labels });
  const legendByKey = new Map(legendItems.map((item) => [item.key, item]));

  if (safeMode === "distribution") {
    const entry = payload[0]?.payload || {};
    const statusKey = String(entry.key || "").toLowerCase();
    const meta = legendByKey.get(statusKey);
    const count = Math.max(0, Number(entry.count ?? payload[0]?.value ?? 0));
    const total30 = Math.max(0, Number(summary?.total || 0));
    const sharePct =
      entry.sharePct !== undefined
        ? Number(entry.sharePct)
        : total30 > 0
        ? Math.round((count / total30) * 100)
        : 0;
    return {
      mode: "distribution",
      title: entry.status || meta?.label || String(label || ""),
      subtitle: meta?.description || "",
      totalCount: total30,
      rows: [
        {
          key: statusKey || "status",
          label: entry.status || meta?.label || String(label || ""),
          color: entry.fill || meta?.color || palette.gold,
          count,
          daySharePct: sharePct,
          windowSharePct: sharePct,
          description: meta?.description || ""
        }
      ]
    };
  }

  const rowPayload = payload[0]?.payload || {};
  const dayConfirmed = Math.max(0, Number(rowPayload.confirmed || 0));
  const dayPending = Math.max(0, Number(rowPayload.pending || 0));
  const dayCompleted = Math.max(0, Number(rowPayload.completed || 0));
  const dayTotal = dayConfirmed + dayPending + dayCompleted;
  const total30 = Math.max(0, Number(summary?.total || 0));

  const statusOrder = [
    { key: "confirmed", count: dayConfirmed },
    { key: "pending", count: dayPending },
    { key: "completed", count: dayCompleted }
  ];

  const rows = statusOrder.map(({ key, count }) => {
    const meta = legendByKey.get(key);
    return {
      key,
      label: meta?.label || key,
      color: meta?.color || palette.gold,
      count,
      daySharePct: dayTotal > 0 ? Math.round((count / dayTotal) * 100) : 0,
      windowSharePct: total30 > 0 ? Math.round((count / total30) * 100) : 0,
      description: meta?.description || ""
    };
  });

  return {
    mode: "daily",
    title: rowPayload.fullDate || String(label || ""),
    subtitle: "",
    dayTotal,
    totalCount: total30,
    rows
  };
}

/**
 * Creates a custom Recharts Tooltip content renderer showing exact counts and
 * percentage breakdowns when hovering over Confirmed, Pending, or Completed segments.
 */
export function createBookingStatusTooltipRenderer(
  React,
  { chartMode = "daily", summary = {}, theme = "dark", labels = {}, hoveredStatus = null } = {}
) {
  const h = React.createElement;
  const palette = getBookingStatusChartPalette(theme);
  const totalLabel = labels.tooltipDayTotal || "Day Total";
  const shareOf30dLabel = labels.tooltipShareOf30d || "of 30-day total";
  const countUnit = labels.countLabel || "Bookings";

  return function BookingStatusTooltipContent(tooltipProps = {}) {
    const data = buildBookingStatusTooltipData({
      active: Boolean(tooltipProps.active),
      payload: tooltipProps.payload,
      label: tooltipProps.label,
      chartMode,
      summary,
      theme,
      labels
    });
    if (!data) return null;

    const cardStyle = {
      backgroundColor: palette.tooltipBg,
      border: `1px solid ${palette.tooltipBorder}`,
      borderRadius: "12px",
      color: palette.tooltipText,
      padding: "10px 12px",
      minWidth: "210px",
      maxWidth: "280px",
      fontSize: "12px",
      boxShadow: "0 12px 30px rgba(0, 0, 0, 0.42)"
    };

    if (data.mode === "distribution") {
      const row = data.rows[0];
      return h(
        "div",
        {
          className: "bst-tooltip-card",
          "data-bst-tooltip": "distribution",
          style: cardStyle
        },
        h(
          "div",
          { className: "bst-tooltip-header" },
          h("span", { className: "bst-tooltip-dot", style: { backgroundColor: row.color } }),
          h("strong", { style: { color: palette.gold } }, data.title)
        ),
        data.subtitle
          ? h("div", { className: "bst-tooltip-desc", style: { color: palette.axis } }, data.subtitle)
          : null,
        h(
          "div",
          { className: "bst-tooltip-metric-line" },
          h("span", null, `${row.count} ${countUnit}`),
          h(
            "strong",
            { className: "bst-tooltip-pct-badge", style: { color: row.color } },
            `${row.windowSharePct}% ${shareOf30dLabel}`
          )
        ),
        h(
          "div",
          { className: "bst-tooltip-mini-bar" },
          h("span", {
            className: "bst-tooltip-mini-fill",
            style: { width: `${Math.min(100, Math.max(0, row.windowSharePct))}%`, backgroundColor: row.color }
          })
        )
      );
    }

    return h(
      "div",
      {
        className: "bst-tooltip-card",
        "data-bst-tooltip": "daily",
        style: cardStyle
      },
      h(
        "div",
        { className: "bst-tooltip-header bst-tooltip-header-split" },
        h("strong", { style: { color: palette.gold } }, data.title),
        h(
          "span",
          { className: "bst-tooltip-total-pill", style: { color: palette.axis } },
          `${totalLabel}: ${data.dayTotal}`
        )
      ),
      h(
        "div",
        { className: "bst-tooltip-rows" },
        ...data.rows.map((row) => {
          const isFocused = hoveredStatus && hoveredStatus === row.key;
          return h(
            "div",
            {
              key: `tt-${row.key}`,
              className: `bst-tooltip-row ${isFocused ? "is-focused" : ""}`,
              "data-tooltip-status": row.key
            },
            h(
              "span",
              { className: "bst-tooltip-row-label" },
              h("span", { className: "bst-tooltip-dot", style: { backgroundColor: row.color } }),
              h("span", null, row.label)
            ),
            h(
              "span",
              { className: "bst-tooltip-row-values" },
              h("strong", null, String(row.count)),
              h(
                "span",
                { className: "bst-tooltip-row-pct", style: { color: palette.axis } },
                `(${row.daySharePct}%)`
              )
            )
          );
        })
      )
    );
  };
}

/**
 * Creates a descriptive, interactive Recharts Legend renderer detailing Confirmed,
 * Pending, and Completed segments with live 30-day counts, percentages, and descriptions.
 */
export function createBookingStatusLegendRenderer(
  React,
  { summary = {}, theme = "dark", labels = {}, hoveredStatus = null, onHoverStatus = null } = {}
) {
  const h = React.createElement;
  const legendItems = buildBookingStatusLegendItems(summary, { theme, labels });
  const legendAria = labels.legendAria || "Booking status legend";

  return function BookingStatusDescriptiveLegend() {
    return h(
      "div",
      {
        className: "bst-descriptive-legend",
        role: "list",
        "aria-label": legendAria,
        "data-bst-descriptive-legend": "true"
      },
      ...legendItems.map((item) => {
        const isActive = hoveredStatus === item.key;
        const isDimmed = Boolean(hoveredStatus) && hoveredStatus !== item.key;
        return h(
          "div",
          {
            key: `legend-${item.key}`,
            role: "listitem",
            tabIndex: 0,
            className: `bst-legend-card is-${item.key} ${isActive ? "is-highlighted" : ""} ${isDimmed ? "is-dimmed" : ""}`,
            "data-legend-status": item.key,
            onMouseEnter: onHoverStatus ? () => onHoverStatus(item.key) : undefined,
            onMouseLeave: onHoverStatus ? () => onHoverStatus(null) : undefined,
            onFocus: onHoverStatus ? () => onHoverStatus(item.key) : undefined,
            onBlur: onHoverStatus ? () => onHoverStatus(null) : undefined
          },
          h(
            "div",
            { className: "bst-legend-card-top" },
            h("span", { className: "bst-legend-swatch", style: { backgroundColor: item.color }, "aria-hidden": "true" }),
            h("strong", { className: "bst-legend-name" }, item.label),
            h("span", { className: "bst-legend-stat" }, `${item.count} (${item.sharePct}%)`)
          ),
          h("p", { className: "bst-legend-desc" }, item.description)
        );
      })
    );
  };
}

function buildRechartsBookingStatusTree(
  React,
  Recharts,
  {
    series = [],
    distribution = null,
    summary = null,
    chartMode = "daily",
    theme = "dark",
    labels = {},
    hoveredStatus = null,
    onHoverStatus = null
  } = {}
) {
  const h = React.createElement;
  const {
    ResponsiveContainer,
    BarChart,
    Bar,
    Cell,
    CartesianGrid,
    XAxis,
    YAxis,
    Tooltip,
    Legend
  } = Recharts;

  const safeMode = normalizeBookingChartMode(chartMode);
  const palette = getBookingStatusChartPalette(theme);
  const resolvedSummary = summary || summarizeBookingStatus30DaySeries(series);
  const confirmedLabel = labels.confirmed || "Confirmed";
  const pendingLabel = labels.pending || "Pending";
  const completedLabel = labels.completed || "Completed";
  const countLabel = labels.countLabel || "Bookings";

  const tooltipStyle = {
    backgroundColor: palette.tooltipBg,
    border: `1px solid ${palette.tooltipBorder}`,
    borderRadius: "12px",
    color: palette.tooltipText,
    fontSize: "12px",
    boxShadow: "0 10px 26px rgba(0, 0, 0, 0.35)"
  };

  const tooltipRenderer = createBookingStatusTooltipRenderer(React, {
    chartMode: safeMode,
    summary: resolvedSummary,
    theme,
    labels,
    hoveredStatus
  });
  const legendRenderer = createBookingStatusLegendRenderer(React, {
    summary: resolvedSummary,
    theme,
    labels,
    hoveredStatus,
    onHoverStatus
  });

  const cursorFill =
    theme === "light" ? "rgba(154, 110, 0, 0.08)" : "rgba(212, 175, 55, 0.1)";

  const getSegmentOpacity = (statusKey) =>
    hoveredStatus && hoveredStatus !== statusKey ? 0.32 : 1;

  if (safeMode === "distribution") {
    const distData = Array.isArray(distribution)
      ? distribution
      : buildBookingStatus30DayDistribution(series, { theme, labels });
    const cellNodes = Cell
      ? distData.map((entry) =>
          h(Cell, {
            key: `cell-${entry.key}`,
            fill: entry.fill,
            fillOpacity: getSegmentOpacity(entry.key)
          })
        )
      : [];

    return h(
      "div",
      {
        className: "bst-recharts-wrap",
        "data-recharts-chart": "booking-status-30d",
        "data-recharts-mode": "distribution"
      },
      h(
        ResponsiveContainer,
        { width: "100%", height: 270, minWidth: 180 },
        h(
          BarChart,
          {
            data: distData,
            margin: { top: 10, right: 16, left: -8, bottom: 4 }
          },
          h(CartesianGrid, {
            key: "bst-dist-grid",
            strokeDasharray: "3 3",
            vertical: false,
            stroke: palette.grid
          }),
          h(XAxis, {
            key: "bst-dist-xaxis",
            dataKey: "status",
            tick: { fill: palette.axis, fontSize: 12, fontWeight: 600 },
            axisLine: { stroke: palette.grid },
            tickLine: false
          }),
          h(YAxis, {
            key: "bst-dist-yaxis",
            allowDecimals: false,
            width: 30,
            tick: { fill: palette.axis, fontSize: 11 },
            axisLine: false,
            tickLine: false
          }),
          h(Tooltip, {
            key: "bst-dist-tooltip",
            cursor: { fill: cursorFill },
            contentStyle: tooltipStyle,
            content: tooltipRenderer,
            formatter: (value, _name, item) => {
              const pct = Number(item?.payload?.sharePct || 0);
              return [`${value} (${pct}%)`, countLabel];
            }
          }),
          Legend
            ? h(Legend, {
                key: "bst-dist-legend",
                verticalAlign: "top",
                content: legendRenderer
              })
            : null,
          h(
            Bar,
            {
              key: "bar-distribution",
              dataKey: "count",
              name: countLabel,
              fill: palette.gold,
              radius: [8, 8, 0, 0],
              maxBarSize: 64,
              onMouseEnter: onHoverStatus
                ? (barData) => onHoverStatus(barData?.key || barData?.payload?.key || null)
                : undefined,
              onMouseLeave: onHoverStatus ? () => onHoverStatus(null) : undefined
            },
            ...cellNodes
          )
        )
      )
    );
  }

  const chartChildren = [
    h(CartesianGrid, {
      key: "bst-grid",
      strokeDasharray: "3 3",
      vertical: false,
      stroke: palette.grid
    }),
    h(XAxis, {
      key: "bst-xaxis",
      dataKey: "label",
      tick: { fill: palette.axis, fontSize: 11 },
      axisLine: { stroke: palette.grid },
      tickLine: false,
      minTickGap: 18
    }),
    h(YAxis, {
      key: "bst-yaxis",
      allowDecimals: false,
      width: 28,
      tick: { fill: palette.axis, fontSize: 11 },
      axisLine: false,
      tickLine: false
    }),
    h(Tooltip, {
      key: "bst-tooltip",
      cursor: { fill: cursorFill },
      contentStyle: tooltipStyle,
      content: tooltipRenderer,
      labelStyle: { color: palette.gold, fontWeight: 700, marginBottom: "4px" },
      itemStyle: { padding: "1px 0" },
      labelFormatter: (_label, payload) => payload?.[0]?.payload?.fullDate || _label
    }),
    Legend
      ? h(Legend, {
          key: "bst-legend",
          verticalAlign: "top",
          content: legendRenderer
        })
      : null,
    h(Bar, {
      key: "bar-confirmed",
      dataKey: "confirmed",
      stackId: "bookingStatus",
      name: confirmedLabel,
      fill: palette.confirmed,
      fillOpacity: getSegmentOpacity("confirmed"),
      maxBarSize: 18,
      onMouseEnter: onHoverStatus ? () => onHoverStatus("confirmed") : undefined,
      onMouseLeave: onHoverStatus ? () => onHoverStatus(null) : undefined
    }),
    h(Bar, {
      key: "bar-pending",
      dataKey: "pending",
      stackId: "bookingStatus",
      name: pendingLabel,
      fill: palette.pending,
      fillOpacity: getSegmentOpacity("pending"),
      maxBarSize: 18,
      onMouseEnter: onHoverStatus ? () => onHoverStatus("pending") : undefined,
      onMouseLeave: onHoverStatus ? () => onHoverStatus(null) : undefined
    }),
    h(Bar, {
      key: "bar-completed",
      dataKey: "completed",
      stackId: "bookingStatus",
      name: completedLabel,
      fill: palette.completed,
      fillOpacity: getSegmentOpacity("completed"),
      radius: [4, 4, 0, 0],
      maxBarSize: 18,
      onMouseEnter: onHoverStatus ? () => onHoverStatus("completed") : undefined,
      onMouseLeave: onHoverStatus ? () => onHoverStatus(null) : undefined
    })
  ].filter(Boolean);

  return h(
    "div",
    {
      className: "bst-recharts-wrap",
      "data-recharts-chart": "booking-status-30d",
      "data-recharts-mode": "daily"
    },
    h(
      ResponsiveContainer,
      { width: "100%", height: 270, minWidth: 180 },
      h(
        BarChart,
        {
          data: series,
          margin: { top: 8, right: 12, left: -8, bottom: 4 }
        },
        ...chartChildren
      )
    )
  );
}

/**
 * Builds the Recharts BarChart element tree via React.createElement (no JSX build step).
 * Supports interactive legend/segment hover spotlighting when React hooks are available,
 * and returns a clean inspectable tree in stateless environments.
 */
export function createRechartsBookingStatusBarElement(
  React,
  Recharts,
  { series = [], distribution = null, summary = null, chartMode = "daily", theme = "dark", labels = {} } = {}
) {
  if (typeof React?.useState === "function") {
    function InteractiveBookingStatusChart() {
      const [hoveredStatus, setHoveredStatus] = React.useState(null);
      return buildRechartsBookingStatusTree(React, Recharts, {
        series,
        distribution,
        summary,
        chartMode,
        theme,
        labels,
        hoveredStatus,
        onHoverStatus: setHoveredStatus
      });
    }
    return React.createElement(InteractiveBookingStatusChart, null);
  }

  return buildRechartsBookingStatusTree(React, Recharts, {
    series,
    distribution,
    summary,
    chartMode,
    theme,
    labels
  });
}

function renderFallbackDescriptiveLegendHtml(legendItems, legendAria) {
  return `
    <div class="bst-descriptive-legend" role="list" aria-label="${defaultEscapeHtml(legendAria)}" data-bst-descriptive-legend="true">
      ${legendItems
        .map(
          (item) => `
          <div class="bst-legend-card is-${defaultEscapeHtml(item.key)}" role="listitem" data-legend-status="${defaultEscapeHtml(item.key)}">
            <div class="bst-legend-card-top">
              <span class="bst-legend-swatch" style="background:${defaultEscapeHtml(item.color)}" aria-hidden="true"></span>
              <strong class="bst-legend-name">${defaultEscapeHtml(item.label)}</strong>
              <span class="bst-legend-stat">${defaultEscapeHtml(item.count)} (${defaultEscapeHtml(item.sharePct)}%)</span>
            </div>
            <p class="bst-legend-desc">${defaultEscapeHtml(item.description)}</p>
          </div>`
        )
        .join("")}
    </div>`;
}

/**
 * Offline-safe SVG bar chart fallback displaying Confirmed, Pending,
 * and Completed counts across the last 30 days with a descriptive legend
 * and native hover tooltips (<title>) showing exact counts & percentages.
 */
export function renderBookingStatusFallbackSvg(
  series = [],
  { chartMode = "daily", distribution = null, summary = null, theme = "dark", labels = {} } = {}
) {
  const safeMode = normalizeBookingChartMode(chartMode);
  const palette = getBookingStatusChartPalette(theme);
  const resolvedSummary = summary || summarizeBookingStatus30DaySeries(series);
  const legendItems = buildBookingStatusLegendItems(resolvedSummary, { theme, labels });
  const legendHtml = renderFallbackDescriptiveLegendHtml(
    legendItems,
    labels.legendAria || "Booking status legend"
  );

  const width = 620;
  const height = 220;
  const pad = { top: 22, right: 16, bottom: 32, left: 36 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const confirmedLabel = labels.confirmed || "Confirmed";
  const pendingLabel = labels.pending || "Pending";
  const completedLabel = labels.completed || "Completed";
  const countLabel = labels.countLabel || "Bookings";
  const chartTitle = defaultEscapeHtml(labels.chartTitle || "Booking Status Breakdown (Last 30 Days)");

  if (safeMode === "distribution") {
    const distData = Array.isArray(distribution)
      ? distribution
      : buildBookingStatus30DayDistribution(series, { theme, labels });
    const maxCount = Math.max(1, ...distData.map((item) => Number(item?.count || 0)));
    const slotW = plotW / Math.max(1, distData.length);
    const barW = Math.min(82, slotW * 0.48);

    const barsSvg = distData
      .map((item, idx) => {
        const val = Math.max(0, Number(item?.count || 0));
        const pct = Number(item?.sharePct || 0);
        const hPx = val > 0 ? Math.max(6, (val / maxCount) * plotH) : 0;
        const x = pad.left + idx * slotW + (slotW - barW) / 2;
        const y = pad.top + plotH - hPx;
        const cx = x + barW / 2;
        const tooltipText = defaultEscapeHtml(`${item.status}: ${val} ${countLabel} (${pct}%)`);
        return `
          ${
            hPx > 0
              ? `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${hPx.toFixed(1)}" rx="6" fill="${item.fill}"><title>${tooltipText}</title></rect>`
              : ""
          }
          <text x="${cx.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="${palette.axis}">${val} (${pct}%)</text>
          <text x="${cx.toFixed(1)}" y="${height - 10}" text-anchor="middle" font-size="12" font-weight="600" fill="${palette.axis}">${defaultEscapeHtml(item.status)}</text>
        `;
      })
      .join("");

    return `
      <div class="bst-fallback-wrap" data-recharts-fallback="booking-status-30d" data-recharts-mode="distribution">
        ${legendHtml}
        <svg class="bst-chart-fallback-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${chartTitle}">
          <line x1="${pad.left}" y1="${pad.top}" x2="${width - pad.right}" y2="${pad.top}" stroke="${palette.grid}" stroke-dasharray="3 3" />
          <line x1="${pad.left}" y1="${(pad.top + plotH / 2).toFixed(1)}" x2="${width - pad.right}" y2="${(pad.top + plotH / 2).toFixed(1)}" stroke="${palette.grid}" stroke-dasharray="3 3" />
          <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${width - pad.right}" y2="${pad.top + plotH}" stroke="${palette.grid}" />
          ${barsSvg}
          <text x="${pad.left - 8}" y="${pad.top + 4}" text-anchor="end" font-size="11" fill="${palette.axis}">${maxCount}</text>
          <text x="${pad.left - 8}" y="${pad.top + plotH + 4}" text-anchor="end" font-size="11" fill="${palette.axis}">0</text>
        </svg>
      </div>`;
  }

  const count = Math.max(1, series.length);
  const maxDayTotal = Math.max(1, ...series.map((p) => Number(p?.total || 0)));
  const slotW = plotW / count;
  const barW = Math.max(4, Math.min(14, slotW * 0.65));

  const barsSvg = series
    .map((pt, i) => {
      const x = pad.left + i * slotW + (slotW - barW) / 2;
      let currentY = pad.top + plotH;
      const dayTotal =
        Math.max(0, Number(pt?.confirmed || 0)) +
        Math.max(0, Number(pt?.pending || 0)) +
        Math.max(0, Number(pt?.completed || 0));
      const segments = [
        { val: Number(pt?.confirmed || 0), label: confirmedLabel, color: palette.confirmed },
        { val: Number(pt?.pending || 0), label: pendingLabel, color: palette.pending },
        { val: Number(pt?.completed || 0), label: completedLabel, color: palette.completed }
      ];
      return segments
        .map((seg) => {
          if (seg.val <= 0) return "";
          const hPx = (seg.val / maxDayTotal) * plotH;
          const pct = dayTotal > 0 ? Math.round((seg.val / dayTotal) * 100) : 0;
          currentY -= hPx;
          const segTitle = defaultEscapeHtml(
            `${pt.fullDate || pt.label} — ${seg.label}: ${seg.val} (${pct}%)`
          );
          return `<rect x="${x.toFixed(1)}" y="${currentY.toFixed(1)}" width="${barW.toFixed(1)}" height="${hPx.toFixed(1)}" rx="2" fill="${seg.color}"><title>${segTitle}</title></rect>`;
        })
        .join("");
    })
    .join("");

  const tickIndices = [...new Set([0, Math.floor(count / 3), Math.floor((2 * count) / 3), count - 1])]
    .filter((i) => i >= 0 && i < series.length);

  return `
    <div class="bst-fallback-wrap" data-recharts-fallback="booking-status-30d" data-recharts-mode="daily">
      ${legendHtml}
      <svg class="bst-chart-fallback-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${chartTitle}">
        <line x1="${pad.left}" y1="${pad.top}" x2="${width - pad.right}" y2="${pad.top}" stroke="${palette.grid}" stroke-dasharray="3 3" />
        <line x1="${pad.left}" y1="${(pad.top + plotH / 2).toFixed(1)}" x2="${width - pad.right}" y2="${(pad.top + plotH / 2).toFixed(1)}" stroke="${palette.grid}" stroke-dasharray="3 3" />
        <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${width - pad.right}" y2="${pad.top + plotH}" stroke="${palette.grid}" />
        ${barsSvg}
        <text x="${pad.left - 8}" y="${pad.top + 4}" text-anchor="end" font-size="11" fill="${palette.axis}">${maxDayTotal}</text>
        <text x="${pad.left - 8}" y="${pad.top + plotH + 4}" text-anchor="end" font-size="11" fill="${palette.axis}">0</text>
        ${tickIndices
          .map(
            (idx) =>
              `<text x="${(pad.left + idx * slotW + slotW / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="11" fill="${palette.axis}">${defaultEscapeHtml(series[idx].label)}</text>`
          )
          .join("")}
      </svg>
    </div>`;
}

export function renderBookingStatusChartMetricsHtml(
  summary,
  { t = (k) => k, escapeHtml = defaultEscapeHtml } = {}
) {
  const total = Math.max(0, Number(summary?.total || 0));
  const confirmed = Math.max(0, Number(summary?.confirmed || 0));
  const pending = Math.max(0, Number(summary?.pending || 0));
  const completed = Math.max(0, Number(summary?.completed || 0));
  const confirmedPct =
    summary?.confirmedPct ?? (total > 0 ? Math.round((confirmed / total) * 100) : 0);
  const pendingPct =
    summary?.pendingPct ?? (total > 0 ? Math.round((pending / total) * 100) : 0);
  const completedPct =
    summary?.completedPct ?? (total > 0 ? Math.round((completed / total) * 100) : 0);

  const distBarHtml =
    total > 0
      ? `
      <div class="bst-chart-dist-bar" role="img" aria-label="${escapeHtml(t("bstChartTitle"))}">
        ${confirmed > 0 ? `<span class="bst-dist-seg is-confirmed" style="flex:${confirmed}" title="${escapeHtml(`${t("bstBadgeConfirmed")}: ${confirmed} (${confirmedPct}%)`)}"></span>` : ""}
        ${pending > 0 ? `<span class="bst-dist-seg is-pending" style="flex:${pending}" title="${escapeHtml(`${t("bstBadgePending")}: ${pending} (${pendingPct}%)`)}"></span>` : ""}
        ${completed > 0 ? `<span class="bst-dist-seg is-completed" style="flex:${completed}" title="${escapeHtml(`${t("bstBadgeCompleted")}: ${completed} (${completedPct}%)`)}"></span>` : ""}
      </div>`
      : "";

  return `
    <div class="bst-chart-kpi is-confirmed">
      <span class="bst-chart-kpi-label">${escapeHtml(t("bstBadgeConfirmed"))}</span>
      <div class="bst-chart-kpi-row">
        <strong class="bst-chart-kpi-value">${escapeHtml(confirmed)}</strong>
        <span class="bst-chart-kpi-pct">${escapeHtml(confirmedPct)}%</span>
      </div>
    </div>
    <div class="bst-chart-kpi is-pending">
      <span class="bst-chart-kpi-label">${escapeHtml(t("bstBadgePending"))}</span>
      <div class="bst-chart-kpi-row">
        <strong class="bst-chart-kpi-value">${escapeHtml(pending)}</strong>
        <span class="bst-chart-kpi-pct">${escapeHtml(pendingPct)}%</span>
      </div>
    </div>
    <div class="bst-chart-kpi is-completed">
      <span class="bst-chart-kpi-label">${escapeHtml(t("bstBadgeCompleted"))}</span>
      <div class="bst-chart-kpi-row">
        <strong class="bst-chart-kpi-value">${escapeHtml(completed)}</strong>
        <span class="bst-chart-kpi-pct">${escapeHtml(completedPct)}%</span>
      </div>
    </div>
    <div class="bst-chart-kpi is-total">
      <span class="bst-chart-kpi-label">${escapeHtml(t("bstChartWindowBadge"))}</span>
      <div class="bst-chart-kpi-row">
        <strong class="bst-chart-kpi-value">${escapeHtml(total)}</strong>
      </div>
    </div>
    ${distBarHtml}`;
}

export function unmountBookingStatusChart(chartHostEl) {
  if (!chartHostEl) return;
  const nextSeq = (bookingStatusChartMountSeq.get(chartHostEl) || 0) + 1;
  bookingStatusChartMountSeq.set(chartHostEl, nextSeq);
  const existingRoot = bookingStatusChartRoots.get(chartHostEl);
  if (existingRoot && typeof existingRoot.unmount === "function") {
    try {
      existingRoot.unmount();
    } catch {
      // Ignore unmount errors on detached nodes
    }
    bookingStatusChartRoots.delete(chartHostEl);
  }
  chartHostEl.innerHTML = "";
}

/**
 * Mounts or updates the Recharts 30-day Booking Status BarChart inside My Portal (#view-portal).
 */
export async function mountBookingStatusChart(
  chartHostEl,
  {
    bookings = [],
    metricsEl = null,
    statusEl = null,
    days = BOOKING_STATUS_CHART_DAYS,
    chartMode = "daily",
    theme = "dark",
    lang = "en",
    now = new Date(),
    t = (k) => k,
    escapeHtml = defaultEscapeHtml,
    loaders = null
  } = {}
) {
  const safeMode = normalizeBookingChartMode(chartMode);
  const series = buildBookingStatus30DaySeries(bookings, { days, now, lang });
  const summary = summarizeBookingStatus30DaySeries(series);

  const labels = {
    chartTitle: t("bstChartTitle"),
    confirmed: t("bstBadgeConfirmed"),
    pending: t("bstBadgePending"),
    completed: t("bstBadgeCompleted"),
    confirmedDesc: t("bstLegendConfirmedDesc"),
    pendingDesc: t("bstLegendPendingDesc"),
    completedDesc: t("bstLegendCompletedDesc"),
    legendAria: t("bstLegendAria"),
    tooltipDayTotal: t("bstTooltipDayTotal"),
    tooltipShareOf30d: t("bstTooltipShareOf30d"),
    countLabel: t("bstChartDistributionCountLabel")
  };
  const distribution = buildBookingStatus30DayDistribution(series, { theme, labels });
  const legendItems = buildBookingStatusLegendItems(summary, { theme, labels });

  if (metricsEl) {
    metricsEl.innerHTML = renderBookingStatusChartMetricsHtml(summary, { t, escapeHtml });
  }

  if (!chartHostEl) {
    return { engine: "none", chartMode: safeMode, series, distribution, legendItems, summary };
  }

  const mountSeq = (bookingStatusChartMountSeq.get(chartHostEl) || 0) + 1;
  bookingStatusChartMountSeq.set(chartHostEl, mountSeq);
  const isStale = () =>
    chartHostEl.isConnected === false ||
    bookingStatusChartMountSeq.get(chartHostEl) !== mountSeq;

  try {
    const { React, createRoot, Recharts } = await loadRechartsRuntime(loaders);
    if (isStale()) {
      return { engine: "aborted", chartMode: safeMode, series, distribution, legendItems, summary };
    }
    if (!Recharts?.BarChart || !Recharts?.Bar) {
      throw new Error("Recharts BarChart exports missing");
    }
    let root = bookingStatusChartRoots.get(chartHostEl);
    if (!root) {
      chartHostEl.innerHTML = "";
      root = createRoot(chartHostEl);
      bookingStatusChartRoots.set(chartHostEl, root);
    }
    const element = createRechartsBookingStatusBarElement(React, Recharts, {
      series,
      distribution,
      summary,
      chartMode: safeMode,
      theme,
      labels
    });
    root.render(element);
    if (statusEl) {
      statusEl.textContent =
        summary.total > 0 ? t("bstChartPoweredBy") : t("bstChartEmptyHint");
    }
    return { engine: "recharts", chartMode: safeMode, series, distribution, legendItems, summary };
  } catch {
    if (isStale()) {
      return { engine: "aborted", chartMode: safeMode, series, distribution, legendItems, summary };
    }
    const existingRoot = bookingStatusChartRoots.get(chartHostEl);
    if (existingRoot && typeof existingRoot.unmount === "function") {
      try {
        existingRoot.unmount();
      } catch {
        // Ignore unmount errors
      }
      bookingStatusChartRoots.delete(chartHostEl);
    }
    chartHostEl.innerHTML = renderBookingStatusFallbackSvg(series, {
      chartMode: safeMode,
      distribution,
      summary,
      theme,
      labels
    });
    if (statusEl) {
      statusEl.textContent = t("bstChartOfflineFallback");
    }
    return { engine: "svg-fallback", chartMode: safeMode, series, distribution, legendItems, summary };
  }
}
