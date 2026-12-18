package com.example.data.model

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

/**
 * Data models & validators for:
 * 1. Content Creator Registration, Dashboard & Model Booking (`creators`, `publicModels`, `companyBookings`)
 * 2. Spark-Free (₹0) Google Apps Script Email Relay (`studioConfig/emailRelay`)
 *
 * Field names and validation bounds match `firestore.rules` and Web PWA 1:1.
 */
object ContentCreatorConstants {
    const val COLLECTION_CREATORS = "creators"
    const val COLLECTION_LEGACY_CREATORS = "contentCreators"
    const val COLLECTION_PUBLIC_MODELS = "publicModels"
    const val COLLECTION_STUDIO_CONFIG = "studioConfig"
    const val DOC_EMAIL_RELAY = "emailRelay"

    val APPS_SCRIPT_URL_REGEX = Regex("^https://script\\.google\\.com/macros/s/[A-Za-z0-9_-]{10,200}/exec$")
    val PORTFOLIO_URL_REGEX = Regex("^https?://[^\\s]+$")
    val EMAIL_REGEX = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")

    val CONTENT_CATEGORIES = listOf(
        "YouTube",
        "Instagram Reels / Shorts",
        "Music Video Production",
        "Brand Commercial / Ads",
        "Podcast / Talk Show",
        "Fashion & Lifestyle",
        "Film / Web Series",
        "Other"
    )

    val EXPERIENCE_LEVELS = listOf(
        "Fresher",
        "1-2 Years",
        "3-5 Years",
        "5+ Years"
    )

    val REQUEST_KINDS = listOf(
        "Model Shoot Booking",
        "Casting Inquiry",
        "Audition Request"
    )

    fun parsePortfolioLinks(raw: String): List<String> {
        return raw.split("\n", ",")
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .distinct()
            .take(6)
    }

    fun isValidAppsScriptUrl(raw: String): Boolean {
        val clean = raw.trim()
        return clean.isEmpty() || APPS_SCRIPT_URL_REGEX.matches(clean)
    }

    fun validateCreatorProfile(
        fullName: String,
        creatorName: String,
        city: String,
        state: String,
        email: String,
        mobileNumber: String,
        contentCategory: String,
        experience: String,
        portfolioLinks: List<String>,
        isHindi: Boolean
    ): String? {
        return when {
            fullName.trim().length !in 2..100 ->
                if (isHindi) "कृपया पूरा नाम दर्ज करें (कम से कम 2 अक्षर)।" else "Enter your full name (2–100 chars)."
            creatorName.trim().length !in 2..120 ->
                if (isHindi) "क्रिएटर / चैनल / कंपनी का नाम दर्ज करें।" else "Enter Creator / Channel / Company name (min 2 chars)."
            city.trim().length !in 2..80 ->
                if (isHindi) "कृपया शहर का नाम दर्ज करें।" else "Enter your city (min 2 chars)."
            state.trim().length !in 2..80 ->
                if (isHindi) "कृपया राज्य का नाम दर्ज करें।" else "Enter your state (min 2 chars)."
            !EMAIL_REGEX.matches(email.trim().lowercase()) ->
                if (isHindi) "मान्य ईमेल पता दर्ज करें।" else "Enter a valid email address."
            !PartnerNetworkConstants.isValidPhoneNumber(mobileNumber) ->
                if (isHindi) "मान्य मोबाइल नंबर दर्ज करें (8–15 अंक)।" else "Enter a valid mobile number (8–15 digits)."
            contentCategory !in CONTENT_CATEGORIES ->
                if (isHindi) "कृपया कंटेंट कैटेगरी चुनें।" else "Select a valid content category."
            experience !in EXPERIENCE_LEVELS ->
                if (isHindi) "कृपया अनुभव स्तर चुनें।" else "Select a valid experience level."
            portfolioLinks.isEmpty() ->
                if (isHindi) "कम से कम 1 पोर्टफोलियो लिंक (https://...) जोड़ें।" else "Add at least 1 valid portfolio link (https://...)."
            portfolioLinks.any { it.length !in 10..300 || !PORTFOLIO_URL_REGEX.matches(it) } ->
                if (isHindi) "सभी पोर्टफोलियो लिंक https:// से शुरू होने चाहिए।" else "Every portfolio link must start with https:// or http://."
            else -> null
        }
    }
}

@Keep
@IgnoreExtraProperties
data class ContentCreatorProfile(
    @DocumentId
    val id: String = "",
    val userId: String = "",
    val fullName: String = "",
    val creatorName: String = "",
    val city: String = "",
    val state: String = "",
    val email: String = "",
    val mobileNumber: String = "",
    val contentCategory: String = "YouTube",
    val experience: String = "1-2 Years",
    val portfolioLinks: List<String> = emptyList(),
    val profilePhotoUrl: String = "",
    val accountStatus: String = "active",
    val profileCompleted: Boolean = false,
    val authProvider: String = "google",
    @ServerTimestamp
    val createdAt: Timestamp? = null,
    @ServerTimestamp
    val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class PublicModelCard(
    @DocumentId
    val id: String = "",
    val fullName: String = "",
    val age: Int = 18,
    val gender: String = "",
    val city: String = "",
    val state: String = "",
    val skills: String = "",
    val experienceLevel: String = "",
    val bio: String = "",
    val portfolioUrls: String = "",
    val portfolioPhotos: List<String> = emptyList(),
    val status: String = "approved",
    val portfolioUrl: String = "",
    val photoConsent: Boolean = false,
    val avatarUrl: String = ""
) {
    val resolvedPortfolioUrl: String
        get() = portfolioUrl.trim().ifEmpty { portfolioUrls.trim() }
}

data class SparkEmailRelayConfig(
    val enabled: Boolean = false,
    val relayUrl: String = "",
    val notifyAdminOnNew: Boolean = true,
    val notifyCreatorOnReg: Boolean = true,
    val notifyModelStatus: Boolean = true,
    val notifyWeddingBooking: Boolean = true,
    val notifyProHiring: Boolean = true,
    val notifyPayments: Boolean = true,
    val notifyCreatorBookingStatus: Boolean = true
) {
    val isActive: Boolean
        get() = enabled && ContentCreatorConstants.APPS_SCRIPT_URL_REGEX.matches(relayUrl.trim())
}

data class SparkEmailRelayResult(
    val ok: Boolean,
    val sent: Boolean = false,
    val skipped: Boolean = false,
    val reason: String = "",
    val remainingDailyQuota: Int? = null,
    val message: String = ""
)
