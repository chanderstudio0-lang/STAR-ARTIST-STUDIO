package com.example.data.model

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

/**
 * Models & strict validation helpers for Production House (`companies`, `companyBookings`)
 * and Photographer Network (`professionals`, `publicProfessionals`, `professionalHiringRequests`),
 * aligned 1:1 with `firestore.rules`.
 */
object PartnerNetworkConstants {
    const val COLLECTION_COMPANIES = "companies"
    const val COLLECTION_COMPANY_BOOKINGS = "companyBookings"
    const val COLLECTION_PROFESSIONALS = "professionals"
    const val COLLECTION_PUBLIC_PROFESSIONALS = "publicProfessionals"
    const val COLLECTION_HIRING_REQUESTS = "professionalHiringRequests"

    val ORGANIZATION_TYPES = listOf(
        "Production House",
        "Company",
        "Event Organizer",
        "Brand / Agency",
        "Verified Content Creator",
        "Wedding Planner",
        "Other"
    )

    val MODEL_REQUIREMENTS = listOf(
        "Male Models",
        "Female Models",
        "Both",
        "Multiple Models"
    )

    val COMPANY_EVENT_TYPES = listOf(
        "Music Video",
        "Advertisement",
        "Fashion Show",
        "Brand Promotion",
        "Photoshoot",
        "Wedding",
        "Other"
    )

    val PROFESSIONAL_CATEGORIES = listOf(
        "Photographer",
        "Videographer",
        "Editor",
        "Camera Operator",
        "Drone Operator",
        "Hybrid (Photo + Video)"
    )

    val AVAILABILITY_STATUSES = listOf(
        "Available",
        "Limited Availability",
        "Busy / Booked"
    )

    val HIRING_EVENT_TYPES = listOf(
        "Wedding",
        "Pre-wedding",
        "Birthday",
        "Party",
        "Corporate",
        "Music Video",
        "Modeling",
        "Other"
    )

    val HIRING_REQUIRED_SERVICES = listOf(
        "Photography",
        "Videography",
        "Both",
        "Drone",
        "Editing"
    )

    private val EMAIL_REGEX = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")
    private val ACTIVE_PROFESSIONAL_STATUSES = setOf("pending", "approved")

    fun normalizePhone(raw: String): String {
        return raw.trim().filter { it.isDigit() || it == '+' || it == ' ' || it == '-' }.take(20)
    }

    fun isValidPhoneNumber(raw: String): Boolean {
        val cleaned = raw.trim()
        val digitsOnly = cleaned.filter(Char::isDigit)
        return cleaned.length in 8..20 && digitsOnly.length in 8..15
    }

    fun hasActiveProfessionalRegistration(profiles: List<ProfessionalProfileRecord>): Boolean {
        return profiles.any { it.status.trim().lowercase() in ACTIVE_PROFESSIONAL_STATUSES }
    }

    fun filterPublicProfessionals(
        professionals: List<PublicProfessionalRecord>,
        categoryFilter: String = "All",
        searchQuery: String = ""
    ): List<PublicProfessionalRecord> {
        val categoryMatched = if (categoryFilter.isBlank() || categoryFilter.equals("All", ignoreCase = true)) {
            professionals
        } else {
            professionals.filter { it.category.equals(categoryFilter, ignoreCase = true) }
        }
        val tokens = searchQuery
            .trim()
            .lowercase()
            .split(Regex("\\s+"))
            .filter { it.isNotEmpty() }
        if (tokens.isEmpty()) return categoryMatched
        return categoryMatched.filter { pro ->
            val searchable = listOf(
                pro.fullName,
                pro.city,
                pro.state,
                pro.category,
                pro.skills,
                pro.equipmentDetails,
                pro.workingLocations,
                pro.shortIntro,
                pro.availabilityStatus
            ).joinToString(" ").lowercase()
            tokens.all { token -> searchable.contains(token) }
        }
    }

    fun validateCompanyProfile(
        companyName: String,
        contactPerson: String,
        mobileNumber: String,
        email: String,
        address: String,
        isHindi: Boolean
    ): String? {
        return when {
            companyName.trim().length < 2 -> if (isHindi) "कंपनी / प्रोडक्शन हाउस का नाम दर्ज करें।" else "Enter company / production house name (min 2 chars)."
            contactPerson.trim().length < 2 -> if (isHindi) "संपर्क व्यक्ति का नाम दर्ज करें।" else "Enter contact person name (min 2 chars)."
            !isValidPhoneNumber(mobileNumber) -> if (isHindi) "मान्य मोबाइल नंबर दर्ज करें (8–15 अंक)।" else "Enter valid mobile number (8–15 digits)."
            !EMAIL_REGEX.matches(email.trim().lowercase()) -> if (isHindi) "मान्य ईमेल पता दर्ज करें।" else "Enter a valid email address."
            address.trim().length < 5 -> if (isHindi) "पूरा पता दर्ज करें (कम से कम 5 अक्षर)।" else "Enter office/studio address (min 5 chars)."
            else -> null
        }
    }

    fun validateCompanyBooking(
        companyName: String,
        contactPerson: String,
        mobileNumber: String,
        email: String,
        address: String,
        modelsCount: Int,
        eventDate: String,
        eventLocation: String,
        budget: String,
        detailedRequirements: String,
        isHindi: Boolean
    ): String? {
        validateCompanyProfile(companyName, contactPerson, mobileNumber, email, address, isHindi)?.let { return it }
        return when {
            modelsCount !in 1..200 -> if (isHindi) "मॉडल्स की संख्या 1 से 200 के बीच होनी चाहिए।" else "Models count must be between 1 and 200."
            !SlotBookingConstants.ISO_DATE_REGEX.matches(eventDate.trim()) -> if (isHindi) "कृपया YYYY-MM-DD प्रारूप में शूट तारीख दर्ज करें।" else "Enter shoot date in YYYY-MM-DD format."
            eventLocation.trim().length < 2 -> if (isHindi) "इवेंट लोकेशन दर्ज करें।" else "Enter event location."
            budget.trim().length < 2 -> if (isHindi) "अनुमानित बजट दर्ज करें।" else "Enter estimated budget."
            detailedRequirements.trim().length < 10 -> if (isHindi) "विस्तृत आवश्यकता लिखें (कम से कम 10 अक्षर)।" else "Enter detailed requirements (min 10 chars)."
            else -> null
        }
    }

    fun validateProfessionalRegistration(
        fullName: String,
        mobileNumber: String,
        email: String,
        city: String,
        state: String,
        yearsExperience: Int,
        skills: String,
        equipmentDetails: String,
        workingLocations: String,
        shortIntro: String,
        isHindi: Boolean
    ): String? {
        return when {
            fullName.trim().length < 2 -> if (isHindi) "पूरा नाम दर्ज करें।" else "Enter your full name."
            !isValidPhoneNumber(mobileNumber) -> if (isHindi) "मान्य मोबाइल नंबर दर्ज करें (8–15 अंक)।" else "Enter a valid mobile number (8–15 digits)."
            !EMAIL_REGEX.matches(email.trim().lowercase()) -> if (isHindi) "मान्य ईमेल पता दर्ज करें।" else "Enter a valid email address."
            city.trim().length < 2 || state.trim().length < 2 -> if (isHindi) "शहर और राज्य दर्ज करें।" else "Enter city and state."
            yearsExperience !in 0..60 -> if (isHindi) "अनुभव 0–60 वर्ष के बीच दर्ज करें।" else "Experience must be 0–60 years."
            skills.trim().length < 2 -> if (isHindi) "अपनी स्किल्स दर्ज करें।" else "Enter your core skills."
            equipmentDetails.trim().length < 2 -> if (isHindi) "कैमरा/उपकरण विवरण दर्ज करें।" else "Enter camera/gear equipment details."
            workingLocations.trim().length < 2 -> if (isHindi) "कार्य क्षेत्र (लोकेशन) दर्ज करें।" else "Enter working locations."
            shortIntro.trim().length < 10 -> if (isHindi) "संक्षिप्त परिचय लिखें (कम से कम 10 अक्षर)।" else "Enter a short bio/intro (min 10 chars)."
            else -> null
        }
    }

    fun validateHiringRequest(
        customerName: String,
        contactNumber: String,
        eventDate: String,
        eventTime: String,
        eventLocation: String,
        workingDuration: String,
        budgetRange: String,
        isHindi: Boolean
    ): String? {
        return when {
            customerName.trim().length < 2 -> if (isHindi) "क्लाइंट का नाम दर्ज करें।" else "Enter customer name."
            !isValidPhoneNumber(contactNumber) -> if (isHindi) "मान्य मोबाइल नंबर दर्ज करें (8–15 अंक)।" else "Enter a valid contact number (8–15 digits)."
            !SlotBookingConstants.ISO_DATE_REGEX.matches(eventDate.trim()) -> if (isHindi) "मान्य तारीख (YYYY-MM-DD) दर्ज करें।" else "Enter valid date (YYYY-MM-DD)."
            eventTime.trim().length < 2 -> if (isHindi) "समय दर्ज करें।" else "Enter event time."
            eventLocation.trim().length < 2 -> if (isHindi) "इवेंट लोकेशन दर्ज करें।" else "Enter event location."
            workingDuration.trim().isEmpty() -> if (isHindi) "कार्य अवधि दर्ज करें।" else "Enter working duration."
            budgetRange.trim().length < 2 -> if (isHindi) "बजट रेंज दर्ज करें।" else "Enter budget range."
            else -> null
        }
    }
}

@Keep
@IgnoreExtraProperties
data class CompanyProfileRecord(
    @DocumentId val id: String = "",
    val userId: String = "",
    val companyName: String = "",
    val organizationType: String = "Production House",
    val contactPerson: String = "",
    val mobileNumber: String = "",
    val email: String = "",
    val address: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class CompanyBookingRequestRecord(
    @DocumentId val id: String = "",
    val userId: String = "",
    val companyName: String = "",
    val organizationType: String = "Production House",
    val contactPerson: String = "",
    val mobileNumber: String = "",
    val email: String = "",
    val address: String = "",
    val modelRequirement: String = "Multiple Models",
    val modelsCount: Long = 2L,
    val eventType: String = "Music Video",
    val eventDate: String = "",
    val eventLocation: String = "",
    val budget: String = "",
    val detailedRequirements: String = "",
    val status: String = "Pending",
    val adminNotes: String = "",
    val requestKind: String = "",
    val creatorCategory: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class ProfessionalProfileRecord(
    @DocumentId val id: String = "",
    val userId: String = "",
    val fullName: String = "",
    val mobileNumber: String = "",
    val email: String = "",
    val city: String = "",
    val state: String = "",
    val category: String = "Photographer",
    val yearsExperience: Long = 2L,
    val skills: String = "",
    val equipmentDetails: String = "",
    val workingLocations: String = "",
    val expectedCharges: String = "",
    val videoLinks: String = "",
    val shortIntro: String = "",
    val availabilityStatus: String = "Available",
    val status: String = "pending",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class PublicProfessionalRecord(
    @DocumentId val id: String = "",
    val professionalId: String = "",
    val fullName: String = "",
    val city: String = "",
    val state: String = "",
    val category: String = "Photographer",
    val yearsExperience: Long = 0L,
    val skills: String = "",
    val equipmentDetails: String = "",
    val workingLocations: String = "",
    val expectedCharges: String = "",
    val shortIntro: String = "",
    val availabilityStatus: String = "Available",
    val verifiedBadge: Boolean = true,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class ProfessionalHiringRequestRecord(
    @DocumentId val id: String = "",
    val userId: String = "",
    val customerName: String = "",
    val contactNumber: String = "",
    val eventType: String = "Wedding",
    val requiredService: String = "Photography",
    val eventDate: String = "",
    val eventTime: String = "10:00 AM",
    val eventLocation: String = "",
    val workingDuration: String = "Full Day",
    val budgetRange: String = "",
    val specialRequirements: String = "",
    val status: String = "Pending Admin Review",
    val assignedProfessionalName: String = "",
    val assignedProfessionalCategory: String = "",
    val customerAcceptance: String = "pending",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)
