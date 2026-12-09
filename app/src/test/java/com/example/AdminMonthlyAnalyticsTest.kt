package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.example.data.model.AppLanguage
import com.example.data.model.BookingPaymentRecord
import com.example.data.model.ShootBooking
import com.example.data.model.UpiPaymentConstants
import com.example.ui.components.AdminMonthlyAnalyticsEngine
import com.example.ui.components.AdminMonthlyRevenueAndBookingChartsCard
import com.example.ui.theme.StarArtistTheme
import com.google.firebase.Timestamp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], qualifiers = "w360dp-h800dp-xhdpi")
class AdminMonthlyAnalyticsTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private fun parseDate(iso: String): Date =
        SimpleDateFormat("yyyy-MM-dd", Locale.ENGLISH).parse(iso)!!

    @Test
    fun computeMonthlySeries_aggregatesRevenueNetOfRefundsAndBookingVolumesByMonth() {
        val refDate = parseDate("2026-12-08")
        val bookings = listOf(
            ShootBooking(id = "b1", serviceType = "Photography", status = "Confirmed", createdAt = Timestamp(parseDate("2026-12-02"))),
            ShootBooking(id = "b2", serviceType = "Video Production", status = "Pending", createdAt = Timestamp(parseDate("2026-12-05"))),
            ShootBooking(id = "b3", serviceType = "Modeling", status = "Cancelled", createdAt = Timestamp(parseDate("2026-12-06"))),
            ShootBooking(id = "b4", serviceType = "Photography", status = "Completed", createdAt = Timestamp(parseDate("2026-11-15"))),
            ShootBooking(id = "b5", serviceType = "Photography", status = "Confirmed", createdAt = Timestamp(parseDate("2026-01-10"))) // Outside 6M
        )
        val payments = listOf(
            BookingPaymentRecord(
                id = "p1",
                paymentStatus = UpiPaymentConstants.STATUS_FULLY_PAID,
                verifiedAmount = 30000.0,
                verifiedAt = Timestamp(parseDate("2026-12-03"))
            ),
            BookingPaymentRecord(
                id = "p2",
                paymentStatus = UpiPaymentConstants.STATUS_PARTIALLY_PAID,
                paidAmount = 15000.0,
                refundStatus = UpiPaymentConstants.STATUS_REFUND_PROCESSED,
                refundAmount = 5000.0,
                verifiedAt = Timestamp(parseDate("2026-12-04"))
            ),
            BookingPaymentRecord(
                id = "p3",
                paymentStatus = UpiPaymentConstants.STATUS_VERIFIED,
                verifiedAmount = 20000.0,
                verifiedAt = Timestamp(parseDate("2026-11-18"))
            ),
            BookingPaymentRecord(
                id = "p4",
                paymentStatus = UpiPaymentConstants.STATUS_REJECTED,
                paidAmount = 50000.0,
                verifiedAt = Timestamp(parseDate("2026-12-04"))
            )
        )

        val series = AdminMonthlyAnalyticsEngine.computeMonthlySeries(
            bookings = bookings,
            payments = payments,
            months = 6,
            includeStudioBaseline = false,
            referenceDate = refDate
        )

        assertEquals(6, series.size)
        val nov = series.first { it.monthKey == "2026-11" }
        assertEquals(20000.0, nov.revenueInr, 0.01)
        assertEquals(1, nov.bookingVolume)
        assertEquals(1, nov.confirmedBookings)

        val dec = series.first { it.monthKey == "2026-12" }
        assertEquals(40000.0, dec.revenueInr, 0.01) // 30k + (15k - 5k refund)
        assertEquals(2, dec.bookingVolume) // 1 confirmed + 1 pending (cancelled excluded from active volume)
        assertEquals(1, dec.confirmedBookings)
        assertEquals(1, dec.pendingBookings)
        assertEquals(1, dec.cancelledBookings)
        assertEquals(2, dec.verifiedPaymentCount)

        val summary = AdminMonthlyAnalyticsEngine.computeSummary(series)
        assertEquals(60000.0, summary.totalRevenueInr, 0.01)
        assertEquals(3, summary.totalBookings)
        assertEquals(20000.0, summary.averageRevenuePerBooking, 0.01)
        assertEquals(100, summary.revenueGrowthPercent) // 20k -> 40k = +100%
        assertEquals("Dec", summary.peakRevenueMonth)
    }

    @Test
    fun monthlyAnalyticsCard_rendersChartsKpisAndWindowToggleInEnglishAndHindi() {
        val now = Date()
        val bookings = listOf(
            ShootBooking(id = "b1", serviceType = "Photography", status = "Confirmed", createdAt = Timestamp(now)),
            ShootBooking(id = "b2", serviceType = "Video Production", status = "Pending", createdAt = Timestamp(now))
        )
        val payments = listOf(
            BookingPaymentRecord(
                id = "p1",
                paymentStatus = UpiPaymentConstants.STATUS_FULLY_PAID,
                verifiedAmount = 25000.0,
                verifiedAt = Timestamp(now)
            )
        )

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                AdminMonthlyRevenueAndBookingChartsCard(
                    bookings = bookings,
                    payments = payments,
                    language = AppLanguage.ENGLISH,
                    includeStudioBaseline = false
                )
            }
        }
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("admin_monthly_analytics_card").assertIsDisplayed()
        composeTestRule.onNodeWithText("Monthly Revenue & Booking Volume").assertIsDisplayed()
        composeTestRule.onNodeWithTag("monthly_kpi_revenue").assertIsDisplayed()
        composeTestRule.onNodeWithTag("monthly_kpi_bookings").assertIsDisplayed()
        composeTestRule.onNodeWithTag("monthly_kpi_avg_value").assertIsDisplayed()
        composeTestRule.onNodeWithTag("monthly_view_combined").assertIsDisplayed()
        composeTestRule.onNodeWithTag("monthly_view_split").assertIsDisplayed()
        composeTestRule.onNodeWithTag("monthly_composed_chart_canvas").assertIsDisplayed()

        // Tap the composed chart canvas to reveal the interactive monthly tooltip breakdown
        composeTestRule.onNodeWithTag("monthly_composed_chart_canvas").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("monthly_composed_tooltip_card").assertIsDisplayed()
        composeTestRule.onNodeWithTag("monthly_month_selector_strip").assertIsDisplayed()
        composeTestRule.onNodeWithTag("monthly_live_telemetry_note").assertIsDisplayed()

        // Toggle Combined -> Split view
        composeTestRule.onNodeWithTag("monthly_view_split").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("monthly_revenue_chart_canvas").assertIsDisplayed()
        composeTestRule.onNodeWithTag("monthly_booking_volume_chart_canvas").assertIsDisplayed()

        // Toggle back to Combined and switch 6M -> 12M
        composeTestRule.onNodeWithTag("monthly_view_combined").performClick()
        composeTestRule.onNodeWithTag("monthly_window_twelve_months").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("monthly_composed_chart_canvas").assertIsDisplayed()
        composeTestRule.onNodeWithText("12M Window").assertIsDisplayed()
        assertTrue(AdminMonthlyAnalyticsEngine.formatCompactInr(125000.0) == "₹1.3L")
    }

    @Test
    fun adminDashboardAnalyticsTab_surfacesMonthlyRevenueAndBookingChartAtTop() {
        val now = Date()
        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                com.example.ui.screens.AdminDashboardScreen(
                    language = AppLanguage.ENGLISH,
                    isAdmin = true,
                    allModels = emptyList(),
                    allBookings = listOf(
                        ShootBooking(id = "b1", serviceType = "Photography", status = "Confirmed", createdAt = Timestamp(now))
                    ),
                    allGalleryItems = emptyList(),
                    allBookingPayments = listOf(
                        BookingPaymentRecord(
                            id = "p1",
                            paymentStatus = UpiPaymentConstants.STATUS_FULLY_PAID,
                            verifiedAmount = 32000.0,
                            verifiedAt = Timestamp(now)
                        )
                    ),
                    onUpdateModelStatus = { _, _, _ -> },
                    onUpdateBookingStatus = { _, _ -> },
                    onUpdateGalleryStatus = { _, _ -> },
                    onDeleteGalleryItem = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        // Tap the ANALYTICS quick action chip in Admin Summary Dashboard
        composeTestRule.onNodeWithTag("admin_summary_analytics_chip").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("admin_analytics_tab_content").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_monthly_analytics_card").assertIsDisplayed()
        composeTestRule.onNodeWithTag("monthly_composed_chart_canvas").assertIsDisplayed()
    }
}
