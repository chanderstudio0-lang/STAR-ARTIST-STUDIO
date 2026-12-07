package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.EventBusy
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.AppLanguage
import com.example.data.model.BookedSlotRecord
import com.example.data.model.CategoryBookingRecord
import com.example.data.model.SlotBookingConstants
import com.example.data.model.StudioBookingCategory
import com.example.data.model.StudioTimeSlot
import com.example.ui.theme.DarkStudioBlack
import com.example.ui.theme.GoldDark
import com.example.ui.theme.GoldLight
import com.example.ui.theme.GoldPrimary
import com.example.ui.theme.StudioBlack
import com.example.ui.theme.StudioCardSurface
import com.example.ui.theme.StudioOutline
import com.example.ui.theme.StudioTheme
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CategorySlotBookingScreen(
    language: AppLanguage,
    selectedCategory: StudioBookingCategory,
    bookedSlots: List<BookedSlotRecord>,
    myBookings: List<CategoryBookingRecord>,
    defaultClientName: String = "",
    defaultContactNumber: String = "",
    isSubmitting: Boolean = false,
    onSelectCategory: (StudioBookingCategory) -> Unit,
    onReserveSlot: (
        category: StudioBookingCategory,
        isoDate: String,
        slot: StudioTimeSlot,
        clientName: String,
        contactNumber: String,
        location: String,
        notes: String
    ) -> Unit,
    onCancelBooking: (CategoryBookingRecord) -> Unit,
    onOpenUpiPayment: () -> Unit = {},
    onBack: () -> Unit
) {
    val isHindi = language == AppLanguage.HINDI
    BackHandler(onBack = onBack)

    var isoDate by rememberSaveable { mutableStateOf(SlotBookingConstants.defaultNextBookingDate()) }
    var selectedSlot by rememberSaveable { mutableStateOf(StudioTimeSlot.MORNING) }
    var clientName by rememberSaveable(defaultClientName) { mutableStateOf(defaultClientName) }
    var contactNumber by rememberSaveable(defaultContactNumber) { mutableStateOf(defaultContactNumber) }
    var location by rememberSaveable { mutableStateOf("Studio (Talwara Khurd)") }
    var notes by rememberSaveable { mutableStateOf("") }
    var validationError by remember { mutableStateOf<String?>(null) }

    val selectedSlotTaken = remember(bookedSlots, selectedCategory, isoDate, selectedSlot) {
        SlotBookingConstants.isSlotTaken(bookedSlots, selectedCategory.categoryId, isoDate, selectedSlot.slotCode)
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(StudioBlack),
        contentAlignment = Alignment.TopCenter
    ) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 640.dp)
                .testTag("category_slot_booking_screen"),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .testTag("slot_back_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = if (isHindi) "वापस जाएँ" else "Go Back",
                            tint = GoldPrimary
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (isHindi) "कैटेगरी-वाइज़ स्लॉट बुकिंग" else "Category-wise Slot Booking",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.ExtraBold,
                            color = GoldPrimary
                        )
                        Text(
                            text = if (isHindi) {
                                "लाइव उपलब्धता • डबल-बुकिंग लॉक • एंटरटेनमेंट व स्टूडियो सेवाएँ"
                            } else {
                                "Live Availability • Atomic Double-Booking Lock • Studio & Entertainment"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary
                        )
                    }
                }
            }

            // Category Selection Card
            item {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, GoldPrimary.copy(alpha = 0.4f), RoundedCornerShape(16.dp))
                        .testTag("slot_category_selector_card"),
                    colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Default.CalendarMonth, contentDescription = null, tint = GoldPrimary)
                            Text(
                                text = if (isHindi) "1. सेवा कैटेगरी चुनें" else "1. Choose Service Category",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = TextPrimary
                            )
                        }

                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            StudioBookingCategory.entries.forEach { cat ->
                                FilterChip(
                                    selected = selectedCategory == cat,
                                    onClick = { onSelectCategory(cat) },
                                    label = {
                                        Text(
                                            text = if (isHindi) cat.labelHi else cat.labelEn,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = GoldPrimary,
                                        selectedLabelColor = DarkStudioBlack
                                    ),
                                    modifier = Modifier.testTag("slot_cat_${cat.categoryId}")
                                )
                            }
                        }

                        OutlinedTextField(
                            value = isoDate,
                            onValueChange = { isoDate = it; validationError = null },
                            label = { Text(if (isHindi) "2. तारीख (YYYY-MM-DD) *" else "2. Preferred Date (YYYY-MM-DD) *") },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("slot_date_input")
                        )

                        Text(
                            text = if (isHindi) "3. उपलब्ध समय स्लॉट चुनें" else "3. Select Available Time Slot",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )

                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            StudioTimeSlot.entries.forEach { slot ->
                                val isBooked = SlotBookingConstants.isSlotTaken(
                                    bookedSlots,
                                    selectedCategory.categoryId,
                                    isoDate,
                                    slot.slotCode
                                )
                                val isSelected = selectedSlot == slot
                                val borderColor = when {
                                    isBooked -> Color(0xFFEF4444).copy(alpha = 0.6f)
                                    isSelected -> GoldPrimary
                                    else -> StudioOutline
                                }
                                Card(
                                    onClick = { if (!isBooked) selectedSlot = slot },
                                    enabled = !isBooked,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .border(1.2.dp, borderColor, RoundedCornerShape(12.dp))
                                        .testTag("slot_option_${slot.slotCode}"),
                                    colors = CardDefaults.cardColors(
                                        containerColor = if (isSelected && !isBooked) {
                                            GoldPrimary.copy(alpha = 0.16f)
                                        } else {
                                            StudioBlack.copy(alpha = 0.45f)
                                        }
                                    ),
                                    shape = RoundedCornerShape(12.dp)
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 12.dp, vertical = 12.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            Icon(
                                                imageVector = if (isBooked) Icons.Default.EventBusy else Icons.Default.CheckCircle,
                                                contentDescription = null,
                                                tint = if (isBooked) Color(0xFFEF4444) else Color(0xFF22C55E),
                                                modifier = Modifier.size(18.dp)
                                            )
                                            Text(
                                                text = if (isHindi) slot.labelHi else slot.labelEn,
                                                fontWeight = FontWeight.Bold,
                                                color = if (isBooked) TextSecondary else TextPrimary
                                            )
                                        }
                                        Text(
                                            text = if (isBooked) {
                                                if (isHindi) "बुक हो चुका" else "Booked"
                                            } else {
                                                if (isHindi) "उपलब्ध" else "Available"
                                            },
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.ExtraBold,
                                            color = if (isBooked) Color(0xFFEF4444) else Color(0xFF22C55E),
                                            modifier = Modifier.testTag("slot_status_${slot.slotCode}")
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Booking Form Card
            item {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, StudioOutline, RoundedCornerShape(16.dp))
                        .testTag("slot_booking_form_card"),
                    colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = if (isHindi) "4. क्लाइंट विवरण" else "4. Client Details",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )

                        OutlinedTextField(
                            value = clientName,
                            onValueChange = { clientName = it; validationError = null },
                            label = { Text(if (isHindi) "पूरा नाम *" else "Full Name *") },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("slot_client_name_input")
                        )

                        OutlinedTextField(
                            value = contactNumber,
                            onValueChange = { contactNumber = it; validationError = null },
                            label = { Text(if (isHindi) "मोबाइल नंबर *" else "Mobile Number *") },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("slot_contact_input")
                        )

                        OutlinedTextField(
                            value = location,
                            onValueChange = { location = it },
                            label = { Text(if (isHindi) "लोकेशन" else "Location") },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("slot_location_input")
                        )

                        OutlinedTextField(
                            value = notes,
                            onValueChange = { notes = it },
                            label = { Text(if (isHindi) "अतिरिक्त नोट्स (वैकल्पिक)" else "Notes (Optional)") },
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("slot_notes_input")
                        )

                        validationError?.let { err ->
                            Text(
                                text = err,
                                color = Color(0xFFEF4444),
                                fontSize = 12.sp,
                                modifier = Modifier.testTag("slot_form_error")
                            )
                        }

                        Button(
                            onClick = {
                                if (selectedSlotTaken) {
                                    validationError = if (isHindi) {
                                        "चयनित स्लॉट पहले से बुक है। कृपया उपलब्ध स्लॉट चुनें।"
                                    } else {
                                        "Selected slot is already booked. Please choose an available slot."
                                    }
                                    return@Button
                                }
                                val err = SlotBookingConstants.validateInput(clientName, contactNumber, isoDate, isHindi)
                                if (err != null) {
                                    validationError = err
                                } else {
                                    validationError = null
                                    onReserveSlot(
                                        selectedCategory,
                                        isoDate.trim(),
                                        selectedSlot,
                                        clientName.trim(),
                                        contactNumber.trim(),
                                        location.trim(),
                                        notes.trim()
                                    )
                                }
                            },
                            enabled = !isSubmitting && !selectedSlotTaken,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = GoldPrimary,
                                contentColor = DarkStudioBlack
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .minimumInteractiveComponentSize()
                                .testTag("slot_reserve_button")
                        ) {
                            if (isSubmitting) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(18.dp),
                                    color = DarkStudioBlack,
                                    strokeWidth = 2.dp
                                )
                            } else {
                                Text(
                                    text = if (isHindi) "स्लॉट बुक करें (डबल-बुकिंग लॉक)" else "Reserve Slot (Atomic Lock)",
                                    fontWeight = FontWeight.ExtraBold
                                )
                            }
                        }

                        OutlinedButton(
                            onClick = onOpenUpiPayment,
                            border = BorderStroke(1.dp, GoldPrimary),
                            modifier = Modifier
                                .fillMaxWidth()
                                .minimumInteractiveComponentSize()
                                .testTag("slot_open_upi_button")
                        ) {
                            Text(
                                text = if (isHindi) "UPI एडवांस भुगतान खोलें (9812890081@ybl)" else "Open UPI Advance Payment (9812890081@ybl)",
                                color = GoldPrimary,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }

            // My Bookings list with slot release
            item {
                Text(
                    text = if (isHindi) "मेरी स्लॉट बुकिंग (${myBookings.size})" else "My Slot Bookings (${myBookings.size})",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = GoldPrimary
                )
            }

            items(myBookings, key = { it.id.ifBlank { it.slotKey + it.preferredDate } }) { booking ->
                val badgeColor = when (booking.status) {
                    "Confirmed", "Completed" -> Color(0xFF22C55E)
                    "Cancelled", "Rejected" -> Color(0xFFEF4444)
                    else -> if (StudioTheme.isLight) GoldDark else GoldLight
                }
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, StudioOutline, RoundedCornerShape(14.dp))
                        .testTag("slot_my_booking_${booking.id}"),
                    colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = booking.categoryLabel.ifBlank { booking.serviceType },
                                fontWeight = FontWeight.Bold,
                                color = TextPrimary,
                                modifier = Modifier.weight(1f)
                            )
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(badgeColor.copy(alpha = 0.16f))
                                    .padding(horizontal = 10.dp, vertical = 4.dp)
                            ) {
                                Text(
                                    text = booking.status,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = badgeColor
                                )
                            }
                        }
                        Text(
                            text = "${booking.preferredDate} • ${booking.preferredTime} • ${booking.location}",
                            fontSize = 12.sp,
                            color = TextSecondary
                        )
                        if (booking.canCancelAndReleaseSlot()) {
                            OutlinedButton(
                                onClick = { onCancelBooking(booking) },
                                enabled = !isSubmitting,
                                border = BorderStroke(1.dp, Color(0xFFEF4444)),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .minimumInteractiveComponentSize()
                                    .testTag("slot_cancel_${booking.id}")
                            ) {
                                Text(
                                    text = if (isHindi) "बुकिंग रद्द करें व स्लॉट रिलीज़ करें" else "Cancel Booking & Release Slot",
                                    color = Color(0xFFEF4444),
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
