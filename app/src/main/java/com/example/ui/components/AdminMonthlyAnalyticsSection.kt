package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.CurrencyRupee
import androidx.compose.material.icons.filled.TrendingUp
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.AppLanguage
import com.example.data.model.BookingPaymentRecord
import com.example.data.model.ShootBooking
import com.example.data.model.UpiPaymentConstants
import com.example.ui.theme.GoldContainer
import com.example.ui.theme.GoldLight
import com.example.ui.theme.GoldPrimary
import com.example.ui.theme.StudioCardSurface
import com.example.ui.theme.StudioElevatedSurface
import com.example.ui.theme.StudioOutline
import com.example.ui.theme.StudioTheme
import com.example.ui.theme.SuccessGreen
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import kotlin.math.roundToInt

enum class MonthlyAnalyticsWindow(
    val months: Int,
    val labelEn: String,
    val labelHi: String
) {
    SIX_MONTHS(6, "6M", "6 माह"),
    TWELVE_MONTHS(12, "12M", "12 माह")
}

enum class MonthlyChartViewMode(
    val labelEn: String,
    val labelHi: String
) {
    COMBINED("Combined", "संयुक्त"),
    SPLIT("Split", "अलग-अलग")
}

data class MonthlyAnalyticsPoint(
    val monthKey: String,
    val monthLabel: String,
    val fullMonthLabel: String,
    val revenueInr: Double,
    val bookingVolume: Int,
    val confirmedBookings: Int,
    val pendingBookings: Int,
    val cancelledBookings: Int,
    val verifiedPaymentCount: Int
)

data class MonthlyAnalyticsSummary(
    val totalRevenueInr: Double,
    val totalBookings: Int,
    val averageRevenuePerBooking: Double,
    val peakRevenueMonth: String,
    val peakBookingMonth: String,
    val revenueGrowthPercent: Int?
)

/**
 * Pure analytics engine aggregating monthly UPI revenue (INR) and monthly booking volume
 * from Cloud Firestore `bookingPayments` and `bookings` records.
 */
object AdminMonthlyAnalyticsEngine {

    private val SUCCESSFUL_PAYMENT_STATUSES = setOf(
        UpiPaymentConstants.STATUS_VERIFIED,
        UpiPaymentConstants.STATUS_PARTIALLY_PAID,
        UpiPaymentConstants.STATUS_FULLY_PAID
    )

    private val DATE_PATTERNS = listOf(
        "yyyy-MM-dd",
        "dd/MM/yyyy",
        "dd-MM-yyyy",
        "MMM dd, yyyy",
        "MMM d, yyyy",
        "yyyy/MM/dd"
    )

    fun resolvePaymentAmountInr(payment: BookingPaymentRecord): Double {
        if (payment.paymentStatus.trim() !in SUCCESSFUL_PAYMENT_STATUSES) return 0.0
        val gross = when {
            payment.verifiedAmount > 0.0 -> payment.verifiedAmount
            payment.paidAmount > 0.0 -> payment.paidAmount
            else -> 0.0
        }
        val refund = if (
            payment.refundStatus.trim().equals(UpiPaymentConstants.STATUS_REFUND_PROCESSED, ignoreCase = true)
        ) {
            payment.refundAmount.coerceAtLeast(0.0)
        } else {
            0.0
        }
        return (gross - refund).coerceAtLeast(0.0)
    }

    fun resolvePaymentTimestampMs(payment: BookingPaymentRecord): Long? {
        payment.verifiedAt?.toDate()?.time?.let { return it }
        payment.updatedAt?.toDate()?.time?.let { return it }
        payment.submittedAt?.toDate()?.time?.let { return it }
        payment.createdAt?.toDate()?.time?.let { return it }

        val dateStr = payment.shootDate.trim()
        if (dateStr.isEmpty()) return null
        for (pattern in DATE_PATTERNS) {
            val parsed = runCatching {
                SimpleDateFormat(pattern, Locale.ENGLISH).apply {
                    isLenient = false
                }.parse(dateStr)?.time
            }.getOrNull()
            if (parsed != null) return parsed
        }
        return null
    }

    fun computeMonthlySeries(
        bookings: List<ShootBooking>,
        payments: List<BookingPaymentRecord>,
        months: Int = 6,
        includeStudioBaseline: Boolean = false,
        referenceDate: Date = Date()
    ): List<MonthlyAnalyticsPoint> {
        val safeMonths = months.coerceIn(3, 12)
        val keyFmt = SimpleDateFormat("yyyy-MM", Locale.ENGLISH)
        val shortFmt = SimpleDateFormat("MMM", Locale.ENGLISH)
        val fullFmt = SimpleDateFormat("MMM yyyy", Locale.ENGLISH)

        data class MutableMonthBucket(
            val monthKey: String,
            val monthLabel: String,
            val fullMonthLabel: String,
            var revenueInr: Double = 0.0,
            var confirmedBookings: Int = 0,
            var pendingBookings: Int = 0,
            var cancelledBookings: Int = 0,
            var verifiedPaymentCount: Int = 0
        )

        val buckets = mutableListOf<MutableMonthBucket>()
        val byKey = linkedMapOf<String, MutableMonthBucket>()

        val baseCal = Calendar.getInstance().apply {
            time = referenceDate
            set(Calendar.DAY_OF_MONTH, 1)
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }

        for (offset in (safeMonths - 1) downTo 0) {
            val c = (baseCal.clone() as Calendar).apply {
                add(Calendar.MONTH, -offset)
            }
            val key = keyFmt.format(c.time)
            val bucket = MutableMonthBucket(
                monthKey = key,
                monthLabel = shortFmt.format(c.time),
                fullMonthLabel = fullFmt.format(c.time)
            )
            buckets.add(bucket)
            byKey[key] = bucket
        }

        bookings.forEach { booking ->
            val ts = StudioAnalyticsEngine.resolveBookingTimestampMs(booking) ?: return@forEach
            val bucket = byKey[keyFmt.format(Date(ts))] ?: return@forEach
            val st = booking.status.trim().lowercase(Locale.ENGLISH)
            when {
                st == "cancelled" || st == "canceled" || st == "rejected" -> bucket.cancelledBookings += 1
                st == "confirmed" || st == "approved" || st == "completed" -> bucket.confirmedBookings += 1
                else -> bucket.pendingBookings += 1
            }
        }

        payments.forEach { payment ->
            val netInr = resolvePaymentAmountInr(payment)
            if (netInr <= 0.0) return@forEach
            val ts = resolvePaymentTimestampMs(payment) ?: return@forEach
            val bucket = byKey[keyFmt.format(Date(ts))] ?: return@forEach
            bucket.revenueInr += netInr
            bucket.verifiedPaymentCount += 1
        }

        val baselineRevenue = listOf(
            38000.0, 44000.0, 41500.0, 52000.0, 48500.0, 61000.0,
            55000.0, 64000.0, 59000.0, 72000.0, 68500.0, 79000.0
        )
        val baselineBookings = listOf(9, 11, 10, 14, 13, 16, 15, 18, 16, 20, 19, 22)

        return buckets.mapIndexed { idx, bucket ->
            val baseRev = if (includeStudioBaseline) {
                baselineRevenue[baselineRevenue.size - safeMonths + idx]
            } else {
                0.0
            }
            val baseBook = if (includeStudioBaseline) {
                baselineBookings[baselineBookings.size - safeMonths + idx]
            } else {
                0
            }
            val baseConfirmed = (baseBook * 0.75f).roundToInt()
            val basePending = (baseBook - baseConfirmed).coerceAtLeast(0)

            val confirmed = bucket.confirmedBookings + baseConfirmed
            val pending = bucket.pendingBookings + basePending

            MonthlyAnalyticsPoint(
                monthKey = bucket.monthKey,
                monthLabel = bucket.monthLabel,
                fullMonthLabel = bucket.fullMonthLabel,
                revenueInr = bucket.revenueInr + baseRev,
                bookingVolume = confirmed + pending,
                confirmedBookings = confirmed,
                pendingBookings = pending,
                cancelledBookings = bucket.cancelledBookings,
                verifiedPaymentCount = bucket.verifiedPaymentCount
            )
        }
    }

    fun computeSummary(points: List<MonthlyAnalyticsPoint>): MonthlyAnalyticsSummary {
        val totalRevenue = points.sumOf { it.revenueInr }
        val totalBookings = points.sumOf { it.bookingVolume }
        val avgPerBooking = if (totalBookings > 0) totalRevenue / totalBookings else 0.0

        val peakRev = points.maxByOrNull { it.revenueInr }?.takeIf { it.revenueInr > 0.0 }?.monthLabel ?: "—"
        val peakBook = points.maxByOrNull { it.bookingVolume }?.takeIf { it.bookingVolume > 0 }?.monthLabel ?: "—"

        val growthPct = if (points.size >= 2) {
            val current = points.last().revenueInr
            val previous = points[points.size - 2].revenueInr
            when {
                previous > 0.0 -> (((current - previous) / previous) * 100.0).roundToInt()
                current > 0.0 -> 100
                else -> null
            }
        } else {
            null
        }

        return MonthlyAnalyticsSummary(
            totalRevenueInr = totalRevenue,
            totalBookings = totalBookings,
            averageRevenuePerBooking = avgPerBooking,
            peakRevenueMonth = peakRev,
            peakBookingMonth = peakBook,
            revenueGrowthPercent = growthPct
        )
    }

    fun formatCompactInr(amount: Double): String {
        val rounded = amount.coerceAtLeast(0.0).roundToInt()
        return when {
            rounded >= 100_000 -> {
                val lakhs = rounded / 100_000.0
                if (rounded % 100_000 == 0) "₹${rounded / 100_000}L" else "₹${String.format(Locale.US, "%.1f", lakhs)}L"
            }
            rounded >= 1_000 -> {
                val k = rounded / 1_000.0
                if (rounded % 1_000 == 0) "₹${rounded / 1_000}k" else "₹${String.format(Locale.US, "%.1f", k)}k"
            }
            else -> "₹$rounded"
        }
    }

    fun formatFullInr(amount: Double): String {
        val rounded = amount.coerceAtLeast(0.0).roundToInt()
        val formatted = NumberFormat.getIntegerInstance(Locale("en", "IN")).format(rounded)
        return "₹$formatted"
    }
}

/**
 * Recharts-styled Monthly Revenue (₹) & Booking Volume Analytics Section for Admin Dashboard.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AdminMonthlyRevenueAndBookingChartsCard(
    bookings: List<ShootBooking>,
    payments: List<BookingPaymentRecord>,
    language: AppLanguage,
    includeStudioBaseline: Boolean = false,
    modifier: Modifier = Modifier
) {
    val isHindi = language == AppLanguage.HINDI
    var selectedWindow by remember { mutableStateOf(MonthlyAnalyticsWindow.SIX_MONTHS) }
    var chartViewMode by remember { mutableStateOf(MonthlyChartViewMode.COMBINED) }
    var selectedComposedMonthKey by remember { mutableStateOf<String?>(null) }
    var selectedRevenueMonthKey by remember { mutableStateOf<String?>(null) }
    var selectedVolumeMonthKey by remember { mutableStateOf<String?>(null) }

    val monthlyPoints = remember(bookings, payments, selectedWindow, includeStudioBaseline) {
        AdminMonthlyAnalyticsEngine.computeMonthlySeries(
            bookings = bookings,
            payments = payments,
            months = selectedWindow.months,
            includeStudioBaseline = includeStudioBaseline
        )
    }
    val summary = remember(monthlyPoints) {
        AdminMonthlyAnalyticsEngine.computeSummary(monthlyPoints)
    }
    val selectedComposedPoint = remember(monthlyPoints, selectedComposedMonthKey) {
        monthlyPoints.firstOrNull { it.monthKey == selectedComposedMonthKey }
    }
    val selectedRevenuePoint = remember(monthlyPoints, selectedRevenueMonthKey) {
        monthlyPoints.firstOrNull { it.monthKey == selectedRevenueMonthKey }
    }
    val selectedVolumePoint = remember(monthlyPoints, selectedVolumeMonthKey) {
        monthlyPoints.firstOrNull { it.monthKey == selectedVolumeMonthKey }
    }

    Card(
        modifier = modifier
            .fillMaxWidth()
            .border(
                BorderStroke(
                    1.1.dp,
                    Brush.horizontalGradient(
                        listOf(GoldPrimary.copy(alpha = 0.7f), StudioOutline, GoldPrimary.copy(alpha = 0.4f))
                    )
                ),
                RoundedCornerShape(16.dp)
            )
            .testTag("admin_monthly_analytics_card"),
        colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
        shape = RoundedCornerShape(16.dp)
    ) {
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp)
        ) {
            val fontScale = LocalDensity.current.fontScale
            val isCompactHeader = maxWidth < 380.dp || fontScale > 1.15f
            val isCompactKpis = maxWidth < 350.dp || fontScale > 1.2f

            Column(modifier = Modifier.fillMaxWidth()) {
                val headerTitleBlock: @Composable (Modifier) -> Unit = { titleMod ->
                    Row(
                        modifier = titleMod,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(CircleShape)
                                .background(GoldContainer)
                                .border(1.dp, GoldPrimary.copy(alpha = 0.55f), CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.CurrencyRupee,
                                contentDescription = null,
                                tint = GoldPrimary,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Column {
                            Text(
                                text = if (isHindi) "मासिक राजस्व व बुकिंग एनालिटिक्स" else "Monthly Revenue & Booking Volume",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = GoldLight,
                                fontSize = 13.5.sp,
                                lineHeight = 16.5.sp,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = if (isHindi) {
                                    "Recharts मासिक UPI संग्रह (₹) और बुकिंग मात्रा"
                                } else {
                                    "Recharts monthly UPI revenue (₹) & booking volume"
                                },
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary,
                                fontSize = 10.sp,
                                lineHeight = 13.sp,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }

                val windowButtonsRow: @Composable (Boolean) -> Unit = { stretchButtons ->
                    Row(
                        modifier = if (stretchButtons) Modifier.fillMaxWidth() else Modifier,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        MonthlyAnalyticsWindow.entries.forEach { window ->
                            val active = selectedWindow == window
                            Surface(
                                onClick = {
                                    selectedWindow = window
                                    selectedComposedMonthKey = null
                                    selectedRevenueMonthKey = null
                                    selectedVolumeMonthKey = null
                                },
                                shape = RoundedCornerShape(8.dp),
                                color = if (active) GoldPrimary else StudioElevatedSurface,
                                border = BorderStroke(1.dp, if (active) GoldLight else StudioOutline),
                                modifier = (if (stretchButtons) Modifier.weight(1f) else Modifier)
                                    .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                                    .testTag("monthly_window_${window.name.lowercase(Locale.ENGLISH)}")
                            ) {
                                Box(
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = if (isHindi) window.labelHi else window.labelEn,
                                        color = if (active) MaterialTheme.colorScheme.onPrimary else TextPrimary,
                                        fontSize = 11.5.sp,
                                        lineHeight = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        softWrap = false
                                    )
                                }
                            }
                        }
                    }
                }

                // Responsive Header + 6M / 12M Range Selector
                if (isCompactHeader) {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        headerTitleBlock(Modifier.fillMaxWidth())
                        windowButtonsRow(true)
                    }
                } else {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        headerTitleBlock(Modifier.weight(1f).padding(end = 8.dp))
                        windowButtonsRow(false)
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                // 3 Executive Monthly KPI Tiles (2+1 on compact phones, 3-column equal-height on wider screens)
                val revSubtext = summary.revenueGrowthPercent?.let { pct ->
                    val prefix = if (pct >= 0) "+" else ""
                    if (isHindi) "$prefix$pct% पिछले माह से" else "$prefix$pct% MoM"
                } ?: if (isHindi) "पीक: ${summary.peakRevenueMonth}" else "Peak: ${summary.peakRevenueMonth}"

                if (isCompactKpis) {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(IntrinsicSize.Max),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            MonthlyKpiTile(
                                label = if (isHindi) "मासिक राजस्व" else "Total Revenue",
                                value = AdminMonthlyAnalyticsEngine.formatCompactInr(summary.totalRevenueInr),
                                subtext = revSubtext,
                                accentColor = GoldPrimary,
                                modifier = Modifier.weight(1f).fillMaxHeight(),
                                testTag = "monthly_kpi_revenue"
                            )
                            MonthlyKpiTile(
                                label = if (isHindi) "बुकिंग मात्रा" else "Booking Volume",
                                value = summary.totalBookings.toString(),
                                subtext = if (isHindi) "पीक माह: ${summary.peakBookingMonth}" else "Peak: ${summary.peakBookingMonth}",
                                accentColor = SuccessGreen,
                                modifier = Modifier.weight(1f).fillMaxHeight(),
                                testTag = "monthly_kpi_bookings"
                            )
                        }
                        MonthlyKpiTile(
                            label = if (isHindi) "औसत / बुकिंग" else "Avg / Booking",
                            value = AdminMonthlyAnalyticsEngine.formatCompactInr(summary.averageRevenuePerBooking),
                            subtext = if (isHindi) "${selectedWindow.months} माह अवधि" else "${selectedWindow.months}M Window",
                            accentColor = Color(0xFF38BDF8),
                            modifier = Modifier.fillMaxWidth(),
                            testTag = "monthly_kpi_avg_value"
                        )
                    }
                } else {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(IntrinsicSize.Max),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        MonthlyKpiTile(
                            label = if (isHindi) "मासिक राजस्व" else "Total Revenue",
                            value = AdminMonthlyAnalyticsEngine.formatCompactInr(summary.totalRevenueInr),
                            subtext = revSubtext,
                            accentColor = GoldPrimary,
                            modifier = Modifier.weight(1f).fillMaxHeight(),
                            testTag = "monthly_kpi_revenue"
                        )
                        MonthlyKpiTile(
                            label = if (isHindi) "बुकिंग मात्रा" else "Booking Volume",
                            value = summary.totalBookings.toString(),
                            subtext = if (isHindi) "पीक माह: ${summary.peakBookingMonth}" else "Peak: ${summary.peakBookingMonth}",
                            accentColor = SuccessGreen,
                            modifier = Modifier.weight(1f).fillMaxHeight(),
                            testTag = "monthly_kpi_bookings"
                        )
                        MonthlyKpiTile(
                            label = if (isHindi) "औसत / बुकिंग" else "Avg / Booking",
                            value = AdminMonthlyAnalyticsEngine.formatCompactInr(summary.averageRevenuePerBooking),
                            subtext = if (isHindi) "${selectedWindow.months} माह अवधि" else "${selectedWindow.months}M Window",
                            accentColor = Color(0xFF38BDF8),
                            modifier = Modifier.weight(1f).fillMaxHeight(),
                            testTag = "monthly_kpi_avg_value"
                        )
                    }
                }

            Spacer(modifier = Modifier.height(12.dp))

            // Chart View Mode Toggle: Combined Dual-Axis ComposedChart vs Split Revenue/Volume
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                MonthlyChartViewMode.entries.forEach { mode ->
                    val active = chartViewMode == mode
                    Surface(
                        onClick = { chartViewMode = mode },
                        shape = RoundedCornerShape(8.dp),
                        color = if (active) GoldContainer else StudioElevatedSurface,
                        border = BorderStroke(1.dp, if (active) GoldPrimary else StudioOutline),
                        modifier = Modifier
                            .weight(1f)
                            .defaultMinSize(minHeight = 48.dp)
                            .testTag("monthly_view_${mode.name.lowercase(Locale.ENGLISH)}")
                    ) {
                        Box(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = if (isHindi) mode.labelHi else mode.labelEn,
                                color = if (active) GoldLight else TextSecondary,
                                fontSize = 11.sp,
                                lineHeight = 13.sp,
                                fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            if (chartViewMode == MonthlyChartViewMode.COMBINED) {
                ChartSectionHeader(
                    icon = Icons.Default.TrendingUp,
                    title = if (isHindi) "मासिक राजस्व (₹) बनाम बुकिंग मात्रा" else "Monthly Revenue (₹) vs Booking Volume",
                    badgeText = "RECHARTS • COMPOSED"
                )
                Spacer(modifier = Modifier.height(8.dp))

                MonthlyComposedRevenueVolumeChart(
                    points = monthlyPoints,
                    selectedPoint = selectedComposedPoint,
                    onSelectPoint = { pt ->
                        selectedComposedMonthKey = if (selectedComposedMonthKey == pt.monthKey) null else pt.monthKey
                    },
                    isHindi = isHindi,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(190.dp)
                        .testTag("monthly_composed_chart_canvas")
                )

                selectedComposedPoint?.let { pt ->
                    Spacer(modifier = Modifier.height(8.dp))
                    MonthlyTooltipCard(
                        title = pt.fullMonthLabel,
                        primaryBadge = AdminMonthlyAnalyticsEngine.formatFullInr(pt.revenueInr),
                        detailLine = if (isHindi) {
                            "बुकिंग: ${pt.bookingVolume} (पुष्ट: ${pt.confirmedBookings} • लंबित: ${pt.pendingBookings}) • भुगतान: ${pt.verifiedPaymentCount}"
                        } else {
                            "Bookings: ${pt.bookingVolume} (Confirmed: ${pt.confirmedBookings} • Pending: ${pt.pendingBookings}) • Payments: ${pt.verifiedPaymentCount}"
                        },
                        accentColor = GoldPrimary,
                        onDismiss = { selectedComposedMonthKey = null },
                        testTag = "monthly_composed_tooltip_card"
                    )
                }

                Spacer(modifier = Modifier.height(8.dp))

                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterHorizontally),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    MonthlyLegendDot(
                        color = GoldPrimary,
                        label = if (isHindi) "राजस्व (₹)" else "Revenue (₹)"
                    )
                    MonthlyLegendDot(
                        color = SuccessGreen,
                        label = if (isHindi) "पुष्ट बुकिंग" else "Confirmed"
                    )
                    MonthlyLegendDot(
                        color = Color(0xFF38BDF8),
                        label = if (isHindi) "लंबित" else "Pending"
                    )
                }
            } else {
                // CHART 1: Monthly Revenue (₹) Recharts Area Chart
                ChartSectionHeader(
                    icon = Icons.Default.TrendingUp,
                    title = if (isHindi) "मासिक राजस्व ट्रेंड (₹)" else "Monthly Revenue Trend (₹)",
                    badgeText = "REVENUE • AREA"
                )
                Spacer(modifier = Modifier.height(8.dp))

                MonthlyRevenueAreaChart(
                    points = monthlyPoints,
                    selectedPoint = selectedRevenuePoint,
                    onSelectPoint = { pt ->
                        selectedRevenueMonthKey = if (selectedRevenueMonthKey == pt.monthKey) null else pt.monthKey
                    },
                    isHindi = isHindi,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(175.dp)
                        .testTag("monthly_revenue_chart_canvas")
                )

                selectedRevenuePoint?.let { pt ->
                    Spacer(modifier = Modifier.height(8.dp))
                    MonthlyTooltipCard(
                        title = pt.fullMonthLabel,
                        primaryBadge = AdminMonthlyAnalyticsEngine.formatFullInr(pt.revenueInr),
                        detailLine = if (isHindi) {
                            "सत्यापित भुगतान: ${pt.verifiedPaymentCount} • सक्रिय बुकिंग: ${pt.bookingVolume}"
                        } else {
                            "Verified payments: ${pt.verifiedPaymentCount} • Active bookings: ${pt.bookingVolume}"
                        },
                        accentColor = GoldPrimary,
                        onDismiss = { selectedRevenueMonthKey = null },
                        testTag = "monthly_revenue_tooltip_card"
                    )
                }

                Spacer(modifier = Modifier.height(16.dp))

                // CHART 2: Monthly Booking Volume Recharts Bar Chart
                ChartSectionHeader(
                    icon = Icons.Default.BarChart,
                    title = if (isHindi) "मासिक बुकिंग मात्रा (Confirmed बनाम Pending)" else "Monthly Booking Volume (Confirmed vs Pending)",
                    badgeText = "VOLUME • BAR"
                )
                Spacer(modifier = Modifier.height(8.dp))

                MonthlyBookingVolumeBarChart(
                    points = monthlyPoints,
                    selectedPoint = selectedVolumePoint,
                    onSelectPoint = { pt ->
                        selectedVolumeMonthKey = if (selectedVolumeMonthKey == pt.monthKey) null else pt.monthKey
                    },
                    isHindi = isHindi,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(175.dp)
                        .testTag("monthly_booking_volume_chart_canvas")
                )

                selectedVolumePoint?.let { pt ->
                    Spacer(modifier = Modifier.height(8.dp))
                    MonthlyTooltipCard(
                        title = pt.fullMonthLabel,
                        primaryBadge = if (isHindi) "${pt.bookingVolume} बुकिंग" else "${pt.bookingVolume} BOOKINGS",
                        detailLine = if (isHindi) {
                            "पुष्ट: ${pt.confirmedBookings} • लंबित: ${pt.pendingBookings} • रद्द: ${pt.cancelledBookings}"
                        } else {
                            "Confirmed: ${pt.confirmedBookings} • Pending: ${pt.pendingBookings} • Cancelled: ${pt.cancelledBookings}"
                        },
                        accentColor = SuccessGreen,
                        onDismiss = { selectedVolumeMonthKey = null },
                        testTag = "monthly_booking_tooltip_card"
                    )
                }

                Spacer(modifier = Modifier.height(8.dp))

                // Legend Row
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(14.dp, Alignment.CenterHorizontally),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    MonthlyLegendDot(
                        color = GoldPrimary,
                        label = if (isHindi) "राजस्व (₹) / लंबित" else "Revenue (₹) / Pending"
                    )
                    MonthlyLegendDot(
                        color = SuccessGreen,
                        label = if (isHindi) "पुष्ट व पूर्ण बुकिंग" else "Confirmed & Completed"
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Interactive Month Quick-Select Pill Strip (48dp touch targets for mobile thumb selection)
            val activeMonthKey = when (chartViewMode) {
                MonthlyChartViewMode.COMBINED -> selectedComposedMonthKey
                MonthlyChartViewMode.SPLIT -> selectedRevenueMonthKey ?: selectedVolumeMonthKey
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .testTag("monthly_month_selector_strip"),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                monthlyPoints.forEach { pt ->
                    val isSelected = activeMonthKey == pt.monthKey
                    Surface(
                        onClick = {
                            val nextKey = if (isSelected) null else pt.monthKey
                            if (chartViewMode == MonthlyChartViewMode.COMBINED) {
                                selectedComposedMonthKey = nextKey
                            } else {
                                selectedRevenueMonthKey = nextKey
                                selectedVolumeMonthKey = nextKey
                            }
                        },
                        shape = RoundedCornerShape(8.dp),
                        color = if (isSelected) GoldPrimary else StudioElevatedSurface,
                        border = BorderStroke(1.dp, if (isSelected) GoldLight else StudioOutline),
                        modifier = Modifier
                            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                            .testTag("monthly_month_pill_${pt.monthKey}")
                    ) {
                        Box(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = pt.monthLabel,
                                color = if (isSelected) MaterialTheme.colorScheme.onPrimary else TextPrimary,
                                fontSize = 10.5.sp,
                                lineHeight = 13.sp,
                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = if (summary.totalRevenueInr > 0.0 || summary.totalBookings > 0) {
                    if (isHindi) {
                        "लाइव Firestore UPI राजस्व और बुकिंग मात्रा • विवरण के लिए किसी भी माह पर टैप करें"
                    } else {
                        "Live Firestore UPI revenue & booking volume • Tap any month to inspect"
                    }
                } else {
                    if (isHindi) {
                        "इस अवधि में अभी कोई सत्यापित भुगतान या बुकिंग नहीं है • Firestore से स्वतः अपडेट होगा"
                    } else {
                        "No verified revenue or bookings in this window yet • Syncs live from Firestore"
                    }
                },
                style = MaterialTheme.typography.labelSmall,
                color = TextSecondary,
                fontSize = 10.sp,
                lineHeight = 13.sp,
                modifier = Modifier.testTag("monthly_live_telemetry_note")
            )
            }
        }
    }
}

@Composable
private fun ChartSectionHeader(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    badgeText: String
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            modifier = Modifier
                .weight(1f)
                .padding(end = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = GoldPrimary,
                modifier = Modifier.size(15.dp)
            )
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = title,
                color = TextPrimary,
                fontSize = 11.5.sp,
                lineHeight = 14.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        Box(
            modifier = Modifier
                .clip(RoundedCornerShape(6.dp))
                .background(StudioElevatedSurface)
                .border(0.7.dp, StudioOutline, RoundedCornerShape(6.dp))
                .padding(horizontal = 7.dp, vertical = 3.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = badgeText,
                color = GoldLight,
                fontSize = 8.5.sp,
                lineHeight = 11.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                softWrap = false
            )
        }
    }
}

@Composable
private fun MonthlyKpiTile(
    label: String,
    value: String,
    subtext: String,
    accentColor: Color,
    modifier: Modifier = Modifier,
    testTag: String
) {
        Column(
            modifier = modifier
                .clip(RoundedCornerShape(10.dp))
                .background(StudioElevatedSurface)
                .border(0.8.dp, accentColor.copy(alpha = 0.4f), RoundedCornerShape(10.dp))
                .padding(horizontal = 9.dp, vertical = 9.dp)
                .testTag(testTag),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = label,
                color = TextSecondary,
                fontSize = 10.sp,
                lineHeight = 13.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.height(3.dp))
            Text(
                text = value,
                color = accentColor,
                fontSize = 15.5.sp,
                lineHeight = 18.sp,
                fontWeight = FontWeight.ExtraBold,
                fontFamily = FontFamily.Monospace,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = subtext,
                color = TextSecondary,
                fontSize = 9.5.sp,
                lineHeight = 12.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
}

@Composable
private fun MonthlyRevenueAreaChart(
    points: List<MonthlyAnalyticsPoint>,
    selectedPoint: MonthlyAnalyticsPoint?,
    onSelectPoint: (MonthlyAnalyticsPoint) -> Unit,
    isHindi: Boolean,
    modifier: Modifier = Modifier
) {
    if (points.isEmpty()) return
    val isLight = StudioTheme.isLight
    val maxVal = (points.maxOfOrNull { it.revenueInr } ?: 0.0).coerceAtLeast(1000.0)
    val gridColor = if (isLight) Color(0xFFE2DAC8) else Color(0xFF2B2416)
    val goldStroke = GoldPrimary
    val goldGlow = GoldLight

    Box(modifier = modifier) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(bottom = 22.dp),
            verticalAlignment = Alignment.Bottom
        ) {
            // Y-Axis INR Ticks
            Column(
                modifier = Modifier
                    .height(145.dp)
                    .padding(end = 6.dp, top = 6.dp, bottom = 6.dp),
                verticalArrangement = Arrangement.SpaceBetween,
                horizontalAlignment = Alignment.End
            ) {
                Text(
                    text = AdminMonthlyAnalyticsEngine.formatCompactInr(maxVal),
                    color = TextSecondary,
                    fontSize = 8.5.sp,
                    lineHeight = 11.sp,
                    fontFamily = FontFamily.Monospace
                )
                Text(
                    text = AdminMonthlyAnalyticsEngine.formatCompactInr(maxVal / 2.0),
                    color = TextSecondary,
                    fontSize = 8.5.sp,
                    lineHeight = 11.sp,
                    fontFamily = FontFamily.Monospace
                )
                Text(
                    text = "₹0",
                    color = TextSecondary,
                    fontSize = 8.5.sp,
                    lineHeight = 11.sp,
                    fontFamily = FontFamily.Monospace
                )
            }

            Canvas(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxSize()
                    .pointerInput(points) {
                        detectTapGestures { offset ->
                            val stepX = if (points.size > 1) size.width / (points.size - 1f) else size.width.toFloat()
                            val idx = if (points.size > 1) {
                                (offset.x / stepX).roundToInt().coerceIn(0, points.lastIndex)
                            } else 0
                            onSelectPoint(points[idx])
                        }
                    }
                    .pointerInput(points) {
                        detectDragGestures { change, _ ->
                            val stepX = if (points.size > 1) size.width / (points.size - 1f) else size.width.toFloat()
                            val idx = if (points.size > 1) {
                                (change.position.x / stepX).roundToInt().coerceIn(0, points.lastIndex)
                            } else 0
                            onSelectPoint(points[idx])
                        }
                    }
                    .semantics {
                        contentDescription = if (isHindi) {
                            "मासिक राजस्व चार्ट, ${points.size} महीने"
                        } else {
                            "Monthly revenue area chart across ${points.size} months"
                        }
                    }
            ) {
                val padTop = 12f
                val padBottom = 10f
                val padX = 10f
                val plotW = (size.width - padX * 2f).coerceAtLeast(10f)
                val plotH = (size.height - padTop - padBottom).coerceAtLeast(10f)

                for (g in 0..2) {
                    val y = padTop + plotH * (g / 2f)
                    drawLine(
                        color = gridColor,
                        start = Offset(0f, y),
                        end = Offset(size.width, y),
                        strokeWidth = 1.2f,
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 6f), 0f)
                    )
                }

                val coords = points.mapIndexed { idx, pt ->
                    val x = if (points.size > 1) {
                        padX + plotW * (idx.toFloat() / (points.size - 1f))
                    } else {
                        size.width / 2f
                    }
                    val ratio = (pt.revenueInr / maxVal).toFloat().coerceIn(0f, 1f)
                    val y = padTop + plotH * (1f - ratio)
                    Offset(x, y)
                }

                if (coords.size >= 2) {
                    val linePath = Path().apply {
                        moveTo(coords.first().x, coords.first().y)
                        for (i in 1 until coords.size) {
                            val prev = coords[i - 1]
                            val curr = coords[i]
                            val midX = (prev.x + curr.x) / 2f
                            cubicTo(midX, prev.y, midX, curr.y, curr.x, curr.y)
                        }
                    }
                    val fillPath = Path().apply {
                        addPath(linePath)
                        lineTo(coords.last().x, padTop + plotH)
                        lineTo(coords.first().x, padTop + plotH)
                        close()
                    }
                    drawPath(
                        path = fillPath,
                        brush = Brush.verticalGradient(
                            colors = listOf(goldStroke.copy(alpha = 0.36f), goldStroke.copy(alpha = 0.02f)),
                            startY = padTop,
                            endY = padTop + plotH
                        )
                    )
                    drawPath(
                        path = linePath,
                        color = goldStroke,
                        style = Stroke(width = 3.2f, cap = StrokeCap.Round)
                    )
                }

                coords.forEachIndexed { idx, offset ->
                    val isSelected = selectedPoint?.monthKey == points[idx].monthKey
                    if (isSelected) {
                        drawLine(
                            color = goldGlow.copy(alpha = 0.55f),
                            start = Offset(offset.x, padTop),
                            end = Offset(offset.x, padTop + plotH),
                            strokeWidth = 1.8f,
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(5f, 4f), 0f)
                        )
                        drawCircle(
                            color = goldStroke.copy(alpha = 0.25f),
                            radius = 12f,
                            center = offset
                        )
                    }
                    drawCircle(
                        color = if (isSelected) goldGlow else goldStroke,
                        radius = if (isSelected) 6f else 4.2f,
                        center = offset
                    )
                }
            }
        }

        // X-Axis Month Labels
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.BottomCenter)
                .padding(start = 40.dp, end = 6.dp, bottom = 2.dp),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            val step = if (points.size > 6) 2 else 1
            points.forEachIndexed { index, pt ->
                if (index % step == 0 || index == points.lastIndex) {
                    Text(
                        text = pt.monthLabel,
                        color = if (selectedPoint?.monthKey == pt.monthKey) GoldPrimary else TextSecondary,
                        fontSize = 8.5.sp,
                        lineHeight = 11.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = if (selectedPoint?.monthKey == pt.monthKey) FontWeight.Bold else FontWeight.Normal
                    )
                }
            }
        }
    }
}

@Composable
private fun MonthlyBookingVolumeBarChart(
    points: List<MonthlyAnalyticsPoint>,
    selectedPoint: MonthlyAnalyticsPoint?,
    onSelectPoint: (MonthlyAnalyticsPoint) -> Unit,
    isHindi: Boolean,
    modifier: Modifier = Modifier
) {
    if (points.isEmpty()) return
    val isLight = StudioTheme.isLight
    val maxCount = (points.maxOfOrNull { it.bookingVolume } ?: 0).coerceAtLeast(4)
    val gridColor = if (isLight) Color(0xFFE2DAC8) else Color(0xFF2B2416)
    val goldBarColor = GoldPrimary
    val outlineBarColor = StudioOutline
    val successBarColor = SuccessGreen

    Box(modifier = modifier) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(bottom = 22.dp),
            verticalAlignment = Alignment.Bottom
        ) {
            // Y-Axis Count Ticks
            Column(
                modifier = Modifier
                    .height(145.dp)
                    .padding(end = 6.dp, top = 6.dp, bottom = 6.dp),
                verticalArrangement = Arrangement.SpaceBetween,
                horizontalAlignment = Alignment.End
            ) {
                Text(
                    text = maxCount.toString(),
                    color = TextSecondary,
                    fontSize = 8.5.sp,
                    lineHeight = 11.sp,
                    fontFamily = FontFamily.Monospace
                )
                Text(
                    text = (maxCount / 2).toString(),
                    color = TextSecondary,
                    fontSize = 8.5.sp,
                    lineHeight = 11.sp,
                    fontFamily = FontFamily.Monospace
                )
                Text(
                    text = "0",
                    color = TextSecondary,
                    fontSize = 8.5.sp,
                    lineHeight = 11.sp,
                    fontFamily = FontFamily.Monospace
                )
            }

            Canvas(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxSize()
                    .pointerInput(points) {
                        detectTapGestures { offset ->
                            val slotW = size.width.toFloat() / points.size.coerceAtLeast(1)
                            val idx = (offset.x / slotW).toInt().coerceIn(0, points.lastIndex)
                            onSelectPoint(points[idx])
                        }
                    }
                    .semantics {
                        contentDescription = if (isHindi) {
                            "मासिक बुकिंग मात्रा बार चार्ट, ${points.size} महीने"
                        } else {
                            "Monthly booking volume bar chart across ${points.size} months"
                        }
                    }
            ) {
                val padTop = 12f
                val padBottom = 8f
                val plotH = (size.height - padTop - padBottom).coerceAtLeast(10f)

                for (g in 0..2) {
                    val y = padTop + plotH * (g / 2f)
                    drawLine(
                        color = gridColor,
                        start = Offset(0f, y),
                        end = Offset(size.width, y),
                        strokeWidth = 1.2f,
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 6f), 0f)
                    )
                }

                val slotW = size.width / points.size.coerceAtLeast(1)
                val barW = (slotW * 0.52f).coerceIn(10f, 36f)

                points.forEachIndexed { idx, pt ->
                    val barLeft = idx * slotW + (slotW - barW) / 2f
                    val isSelected = selectedPoint?.monthKey == pt.monthKey

                    if (isSelected) {
                        drawRoundRect(
                            color = goldBarColor.copy(alpha = 0.16f),
                            topLeft = Offset(barLeft - 4f, padTop),
                            size = Size(barW + 8f, plotH),
                            cornerRadius = CornerRadius(8f, 8f)
                        )
                    }

                    val totalRatio = (pt.bookingVolume.toFloat() / maxCount.toFloat()).coerceIn(0f, 1f)
                    val totalH = if (pt.bookingVolume > 0) (totalRatio * plotH).coerceAtLeast(8f) else 3f
                    val confirmedRatio = if (pt.bookingVolume > 0) {
                        pt.confirmedBookings.toFloat() / pt.bookingVolume.toFloat()
                    } else 0f
                    val confirmedH = totalH * confirmedRatio
                    val pendingH = (totalH - confirmedH).coerceAtLeast(0f)

                    val baseBottom = padTop + plotH
                    if (pt.bookingVolume == 0) {
                        drawRoundRect(
                            color = outlineBarColor.copy(alpha = 0.45f),
                            topLeft = Offset(barLeft, baseBottom - 3f),
                            size = Size(barW, 3f),
                            cornerRadius = CornerRadius(4f, 4f)
                        )
                    } else {
                        if (confirmedH > 0f) {
                            drawRoundRect(
                                color = successBarColor,
                                topLeft = Offset(barLeft, baseBottom - confirmedH),
                                size = Size(barW, confirmedH),
                                cornerRadius = CornerRadius(6f, 6f)
                            )
                        }
                        if (pendingH > 0f) {
                            drawRoundRect(
                                color = goldBarColor,
                                topLeft = Offset(barLeft, baseBottom - confirmedH - pendingH),
                                size = Size(barW, pendingH),
                                cornerRadius = CornerRadius(6f, 6f)
                            )
                        }
                    }
                }
            }
        }

        // X-Axis Month Labels
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.BottomCenter)
                .padding(start = 24.dp, end = 4.dp, bottom = 2.dp),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            val step = if (points.size > 6) 2 else 1
            points.forEachIndexed { index, pt ->
                if (index % step == 0 || index == points.lastIndex) {
                    Text(
                        text = pt.monthLabel,
                        color = if (selectedPoint?.monthKey == pt.monthKey) SuccessGreen else TextSecondary,
                        fontSize = 8.5.sp,
                        lineHeight = 11.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = if (selectedPoint?.monthKey == pt.monthKey) FontWeight.Bold else FontWeight.Normal
                    )
                }
            }
        }
    }
}

@Composable
private fun MonthlyTooltipCard(
    title: String,
    primaryBadge: String,
    detailLine: String,
    accentColor: Color,
    onDismiss: () -> Unit,
    testTag: String
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .border(1.dp, accentColor, RoundedCornerShape(10.dp))
            .clickable { onDismiss() }
            .testTag(testTag),
        colors = CardDefaults.cardColors(containerColor = StudioElevatedSurface),
        shape = RoundedCornerShape(10.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                Text(
                    text = title,
                    color = GoldLight,
                    fontSize = 11.sp,
                    lineHeight = 14.sp,
                    fontWeight = FontWeight.ExtraBold
                )
                Text(
                    text = detailLine,
                    color = TextSecondary,
                    fontSize = 9.5.sp,
                    lineHeight = 13.sp,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(6.dp))
                    .background(accentColor)
                    .padding(horizontal = 8.dp, vertical = 4.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = primaryBadge,
                    color = MaterialTheme.colorScheme.onPrimary,
                    fontSize = 10.sp,
                    lineHeight = 12.sp,
                    fontWeight = FontWeight.Black,
                    maxLines = 1,
                    softWrap = false
                )
            }
        }
    }
}

@Composable
private fun MonthlyLegendDot(
    color: Color,
    label: String
) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            modifier = Modifier
                .size(9.dp)
                .clip(CircleShape)
                .background(color)
        )
        Spacer(modifier = Modifier.width(5.dp))
        Text(
            text = label,
            color = TextSecondary,
            fontSize = 9.5.sp,
            lineHeight = 12.sp,
            fontWeight = FontWeight.Medium
        )
    }
}
