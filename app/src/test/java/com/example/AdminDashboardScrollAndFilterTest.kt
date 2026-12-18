package com.example

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeUp
import androidx.compose.ui.unit.dp
import com.example.data.model.AppLanguage
import com.example.data.model.ModelRegistration
import com.example.data.model.ShootBooking
import com.example.ui.screens.AdminDashboardScreen
import com.example.ui.theme.StarArtistTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], qualifiers = "w360dp-h640dp-xhdpi")
class AdminDashboardScrollAndFilterTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private fun manyPendingModels(count: Int): List<ModelRegistration> =
        (1..count).map { idx ->
            ModelRegistration(
                id = "mdl_$idx",
                userId = "user_$idx",
                fullName = "Model Applicant $idx",
                age = 21L + idx,
                gender = "Female",
                city = "Sirsa",
                phoneNumber = "981289000$idx",
                skills = "Editorial, Runway",
                portfolioUrls = "https://instagram.com/model_$idx",
                consentGiven = true,
                status = "pending"
            )
        }

    private fun multiStatusBookings(): List<ShootBooking> = listOf(
        ShootBooking(
            id = "bk_pending_1",
            clientName = "Riya Pending",
            contactNumber = "9812800001",
            serviceType = "Fashion Photography",
            preferredDate = "2026-12-20",
            preferredTime = "10:00 AM",
            status = "Pending"
        ),
        ShootBooking(
            id = "bk_confirmed_1",
            clientName = "Kabir Confirmed",
            contactNumber = "9812800002",
            serviceType = "Commercial Shoot",
            preferredDate = "2026-12-21",
            preferredTime = "11:30 AM",
            status = "Confirmed"
        ),
        ShootBooking(
            id = "bk_completed_1",
            clientName = "Meera Completed",
            contactNumber = "9812800003",
            serviceType = "Bridal Portrait",
            preferredDate = "2026-11-15",
            preferredTime = "02:00 PM",
            status = "Completed"
        ),
        ShootBooking(
            id = "bk_cancelled_1",
            clientName = "Arjun Cancelled",
            contactNumber = "9812800004",
            serviceType = "Music Video",
            preferredDate = "2026-12-10",
            preferredTime = "04:00 PM",
            status = "Cancelled"
        )
    )

    @Test
    fun adminDashboard_smallPhoneViewport_scrollsModelsListToLastItem() {
        val models = manyPendingModels(5)
        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                Box(modifier = Modifier.size(width = 360.dp, height = 500.dp)) {
                    AdminDashboardScreen(
                        language = AppLanguage.ENGLISH,
                        isAdmin = true,
                        allModels = models,
                        allBookings = emptyList(),
                        allGalleryItems = emptyList(),
                        onUpdateModelStatus = { _, _, _ -> },
                        onUpdateBookingStatus = { _, _ -> },
                        onUpdateGalleryStatus = { _, _ -> },
                        onDeleteGalleryItem = {}
                    )
                }
            }
        }
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("admin_dashboard_screen").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_summary_dashboard").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_summary_collapse_toggle").assertIsDisplayed()

        // Collapse summary so small viewport focuses on list -> filter chips & cards become clearly visible
        composeTestRule.onNodeWithTag("admin_summary_collapse_toggle").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("admin_model_filter_pending").assertIsDisplayed()

        // Scroll all the way to the 5th model card inside the 500dp viewport
        composeTestRule.onNodeWithTag("admin_models_lazy_list")
            .performScrollToNode(hasTestTag("admin_model_card_mdl_5"))
        composeTestRule.onNodeWithTag("admin_model_card_mdl_5").assertIsDisplayed()
    }

    @Test
    fun adminDashboard_summaryCollapseAndBookingStatusChips_activateExactBookingFilters() {
        val bookings = multiStatusBookings()
        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                AdminDashboardScreen(
                    language = AppLanguage.ENGLISH,
                    isAdmin = true,
                    allModels = emptyList(),
                    allBookings = bookings,
                    allGalleryItems = emptyList(),
                    onUpdateModelStatus = { _, _, _ -> },
                    onUpdateBookingStatus = { _, _ -> },
                    onUpdateGalleryStatus = { _, _ -> },
                    onDeleteGalleryItem = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        // 1. Summary card collapse/expand toggle works
        composeTestRule.onNodeWithTag("metric_card_pending_approvals").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_summary_collapse_toggle").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("metric_card_pending_approvals").assertDoesNotExist()
        composeTestRule.onNodeWithTag("admin_summary_collapse_toggle").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("metric_card_pending_approvals").assertIsDisplayed()

        // 2. Tap Confirmed chip in Summary -> switches to Bookings tab & activates CONFIRMED filter
        composeTestRule.onNodeWithTag("overview_chip_booking_confirmed").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("admin_bookings_lazy_list")
            .performScrollToNode(hasTestTag("admin_booking_card_bk_confirmed_1"))
        composeTestRule.onNodeWithTag("admin_booking_card_bk_confirmed_1").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_booking_card_bk_pending_1").assertDoesNotExist()

        // 3. Re-expand summary and tap Completed chip -> switches to COMPLETED filter
        composeTestRule.onNodeWithTag("admin_summary_collapse_toggle")
            .performScrollTo()
            .performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("overview_chip_booking_completed").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("admin_bookings_lazy_list")
            .performScrollToNode(hasTestTag("admin_booking_card_bk_completed_1"))
        composeTestRule.onNodeWithTag("admin_booking_card_bk_completed_1").assertIsDisplayed()

        // 4. Re-expand summary and tap Cancelled chip -> switches to CANCELLED filter
        composeTestRule.onNodeWithTag("admin_summary_collapse_toggle")
            .performScrollTo()
            .performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("overview_chip_booking_cancelled").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("admin_bookings_lazy_list")
            .performScrollToNode(hasTestTag("admin_booking_card_bk_cancelled_1"))
        composeTestRule.onNodeWithTag("admin_booking_card_bk_cancelled_1").assertIsDisplayed()

        // 5. Re-expand summary and tap Pending chip -> switches to PENDING filter
        composeTestRule.onNodeWithTag("admin_summary_collapse_toggle")
            .performScrollTo()
            .performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("overview_chip_booking_pending").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("admin_bookings_lazy_list")
            .performScrollToNode(hasTestTag("admin_booking_card_bk_pending_1"))
        composeTestRule.onNodeWithTag("admin_booking_card_bk_pending_1").assertIsDisplayed()
    }

    @Test
    fun adminDashboard_bookingsTab_scrollsAllItemsAndExpandsCollapsibleTracker() {
        val manyBookings = (1..6).map { idx ->
            ShootBooking(
                id = "bk_$idx",
                clientName = "Client $idx",
                contactNumber = "981280001$idx",
                serviceType = "Fashion Photography",
                preferredDate = "2026-12-2$idx",
                preferredTime = "10:00 AM",
                status = "Pending"
            )
        }
        val confirmedIds = mutableListOf<String>()

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                Box(modifier = Modifier.size(width = 360.dp, height = 500.dp)) {
                    AdminDashboardScreen(
                        language = AppLanguage.ENGLISH,
                        isAdmin = true,
                        allModels = emptyList(),
                        allBookings = manyBookings,
                        allGalleryItems = emptyList(),
                        onUpdateModelStatus = { _, _, _ -> },
                        onUpdateBookingStatus = { id, _ -> confirmedIds.add(id) },
                        onUpdateGalleryStatus = { _, _ -> },
                        onDeleteGalleryItem = {}
                    )
                }
            }
        }
        composeTestRule.waitForIdle()

        // Jump to Pending bookings via summary chip
        composeTestRule.onNodeWithTag("overview_chip_booking_pending").performClick()
        composeTestRule.waitForIdle()

        // Swipe up on dashboard so AdminHeader & collapsed summary scroll off and bookings list fills 500dp viewport
        composeTestRule.onNodeWithTag("admin_dashboard_screen").performTouchInput { swipeUp() }
        composeTestRule.waitForIdle()

        // Tracker starts compact/collapsed, and expands on toggle
        composeTestRule.onNodeWithTag("admin_bookings_lazy_list")
            .performScrollToNode(hasTestTag("admin_realtime_booking_tracker_card"))
        composeTestRule.onNodeWithTag("admin_tracker_check_now_btn").assertDoesNotExist()
        composeTestRule.onNodeWithTag("admin_tracker_collapse_toggle").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("admin_bookings_lazy_list")
            .performScrollToNode(hasTestTag("admin_tracker_check_now_btn"))
        composeTestRule.onNodeWithTag("admin_tracker_check_now_btn").assertIsDisplayed()

        // Scroll down to 6th booking card and tap Confirm Slot
        composeTestRule.onNodeWithTag("admin_bookings_lazy_list")
            .performScrollToNode(hasTestTag("booking_confirm_action_bk_6"))
        composeTestRule.onNodeWithTag("booking_confirm_action_bk_6").performClick()
        assertEquals(listOf("bk_6"), confirmedIds)
    }

    @Test
    fun adminDashboard_firestoreErrors_renderErrorAndRetryInsteadOfEmptyZeroStates() {
        var retryClicks = 0
        val errMsg = "Server unavailable. Check your internet connection and retry."

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                AdminDashboardScreen(
                    language = AppLanguage.ENGLISH,
                    isAdmin = true,
                    allModels = emptyList(),
                    allBookings = emptyList(),
                    allGalleryItems = emptyList(),
                    adminDataError = errMsg,
                    sectionErrors = mapOf(
                        "models" to errMsg,
                        "bookings" to errMsg,
                        "gallery" to errMsg
                    ),
                    onRetryAdminData = { retryClicks++ },
                    onUpdateModelStatus = { _, _, _ -> },
                    onUpdateBookingStatus = { _, _ -> },
                    onUpdateGalleryStatus = { _, _ -> },
                    onDeleteGalleryItem = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        // Top banner & Models error state shown; empty state suppressed
        composeTestRule.onNodeWithTag("admin_error_banner").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_error_retry_btn")
            .performScrollTo()
            .performClick()
        assertEquals(1, retryClicks)

        // Scroll outer dashboard up via touch gesture so lower tab content & error cards enter viewport
        composeTestRule.onNodeWithTag("admin_dashboard_screen").performTouchInput { swipeUp() }
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("admin_models_lazy_list")
            .performScrollToNode(hasTestTag("admin_models_error_state"))
        composeTestRule.onNodeWithTag("admin_models_error_state").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_models_empty_state").assertDoesNotExist()

        // Bookings tab shows explicit error & retry instead of empty message
        composeTestRule.onNodeWithText("Shoot Bookings (0)", substring = false)
            .performScrollTo()
            .performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("admin_bookings_lazy_list")
            .performScrollToNode(hasTestTag("admin_bookings_error_state"))
        composeTestRule.onNodeWithTag("admin_bookings_error_state").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_bookings_empty_state").assertDoesNotExist()
        composeTestRule.onNodeWithTag("admin_bookings_retry_btn")
            .performScrollTo()
            .performClick()
        assertEquals(2, retryClicks)

        // Gallery tab shows explicit error & retry instead of empty message
        composeTestRule.onNodeWithText("Gallery Review (0)", substring = false)
            .performScrollTo()
            .performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("admin_gallery_error_state").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_gallery_retry_btn")
            .performScrollTo()
            .performClick()
        assertEquals(3, retryClicks)
    }
}
