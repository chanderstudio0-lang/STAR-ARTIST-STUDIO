import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMonthlyRevenueAndBookingSeries,
  summarizeMonthlyAnalytics,
  createRechartsMonthlyAnalyticsElement,
  renderMonthlyAnalyticsFallbackSvg
} from "../js/admin-monthly-analytics.js";

test("buildMonthlyRevenueAndBookingSeries aggregates monthly revenue net of refunds and booking counts", () => {
  const now = new Date(Date.UTC(2026, 11, 8)); // Dec 8, 2026
  const bookings = [
    { id: "b1", status: "Confirmed", createdAt: "2026-12-02T10:00:00Z" },
    { id: "b2", status: "Pending", createdAt: "2026-12-04T10:00:00Z" },
    { id: "b3", status: "Cancelled", createdAt: "2026-12-05T10:00:00Z" },
    { id: "b4", status: "Completed", createdAt: "2026-11-15T10:00:00Z" }
  ];
  const payments = [
    { id: "p1", paymentStatus: "Fully Paid", verifiedAmount: 30000, verifiedAt: "2026-12-03T10:00:00Z" },
    {
      id: "p2",
      paymentStatus: "Partially Paid",
      paidAmount: 15000,
      refundStatus: "Refund Processed",
      refundAmount: 5000,
      verifiedAt: "2026-12-04T10:00:00Z"
    },
    { id: "p3", paymentStatus: "Payment Verified", verifiedAmount: 20000, verifiedAt: "2026-11-18T10:00:00Z" },
    { id: "p4", paymentStatus: "Payment Rejected", paidAmount: 50000, verifiedAt: "2026-12-04T10:00:00Z" }
  ];

  const series = buildMonthlyRevenueAndBookingSeries(bookings, payments, {
    months: 6,
    now,
    utc: true
  });
  assert.equal(series.length, 6);

  const nov = series.find((p) => p.monthKey === "2026-11");
  assert.equal(nov.revenueInr, 20000);
  assert.equal(nov.bookingVolume, 1);

  const dec = series.find((p) => p.monthKey === "2026-12");
  assert.equal(dec.revenueInr, 40000);
  assert.equal(dec.bookingVolume, 2);
  assert.equal(dec.confirmedBookings, 1);
  assert.equal(dec.pendingBookings, 1);
  assert.equal(dec.cancelledBookings, 1);

  const summary = summarizeMonthlyAnalytics(series);
  assert.equal(summary.totalRevenue, 60000);
  assert.equal(summary.totalBookings, 3);
  assert.equal(summary.avgRevenuePerBooking, 20000);
  assert.equal(summary.momPercent, 100);
  assert.equal(summary.momDirection, "up");
});

test("createRechartsMonthlyAnalyticsElement builds ComposedChart combined view, Split AreaChart+BarChart view, and SVG fallbacks", () => {
  const fakeReact = {
    createElement(type, props, ...children) {
      return { type, props: props || {}, children };
    }
  };
  const fakeRecharts = {
    ResponsiveContainer: "ResponsiveContainer",
    ComposedChart: "ComposedChart",
    AreaChart: "AreaChart",
    Area: "Area",
    BarChart: "BarChart",
    Bar: "Bar",
    CartesianGrid: "CartesianGrid",
    XAxis: "XAxis",
    YAxis: "YAxis",
    Tooltip: "Tooltip",
    Legend: "Legend"
  };

  const series = buildMonthlyRevenueAndBookingSeries([], [], {
    months: 6,
    now: new Date(Date.UTC(2026, 11, 8)),
    utc: true
  });

  // Default: Combined dual-axis Recharts ComposedChart
  const combinedTree = createRechartsMonthlyAnalyticsElement(fakeReact, fakeRecharts, { series });
  assert.equal(combinedTree.props["data-monthly-chart"], "combined");
  const responsiveContainer = combinedTree.children[1];
  assert.equal(responsiveContainer.type, "ResponsiveContainer");
  const composedChart = responsiveContainer.children[0];
  assert.equal(composedChart.type, "ComposedChart");
  const yAxes = composedChart.children.filter((child) => child?.type === "YAxis");
  assert.equal(yAxes.length, 2);
  assert.equal(yAxes[0].props.yAxisId, "revenue");
  assert.equal(yAxes[1].props.yAxisId, "volume");
  assert.equal(yAxes[1].props.orientation, "right");

  // Split: Separate AreaChart + BarChart panels
  const splitTree = createRechartsMonthlyAnalyticsElement(fakeReact, fakeRecharts, {
    series,
    viewMode: "split"
  });
  assert.equal(splitTree.props.className, "payment-trends-grid");
  assert.equal(splitTree.children.length, 2);
  assert.equal(splitTree.children[0].props["data-monthly-chart"], "revenue");
  assert.equal(splitTree.children[1].props["data-monthly-chart"], "volume");

  // SVG fallbacks for both modes
  const combinedSvg = renderMonthlyAnalyticsFallbackSvg(series, { theme: "dark", viewMode: "combined" });
  assert.ok(combinedSvg.includes('data-monthly-chart="combined"'));
  const splitSvg = renderMonthlyAnalyticsFallbackSvg(series, { theme: "dark", viewMode: "split" });
  assert.ok(splitSvg.includes('data-monthly-chart="revenue"'));
  assert.ok(splitSvg.includes('data-monthly-chart="volume"'));
});
