package com.example.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.HelpOutline
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import com.example.data.model.AppLanguage
import com.example.data.model.ShootBooking
import com.example.ui.theme.DarkStudioBlack
import com.example.ui.theme.GoldContainer
import com.example.ui.theme.GoldDark
import com.example.ui.theme.GoldLight
import com.example.ui.theme.GoldPrimary
import com.example.ui.theme.OnGoldContainer
import com.example.ui.theme.StudioCardSurface
import com.example.ui.theme.StudioDarkSurface
import com.example.ui.theme.StudioElevatedSurface
import com.example.ui.theme.StudioOutline
import com.example.ui.theme.StudioTheme
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

private val ConfirmedGreen = Color(0xFF22C55E)
private val PendingAmber = Color(0xFFF59E0B)
private val CompletedSky = Color(0xFF38BDF8)

private fun canonicalStatus(rawStatus: String): String {
    return when (rawStatus.trim().lowercase()) {
        "confirmed", "approved" -> "Confirmed"
        "completed", "done" -> "Completed"
        "cancelled", "canceled", "rejected" -> "Cancelled"
        else -> "Pending"
    }
}

private fun detectEntertainmentCategory(serviceType: String): String {
    val s = serviceType.lowercase()
    return when {
        s.contains("singer") || s.contains("vocal") -> "singer"
        s.contains("orchestra") || s.contains("live band") -> "orchestra"
        s.contains("dj") || s.contains("disc jockey") -> "dj"
        s.contains("podcast") -> "podcast"
        else -> "studio"
    }
}

@Composable
fun BookingStatusTrackerCard(
    bookings: List<ShootBooking>,
    language: AppLanguage,
    modifier: Modifier = Modifier
) {
    val isHindi = language == AppLanguage.HINDI
    var selectedStatus by remember { mutableStateOf("all") }
    var selectedService by remember { mutableStateOf("all") }
    var showEntertainmentHelpTooltip by remember { mutableStateOf(false) }

    val confirmedCount = remember(bookings) { bookings.count { canonicalStatus(it.status) == "Confirmed" } }
    val pendingCount = remember(bookings) { bookings.count { canonicalStatus(it.status) == "Pending" } }
    val completedCount = remember(bookings) { bookings.count { canonicalStatus(it.status) == "Completed" } }

    val filteredBookings = remember(bookings, selectedStatus, selectedService) {
        bookings.filter { booking ->
            val statusMatches = selectedStatus == "all" ||
                canonicalStatus(booking.status).equals(selectedStatus, ignoreCase = true)
            val category = detectEntertainmentCategory(booking.serviceType)
            val serviceMatches = when (selectedService) {
                "all" -> true
                "entertainment" -> category != "studio"
                else -> category == selectedService
            }
            statusMatches && serviceMatches
        }
    }

    Card(
        modifier = modifier
            .fillMaxWidth()
            .border(1.dp, GoldPrimary.copy(alpha = 0.4f), RoundedCornerShape(16.dp))
            .testTag("portal_booking_status_tracker"),
        colors = CardDefaults.cardColors(containerColor = StudioElevatedSurface),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = if (isHindi) "एंटरटेनमेंट सेवाएँ" else "Entertainment Services",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = GoldPrimary
                        )
                        IconButton(
                            onClick = { showEntertainmentHelpTooltip = !showEntertainmentHelpTooltip },
                            modifier = Modifier
                                .size(48.dp)
                                .testTag("portal_ent_status_help_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.HelpOutline,
                                contentDescription = if (isHindi) {
                                    "Confirmed, Pending और Completed एंटरटेनमेंट सेवा बुकिंग स्थितियों का अर्थ जानें"
                                } else {
                                    "Explain Confirmed, Pending, and Completed entertainment service booking statuses"
                                },
                                tint = GoldPrimary,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                    Text(
                        text = if (isHindi) "बुकिंग स्थिति" else "Booking Status",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = TextSecondary
                    )
                }
                if (showEntertainmentHelpTooltip) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(StudioCardSurface)
                            .border(1.dp, GoldPrimary.copy(alpha = 0.55f), RoundedCornerShape(12.dp))
                            .padding(12.dp)
                            .testTag("portal_ent_status_help_tooltip"),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = if (isHindi) "एंटरटेनमेंट बुकिंग स्थिति गाइड" else "Entertainment Booking Status Guide",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = GoldPrimary
                        )
                        StatusDefinitionRow(
                            label = if (isHindi) "पुष्ट (Confirmed)" else "Confirmed",
                            description = if (isHindi) {
                                "आपकी एंटरटेनमेंट सेवा बुकिंग (सिंगर, ऑर्केस्ट्रा, DJ या पॉडकास्ट) स्टूडियो एडमिन द्वारा स्वीकृत हो गई है और स्लॉट आरक्षित है।"
                            } else {
                                "Your entertainment service booking (Singer, Orchestra, DJ, or Podcast) is approved by Studio Admin and your event slot is officially reserved."
                            },
                            color = ConfirmedGreen
                        )
                        StatusDefinitionRow(
                            label = if (isHindi) "लंबित (Pending)" else "Pending",
                            description = if (isHindi) {
                                "आपका एंटरटेनमेंट बुकिंग अनुरोध सबमिट हो गया है और स्टूडियो एडमिन की समीक्षा व पुष्टि की प्रतीक्षा में है।"
                            } else {
                                "Your entertainment booking request has been submitted and is awaiting Studio Admin review, artist availability check, and confirmation."
                            },
                            color = PendingAmber
                        )
                        StatusDefinitionRow(
                            label = if (isHindi) "पूर्ण (Completed)" else "Completed",
                            description = if (isHindi) {
                                "आपका निर्धारित एंटरटेनमेंट शो या रिकॉर्डिंग सत्र सफलतापूर्वक पूरा हो चुका है।"
                            } else {
                                "Your scheduled entertainment performance or recording session has been successfully delivered and marked finished."
                            },
                            color = CompletedSky
                        )
                    }
                }
                Text(
                    text = if (isHindi) {
                        "आपकी एंटरटेनमेंट और स्टूडियो बुकिंग्स की लाइव स्थिति (Confirmed, Pending, Completed)।"
                    } else {
                        "Live entertainment & studio booking status pulled from your bookings."
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary
                )
            }

            // Confirmed / Pending / Completed Summary Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                TrackerSummaryPill(
                    label = if (isHindi) "पुष्ट" else "Confirmed",
                    count = confirmedCount,
                    accentColor = ConfirmedGreen,
                    modifier = Modifier
                        .weight(1f)
                        .testTag("tracker_summary_confirmed")
                )
                TrackerSummaryPill(
                    label = if (isHindi) "लंबित" else "Pending",
                    count = pendingCount,
                    accentColor = PendingAmber,
                    modifier = Modifier
                        .weight(1f)
                        .testTag("tracker_summary_pending")
                )
                TrackerSummaryPill(
                    label = if (isHindi) "पूर्ण" else "Completed",
                    count = completedCount,
                    accentColor = CompletedSky,
                    modifier = Modifier
                        .weight(1f)
                        .testTag("tracker_summary_completed")
                )
            }

            // 30-Day Booking Status Breakdown Bar Chart
            BookingStatus30DayBarChart(
                bookings = bookings,
                isHindi = isHindi
            )

            // Status Filter Chips
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                val statusOptions = listOf(
                    "all" to (if (isHindi) "सभी (${bookings.size})" else "All (${bookings.size})"),
                    "confirmed" to (if (isHindi) "पुष्ट ($confirmedCount)" else "Confirmed ($confirmedCount)"),
                    "pending" to (if (isHindi) "लंबित ($pendingCount)" else "Pending ($pendingCount)"),
                    "completed" to (if (isHindi) "पूर्ण ($completedCount)" else "Completed ($completedCount)")
                )
                statusOptions.forEach { (key, label) ->
                    FilterChip(
                        selected = selectedStatus == key,
                        onClick = { selectedStatus = key },
                        label = { Text(label, fontSize = 11.sp, fontWeight = FontWeight.SemiBold) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = GoldPrimary,
                            selectedLabelColor = DarkStudioBlack
                        ),
                        modifier = Modifier.testTag("tracker_status_chip_$key")
                    )
                }
            }

            // Entertainment Service Filter Chips
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                val serviceOptions = listOf(
                    "all" to (if (isHindi) "सभी सेवाएँ" else "All Services"),
                    "entertainment" to (if (isHindi) "एंटरटेनमेंट" else "Entertainment"),
                    "singer" to (if (isHindi) "सिंगर" else "Singer"),
                    "orchestra" to (if (isHindi) "ऑर्केस्ट्रा" else "Orchestra"),
                    "dj" to "DJ",
                    "podcast" to (if (isHindi) "पॉडकास्ट" else "Podcast")
                )
                serviceOptions.forEach { (key, label) ->
                    FilterChip(
                        selected = selectedService == key,
                        onClick = { selectedService = key },
                        label = { Text(label, fontSize = 11.sp, fontWeight = FontWeight.SemiBold) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = GoldPrimary.copy(alpha = 0.25f),
                            selectedLabelColor = if (StudioTheme.isLight) GoldDark else GoldLight
                        ),
                        modifier = Modifier.testTag("tracker_service_chip_$key")
                    )
                }
            }

            if (filteredBookings.isEmpty()) {
                Text(
                    text = if (bookings.isEmpty()) {
                        if (isHindi) "अभी कोई बुकिंग उपलब्ध नहीं है।" else "No bookings found in your account yet."
                    } else {
                        if (isHindi) "चयनित फ़िल्टर के लिए कोई बुकिंग नहीं मिली।" else "No bookings match the selected status or service filter."
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary,
                    modifier = Modifier.padding(vertical = 6.dp)
                )
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    filteredBookings.take(6).forEach { booking ->
                        BookingTrackerRowCard(booking = booking, isHindi = isHindi)
                    }
                }
            }
        }
    }
}

@Composable
private fun TrackerSummaryPill(
    label: String,
    count: Int,
    accentColor: Color,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(accentColor.copy(alpha = 0.12f))
            .border(1.dp, accentColor.copy(alpha = 0.4f), RoundedCornerShape(12.dp))
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        Text(
            text = label,
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold,
            color = accentColor,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Text(
            text = count.toString(),
            fontSize = 18.sp,
            fontWeight = FontWeight.ExtraBold,
            color = TextPrimary
        )
    }
}

private data class DailyBookingBucket(
    val dateKey: String,
    val label: String,
    var confirmed: Int = 0,
    var pending: Int = 0,
    var completed: Int = 0
) {
    val total: Int get() = confirmed + pending + completed
}

@Composable
private fun BookingStatus30DayBarChart(
    bookings: List<ShootBooking>,
    isHindi: Boolean
) {
    val buckets = remember(bookings) {
        val keyFmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        val shortFmt = SimpleDateFormat("MMM d", Locale.US)
        val cal = Calendar.getInstance()
        val list = mutableListOf<DailyBookingBucket>()
        val byKey = mutableMapOf<String, DailyBookingBucket>()

        for (offset in 29 downTo 0) {
            val dayCal = (cal.clone() as Calendar).apply { add(Calendar.DAY_OF_YEAR, -offset) }
            val key = keyFmt.format(dayCal.time)
            val bucket = DailyBookingBucket(dateKey = key, label = shortFmt.format(dayCal.time))
            list.add(bucket)
            byKey[key] = bucket
        }

        bookings.forEach { booking ->
            val dateKey = when {
                booking.createdAt != null -> keyFmt.format(booking.createdAt.toDate())
                booking.preferredDate.length >= 10 -> booking.preferredDate.take(10)
                else -> ""
            }
            val target = byKey[dateKey] ?: return@forEach
            when (canonicalStatus(booking.status)) {
                "Confirmed" -> target.confirmed += 1
                "Pending" -> target.pending += 1
                "Completed" -> target.completed += 1
            }
        }
        list
    }

    val maxTotal = remember(buckets) { (buckets.maxOfOrNull { it.total } ?: 1).coerceAtLeast(1) }
    val windowConfirmed = remember(buckets) { buckets.sumOf { it.confirmed } }
    val windowPending = remember(buckets) { buckets.sumOf { it.pending } }
    val windowCompleted = remember(buckets) { buckets.sumOf { it.completed } }
    val windowTotal = windowConfirmed + windowPending + windowCompleted
    val pctOf: (Int, Int) -> Int = { count, total ->
        if (total > 0) ((count * 100f) / total.toFloat()).toInt() else 0
    }

    var focusedStatus by remember { mutableStateOf<String?>(null) }
    var showStatusInfoDialog by remember { mutableStateOf(false) }
    var selectedBucketIndex by remember(buckets) {
        mutableStateOf(buckets.indexOfLast { it.total > 0 }.takeIf { it >= 0 })
    }

    if (showStatusInfoDialog) {
        val dialogShape = RoundedCornerShape(20.dp)
        AlertDialog(
            onDismissRequest = { showStatusInfoDialog = false },
            modifier = Modifier
                .border(1.2.dp, GoldPrimary.copy(alpha = 0.58f), dialogShape)
                .testTag("portal_chart_status_info_dialog"),
            shape = dialogShape,
            containerColor = StudioDarkSurface,
            tonalElevation = 0.dp,
            titleContentColor = GoldPrimary,
            textContentColor = TextPrimary,
            title = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(GoldContainer)
                            .border(1.dp, GoldPrimary.copy(alpha = 0.45f), RoundedCornerShape(999.dp))
                            .padding(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = if (isHindi) "मेरा पोर्टल • एंटरटेनमेंट बुकिंग" else "MY PORTAL • ENTERTAINMENT BOOKINGS",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 0.6.sp,
                            color = OnGoldContainer
                        )
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(GoldPrimary.copy(alpha = 0.16f))
                                .border(1.dp, GoldPrimary.copy(alpha = 0.48f), RoundedCornerShape(10.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.Info,
                                contentDescription = if (isHindi) "बुकिंग स्थितियों का अर्थ" else "What Booking Statuses Mean",
                                tint = GoldPrimary,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = if (isHindi) "बुकिंग स्थितियों का अर्थ" else "What Booking Statuses Mean",
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 17.sp,
                                color = GoldPrimary
                            )
                            Text(
                                text = if (isHindi) {
                                    "सिंगर, ऑर्केस्ट्रा, DJ और पॉडकास्ट बुकिंग के चरण"
                                } else {
                                    "Singer, Orchestra, DJ & Podcast booking stages"
                                },
                                fontSize = 11.sp,
                                color = TextSecondary
                            )
                        }
                    }
                    HorizontalDivider(
                        thickness = 1.dp,
                        color = GoldPrimary.copy(alpha = 0.24f)
                    )
                }
            },
            text = {
                Column(
                    modifier = Modifier.verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(GoldContainer.copy(alpha = 0.45f))
                            .border(1.dp, GoldPrimary.copy(alpha = 0.36f), RoundedCornerShape(12.dp))
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        StatusLifecyclePill(
                            step = "1",
                            label = if (isHindi) "लंबित" else "Pending",
                            color = PendingAmber
                        )
                        Text(text = "→", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = GoldPrimary)
                        StatusLifecyclePill(
                            step = "2",
                            label = if (isHindi) "पुष्ट" else "Confirmed",
                            color = ConfirmedGreen
                        )
                        Text(text = "→", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = GoldPrimary)
                        StatusLifecyclePill(
                            step = "3",
                            label = if (isHindi) "पूर्ण" else "Completed",
                            color = CompletedSky
                        )
                    }

                    ModalStatusDefinitionCard(
                        label = if (isHindi) "पुष्ट (Confirmed)" else "Confirmed",
                        description = if (isHindi) {
                            "आपकी एंटरटेनमेंट सेवा बुकिंग (सिंगर, ऑर्केस्ट्रा, DJ या पॉडकास्ट) स्टूडियो एडमिन द्वारा स्वीकृत हो गई है और आपका इवेंट स्लॉट आधिकारिक रूप से आरक्षित है।"
                        } else {
                            "Your entertainment service booking (Singer, Orchestra, DJ, or Podcast) is approved by Studio Admin and your event slot is officially reserved."
                        },
                        color = ConfirmedGreen
                    )
                    ModalStatusDefinitionCard(
                        label = if (isHindi) "लंबित (Pending)" else "Pending",
                        description = if (isHindi) {
                            "आपका एंटरटेनमेंट बुकिंग अनुरोध सबमिट हो गया है और स्टूडियो एडमिन की समीक्षा, कलाकार की उपलब्धता व पुष्टि की प्रतीक्षा में है।"
                        } else {
                            "Your entertainment booking request has been submitted and is awaiting Studio Admin review, artist availability check, and confirmation."
                        },
                        color = PendingAmber
                    )
                    ModalStatusDefinitionCard(
                        label = if (isHindi) "पूर्ण (Completed)" else "Completed",
                        description = if (isHindi) {
                            "आपका निर्धारित एंटरटेनमेंट शो या रिकॉर्डिंग सत्र सफलतापूर्वक पूरा हो चुका है।"
                        } else {
                            "Your scheduled entertainment performance or recording session has been successfully delivered and marked finished."
                        },
                        color = CompletedSky
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = { showStatusInfoDialog = false },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = GoldPrimary,
                        contentColor = DarkStudioBlack
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .testTag("portal_chart_status_info_close_button")
                ) {
                    Text(
                        text = if (isHindi) "ठीक है" else "Got It",
                        fontWeight = FontWeight.ExtraBold
                    )
                }
            }
        )
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(StudioCardSurface)
            .border(1.dp, StudioOutline, RoundedCornerShape(12.dp))
            .padding(12.dp)
            .testTag("portal_booking_status_30d_chart"),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(
                    text = if (isHindi) "पिछले 30 दिनों का वितरण" else "Last 30 Days Distribution",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = GoldPrimary
                )
                IconButton(
                    onClick = { showStatusInfoDialog = true },
                    modifier = Modifier
                        .size(48.dp)
                        .testTag("portal_chart_status_info_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Info,
                        contentDescription = if (isHindi) {
                            "Confirmed, Pending और Completed बुकिंग स्थितियों का अर्थ जानें"
                        } else {
                            "Explain Confirmed, Pending, and Completed booking statuses"
                        },
                        tint = GoldPrimary,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }
            Text(
                text = if (isHindi) "कुल: $windowTotal" else "Total: $windowTotal",
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                color = TextSecondary
            )
        }

        // Descriptive Legend with exact counts, percentages, and tap-to-highlight
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .testTag("portal_chart_descriptive_legend"),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            ChartDescriptiveLegendItem(
                statusKey = "confirmed",
                label = if (isHindi) "पुष्ट (Confirmed)" else "Confirmed",
                description = if (isHindi) "स्टूडियो एडमिन द्वारा स्वीकृत व स्लॉट आरक्षित" else "Approved by Studio Admin & slot reserved",
                count = windowConfirmed,
                sharePct = pctOf(windowConfirmed, windowTotal),
                color = ConfirmedGreen,
                isHighlighted = focusedStatus == "confirmed",
                isDimmed = focusedStatus != null && focusedStatus != "confirmed",
                onClick = { focusedStatus = if (focusedStatus == "confirmed") null else "confirmed" }
            )
            ChartDescriptiveLegendItem(
                statusKey = "pending",
                label = if (isHindi) "लंबित (Pending)" else "Pending",
                description = if (isHindi) "सबमिट किया गया — एडमिन समीक्षा प्रतीक्षित" else "Submitted & awaiting admin review",
                count = windowPending,
                sharePct = pctOf(windowPending, windowTotal),
                color = PendingAmber,
                isHighlighted = focusedStatus == "pending",
                isDimmed = focusedStatus != null && focusedStatus != "pending",
                onClick = { focusedStatus = if (focusedStatus == "pending") null else "pending" }
            )
            ChartDescriptiveLegendItem(
                statusKey = "completed",
                label = if (isHindi) "पूर्ण (Completed)" else "Completed",
                description = if (isHindi) "इवेंट या सत्र सफलतापूर्वक पूर्ण हुआ" else "Event or session successfully completed",
                count = windowCompleted,
                sharePct = pctOf(windowCompleted, windowTotal),
                color = CompletedSky,
                isHighlighted = focusedStatus == "completed",
                isDimmed = focusedStatus != null && focusedStatus != "completed",
                onClick = { focusedStatus = if (focusedStatus == "completed") null else "completed" }
            )
        }

        val gridColor = GoldPrimary.copy(alpha = 0.16f)
        val highlightBandColor = GoldPrimary.copy(alpha = 0.14f)
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(116.dp)
                .pointerInput(buckets) {
                    detectTapGestures { tapOffset ->
                        if (buckets.isNotEmpty() && size.width > 0) {
                            val idx = ((tapOffset.x / size.width.toFloat()) * buckets.size)
                                .toInt()
                                .coerceIn(0, buckets.lastIndex)
                            selectedBucketIndex = idx
                        }
                    }
                }
        ) {
            val slotW = size.width / buckets.size.coerceAtLeast(1)
            val barW = (slotW * 0.68f).coerceIn(3f, 14f)

            drawLine(gridColor, Offset(0f, 0f), Offset(size.width, 0f), strokeWidth = 1f)
            drawLine(gridColor, Offset(0f, size.height / 2f), Offset(size.width, size.height / 2f), strokeWidth = 1f)
            drawLine(gridColor, Offset(0f, size.height), Offset(size.width, size.height), strokeWidth = 1.5f)

            selectedBucketIndex?.let { selIdx ->
                if (selIdx in buckets.indices) {
                    drawRoundRect(
                        color = highlightBandColor,
                        topLeft = Offset(selIdx * slotW, 0f),
                        size = Size(slotW, size.height),
                        cornerRadius = CornerRadius(4f, 4f)
                    )
                }
            }

            buckets.forEachIndexed { index, bucket ->
                val x = index * slotW + (slotW - barW) / 2f
                var currentTop = size.height
                val segments = listOf(
                    Triple("confirmed", bucket.confirmed, ConfirmedGreen),
                    Triple("pending", bucket.pending, PendingAmber),
                    Triple("completed", bucket.completed, CompletedSky)
                )
                segments.forEach { (key, value, color) ->
                    if (value > 0) {
                        val segHeight = (value.toFloat() / maxTotal.toFloat()) * (size.height - 6f)
                        val alpha = if (focusedStatus == null || focusedStatus == key) 1f else 0.3f
                        currentTop -= segHeight
                        drawRoundRect(
                            color = color.copy(alpha = alpha),
                            topLeft = Offset(x, currentTop),
                            size = Size(barW, segHeight),
                            cornerRadius = CornerRadius(3f, 3f)
                        )
                    }
                }
            }
        }

        // Interactive Tooltip Summary Card for tapped/active day
        val inspectedBucket = selectedBucketIndex?.let { buckets.getOrNull(it) }
        if (inspectedBucket != null) {
            val dayTotal = inspectedBucket.total
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(StudioElevatedSurface)
                    .border(1.dp, GoldPrimary.copy(alpha = 0.35f), RoundedCornerShape(10.dp))
                    .padding(horizontal = 10.dp, vertical = 8.dp)
                    .testTag("portal_chart_interactive_tooltip"),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = inspectedBucket.label,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = GoldPrimary
                    )
                    Text(
                        text = if (isHindi) "दिन का कुल: $dayTotal" else "Day Total: $dayTotal",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TextSecondary
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "${if (isHindi) "पुष्ट" else "Confirmed"}: ${inspectedBucket.confirmed} (${pctOf(inspectedBucket.confirmed, dayTotal)}%)",
                        fontSize = 10.sp,
                        color = ConfirmedGreen,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "${if (isHindi) "लंबित" else "Pending"}: ${inspectedBucket.pending} (${pctOf(inspectedBucket.pending, dayTotal)}%)",
                        fontSize = 10.sp,
                        color = PendingAmber,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "${if (isHindi) "पूर्ण" else "Completed"}: ${inspectedBucket.completed} (${pctOf(inspectedBucket.completed, dayTotal)}%)",
                        fontSize = 10.sp,
                        color = CompletedSky,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(text = buckets.firstOrNull()?.label.orEmpty(), fontSize = 10.sp, color = TextSecondary)
            Text(text = buckets.getOrNull(buckets.size / 2)?.label.orEmpty(), fontSize = 10.sp, color = TextSecondary)
            Text(text = buckets.lastOrNull()?.label.orEmpty(), fontSize = 10.sp, color = TextSecondary)
        }
    }
}

@Composable
private fun StatusLifecyclePill(
    step: String,
    label: String,
    color: Color
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        Box(
            modifier = Modifier
                .size(18.dp)
                .clip(CircleShape)
                .background(color.copy(alpha = 0.22f))
                .border(1.dp, color.copy(alpha = 0.55f), CircleShape),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = step,
                fontSize = 10.sp,
                fontWeight = FontWeight.ExtraBold,
                color = if (StudioTheme.isLight) GoldDark else color
            )
        }
        Text(
            text = label,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            color = TextPrimary
        )
    }
}

@Composable
private fun ModalStatusDefinitionCard(
    label: String,
    description: String,
    color: Color
) {
    val cardShape = RoundedCornerShape(12.dp)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(IntrinsicSize.Min)
            .clip(cardShape)
            .background(StudioCardSurface)
            .border(1.dp, StudioOutline, cardShape)
    ) {
        Box(
            modifier = Modifier
                .width(4.dp)
                .fillMaxHeight()
                .background(color)
        )
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(color.copy(alpha = 0.14f))
                    .border(1.dp, color.copy(alpha = 0.42f), RoundedCornerShape(999.dp))
                    .padding(horizontal = 8.dp, vertical = 3.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(7.dp)
                        .clip(CircleShape)
                        .background(color)
                )
                Text(
                    text = label,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = TextPrimary
                )
            }
            Text(
                text = description,
                fontSize = 12.sp,
                color = TextSecondary,
                lineHeight = 17.sp
            )
        }
    }
}

@Composable
private fun StatusDefinitionRow(
    label: String,
    description: String,
    color: Color
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.Top
    ) {
        Box(
            modifier = Modifier
                .padding(top = 5.dp)
                .size(9.dp)
                .clip(CircleShape)
                .background(color)
        )
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                text = label,
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold,
                color = TextPrimary
            )
            Text(
                text = description,
                fontSize = 12.sp,
                color = TextSecondary,
                lineHeight = 16.sp
            )
        }
    }
}

@Composable
private fun ChartDescriptiveLegendItem(
    statusKey: String,
    label: String,
    description: String,
    count: Int,
    sharePct: Int,
    color: Color,
    isHighlighted: Boolean,
    isDimmed: Boolean,
    onClick: () -> Unit
) {
    val borderColor = if (isHighlighted) color.copy(alpha = 0.7f) else StudioOutline
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(if (isHighlighted) color.copy(alpha = 0.1f) else StudioElevatedSurface.copy(alpha = if (isDimmed) 0.45f else 0.9f))
            .border(1.dp, borderColor, RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 6.dp)
            .testTag("portal_chart_legend_$statusKey"),
        verticalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(color)
                )
                Text(
                    text = label,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
            }
            Text(
                text = "$count ($sharePct%)",
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = if (StudioTheme.isLight) GoldDark else GoldLight
            )
        }
        Text(
            text = description,
            fontSize = 10.sp,
            color = TextSecondary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun BookingTrackerRowCard(
    booking: ShootBooking,
    isHindi: Boolean
) {
    val status = canonicalStatus(booking.status)
    val badgeColor = when (status) {
        "Confirmed" -> ConfirmedGreen
        "Completed" -> CompletedSky
        else -> PendingAmber
    }
    val badgeLabel = when (status) {
        "Confirmed" -> if (isHindi) "पुष्ट (Confirmed)" else "Confirmed"
        "Completed" -> if (isHindi) "पूर्ण (Completed)" else "Completed"
        "Cancelled" -> if (isHindi) "रद्द (Cancelled)" else "Cancelled"
        else -> if (isHindi) "लंबित (Pending)" else "Pending"
    }
    val badgeTooltip = when (status) {
        "Confirmed" -> if (isHindi) "पुष्ट (Confirmed): स्वीकृत और स्लॉट आरक्षित" else "Confirmed: Approved & Slot Reserved"
        "Completed" -> if (isHindi) "पूर्ण (Completed): सत्र सफलतापूर्वक पूर्ण हुआ" else "Completed: Session Successfully Finished"
        "Cancelled" -> if (isHindi) "रद्द (Cancelled): बुकिंग रद्द या निष्क्रिय" else "Cancelled: Booking Cancelled or Inactive"
        else -> if (isHindi) "लंबित (Pending): एडमिन स्वीकृति की प्रतीक्षा में" else "Pending: Awaiting Admin Approval"
    }
    val stepIndex = when (status) {
        "Completed" -> 3
        "Confirmed" -> 2
        "Cancelled" -> 0
        else -> 1
    }
    val badgeInteractionSource = remember { MutableInteractionSource() }
    val isBadgeHovered by badgeInteractionSource.collectIsHoveredAsState()
    var isBadgeTooltipPinned by remember { mutableStateOf(false) }
    val showBadgeTooltip = isBadgeHovered || isBadgeTooltipPinned

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, StudioOutline, RoundedCornerShape(12.dp))
            .testTag("tracker_booking_card_${booking.id}"),
        colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
        shape = RoundedCornerShape(12.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = booking.serviceType.ifBlank { "Studio Booking" },
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = GoldLight,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )

                Box(
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .hoverable(interactionSource = badgeInteractionSource)
                        .clickable { isBadgeTooltipPinned = !isBadgeTooltipPinned }
                        .testTag("tracker_status_badge_${status.lowercase()}"),
                    contentAlignment = Alignment.Center
                ) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(badgeColor.copy(alpha = 0.16f))
                            .border(1.dp, badgeColor.copy(alpha = 0.55f), RoundedCornerShape(999.dp))
                            .padding(horizontal = 8.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = when (status) {
                                "Confirmed" -> Icons.Default.CheckCircle
                                "Completed" -> Icons.Default.Verified
                                else -> Icons.Default.Schedule
                            },
                            contentDescription = badgeTooltip,
                            tint = badgeColor,
                            modifier = Modifier.size(13.dp)
                        )
                        Text(
                            text = badgeLabel,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = badgeColor
                        )
                    }
                }
            }

            AnimatedVisibility(visible = showBadgeTooltip) {
                Text(
                    text = badgeTooltip,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = TextPrimary,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(StudioElevatedSurface)
                        .border(1.dp, badgeColor.copy(alpha = 0.5f), RoundedCornerShape(8.dp))
                        .padding(horizontal = 10.dp, vertical = 6.dp)
                        .testTag("tracker_status_badge_tooltip_${status.lowercase()}")
                )
            }

            Text(
                text = "${booking.preferredDate.ifBlank { "—" }} • ${booking.preferredTime.ifBlank { "—" }} • ${booking.location.ifBlank { "—" }}",
                fontSize = 11.sp,
                color = TextSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )

            // 3-step milestone indicator: Pending -> Confirmed -> Completed
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                val steps = listOf(
                    (if (isHindi) "लंबित" else "Pending") to 1,
                    (if (isHindi) "पुष्ट" else "Confirmed") to 2,
                    (if (isHindi) "पूर्ण" else "Completed") to 3
                )
                steps.forEachIndexed { idx, (label, threshold) ->
                    val reached = stepIndex >= threshold
                    val dotColor = when {
                        stepIndex == 3 -> CompletedSky
                        reached && threshold < stepIndex -> ConfirmedGreen
                        reached -> GoldPrimary
                        else -> StudioOutline
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(18.dp)
                                .clip(CircleShape)
                                .background(dotColor.copy(alpha = if (reached) 0.24f else 0.12f))
                                .border(1.dp, dotColor, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            if (reached) {
                                Icon(
                                    imageVector = Icons.Default.Check,
                                    contentDescription = null,
                                    tint = dotColor,
                                    modifier = Modifier.size(11.dp)
                                )
                            }
                        }
                        Text(
                            text = label,
                            fontSize = 10.sp,
                            fontWeight = if (reached) FontWeight.Bold else FontWeight.Medium,
                            color = if (reached) TextPrimary else TextSecondary
                        )
                    }
                    if (idx < steps.lastIndex) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(2.dp)
                                .background(if (stepIndex > threshold) ConfirmedGreen.copy(alpha = 0.6f) else StudioOutline)
                        )
                    }
                }
            }
        }
    }
}
