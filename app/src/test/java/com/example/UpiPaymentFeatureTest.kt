package com.example

import android.content.ClipboardManager
import android.content.Context
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import com.example.data.model.AppLanguage
import com.example.data.model.BookingPaymentRecord
import com.example.data.model.PaymentSettingsConfig
import com.example.data.model.UpiPaymentConstants
import com.example.ui.screens.UpiPaymentScreen
import com.example.ui.theme.StarArtistTheme
import com.example.ui.viewmodel.DuplicateUtrAlertState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class UpiPaymentFeatureTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    @Test
    fun officialUpiId_andDeepLinkUri_preserveStudioInvariant() {
        assertEquals("9812890081@ybl", UpiPaymentConstants.OFFICIAL_UPI_ID)
        val uri = UpiPaymentConstants.buildUpiDeepLinkUri(
            upiId = "9812890081@ybl",
            payeeName = "STAR ARTIST STUDIO",
            amountInr = 2500.0,
            transactionNote = "Wedding Booking"
        )
        assertTrue(uri.startsWith("upi://pay?"))
        assertTrue(uri.contains("pa=9812890081%40ybl"))
        assertTrue(uri.contains("am=2500.00"))
        assertTrue(uri.contains("cu=INR"))

        val fallbackUri = UpiPaymentConstants.buildUpiDeepLinkUri(upiId = "not-valid-upi")
        assertTrue(fallbackUri.contains("pa=9812890081%40ybl"))
    }

    @Test
    fun utrNormalizationAndValidation_enforcesFirestoreRuleFormat() {
        assertEquals("412345678901", UpiPaymentConstants.normalizeUtrKey(" 4123-4567 8901 "))
        assertEquals("AXIS99887766", UpiPaymentConstants.normalizeUtrKey("axis_9988-7766"))
        assertNull(UpiPaymentConstants.validateUtr("412345678901", isHindi = false))
        assertNotNull(UpiPaymentConstants.validateUtr("", isHindi = false))
        assertNotNull(UpiPaymentConstants.validateUtr("12345", isHindi = true))
        assertNotNull(UpiPaymentConstants.validateUtr("INVALID!@#$%", isHindi = false))
    }

    @Test
    fun qrImageValidation_blocksSvgAndOversizedDataUrls() {
        val svgData = "data:image/svg+xml;base64," + "A".repeat(200)
        val oversizedPng = "data:image/png;base64," + "A".repeat(180_500)
        val validPng = "data:image/png;base64," + "A".repeat(200)
        assertFalse(UpiPaymentConstants.isValidPaymentImageDataUrl(svgData))
        assertFalse(UpiPaymentConstants.isValidPaymentImageDataUrl(oversizedPng))
        assertTrue(UpiPaymentConstants.isValidPaymentImageDataUrl(validPng))
        assertNull(UpiPaymentConstants.decodeQrDataUrlToBitmap(svgData))
    }

    @Test
    fun upiPaymentScreen_displaysOfficialQrUpiId_andCreatesPaymentRequest() {
        var createdName = ""
        var createdCategory = ""
        var createdService = ""
        var createdDate = ""

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                UpiPaymentScreen(
                    language = AppLanguage.ENGLISH,
                    paymentSettings = PaymentSettingsConfig(),
                    myPayments = emptyList(),
                    onCreatePaymentRequest = { name, cat, svc, date ->
                        createdName = name
                        createdCategory = cat
                        createdService = svc
                        createdDate = date
                    },
                    onSubmitUtr = { _, _ -> },
                    onRequestRefund = { _, _ -> },
                    onBack = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("upi_id_text").assertTextContains("9812890081@ybl")
        composeTestRule.onNodeWithTag("upi_qr_image_container").assertIsDisplayed()

        composeTestRule.onNodeWithTag("upi_payment_screen")
            .performScrollToNode(hasTestTag("upi_create_request_card"))
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("upi_customer_name_input").performScrollTo().performTextInput("Rohan Verma")
        composeTestRule.onNodeWithTag("upi_shoot_date_input").performScrollTo().performTextInput("2026-12-25")
        composeTestRule.onNodeWithTag("upi_create_request_button").performScrollTo().performClick()
        composeTestRule.waitForIdle()

        assertEquals("Rohan Verma", createdName)
        assertEquals(UpiPaymentConstants.CATEGORY_WEDDING_BOOKING, createdCategory)
        assertEquals("Wedding Photography & Videography", createdService)
        assertEquals("2026-12-25", createdDate)
    }

    @Test
    fun upiPaymentScreen_submitsValidUtr_andRendersDuplicateUtrAlertInHindiLightMode() {
        var submittedPaymentId = ""
        var submittedUtr = ""
        var dismissed = false

        val pricedRecord = BookingPaymentRecord(
            id = "pay_001",
            customerUid = "uid_1",
            customerName = "Ananya Singh",
            paymentCategory = UpiPaymentConstants.CATEGORY_MODEL_ADVANCE,
            serviceType = "Fashion Editorial Shoot",
            shootDate = "2026-12-28",
            totalPrice = 10000.0,
            requiredAdvance = 3000.0,
            paidAmount = 0.0,
            remainingBalance = 10000.0,
            priceSetByAdmin = true,
            paymentStatus = UpiPaymentConstants.STATUS_PAYMENT_PENDING,
            bookingStatus = UpiPaymentConstants.STATUS_PAYMENT_PENDING
        )

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = true) {
                UpiPaymentScreen(
                    language = AppLanguage.HINDI,
                    paymentSettings = PaymentSettingsConfig(enabled = true),
                    myPayments = listOf(pricedRecord),
                    duplicateUtrAlert = DuplicateUtrAlertState(
                        utrKey = "412345678901",
                        message = UpiPaymentConstants.DUPLICATE_UTR_MESSAGE_HI
                    ),
                    onCreatePaymentRequest = { _, _, _, _ -> },
                    onSubmitUtr = { id, utr ->
                        submittedPaymentId = id
                        submittedUtr = utr
                    },
                    onRequestRefund = { _, _ -> },
                    onDismissDuplicateAlert = { dismissed = true },
                    onBack = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("duplicate_utr_dialog").assertIsDisplayed()
        composeTestRule.onNodeWithTag("duplicate_utr_dismiss_button").performClick()
        composeTestRule.waitForIdle()
        assertTrue(dismissed)

        composeTestRule.onNodeWithTag("upi_payment_screen")
            .performScrollToNode(hasTestTag("upi_payment_card_pay_001"))
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("upi_utr_input_pay_001").performScrollTo().performTextInput("412345678901")
        composeTestRule.onNodeWithTag("upi_submit_utr_pay_001").performScrollTo().performClick()
        composeTestRule.waitForIdle()

        assertEquals("pay_001", submittedPaymentId)
        assertEquals("412345678901", submittedUtr)
    }

    @Test
    fun upiPaymentScreen_oneTapCopyUtrButton_copiesUtrToClipboardAndShowsCopiedState() {
        val verifiedRecord = BookingPaymentRecord(
            id = "pay_hist_1",
            customerUid = "uid_1",
            customerName = "Kabir Sharma",
            paymentCategory = UpiPaymentConstants.CATEGORY_WEDDING_BOOKING,
            serviceType = "Wedding Photography & Videography",
            shootDate = "2026-12-30",
            totalPrice = 25000.0,
            requiredAdvance = 6250.0,
            paidAmount = 6250.0,
            remainingBalance = 18750.0,
            priceSetByAdmin = true,
            paymentStatus = UpiPaymentConstants.STATUS_VERIFIED,
            bookingStatus = "Confirmed",
            utrNumber = "UTR412345678901",
            utrKey = "UTR412345678901"
        )

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                UpiPaymentScreen(
                    language = AppLanguage.ENGLISH,
                    paymentSettings = PaymentSettingsConfig(enabled = true),
                    myPayments = listOf(verifiedRecord),
                    onCreatePaymentRequest = { _, _, _, _ -> },
                    onSubmitUtr = { _, _ -> },
                    onRequestRefund = { _, _ -> },
                    onBack = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("upi_payment_screen")
            .performScrollToNode(hasTestTag("upi_payment_card_pay_hist_1"))
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("upi_utr_value_pay_hist_1")
            .assertTextContains("UTR412345678901", substring = true)
        composeTestRule.onNodeWithTag("copy_utr_button_pay_hist_1")
            .assertIsDisplayed()
            .performClick()
        composeTestRule.waitForIdle()

        val clipboard = RuntimeEnvironment.getApplication()
            .getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        val copiedText = clipboard.primaryClip?.getItemAt(0)?.text?.toString()
        assertEquals("UTR412345678901", copiedText)
        composeTestRule.onNodeWithTag("copy_utr_button_pay_hist_1")
            .assertTextContains("Copied", substring = true)
    }
}
