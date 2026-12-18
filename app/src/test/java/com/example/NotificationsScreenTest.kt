package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import com.example.data.model.AdminEmailAlert
import com.example.data.model.AppLanguage
import com.example.data.model.AppointmentNotification
import com.example.data.model.BookingPaymentRecord
import com.example.data.model.ModelRegistration
import com.example.data.model.ShootBooking
import com.example.data.model.StudioAnnouncement
import com.example.data.model.UpiPaymentConstants
import com.example.ui.components.StudioTopAppBar
import com.example.ui.screens.NotificationsScreen
import com.example.ui.theme.StarArtistTheme
import com.example.ui.viewmodel.StudioViewModel
import com.google.firebase.Timestamp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.util.Date

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], qualifiers = "w411dp-h891dp-xxhdpi")
class NotificationsScreenTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private val sampleAnnouncements = listOf(
        StudioAnnouncement(
            id = "ann_1",
            authorId = "admin_1",
            authorName = "Chander Studio",
            title = "Monsoon Fashion Casting Call",
            message = "Models 18+ invited for editorial lookbook shoot at 4K Cinema Bay.",
            category = "Casting Call",
            priority = "urgent",
            actionRoute = "models",
            createdAt = Timestamp(Date(System.currentTimeMillis() - 60_000))
        )
    )

    private val sampleAppointmentNotifications = listOf(
        AppointmentNotification(
            id = "appt_1",
            userId = "user_1",
            bookingId = "bk_1",
            title = "Shoot Booking Confirmed!",
            message = "Your High-Fashion Photography session is confirmed for tomorrow.",
            status = "Confirmed",
            serviceType = "High-Fashion Photography",
            isRead = false,
            createdAt = Timestamp(Date())
        )
    )

    private val sampleAdminAlerts = listOf(
        AdminEmailAlert(
            id = "live_booking_bk10",
            type = "booking",
            recordId = "bk10",
            subject = "New Booking Request: Aarav Sharma",
            summary = "Wedding Cinema • 2026-12-28",
            status = "queued",
            isRead = false,
            createdAt = Timestamp(Date())
        ),
        AdminEmailAlert(
            id = "live_model_mod20",
            type = "model",
            recordId = "mod20",
            subject = "New Model Registration: Riya Verma",
            summary = "Sirsa • Female, 22 yrs",
            status = "queued",
            isRead = false,
            createdAt = Timestamp(Date(System.currentTimeMillis() - 30_000))
        ),
        AdminEmailAlert(
            id = "live_payment_pay30",
            type = "payment",
            recordId = "pay30",
            subject = "UTR Verification Alert: Karanveer",
            summary = "UTR: 432198765432 • Bridal Shoot",
            status = "queued",
            isRead = false,
            createdAt = Timestamp(Date(System.currentTimeMillis() - 45_000))
        )
    )

    @Test
    fun notificationsScreen_displaysRealFeedFirstAndCollapsesPushSettings() {
        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                NotificationsScreen(
                    language = AppLanguage.ENGLISH,
                    isAdmin = false,
                    fcmToken = "sample_token_12345678",
                    announcementsOptIn = true,
                    appointmentPushOptIn = true,
                    announcements = sampleAnnouncements,
                    appointmentNotifications = sampleAppointmentNotifications,
                    onBack = {},
                    onSyncFcm = {},
                    onUpdatePushPreferences = { _, _ -> },
                    onMarkNotificationRead = {},
                    onMarkAllNotificationsRead = {},
                    onNavigateToScreen = {}
                )
            }
        }

        // Notification cards appear immediately at the top; Push Settings start collapsed at bottom
        composeTestRule.onNodeWithTag("appointment_notif_card_appt_1").assertIsDisplayed()
        composeTestRule.onNodeWithTag("fcm_settings_card").assertDoesNotExist()

        composeTestRule.onNodeWithTag("notifications_list")
            .performScrollToNode(hasTestTag("announcement_card_ann_1"))
        composeTestRule.onNodeWithTag("announcement_card_ann_1").assertIsDisplayed()

        composeTestRule.onNodeWithTag("notifications_list")
            .performScrollToNode(hasTestTag("fcm_settings_toggle_card"))
        composeTestRule.onNodeWithTag("fcm_settings_toggle_card").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("notifications_list")
            .performScrollToNode(hasTestTag("fcm_settings_card"))
        composeTestRule.onNodeWithTag("fcm_settings_card").assertIsDisplayed()
        composeTestRule.onNode(
            hasText("Token Ready ••••12345678", substring = true) and
                hasAnyAncestor(hasTestTag("fcm_settings_card"))
        ).assertIsDisplayed()

        // Filter to Appointments tab only
        composeTestRule.onNodeWithTag("notif_tab_appointments").performClick()
        composeTestRule.onNodeWithTag("appointment_notif_card_appt_1").assertIsDisplayed()
        composeTestRule.onNodeWithTag("announcement_card_ann_1").assertDoesNotExist()

        // Filter to Announcements tab only
        composeTestRule.onNodeWithTag("notif_tab_announcements").performClick()
        composeTestRule.onNodeWithTag("announcement_card_ann_1").assertIsDisplayed()
        composeTestRule.onNodeWithTag("appointment_notif_card_appt_1").assertDoesNotExist()
    }

    @Test
    fun notificationsScreen_markReadAndPushToggles_invokeCallbacks() {
        var markedReadId: String? = null
        var markedAll = false
        var updatedAnnouncementsOpt: Boolean? = null
        var updatedAppointmentOpt: Boolean? = null
        var synced = false

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                NotificationsScreen(
                    language = AppLanguage.ENGLISH,
                    isAdmin = false,
                    fcmToken = "fcm_tok_98765432",
                    announcementsOptIn = true,
                    appointmentPushOptIn = true,
                    announcements = sampleAnnouncements,
                    appointmentNotifications = sampleAppointmentNotifications,
                    onBack = {},
                    onSyncFcm = { synced = true },
                    onUpdatePushPreferences = { ann, appt ->
                        updatedAnnouncementsOpt = ann
                        updatedAppointmentOpt = appt
                    },
                    onMarkNotificationRead = { markedReadId = it },
                    onMarkAllNotificationsRead = { markedAll = true },
                    onNavigateToScreen = {}
                )
            }
        }

        composeTestRule.onNodeWithTag("mark_read_btn_appt_1").performClick()
        assertEquals("appt_1", markedReadId)

        composeTestRule.onNodeWithTag("mark_all_read_button").performClick()
        assertTrue(markedAll)

        // Expand collapsible Push Settings card at bottom to sync & toggle
        composeTestRule.onNodeWithTag("notifications_list")
            .performScrollToNode(hasTestTag("fcm_settings_toggle_card"))
        composeTestRule.onNodeWithTag("fcm_settings_toggle_card").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("notifications_list")
            .performScrollToNode(hasTestTag("fcm_settings_card"))

        composeTestRule.onNodeWithTag("sync_fcm_button").performClick()
        assertTrue(synced)

        composeTestRule.onNodeWithTag("toggle_announcements_push").performClick()
        assertFalse(updatedAnnouncementsOpt ?: true)
        assertTrue(updatedAppointmentOpt ?: false)
    }

    @Test
    fun notificationsScreen_adminInboxShowsBookingModelPaymentAlertsAndMarkRead() {
        var markedAdminId: String? = null
        var markedAll = false

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                NotificationsScreen(
                    language = AppLanguage.ENGLISH,
                    isAdmin = true,
                    fcmToken = "admin_tok_11223344",
                    announcementsOptIn = true,
                    appointmentPushOptIn = true,
                    announcements = emptyList(),
                    appointmentNotifications = sampleAppointmentNotifications,
                    adminAlerts = sampleAdminAlerts,
                    onBack = {},
                    onSyncFcm = {},
                    onUpdatePushPreferences = { _, _ -> },
                    onMarkNotificationRead = {},
                    onMarkAdminAlertRead = { markedAdminId = it },
                    onMarkAllNotificationsRead = { markedAll = true },
                    onNavigateToScreen = {}
                )
            }
        }

        // Unread count = 1 user notification + 3 admin alerts = 4
        composeTestRule.onNodeWithText("Mark All as Read (4)", substring = true).assertIsDisplayed()
        composeTestRule.onNodeWithTag("notif_tab_admin_alerts").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("admin_alert_card_live_booking_bk10").assertIsDisplayed()
        composeTestRule.onNodeWithTag("notifications_list")
            .performScrollToNode(hasTestTag("admin_alert_card_live_model_mod20"))
        composeTestRule.onNodeWithTag("admin_alert_card_live_model_mod20").assertIsDisplayed()
        composeTestRule.onNodeWithTag("notifications_list")
            .performScrollToNode(hasTestTag("admin_alert_card_live_payment_pay30"))
        composeTestRule.onNodeWithTag("admin_alert_card_live_payment_pay30").assertIsDisplayed()

        composeTestRule.onNodeWithTag("mark_admin_alert_read_btn_live_payment_pay30").performClick()
        assertEquals("live_payment_pay30", markedAdminId)

        composeTestRule.onNodeWithTag("mark_all_read_button").performClick()
        assertTrue(markedAll)
    }

    @Test
    fun notificationsScreen_emptyWithError_displaysRealErrorAndRetryAction() {
        var retried = false
        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                NotificationsScreen(
                    language = AppLanguage.ENGLISH,
                    isAdmin = true,
                    fcmToken = "",
                    announcementsOptIn = true,
                    appointmentPushOptIn = true,
                    announcements = emptyList(),
                    appointmentNotifications = emptyList(),
                    adminAlerts = emptyList(),
                    notificationsError = "Permission denied while loading notifications. Verify your signed-in account.",
                    onBack = {},
                    onSyncFcm = {},
                    onRetryNotifications = { retried = true },
                    onUpdatePushPreferences = { _, _ -> },
                    onMarkNotificationRead = {},
                    onMarkAllNotificationsRead = {},
                    onNavigateToScreen = {}
                )
            }
        }

        composeTestRule.onNodeWithTag("notifications_error_card").assertIsDisplayed()
        composeTestRule.onNodeWithText("Permission denied while loading notifications", substring = true).assertIsDisplayed()
        composeTestRule.onNodeWithTag("notifications_empty_state").assertDoesNotExist()
        composeTestRule.onNodeWithTag("notifications_retry_button").performClick()
        assertTrue(retried)
    }

    @Test
    fun notificationsScreen_adminBroadcastComposer_publishesAnnouncement() {
        var publishedTitle = ""
        var publishedMessage = ""

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                NotificationsScreen(
                    language = AppLanguage.ENGLISH,
                    isAdmin = true,
                    fcmToken = "admin_tok_11223344",
                    announcementsOptIn = true,
                    appointmentPushOptIn = true,
                    announcements = emptyList(),
                    appointmentNotifications = emptyList(),
                    onBack = {},
                    onSyncFcm = {},
                    onUpdatePushPreferences = { _, _ -> },
                    onMarkNotificationRead = {},
                    onMarkAllNotificationsRead = {},
                    onPublishAnnouncement = { title, message, _, _, _, onSuccess ->
                        publishedTitle = title
                        publishedMessage = message
                        onSuccess()
                    },
                    onNavigateToScreen = {}
                )
            }
        }

        composeTestRule.onNodeWithTag("notifications_list")
            .performScrollToNode(hasTestTag("open_admin_broadcast_dialog_button"))
        composeTestRule.onNodeWithTag("open_admin_broadcast_dialog_button").performClick()
        composeTestRule.onNodeWithTag("announcement_composer_dialog").assertIsDisplayed()
        composeTestRule.onNodeWithTag("announcement_title_input").performTextInput("Winter Bridal Offer")
        composeTestRule.onNodeWithTag("announcement_message_input").performTextInput("Book your 4K bridal shoot before Dec 15 for complimentary reel highlights.")
        composeTestRule.onNodeWithTag("publish_announcement_confirm_button").performClick()

        assertEquals("Winter Bridal Offer", publishedTitle)
        assertTrue(publishedMessage.contains("4K bridal shoot"))
    }

    @Test
    fun studioViewModelHelpers_syncBellCountWithCombinedAdminAlertsWithoutDuplicates() {
        val remoteAlerts = listOf(
            AdminEmailAlert(
                id = "remote_bk_1",
                type = "booking",
                recordId = "bk_existing",
                subject = "Booking Alert",
                summary = "Already in Firestore",
                isRead = false
            )
        )
        val bookings = listOf(
            ShootBooking(id = "bk_existing", clientName = "Existing Client", status = "Pending"),
            ShootBooking(id = "bk_new", clientName = "Neha", serviceType = "Portfolio Shoot", status = "Pending"),
            ShootBooking(id = "bk_done", clientName = "Done Client", status = "Completed")
        )
        val models = listOf(
            ModelRegistration(id = "mod_1", fullName = "Simran", city = "Hisar", gender = "Female", age = 21, status = "pending"),
            ModelRegistration(id = "mod_2", fullName = "Approved Model", status = "approved")
        )
        val payments = listOf(
            BookingPaymentRecord(
                id = "pay_1",
                customerName = "Rohan",
                serviceType = "Wedding Shoot",
                paymentStatus = UpiPaymentConstants.STATUS_SUBMITTED,
                utrNumber = "UTR998877"
            ),
            BookingPaymentRecord(
                id = "pay_2",
                customerName = "Settled Client",
                paymentStatus = UpiPaymentConstants.STATUS_VERIFIED,
                priceSetByAdmin = true
            )
        )

        val combined = StudioViewModel.buildCombinedAdminInboxAlerts(
            firestoreAlerts = remoteAlerts,
            bookings = bookings,
            models = models,
            payments = payments,
            acknowledgedAlertIds = emptySet(),
            isHindi = false
        )

        // 1 remote booking + 1 live booking + 1 live model + 1 live payment = 4 alerts (bk_existing deduplicated)
        assertEquals(4, combined.size)

        val adminUnreadCount = StudioViewModel.computeUnreadInboxCount(
            appointmentNotifications = sampleAppointmentNotifications,
            adminAlerts = combined,
            isAdmin = true
        )
        assertEquals(5, adminUnreadCount)

        // Non-admin only sees their own appointment notifications
        val customerUnreadCount = StudioViewModel.computeUnreadInboxCount(
            appointmentNotifications = sampleAppointmentNotifications,
            adminAlerts = combined,
            isAdmin = false
        )
        assertEquals(1, customerUnreadCount)

        // Acknowledging one live alert reduces bell count accordingly
        val afterAck = StudioViewModel.buildCombinedAdminInboxAlerts(
            firestoreAlerts = remoteAlerts,
            bookings = bookings,
            models = models,
            payments = payments,
            acknowledgedAlertIds = setOf("live_payment_pay_1"),
            isHindi = false
        )
        assertEquals(
            4,
            StudioViewModel.computeUnreadInboxCount(sampleAppointmentNotifications, afterAck, isAdmin = true)
        )
    }

    @Test
    fun topAppBar_displaysUnreadNotificationBadge_andOpensInbox() {
        var opened = false
        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                StudioTopAppBar(
                    language = AppLanguage.ENGLISH,
                    isAdmin = false,
                    unreadNotificationsCount = 3,
                    onToggleLanguage = {},
                    onOpenNotifications = { opened = true },
                    onOpenPrivacy = {},
                    onSignOut = {}
                )
            }
        }

        composeTestRule.onNodeWithTag("notifications_bell_button").assertIsDisplayed()
        composeTestRule.onNodeWithTag("notifications_unread_badge", useUnmergedTree = true).assertIsDisplayed()
        composeTestRule.onNodeWithText("3", useUnmergedTree = true).assertIsDisplayed()

        composeTestRule.onNodeWithTag("notifications_bell_button").performClick()
        assertTrue(opened)
    }
}
