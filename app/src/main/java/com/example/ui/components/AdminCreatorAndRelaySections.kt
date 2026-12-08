package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.MovieCreation
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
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
import com.example.data.model.CompanyBookingRequestRecord
import com.example.data.model.ContentCreatorProfile
import com.example.data.model.SparkEmailRelayConfig
import com.example.data.model.SparkEmailRelayResult
import com.example.ui.theme.GoldContainer
import com.example.ui.theme.GoldLight
import com.example.ui.theme.GoldPrimary
import com.example.ui.theme.StudioCardSurface
import com.example.ui.theme.StudioElevatedSurface
import com.example.ui.theme.StudioOutline
import com.example.ui.theme.SuccessGreen
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

/**
 * Admin Dashboard tab for reviewing Registered Content Creators and
 * Approving / Rejecting Creator & Production House Model Booking requests
 * (automatically triggering Email #7 via Spark-Free Gmail Relay).
 */
@Composable
fun AdminCreatorsAndBookingsSection(
    creators: List<ContentCreatorProfile>,
    companyBookings: List<CompanyBookingRequestRecord>,
    language: AppLanguage,
    onUpdateBookingStatus: (requestId: String, status: String, adminNotes: String) -> Unit
) {
    val isHindi = language == AppLanguage.HINDI
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .testTag("admin_creators_bookings_section"),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text(
                text = if (isHindi)
                    "क्रिएटर / प्रोडक्शन मॉडल बुकिंग अनुरोध (${companyBookings.size})"
                else
                    "Creator & Production Model Bookings (${companyBookings.size})",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.ExtraBold,
                color = GoldPrimary
            )
        }

        if (companyBookings.isEmpty()) {
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                    border = BorderStroke(1.dp, StudioOutline),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text(
                        text = if (isHindi) "अभी कोई क्रिएटर मॉडल बुकिंग अनुरोध नहीं है।" else "No creator or company model booking requests yet.",
                        color = TextSecondary,
                        modifier = Modifier.padding(14.dp)
                    )
                }
            }
        } else {
            items(companyBookings, key = { it.id }) { booking ->
                var noteDraft by remember(booking.id) { mutableStateOf(booking.adminNotes) }
                val statusColor = when (booking.status.lowercase()) {
                    "approved", "confirmed" -> SuccessGreen
                    "rejected", "cancelled" -> Color(0xFFF87171)
                    else -> GoldPrimary
                }
                Card(
                    colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                    border = BorderStroke(1.dp, statusColor.copy(alpha = 0.55f)),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "${booking.companyName} (${booking.organizationType})",
                                    color = GoldLight,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "${booking.contactPerson} • ${booking.mobileNumber} • ${booking.email}",
                                    color = TextSecondary,
                                    fontSize = 11.5.sp
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(statusColor.copy(alpha = 0.16f))
                                    .border(1.dp, statusColor, RoundedCornerShape(6.dp))
                                    .padding(horizontal = 8.dp, vertical = 3.dp)
                            ) {
                                Text(booking.status, color = statusColor, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
                            }
                        }

                        Text(
                            text = "${booking.eventType} • ${booking.modelRequirement} (${booking.modelsCount}) • ${booking.eventDate} • ${booking.budget}",
                            color = TextPrimary,
                            fontSize = 12.sp
                        )
                        if (booking.detailedRequirements.isNotBlank()) {
                            Text(booking.detailedRequirements, color = TextSecondary, fontSize = 12.sp)
                        }

                        OutlinedTextField(
                            value = noteDraft,
                            onValueChange = { noteDraft = it },
                            label = { Text(if (isHindi) "एडमिन नोट (क्रिएटर ईमेल में शामिल होगा)" else "Admin Note (sent in Creator email)") },
                            singleLine = true,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = GoldPrimary,
                                unfocusedBorderColor = StudioOutline,
                                focusedTextColor = TextPrimary,
                                unfocusedTextColor = TextPrimary
                            ),
                            modifier = Modifier.fillMaxWidth()
                        )

                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = { onUpdateBookingStatus(booking.id, "Approved", noteDraft) },
                                colors = ButtonDefaults.buttonColors(containerColor = SuccessGreen, contentColor = Color(0xFF061B12)),
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier.weight(1f).height(48.dp)
                            ) {
                                Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(if (isHindi) "स्वीकृत + ईमेल" else "Approve + Email", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            }
                            OutlinedButton(
                                onClick = { onUpdateBookingStatus(booking.id, "Rejected", noteDraft) },
                                border = BorderStroke(1.dp, Color(0xFFF87171)),
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier.weight(1f).height(48.dp)
                            ) {
                                Icon(Icons.Default.Close, contentDescription = null, tint = Color(0xFFF87171), modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(if (isHindi) "अस्वीकृत + ईमेल" else "Reject + Email", color = Color(0xFFF87171), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        }

        item {
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = if (isHindi)
                    "पंजीकृत कंटेंट क्रिएटर्स (${creators.size})"
                else
                    "Registered Content Creators (${creators.size})",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.ExtraBold,
                color = GoldPrimary
            )
        }

        if (creators.isEmpty()) {
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                    border = BorderStroke(1.dp, StudioOutline),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text(
                        text = if (isHindi) "अभी कोई कंटेंट क्रिएटर पंजीकृत नहीं है।" else "No registered Content Creators yet.",
                        color = TextSecondary,
                        modifier = Modifier.padding(14.dp)
                    )
                }
            }
        } else {
            items(creators, key = { it.id.ifBlank { it.userId } }) { creator ->
                Card(
                    colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                    border = BorderStroke(1.dp, GoldPrimary.copy(alpha = 0.35f)),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(GoldContainer),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Default.MovieCreation, contentDescription = null, tint = GoldPrimary, modifier = Modifier.size(20.dp))
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "${creator.creatorName.ifBlank { creator.fullName }} (${creator.contentCategory})",
                                color = GoldLight,
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp
                            )
                            Text(
                                text = "${creator.fullName} • ${creator.city}, ${creator.state}",
                                color = TextPrimary,
                                fontSize = 12.sp
                            )
                            Text(
                                text = "${creator.email} • ${creator.mobileNumber}",
                                color = TextSecondary,
                                fontSize = 11.5.sp
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * Spark-Free (₹0) Google Apps Script Gmail Email Relay configuration card
 * rendered inside Admin Dashboard -> Email tab. Syncs with `studioConfig/emailRelay`
 * used by both Website and Android App.
 */
@Composable
fun AdminSparkEmailRelayCard(
    config: SparkEmailRelayConfig,
    isSaving: Boolean,
    isTesting: Boolean,
    lastTestResult: SparkEmailRelayResult?,
    language: AppLanguage,
    onSaveConfig: (SparkEmailRelayConfig) -> Unit,
    onSendTestEmail: () -> Unit
) {
    val isHindi = language == AppLanguage.HINDI
    var relayUrl by remember(config.relayUrl) { mutableStateOf(config.relayUrl) }
    var enabled by remember(config.enabled) { mutableStateOf(config.enabled) }
    var notifyAdminOnNew by remember(config.notifyAdminOnNew) { mutableStateOf(config.notifyAdminOnNew) }
    var notifyCreatorOnReg by remember(config.notifyCreatorOnReg) { mutableStateOf(config.notifyCreatorOnReg) }
    var notifyModelStatus by remember(config.notifyModelStatus) { mutableStateOf(config.notifyModelStatus) }
    var notifyWeddingBooking by remember(config.notifyWeddingBooking) { mutableStateOf(config.notifyWeddingBooking) }
    var notifyProHiring by remember(config.notifyProHiring) { mutableStateOf(config.notifyProHiring) }
    var notifyPayments by remember(config.notifyPayments) { mutableStateOf(config.notifyPayments) }
    var notifyCreatorBookingStatus by remember(config.notifyCreatorBookingStatus) { mutableStateOf(config.notifyCreatorBookingStatus) }

    LaunchedEffect(config) {
        relayUrl = config.relayUrl
        enabled = config.enabled
        notifyAdminOnNew = config.notifyAdminOnNew
        notifyCreatorOnReg = config.notifyCreatorOnReg
        notifyModelStatus = config.notifyModelStatus
        notifyWeddingBooking = config.notifyWeddingBooking
        notifyProHiring = config.notifyProHiring
        notifyPayments = config.notifyPayments
        notifyCreatorBookingStatus = config.notifyCreatorBookingStatus
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 10.dp)
            .testTag("admin_spark_email_relay_card"),
        colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
        border = BorderStroke(1.dp, GoldPrimary.copy(alpha = 0.55f)),
        shape = RoundedCornerShape(14.dp)
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Email, contentDescription = null, tint = GoldPrimary, modifier = Modifier.size(20.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Column {
                        Text(
                            text = if (isHindi) "Spark-Free (₹0) Gmail ईमेल रिले" else "Spark-Free (₹0) Gmail Email Relay",
                            color = GoldPrimary,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 14.sp
                        )
                        Text(
                            text = "Google Apps Script • 100 emails/day free • Zero passwords in app",
                            color = TextSecondary,
                            fontSize = 11.sp
                        )
                    }
                }
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .background(if (config.isActive) SuccessGreen.copy(alpha = 0.16f) else GoldContainer)
                        .border(1.dp, if (config.isActive) SuccessGreen else GoldPrimary, RoundedCornerShape(6.dp))
                        .padding(horizontal = 8.dp, vertical = 3.dp)
                ) {
                    Text(
                        text = if (config.isActive) "LIVE" else "SETUP",
                        color = if (config.isActive) SuccessGreen else GoldLight,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                }
            }

            OutlinedTextField(
                value = relayUrl,
                onValueChange = { relayUrl = it },
                label = { Text("Apps Script Web App URL (https://script.google.com/macros/s/.../exec)") },
                singleLine = true,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = GoldPrimary,
                    unfocusedBorderColor = StudioOutline,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary
                ),
                modifier = Modifier.fillMaxWidth().testTag("admin_spark_relay_url_input")
            )

            RelayToggleRow(
                title = if (isHindi) "लाइव ईमेल रिले चालू करें (Web + Android)" else "Enable Live Email Relay (Web + Android)",
                checked = enabled,
                onCheckedChange = { enabled = it }
            )
            RelayToggleRow(title = "1. Admin New Registration & Booking", checked = notifyAdminOnNew, onCheckedChange = { notifyAdminOnNew = it })
            RelayToggleRow(title = "2. Creator Registration Confirmation", checked = notifyCreatorOnReg, onCheckedChange = { notifyCreatorOnReg = it })
            RelayToggleRow(title = "3. Model Approval / Rejection", checked = notifyModelStatus, onCheckedChange = { notifyModelStatus = it })
            RelayToggleRow(title = "4. Wedding Booking Confirmation", checked = notifyWeddingBooking, onCheckedChange = { notifyWeddingBooking = it })
            RelayToggleRow(title = "5. Pro Hiring & Outsourcing", checked = notifyProHiring, onCheckedChange = { notifyProHiring = it })
            RelayToggleRow(title = "6. Payment Submitted / Approved / Rejected", checked = notifyPayments, onCheckedChange = { notifyPayments = it })
            RelayToggleRow(title = "7. Creator Booking Approved / Rejected", checked = notifyCreatorBookingStatus, onCheckedChange = { notifyCreatorBookingStatus = it })

            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(
                    onClick = {
                        onSaveConfig(
                            SparkEmailRelayConfig(
                                enabled = enabled,
                                relayUrl = relayUrl.trim(),
                                notifyAdminOnNew = notifyAdminOnNew,
                                notifyCreatorOnReg = notifyCreatorOnReg,
                                notifyModelStatus = notifyModelStatus,
                                notifyWeddingBooking = notifyWeddingBooking,
                                notifyProHiring = notifyProHiring,
                                notifyPayments = notifyPayments,
                                notifyCreatorBookingStatus = notifyCreatorBookingStatus
                            )
                        )
                    },
                    enabled = !isSaving,
                    colors = ButtonDefaults.buttonColors(containerColor = GoldPrimary, contentColor = Color(0xFF141000)),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f).height(48.dp).testTag("admin_spark_relay_save_btn")
                ) {
                    if (isSaving) {
                        CircularProgressIndicator(color = Color(0xFF141000), strokeWidth = 2.dp, modifier = Modifier.size(18.dp))
                    } else {
                        Text(if (isHindi) "सेटिंग्स सहेजें" else "Save Relay", fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                }
                OutlinedButton(
                    onClick = onSendTestEmail,
                    enabled = !isTesting && config.isActive,
                    border = BorderStroke(1.dp, GoldPrimary),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f).height(48.dp).testTag("admin_spark_relay_test_btn")
                ) {
                    if (isTesting) {
                        CircularProgressIndicator(color = GoldPrimary, strokeWidth = 2.dp, modifier = Modifier.size(18.dp))
                    } else {
                        Text(if (isHindi) "टेस्ट ईमेल भेजें" else "Send Test Email", color = GoldLight, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                }
            }

            if (lastTestResult != null) {
                val ok = lastTestResult.ok && lastTestResult.sent
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(if (ok) SuccessGreen.copy(alpha = 0.12f) else Color(0xFFF87171).copy(alpha = 0.12f))
                        .border(1.dp, if (ok) SuccessGreen else Color(0xFFF87171), RoundedCornerShape(8.dp))
                        .padding(10.dp)
                ) {
                    Text(
                        text = buildString {
                            append(if (ok) "Test email delivered!" else "Relay Notice: ${lastTestResult.reason}")
                            lastTestResult.remainingDailyQuota?.let { append(" • Remaining daily quota: $it / 100") }
                            if (lastTestResult.message.isNotBlank()) append("\n${lastTestResult.message}")
                        },
                        color = if (ok) SuccessGreen else Color(0xFFFCA5A5),
                        fontSize = 11.5.sp
                    )
                }
            }
        }
    }
}

@Composable
private fun RelayToggleRow(
    title: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(8.dp))
            .background(StudioElevatedSurface)
            .padding(horizontal = 10.dp, vertical = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = title,
            color = TextPrimary,
            fontSize = 12.sp,
            modifier = Modifier.weight(1f)
        )
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color(0xFF141000),
                checkedTrackColor = GoldPrimary
            ),
            modifier = Modifier.minimumInteractiveComponentSize()
        )
    }
}
