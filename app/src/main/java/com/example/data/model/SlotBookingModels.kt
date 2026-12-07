package com.example.data.model

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

enum class StudioBookingCategory(
    val categoryId: String,
    val labelEn: String,
    val labelHi: String,
    val defaultServiceType: String
) {
    WEDDING("wedding", "Wedding & Events", "वेडिंग व इवेंट", "Wedding Photography & Videography"),
    PHOTOGRAPHY("photography", "Photography", "फ़ोटोग्राफ़ी", "Studio Portrait Photography"),
    MODELING("modeling", "Modeling & Portfolio", "मॉडलिंग व पोर्टफोलियो", "Modeling Portfolio Shoot"),
    PRODUCTION("production", "4K Video Production", "4K वीडियो प्रोडक्शन", "4K Cinema Video Production"),
    ENTERTAINMENT_SINGER("entertainment_singer", "Singer", "सिंगर", "Entertainment: Singer Booking"),
    ENTERTAINMENT_ORCHESTRA("entertainment_orchestra", "Orchestra", "ऑर्केस्ट्रा", "Entertainment: Orchestra Booking"),
    ENTERTAINMENT_DJ("entertainment_dj", "DJ", "डीजे (DJ)", "Entertainment: DJ Booking"),
    ENTERTAINMENT_PODCAST("entertainment_podcast", "Podcast", "पॉडकास्ट", "Entertainment: Podcast Booking");

    companion object {
        fun fromCategoryId(id: String): StudioBookingCategory {
            return entries.firstOrNull { it.categoryId == id } ?: PHOTOGRAPHY
        }

        fun inferFromServiceType(serviceType: String): StudioBookingCategory {
            val lower = serviceType.trim().lowercase()
            return when {
                lower.contains("singer") -> ENTERTAINMENT_SINGER
                lower.contains("orchestra") -> ENTERTAINMENT_ORCHESTRA
                lower.contains("dj") -> ENTERTAINMENT_DJ
                lower.contains("podcast") -> ENTERTAINMENT_PODCAST
                lower.contains("wedding") || lower.contains("bridal") || lower.contains("event") -> WEDDING
                lower.contains("model") || lower.contains("editorial") || lower.contains("portfolio") -> MODELING
                lower.contains("video") || lower.contains("cinema") || lower.contains("production") || lower.contains("reel") -> PRODUCTION
                else -> PHOTOGRAPHY
            }
        }
    }
}

enum class StudioTimeSlot(
    val slotCode: String,
    val preferredTime: String,
    val labelEn: String,
    val labelHi: String
) {
    MORNING("morning_10am", "10:00 AM", "Morning (10:00 AM)", "सुबह (10:00 AM)"),
    MIDDAY("midday_1pm", "01:00 PM", "Midday (01:00 PM)", "दोपहर (01:00 PM)"),
    AFTERNOON("afternoon_4pm", "04:00 PM", "Afternoon (04:00 PM)", "शाम (04:00 PM)"),
    EVENING("evening_7pm", "07:00 PM", "Evening (07:00 PM)", "रात्रि (07:00 PM)")
}

object SlotBookingConstants {
    const val COLLECTION_BOOKINGS = "bookings"
    const val COLLECTION_BOOKED_SLOTS = "bookedSlots"
    val ISO_DATE_REGEX = Regex("^[0-9]{4}-[0-9]{2}-[0-9]{2}$")

    fun defaultNextBookingDate(): String {
        val cal = java.util.Calendar.getInstance()
        cal.add(java.util.Calendar.DAY_OF_YEAR, 1)
        val fmt = java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US)
        return fmt.format(cal.time)
    }

    fun buildSlotKey(categoryId: String, isoDate: String, slotCode: String): String {
        return "${categoryId.trim()}__${isoDate.trim()}__${slotCode.trim()}"
    }

    fun isSlotTaken(
        bookedSlots: List<BookedSlotRecord>,
        categoryId: String,
        isoDate: String,
        slotCode: String
    ): Boolean {
        val key = buildSlotKey(categoryId, isoDate, slotCode)
        val legacyKey = "${isoDate.trim()}__${slotCode.trim()}"
        return bookedSlots.any { slot ->
            slot.slotKey == key ||
                (slot.categoryId.isBlank() && slot.slotKey == legacyKey)
        }
    }

    fun validateInput(
        clientName: String,
        contactNumber: String,
        isoDate: String,
        isHindi: Boolean
    ): String? {
        val cleanName = clientName.trim()
        val cleanPhone = contactNumber.trim()
        val cleanDate = isoDate.trim()
        return when {
            cleanName.length < 2 -> if (isHindi) "कृपया पूरा नाम दर्ज करें।" else "Please enter your full name (min 2 chars)."
            cleanPhone.length < 8 || cleanPhone.length > 20 -> if (isHindi) "कृपया मान्य मोबाइल नंबर दर्ज करें (8–20 अंक)।" else "Please enter a valid phone number (8–20 digits)."
            !ISO_DATE_REGEX.matches(cleanDate) -> if (isHindi) "कृपया YYYY-MM-DD प्रारूप में तारीख दर्ज करें (जैसे 2026-12-25)।" else "Please enter date in YYYY-MM-DD format (e.g. 2026-12-25)."
            else -> null
        }
    }
}

@Keep
@IgnoreExtraProperties
data class BookedSlotRecord(
    @DocumentId val id: String = "",
    val slotKey: String = "",
    val categoryId: String = "",
    val date: String = "",
    val slotCode: String = "",
    val preferredTime: String = "",
    val status: String = "reserved",
    val bookingId: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class CategoryBookingRecord(
    @DocumentId val id: String = "",
    val userId: String = "",
    val clientName: String = "",
    val contactNumber: String = "",
    val serviceType: String = "",
    val categoryId: String = "",
    val categoryLabel: String = "",
    val slotKey: String = "",
    val slotStatus: String = "Booked",
    val preferredDate: String = "",
    val preferredTime: String = "",
    val location: String = "Studio (Talwara Khurd)",
    val notes: String = "",
    val status: String = "Pending",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun canCancelAndReleaseSlot(): Boolean {
        return status.equals("Pending", ignoreCase = true)
    }
}

sealed interface SlotBookingOutcome {
    data class Reserved(val bookingId: String, val slotKey: String) : SlotBookingOutcome
    data class SlotAlreadyBooked(val message: String) : SlotBookingOutcome
    data class ValidationError(val message: String) : SlotBookingOutcome
    data class Error(val message: String) : SlotBookingOutcome
}
