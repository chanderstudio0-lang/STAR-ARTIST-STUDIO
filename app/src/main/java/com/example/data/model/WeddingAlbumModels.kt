package com.example.data.model

import org.json.JSONObject
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

const val WEDDING_VIDEO_ONLY_SERVICE_NAME = "Wedding Video Shoot Only"
const val WEDDING_ALBUM_ORDER_MARKER = "[WEDDING_ALBUM_ORDER_V1]"

enum class WeddingAlbumSize(val id: String, val labelEn: String, val labelHi: String) {
    SIZE_12X18("12x18", "12×18 Inch", "12×18 इंच"),
    SIZE_12X24("12x24", "12×24 Inch", "12×24 इंच"),
    SIZE_14X18("14x18", "14×18 Inch", "14×18 इंच"),
    SIZE_12X36("12x36", "12×36 Inch", "12×36 इंच");

    companion object {
        fun fromId(id: String): WeddingAlbumSize =
            entries.firstOrNull { it.id.equals(id.trim(), ignoreCase = true) } ?: SIZE_12X18
    }
}

enum class WeddingAlbumPaper(val id: String, val labelEn: String, val labelHi: String) {
    GLOSSY("glossy", "Glossy", "ग्लॉसी (Glossy)"),
    MATTE("matte", "Matte", "मैट (Matte)"),
    SILKY_MATT("silky_matt", "Silky Matt", "सिल्की मैट (Silky Matt)"),
    HD_NTR("hd_ntr", "HD NTR", "HD NTR"),
    LUSTER("luster", "Luster", "लस्टर (Luster)"),
    VELVET("velvet", "Velvet", "वेलवेट (Velvet)"),
    METALLIC("metallic", "Metallic", "मैटेलिक (Metallic)"),
    EMBOSSED("embossed", "Embossed", "एम्बॉस्ड (Embossed)");

    companion object {
        fun fromId(id: String): WeddingAlbumPaper =
            entries.firstOrNull { it.id.equals(id.trim(), ignoreCase = true) } ?: GLOSSY
    }
}

enum class WeddingAlbumCover(val id: String, val labelEn: String, val labelHi: String) {
    NORMAL("normal", "Normal Cover", "नॉर्मल कवर (Normal Cover)"),
    LEATHER("leather", "Leather Cover", "लेदर कवर (Leather Cover)"),
    CRYSTAL("crystal", "Crystal Cover", "क्रिस्टल कवर (Crystal Cover)"),
    ACRYLIC("acrylic", "Acrylic Cover", "एक्रिलिक कवर (Acrylic Cover)"),
    DESIGNER("designer", "Designer Cover", "डिज़ाइनर कवर (Designer Cover)"),
    LUXURY("luxury", "Luxury Cover", "लक्ज़री कवर (Luxury Cover)");

    companion object {
        fun fromId(id: String): WeddingAlbumCover =
            entries.firstOrNull { it.id.equals(id.trim(), ignoreCase = true) } ?: LEATHER
    }
}

enum class WeddingAlbumBox(val id: String, val labelEn: String, val labelHi: String) {
    NORMAL("normal", "Normal Box", "नॉर्मल बॉक्स (Normal Box)"),
    PREMIUM("premium", "Premium Box", "प्रीमियम बॉक्स (Premium Box)"),
    LUXURY("luxury", "Luxury Box", "लक्ज़री बॉक्स (Luxury Box)");

    companion object {
        fun fromId(id: String): WeddingAlbumBox =
            entries.firstOrNull { it.id.equals(id.trim(), ignoreCase = true) } ?: PREMIUM
    }
}

enum class WeddingAlbumOrderStatus(val labelEn: String, val labelHi: String) {
    PENDING("Pending", "पेंडिंग (Pending)"),
    CONFIRMED("Confirmed", "कन्फर्म (Confirmed)"),
    IN_PROGRESS("In Progress", "प्रगति पर (In Progress)"),
    COMPLETED("Completed", "पूर्ण (Completed)"),
    DELIVERED("Delivered", "डिलीवर (Delivered)"),
    CANCELLED("Cancelled", "रद्द (Cancelled)");

    /**
     * Maps all 6 Album Order statuses to valid Firestore `bookings/{bookingId}.status`
     * values permitted by existing unmodified `firestore.rules` (Option A).
     */
    fun toFirestoreBookingStatus(): String = when (this) {
        PENDING -> "Pending"
        CONFIRMED, IN_PROGRESS -> "Confirmed"
        COMPLETED, DELIVERED -> "Completed"
        CANCELLED -> "Cancelled"
    }

    companion object {
        fun fromLabel(raw: String?): WeddingAlbumOrderStatus =
            entries.firstOrNull { it.labelEn.equals(raw?.trim(), ignoreCase = true) } ?: PENDING
    }
}

data class WeddingVideoOnlyConfig(
    val priceInr: Int = 12000,
    val available: Boolean = true
) {
    val formattedPrice: String
        get() = formatInrAmount(priceInr)
}

data class AlbumSizeRateTable(
    val papers: Map<String, Int>,
    val covers: Map<String, Int>,
    val boxes: Map<String, Int>
)

data class WeddingAlbumPricingMatrix(
    val sizes: Map<String, AlbumSizeRateTable>
) {
    fun tableFor(size: WeddingAlbumSize): AlbumSizeRateTable =
        sizes[size.id] ?: defaultMatrix().sizes.getValue(size.id)

    fun paperPrice(size: WeddingAlbumSize, paper: WeddingAlbumPaper): Int =
        tableFor(size).papers[paper.id] ?: defaultMatrix().tableFor(size).papers.getValue(paper.id)

    fun coverPrice(size: WeddingAlbumSize, cover: WeddingAlbumCover): Int =
        tableFor(size).covers[cover.id] ?: defaultMatrix().tableFor(size).covers.getValue(cover.id)

    fun boxPrice(size: WeddingAlbumSize, box: WeddingAlbumBox): Int =
        tableFor(size).boxes[box.id] ?: defaultMatrix().tableFor(size).boxes.getValue(box.id)

    companion object {
        fun defaultMatrix(): WeddingAlbumPricingMatrix = WeddingAlbumPricingMatrix(
            sizes = mapOf(
                WeddingAlbumSize.SIZE_12X18.id to AlbumSizeRateTable(
                    papers = mapOf(
                        "glossy" to 200,
                        "matte" to 200,
                        "silky_matt" to 250,
                        "hd_ntr" to 250,
                        "luster" to 300,
                        "velvet" to 300,
                        "metallic" to 350,
                        "embossed" to 400
                    ),
                    covers = mapOf(
                        "normal" to 750,
                        "leather" to 1000,
                        "crystal" to 1250,
                        "acrylic" to 1500,
                        "designer" to 1750,
                        "luxury" to 2250
                    ),
                    boxes = mapOf(
                        "normal" to 500,
                        "premium" to 750,
                        "luxury" to 1000
                    )
                ),
                WeddingAlbumSize.SIZE_12X24.id to AlbumSizeRateTable(
                    papers = mapOf(
                        "glossy" to 250,
                        "matte" to 300,
                        "silky_matt" to 300,
                        "hd_ntr" to 350,
                        "luster" to 400,
                        "velvet" to 400,
                        "metallic" to 450,
                        "embossed" to 550
                    ),
                    covers = mapOf(
                        "normal" to 1000,
                        "leather" to 1350,
                        "crystal" to 1700,
                        "acrylic" to 2000,
                        "designer" to 2350,
                        "luxury" to 3000
                    ),
                    boxes = mapOf(
                        "normal" to 700,
                        "premium" to 1000,
                        "luxury" to 1350
                    )
                ),
                WeddingAlbumSize.SIZE_14X18.id to AlbumSizeRateTable(
                    papers = mapOf(
                        "glossy" to 250,
                        "matte" to 250,
                        "silky_matt" to 300,
                        "hd_ntr" to 300,
                        "luster" to 350,
                        "velvet" to 350,
                        "metallic" to 400,
                        "embossed" to 450
                    ),
                    covers = mapOf(
                        "normal" to 900,
                        "leather" to 1200,
                        "crystal" to 1500,
                        "acrylic" to 1750,
                        "designer" to 2050,
                        "luxury" to 2650
                    ),
                    boxes = mapOf(
                        "normal" to 600,
                        "premium" to 900,
                        "luxury" to 1200
                    )
                ),
                WeddingAlbumSize.SIZE_12X36.id to AlbumSizeRateTable(
                    papers = mapOf(
                        "glossy" to 350,
                        "matte" to 400,
                        "silky_matt" to 450,
                        "hd_ntr" to 500,
                        "luster" to 550,
                        "velvet" to 600,
                        "metallic" to 700,
                        "embossed" to 800
                    ),
                    covers = mapOf(
                        "normal" to 1500,
                        "leather" to 2000,
                        "crystal" to 2500,
                        "acrylic" to 3000,
                        "designer" to 3500,
                        "luxury" to 4500
                    ),
                    boxes = mapOf(
                        "normal" to 1000,
                        "premium" to 1500,
                        "luxury" to 2000
                    )
                )
            )
        )
    }
}

data class WeddingAlbumPriceCalculation(
    val size: WeddingAlbumSize,
    val paper: WeddingAlbumPaper,
    val perSheetPrice: Int,
    val sheetQuantity: Int,
    val cover: WeddingAlbumCover,
    val coverPrice: Int,
    val box: WeddingAlbumBox,
    val boxPrice: Int,
    val paperTotal: Int,
    val finalTotal: Int
)

data class WeddingAlbumOrderRecord(
    val id: String,
    val userId: String,
    val customerName: String,
    val phoneNumber: String,
    val weddingDate: String,
    val albumSize: String,
    val paperQuality: String,
    val perSheetPrice: Int,
    val sheetQuantity: Int,
    val coverType: String,
    val boxType: String,
    val paperTotal: Int,
    val coverPrice: Int,
    val boxPrice: Int,
    val finalTotal: Int,
    val orderDate: String,
    val orderStatus: WeddingAlbumOrderStatus,
    val linkedBookingId: String = "",
    val linkedBookingSummary: String = "",
    val customerNotes: String = ""
)

fun formatInrAmount(amount: Int): String {
    val formatter = NumberFormat.getIntegerInstance(Locale("en", "IN"))
    return "₹${formatter.format(amount)}"
}

object WeddingAlbumCalculator {
    /**
     * Paper Total = Per Sheet Price × Number of Sheets
     * Final Album Price = Paper Total + Cover Price + Box Price
     * Designing, GST, and Delivery Charges are NEVER auto-added here.
     */
    fun calculate(
        size: WeddingAlbumSize,
        paper: WeddingAlbumPaper,
        sheets: Int,
        cover: WeddingAlbumCover,
        box: WeddingAlbumBox,
        pricing: WeddingAlbumPricingMatrix = WeddingAlbumPricingMatrix.defaultMatrix()
    ): WeddingAlbumPriceCalculation {
        val safeSheets = sheets.coerceIn(1, 300)
        val perSheet = pricing.paperPrice(size, paper)
        val coverCost = pricing.coverPrice(size, cover)
        val boxCost = pricing.boxPrice(size, box)
        val paperTotal = perSheet * safeSheets
        val finalTotal = paperTotal + coverCost + boxCost
        return WeddingAlbumPriceCalculation(
            size = size,
            paper = paper,
            perSheetPrice = perSheet,
            sheetQuantity = safeSheets,
            cover = cover,
            coverPrice = coverCost,
            box = box,
            boxPrice = boxCost,
            paperTotal = paperTotal,
            finalTotal = finalTotal
        )
    }

    fun isAlbumOrder(booking: ShootBooking): Boolean {
        return booking.notes.startsWith(WEDDING_ALBUM_ORDER_MARKER) ||
            booking.serviceType.startsWith("Wedding Album Order", ignoreCase = true)
    }

    fun encodeOrderNotes(
        calculation: WeddingAlbumPriceCalculation,
        orderDate: String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date()),
        orderStatus: WeddingAlbumOrderStatus = WeddingAlbumOrderStatus.PENDING,
        linkedBookingId: String = "",
        linkedBookingSummary: String = "",
        customerNotes: String = ""
    ): String {
        val json = JSONObject().apply {
            put("v", 1)
            put("sz", calculation.size.labelEn)
            put("szId", calculation.size.id)
            put("pp", calculation.paper.labelEn)
            put("ppId", calculation.paper.id)
            put("ps", calculation.perSheetPrice)
            put("sh", calculation.sheetQuantity)
            put("cv", calculation.cover.labelEn)
            put("cvId", calculation.cover.id)
            put("cp", calculation.coverPrice)
            put("bx", calculation.box.labelEn)
            put("bxId", calculation.box.id)
            put("bp", calculation.boxPrice)
            put("pt", calculation.paperTotal)
            put("ft", calculation.finalTotal)
            put("od", orderDate.take(20))
            put("st", orderStatus.labelEn)
            put("lb", linkedBookingId.trim().take(64))
            put("ll", linkedBookingSummary.trim().take(90))
            put("nt", "")
        }
        val cleanNote = customerNotes.trim().replace(Regex("\\s+"), " ")
        var serialized = "$WEDDING_ALBUM_ORDER_MARKER${json}"
        if (cleanNote.isNotEmpty()) {
            val budget = (960 - serialized.length).coerceAtLeast(0)
            if (budget > 0) {
                json.put("nt", cleanNote.take(budget))
                serialized = "$WEDDING_ALBUM_ORDER_MARKER${json}"
            }
        }
        return serialized.take(995)
    }

    fun buildShootBookingPayload(
        customerName: String,
        phoneNumber: String,
        weddingDate: String,
        calculation: WeddingAlbumPriceCalculation,
        linkedBookingId: String = "",
        linkedBookingSummary: String = "",
        customerNotes: String = ""
    ): ShootBooking {
        val serviceType = "Wedding Album Order — ${calculation.size.labelEn} (${calculation.sheetQuantity} ${calculation.paper.labelEn})".take(100)
        val location = if (linkedBookingId.isNotBlank()) {
            "Linked Wedding Shoot Booking: $linkedBookingId".take(200)
        } else {
            "Standalone Wedding Album Order"
        }
        val notes = encodeOrderNotes(
            calculation = calculation,
            linkedBookingId = linkedBookingId,
            linkedBookingSummary = linkedBookingSummary,
            customerNotes = customerNotes
        )
        return ShootBooking(
            clientName = customerName.trim().take(100),
            contactNumber = phoneNumber.trim().take(20),
            serviceType = serviceType,
            preferredDate = weddingDate.trim().take(50),
            preferredTime = "Album Order",
            location = location,
            notes = notes,
            status = "Pending"
        )
    }

    fun parseOrder(booking: ShootBooking): WeddingAlbumOrderRecord? {
        if (!isAlbumOrder(booking)) return null
        val json = runCatching {
            if (booking.notes.startsWith(WEDDING_ALBUM_ORDER_MARKER)) {
                JSONObject(booking.notes.removePrefix(WEDDING_ALBUM_ORDER_MARKER))
            } else {
                null
            }
        }.getOrNull()

        val perSheet = json?.optInt("ps", 0) ?: 0
        val sheets = json?.optInt("sh", 0) ?: 0
        val paperTotal = json?.optInt("pt", perSheet * sheets) ?: (perSheet * sheets)
        val coverPrice = json?.optInt("cp", 0) ?: 0
        val boxPrice = json?.optInt("bp", 0) ?: 0
        val finalTotal = json?.optInt("ft", paperTotal + coverPrice + boxPrice) ?: (paperTotal + coverPrice + boxPrice)
        val status = WeddingAlbumOrderStatus.fromLabel(json?.optString("st")?.ifBlank { booking.status } ?: booking.status)

        return WeddingAlbumOrderRecord(
            id = booking.id,
            userId = booking.userId,
            customerName = booking.clientName,
            phoneNumber = booking.contactNumber,
            weddingDate = booking.preferredDate,
            albumSize = json?.optString("sz").orEmpty().ifBlank { "12×18 Inch" },
            paperQuality = json?.optString("pp").orEmpty().ifBlank { "Glossy" },
            perSheetPrice = perSheet,
            sheetQuantity = sheets,
            coverType = json?.optString("cv").orEmpty().ifBlank { "Normal Cover" },
            boxType = json?.optString("bx").orEmpty().ifBlank { "Normal Box" },
            paperTotal = paperTotal,
            coverPrice = coverPrice,
            boxPrice = boxPrice,
            finalTotal = finalTotal,
            orderDate = json?.optString("od").orEmpty().ifBlank { "—" },
            orderStatus = status,
            linkedBookingId = json?.optString("lb").orEmpty(),
            linkedBookingSummary = json?.optString("ll").orEmpty(),
            customerNotes = json?.optString("nt").orEmpty()
        )
    }

    /**
     * Updates ONLY the `st` status field in frozen album notes JSON so old order prices NEVER change.
     */
    fun updateStatusInNotes(existingNotes: String, nextStatus: WeddingAlbumOrderStatus): String {
        if (!existingNotes.startsWith(WEDDING_ALBUM_ORDER_MARKER)) return existingNotes
        return runCatching {
            val json = JSONObject(existingNotes.removePrefix(WEDDING_ALBUM_ORDER_MARKER))
            json.put("st", nextStatus.labelEn)
            "$WEDDING_ALBUM_ORDER_MARKER$json".take(995)
        }.getOrDefault(existingNotes)
    }

    /**
     * Formats booking notes into a readable bilingual Order Summary when the booking
     * is a Wedding Album Order, preventing raw JSON tags from appearing in booking lists.
     */
    fun formatReadableNotesOrSummary(booking: ShootBooking, isHindi: Boolean): String {
        val ord = parseOrder(booking) ?: return booking.notes
        val statusLabel = if (isHindi) ord.orderStatus.labelHi else ord.orderStatus.labelEn
        val base = if (isHindi) {
            "📖 वेडिंग एल्बम ऑर्डर: ${ord.albumSize} • ${ord.sheetQuantity} ${ord.paperQuality} (${formatInrAmount(ord.paperTotal)}) + ${ord.coverType} (${formatInrAmount(ord.coverPrice)}) + ${ord.boxType} (${formatInrAmount(ord.boxPrice)}) = कुल ${formatInrAmount(ord.finalTotal)} • स्टेटस: $statusLabel"
        } else {
            "📖 Wedding Album Order: ${ord.albumSize} • ${ord.sheetQuantity} ${ord.paperQuality} (${formatInrAmount(ord.paperTotal)}) + ${ord.coverType} (${formatInrAmount(ord.coverPrice)}) + ${ord.boxType} (${formatInrAmount(ord.boxPrice)}) = Total ${formatInrAmount(ord.finalTotal)} • Status: $statusLabel"
        }
        return if (ord.customerNotes.isNotBlank()) "$base\n${ord.customerNotes}" else base
    }

    /**
     * Resolves the authoritative display status for any booking:
     * returns the exact 6-state independent Album Order status (Pending, Confirmed,
     * In Progress, Completed, Delivered, Cancelled) when the record is a Wedding Album Order,
     * otherwise returns booking.status unchanged.
     */
    fun resolveEffectiveStatus(booking: ShootBooking): String {
        return parseOrder(booking)?.orderStatus?.labelEn ?: booking.status
    }
}
