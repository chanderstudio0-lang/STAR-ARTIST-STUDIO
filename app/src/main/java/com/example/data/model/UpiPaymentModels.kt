package com.example.data.model

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

/**
 * Official UPI Payment constants & Firestore models shared 1:1 with the
 * STAR ARTIST STUDIO Web App (`web/js/payment-system.js` & `firestore.rules`).
 */
object UpiPaymentConstants {
    const val OFFICIAL_UPI_ID = "9812890081@ybl"
    const val OFFICIAL_PAYEE_NAME = "STAR ARTIST STUDIO"

    const val COLLECTION_PAYMENT_CONFIG = "paymentConfig"
    const val DOC_PAYMENT_SETTINGS = "paymentSettings"
    const val COLLECTION_BOOKING_PAYMENTS = "bookingPayments"
    const val COLLECTION_UTR_CLAIMS = "utrClaims"
    const val COLLECTION_PAYMENT_TRANSACTIONS = "paymentTransactions"

    const val CATEGORY_MODEL_ADVANCE = "model_advance"
    const val CATEGORY_WEDDING_BOOKING = "wedding_booking"

    const val STATUS_PAYMENT_PENDING = "Payment Pending"
    const val STATUS_SUBMITTED = "Submitted for Verification"
    const val STATUS_VERIFIED = "Payment Verified"
    const val STATUS_REJECTED = "Payment Rejected"
    const val STATUS_PARTIALLY_PAID = "Partially Paid"
    const val STATUS_FULLY_PAID = "Fully Paid"
    const val STATUS_REFUND_REQUESTED = "Refund Requested"
    const val STATUS_REFUND_PROCESSED = "Refund Processed"

    const val BOOKING_STATUS_PENDING_ADMIN_PRICING = "Pending Admin Pricing"

    const val DUPLICATE_UTR_TITLE_EN = "Duplicate UTR Detected"
    const val DUPLICATE_UTR_TITLE_HI = "डुप्लीकेट UTR पकड़ा गया"
    const val DUPLICATE_UTR_MESSAGE_EN =
        "This UTR has already been submitted. Please check your transaction reference number."
    const val DUPLICATE_UTR_MESSAGE_HI =
        "यह UTR नंबर पहले ही सबमिट किया जा चुका है। कृपया अपना सही ट्रांज़ैक्शन रेफ़रेंस नंबर जाँचें।"

    val ALLOWED_UTR_KEY_REGEX = Regex("^[A-Z0-9]{6,60}$")
    val ALLOWED_UPI_ID_REGEX = Regex("^[a-zA-Z0-9._\\-]{2,}@[a-zA-Z0-9]{2,}$")
    private val ALLOWED_QR_DATA_URL_PREFIX = Regex("^data:image/(jpeg|jpg|png|webp);base64,", RegexOption.IGNORE_CASE)

    fun normalizeUtrKey(raw: String): String {
        return raw.trim()
            .uppercase()
            .replace(Regex("[\\s\\-_]+"), "")
    }

    fun validateUtr(raw: String, isHindi: Boolean): String? {
        val cleaned = raw.trim()
        if (cleaned.isEmpty()) {
            return if (isHindi) {
                "कृपया भुगतान का UTR / ट्रांज़ैक्शन नंबर दर्ज करें।"
            } else {
                "Please enter your UPI UTR / transaction reference number."
            }
        }
        val key = normalizeUtrKey(cleaned)
        if (key.length < 6 || key.length > 60 || !ALLOWED_UTR_KEY_REGEX.matches(key)) {
            return if (isHindi) {
                "मान्य UTR नंबर दर्ज करें (6 से 60 अक्षर/अंक, केवल A-Z और 0-9)।"
            } else {
                "Enter a valid UTR reference (6–60 alphanumeric characters)."
            }
        }
        return null
    }

    fun isValidPaymentImageDataUrl(raw: String): Boolean {
        val trimmed = raw.trim()
        if (trimmed.length < 100 || trimmed.length > 180_000) return false
        return ALLOWED_QR_DATA_URL_PREFIX.containsMatchIn(trimmed)
    }

    fun decodeQrDataUrlToBitmap(dataUrl: String): Bitmap? {
        if (!isValidPaymentImageDataUrl(dataUrl)) return null
        val commaIndex = dataUrl.indexOf(',')
        if (commaIndex <= 0 || commaIndex >= dataUrl.lastIndex) return null
        return try {
            val base64Part = dataUrl.substring(commaIndex + 1)
            val bytes = Base64.decode(base64Part, Base64.DEFAULT)
            if (bytes.isEmpty()) null else BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        } catch (_: Exception) {
            null
        }
    }

    fun buildUpiDeepLinkUri(
        upiId: String = OFFICIAL_UPI_ID,
        payeeName: String = OFFICIAL_PAYEE_NAME,
        amountInr: Double? = null,
        transactionNote: String = "STAR ARTIST STUDIO Booking Advance"
    ): String {
        val safeUpi = upiId.trim().takeIf { ALLOWED_UPI_ID_REGEX.matches(it) } ?: OFFICIAL_UPI_ID
        val safePayee = payeeName.trim().ifBlank { OFFICIAL_PAYEE_NAME }
        val builder = Uri.Builder()
            .scheme("upi")
            .authority("pay")
            .appendQueryParameter("pa", safeUpi)
            .appendQueryParameter("pn", safePayee)
            .appendQueryParameter("cu", "INR")
            .appendQueryParameter("tn", transactionNote.trim().take(80))
        if (amountInr != null && amountInr > 0.0) {
            builder.appendQueryParameter("am", String.format(java.util.Locale.US, "%.2f", amountInr))
        }
        return builder.build().toString()
    }
}

@Keep
@IgnoreExtraProperties
data class PaymentSettingsConfig(
    val enabled: Boolean = false,
    val upiId: String = UpiPaymentConstants.OFFICIAL_UPI_ID,
    val payeeName: String = UpiPaymentConstants.OFFICIAL_PAYEE_NAME,
    val qrImageDataUrl: String = "",
    val qrVerified: Boolean = false,
    val instructions: String = "",
    val modelAdvanceMode: String = "percentage",
    val modelAdvanceValue: Double = 30.0,
    val weddingChargeMode: String = "percentage",
    val weddingChargeValue: Double = 25.0,
    val updatedByEmail: String = "",
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    val effectiveUpiId: String
        get() = upiId.trim().takeIf { UpiPaymentConstants.ALLOWED_UPI_ID_REGEX.matches(it) }
            ?: UpiPaymentConstants.OFFICIAL_UPI_ID

    val effectivePayeeName: String
        get() = payeeName.trim().ifBlank { UpiPaymentConstants.OFFICIAL_PAYEE_NAME }
}

@Keep
@IgnoreExtraProperties
data class BookingPaymentRecord(
    @DocumentId val id: String = "",
    val customerUid: String = "",
    val customerName: String = "",
    val paymentCategory: String = UpiPaymentConstants.CATEGORY_MODEL_ADVANCE,
    val serviceType: String = "",
    val shootDate: String = "",
    val totalPrice: Double = 0.0,
    val requiredAdvance: Double = 0.0,
    val paidAmount: Double = 0.0,
    val remainingBalance: Double = 0.0,
    val verifiedAmount: Double = 0.0,
    val priceSetByAdmin: Boolean = false,
    val paymentStatus: String = UpiPaymentConstants.STATUS_PAYMENT_PENDING,
    val bookingStatus: String = UpiPaymentConstants.BOOKING_STATUS_PENDING_ADMIN_PRICING,
    val utrNumber: String = "",
    val utrKey: String = "",
    val screenshotDataUrl: String = "",
    val rejectionReason: String = "",
    val refundStatus: String = "",
    val refundAmount: Double = 0.0,
    val refundReason: String = "",
    val refundReference: String = "",
    @ServerTimestamp val submittedAt: Timestamp? = null,
    @ServerTimestamp val verifiedAt: Timestamp? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun canSubmitUtr(): Boolean {
        return priceSetByAdmin &&
            requiredAdvance > 0.0 &&
            remainingBalance > 0.0 &&
            paymentStatus in setOf(
                UpiPaymentConstants.STATUS_PAYMENT_PENDING,
                UpiPaymentConstants.STATUS_REJECTED,
                UpiPaymentConstants.STATUS_PARTIALLY_PAID
            )
    }

    fun canRequestRefund(): Boolean {
        return paymentStatus in setOf(
            UpiPaymentConstants.STATUS_VERIFIED,
            UpiPaymentConstants.STATUS_PARTIALLY_PAID,
            UpiPaymentConstants.STATUS_FULLY_PAID
        ) && refundStatus.isBlank()
    }
}

sealed interface UtrSubmissionOutcome {
    data class Submitted(val utrKey: String) : UtrSubmissionOutcome
    data class DuplicateDetected(val utrKey: String, val message: String) : UtrSubmissionOutcome
    data class ValidationError(val message: String) : UtrSubmissionOutcome
    data class Error(val message: String) : UtrSubmissionOutcome
}
