package com.example.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.OpenInNew
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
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
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import kotlinx.coroutines.delay
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.data.model.AppLanguage
import com.example.data.model.BookingPaymentRecord
import com.example.data.model.PaymentSettingsConfig
import com.example.data.model.UpiPaymentConstants
import com.example.ui.theme.DarkStudioBlack
import com.example.ui.theme.GoldDark
import com.example.ui.theme.GoldLight
import com.example.ui.theme.GoldPrimary
import com.example.ui.theme.StudioBlack
import com.example.ui.theme.StudioCardSurface
import com.example.ui.theme.StudioElevatedSurface
import com.example.ui.theme.StudioOutline
import com.example.ui.theme.StudioTheme
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.example.ui.viewmodel.DuplicateUtrAlertState
import kotlin.math.roundToLong

@Composable
fun UpiPaymentScreen(
    language: AppLanguage,
    paymentSettings: PaymentSettingsConfig,
    myPayments: List<BookingPaymentRecord>,
    defaultCustomerName: String = "",
    isSubmitting: Boolean = false,
    duplicateUtrAlert: DuplicateUtrAlertState? = null,
    onCreatePaymentRequest: (customerName: String, category: String, serviceType: String, shootDate: String) -> Unit,
    onSubmitUtr: (paymentId: String, utr: String) -> Unit,
    onRequestRefund: (paymentId: String, reason: String) -> Unit,
    onDismissDuplicateAlert: () -> Unit = {},
    onBack: () -> Unit
) {
    val isHindi = language == AppLanguage.HINDI
    val context = LocalContext.current

    BackHandler(onBack = onBack)

    var customerName by rememberSaveable(defaultCustomerName) { mutableStateOf(defaultCustomerName) }
    var selectedCategory by rememberSaveable { mutableStateOf(UpiPaymentConstants.CATEGORY_WEDDING_BOOKING) }
    var serviceType by rememberSaveable { mutableStateOf("Wedding Photography & Videography") }
    var shootDate by rememberSaveable { mutableStateOf("") }
    var formError by remember { mutableStateOf<String?>(null) }

    var refundTargetPaymentId by remember { mutableStateOf<String?>(null) }
    var refundReasonInput by remember { mutableStateOf("") }

    val decodedCloudQr = remember(paymentSettings.qrImageDataUrl) {
        UpiPaymentConstants.decodeQrDataUrlToBitmap(paymentSettings.qrImageDataUrl)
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
                .testTag("upi_payment_screen"),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Header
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
                            .testTag("upi_back_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = if (isHindi) "वापस जाएँ" else "Go Back",
                            tint = GoldPrimary
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (isHindi) "आधिकारिक UPI भुगतान" else "Official UPI Payment",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.ExtraBold,
                            color = GoldPrimary
                        )
                        Text(
                            text = if (isHindi) {
                                "सुरक्षित QR स्कैन, UTR सत्यापन व डुप्लीकेट UTR सुरक्षा"
                            } else {
                                "Verified QR Scan, UTR Verification & Duplicate UTR Protection"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary
                        )
                    }
                }
            }

            // Official UPI QR & Deep Link Card
            item {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, GoldPrimary.copy(alpha = 0.45f), RoundedCornerShape(18.dp))
                        .testTag("upi_official_qr_card"),
                    colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                    shape = RoundedCornerShape(18.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.QrCode2,
                                contentDescription = null,
                                tint = GoldPrimary,
                                modifier = Modifier.size(20.dp)
                            )
                            Text(
                                text = paymentSettings.effectivePayeeName,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.ExtraBold,
                                color = TextPrimary
                            )
                        }

                        // QR Frame (Live Admin-uploaded QR from Firestore if valid, else bundled Official Bank of Baroda QR)
                        Box(
                            modifier = Modifier
                                .size(220.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color.White)
                                .border(1.5.dp, GoldPrimary, RoundedCornerShape(14.dp))
                                .padding(8.dp)
                                .testTag("upi_qr_image_container"),
                            contentAlignment = Alignment.Center
                        ) {
                            if (decodedCloudQr != null) {
                                Image(
                                    bitmap = decodedCloudQr.asImageBitmap(),
                                    contentDescription = "STAR ARTIST STUDIO Official UPI QR Code",
                                    contentScale = ContentScale.Fit,
                                    modifier = Modifier.fillMaxSize()
                                )
                            } else {
                                Image(
                                    painter = painterResource(id = R.drawable.upi_qr_official),
                                    contentDescription = "STAR ARTIST STUDIO Official UPI QR Code",
                                    contentScale = ContentScale.Fit,
                                    modifier = Modifier.fillMaxSize()
                                )
                            }
                        }

                        // Official UPI ID Pill
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(StudioElevatedSurface)
                                .border(1.dp, StudioOutline, RoundedCornerShape(12.dp))
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = if (isHindi) "आधिकारिक UPI ID" else "Official UPI ID",
                                    fontSize = 11.sp,
                                    color = TextSecondary
                                )
                                Text(
                                    text = paymentSettings.effectiveUpiId,
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = GoldPrimary,
                                    modifier = Modifier.testTag("upi_id_text")
                                )
                            }
                            OutlinedButton(
                                onClick = {
                                    copyUpiTextToClipboard(context, "UPI ID", paymentSettings.effectiveUpiId)
                                    Toast.makeText(
                                        context,
                                        if (isHindi) "UPI ID कॉपी हो गई" else "UPI ID copied",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                },
                                border = BorderStroke(1.dp, GoldPrimary),
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("copy_upi_id_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Default.ContentCopy,
                                    contentDescription = if (isHindi) "UPI ID कॉपी करें" else "Copy UPI ID",
                                    tint = GoldPrimary,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(modifier = Modifier.size(6.dp))
                                Text(
                                    text = if (isHindi) "कॉपी" else "Copy",
                                    color = GoldPrimary,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }

                        Button(
                            onClick = {
                                val uriStr = UpiPaymentConstants.buildUpiDeepLinkUri(
                                    upiId = paymentSettings.effectiveUpiId,
                                    payeeName = paymentSettings.effectivePayeeName
                                )
                                launchUpiIntent(context, uriStr, isHindi)
                            },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = GoldPrimary,
                                contentColor = DarkStudioBlack
                            ),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .minimumInteractiveComponentSize()
                                .testTag("launch_upi_app_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.OpenInNew,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.size(8.dp))
                            Text(
                                text = if (isHindi) "UPI ऐप खोलें (PhonePe / GPay / Paytm)" else "Open UPI App (PhonePe / GPay / Paytm)",
                                fontWeight = FontWeight.ExtraBold
                            )
                        }

                        // Security Reminder
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(GoldPrimary.copy(alpha = 0.1f))
                                .padding(10.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.Default.Security,
                                contentDescription = null,
                                tint = GoldPrimary,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                text = if (isHindi) {
                                    "सुरक्षा: कभी भी UPI PIN, OTP या पासवर्ड साझा न करें। भुगतान के बाद केवल UTR नंबर दर्ज करें — सत्यापन Admin द्वारा किया जाता है।"
                                } else {
                                    "Safety: Never share UPI PIN, OTP, or bank password. Submit only your UTR reference after payment — verified by Admin."
                                },
                                fontSize = 11.5.sp,
                                color = TextSecondary,
                                lineHeight = 16.sp
                            )
                        }
                    }
                }
            }

            // Create New Booking Payment Request
            item {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, StudioOutline, RoundedCornerShape(16.dp))
                        .testTag("upi_create_request_card"),
                    colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.AccountBalanceWallet,
                                contentDescription = null,
                                tint = GoldPrimary
                            )
                            Text(
                                text = if (isHindi) "नया भुगतान अनुरोध बनाएँ" else "Create Booking Payment Request",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = TextPrimary
                            )
                        }

                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip(
                                selected = selectedCategory == UpiPaymentConstants.CATEGORY_WEDDING_BOOKING,
                                onClick = {
                                    selectedCategory = UpiPaymentConstants.CATEGORY_WEDDING_BOOKING
                                    serviceType = "Wedding Photography & Videography"
                                },
                                label = {
                                    Text(if (isHindi) "वेडिंग / इवेंट" else "Wedding / Event")
                                },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = GoldPrimary,
                                    selectedLabelColor = DarkStudioBlack
                                ),
                                modifier = Modifier.testTag("upi_cat_wedding")
                            )
                            FilterChip(
                                selected = selectedCategory == UpiPaymentConstants.CATEGORY_MODEL_ADVANCE,
                                onClick = {
                                    selectedCategory = UpiPaymentConstants.CATEGORY_MODEL_ADVANCE
                                    serviceType = "Fashion Editorial Shoot"
                                },
                                label = {
                                    Text(if (isHindi) "मॉडल एडवांस" else "Model Advance")
                                },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = GoldPrimary,
                                    selectedLabelColor = DarkStudioBlack
                                ),
                                modifier = Modifier.testTag("upi_cat_model")
                            )
                        }

                        OutlinedTextField(
                            value = customerName,
                            onValueChange = { customerName = it; formError = null },
                            label = { Text(if (isHindi) "आपका पूरा नाम *" else "Your Full Name *") },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("upi_customer_name_input")
                        )

                        OutlinedTextField(
                            value = serviceType,
                            onValueChange = { serviceType = it; formError = null },
                            label = { Text(if (isHindi) "सेवा का नाम *" else "Service Type *") },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("upi_service_type_input")
                        )

                        OutlinedTextField(
                            value = shootDate,
                            onValueChange = { shootDate = it; formError = null },
                            label = { Text(if (isHindi) "शूट / इवेंट तारीख (YYYY-MM-DD) *" else "Shoot / Event Date (YYYY-MM-DD) *") },
                            placeholder = { Text("2026-12-25") },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("upi_shoot_date_input")
                        )

                        formError?.let { err ->
                            Text(
                                text = err,
                                color = Color(0xFFEF4444),
                                fontSize = 12.sp,
                                modifier = Modifier.testTag("upi_form_error")
                            )
                        }

                        Button(
                            onClick = {
                                val cleanName = customerName.trim()
                                val cleanSvc = serviceType.trim()
                                val cleanDate = shootDate.trim()
                                when {
                                    cleanName.length < 2 -> formError = if (isHindi) "कृपया पूरा नाम दर्ज करें।" else "Please enter your full name."
                                    cleanSvc.length < 2 -> formError = if (isHindi) "कृपया सेवा का नाम दर्ज करें।" else "Please enter a service type."
                                    cleanDate.length < 6 -> formError = if (isHindi) "कृपया मान्य तारीख दर्ज करें (जैसे 2026-12-25)।" else "Please enter a valid date (e.g. 2026-12-25)."
                                    else -> {
                                        formError = null
                                        onCreatePaymentRequest(cleanName, selectedCategory, cleanSvc, cleanDate)
                                    }
                                }
                            },
                            enabled = !isSubmitting,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = GoldPrimary,
                                contentColor = DarkStudioBlack
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .minimumInteractiveComponentSize()
                                .testTag("upi_create_request_button")
                        ) {
                            if (isSubmitting) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(18.dp),
                                    color = DarkStudioBlack,
                                    strokeWidth = 2.dp
                                )
                            } else {
                                Text(
                                    text = if (isHindi) "भुगतान अनुरोध सबमिट करें" else "Submit Payment Request",
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }

            // My Payments List Header
            item {
                Text(
                    text = if (isHindi) "मेरे भुगतान और UTR स्टेटस (${myPayments.size})" else "My Payments & UTR Status (${myPayments.size})",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = GoldPrimary
                )
            }

            if (myPayments.isEmpty()) {
                item {
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, StudioOutline, RoundedCornerShape(14.dp))
                            .testTag("upi_empty_payments_card"),
                        colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        Text(
                            text = if (isHindi) {
                                "अभी कोई भुगतान रिकॉर्ड नहीं है। ऊपर से नया भुगतान अनुरोध बनाएँ।"
                            } else {
                                "No booking payment records yet. Create a payment request above to begin."
                            },
                            style = MaterialTheme.typography.bodyMedium,
                            color = TextSecondary,
                            textAlign = TextAlign.Center,
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(20.dp)
                        )
                    }
                }
            } else {
                items(myPayments, key = { it.id.ifBlank { it.serviceType + it.shootDate } }) { record ->
                    BookingPaymentItemCard(
                        record = record,
                        isHindi = isHindi,
                        isSubmitting = isSubmitting,
                        upiId = paymentSettings.effectiveUpiId,
                        payeeName = paymentSettings.effectivePayeeName,
                        onLaunchUpiWithAmount = { amount ->
                            val uriStr = UpiPaymentConstants.buildUpiDeepLinkUri(
                                upiId = paymentSettings.effectiveUpiId,
                                payeeName = paymentSettings.effectivePayeeName,
                                amountInr = amount,
                                transactionNote = "Booking ${record.serviceType.take(30)}"
                            )
                            launchUpiIntent(context, uriStr, isHindi)
                        },
                        onSubmitUtr = { utr -> onSubmitUtr(record.id, utr) },
                        onOpenRefundDialog = {
                            refundTargetPaymentId = record.id
                            refundReasonInput = ""
                        }
                    )
                }
            }
        }
    }

    // Duplicate UTR Alert Dialog
    duplicateUtrAlert?.let { alert ->
        AlertDialog(
            onDismissRequest = onDismissDuplicateAlert,
            containerColor = StudioElevatedSurface,
            modifier = Modifier.testTag("duplicate_utr_dialog"),
            icon = {
                Icon(
                    imageVector = Icons.Default.Warning,
                    contentDescription = null,
                    tint = Color(0xFFEF4444)
                )
            },
            title = {
                Text(
                    text = if (isHindi) UpiPaymentConstants.DUPLICATE_UTR_TITLE_HI else UpiPaymentConstants.DUPLICATE_UTR_TITLE_EN,
                    color = Color(0xFFEF4444),
                    fontWeight = FontWeight.ExtraBold
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = alert.message,
                        color = TextPrimary
                    )
                    Text(
                        text = "UTR: ${alert.utrKey}",
                        color = GoldPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = onDismissDuplicateAlert,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = GoldPrimary,
                        contentColor = DarkStudioBlack
                    ),
                    modifier = Modifier.testTag("duplicate_utr_dismiss_button")
                ) {
                    Text(if (isHindi) "ठीक है" else "OK", fontWeight = FontWeight.Bold)
                }
            }
        )
    }

    // Refund Request Dialog
    refundTargetPaymentId?.let { targetId ->
        AlertDialog(
            onDismissRequest = { refundTargetPaymentId = null },
            containerColor = StudioElevatedSurface,
            title = {
                Text(
                    text = if (isHindi) "रिफंड अनुरोध" else "Request Refund",
                    color = GoldPrimary,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                OutlinedTextField(
                    value = refundReasonInput,
                    onValueChange = { refundReasonInput = it },
                    label = { Text(if (isHindi) "रिफंड का कारण (कम से कम 4 अक्षर)" else "Reason for refund (min 4 chars)") },
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("upi_refund_reason_input")
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (refundReasonInput.trim().length >= 4) {
                            onRequestRefund(targetId, refundReasonInput.trim())
                            refundTargetPaymentId = null
                        }
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = GoldPrimary,
                        contentColor = DarkStudioBlack
                    ),
                    modifier = Modifier.testTag("upi_confirm_refund_button")
                ) {
                    Text(if (isHindi) "सबमिट करें" else "Submit", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                OutlinedButton(onClick = { refundTargetPaymentId = null }) {
                    Text(if (isHindi) "रद्द करें" else "Cancel", color = TextPrimary)
                }
            }
        )
    }
}

@Composable
private fun BookingPaymentItemCard(
    record: BookingPaymentRecord,
    isHindi: Boolean,
    isSubmitting: Boolean,
    upiId: String,
    payeeName: String,
    onLaunchUpiWithAmount: (Double) -> Unit,
    onSubmitUtr: (String) -> Unit,
    onOpenRefundDialog: () -> Unit
) {
    val context = LocalContext.current
    var utrInput by remember(record.id) { mutableStateOf("") }
    var utrError by remember(record.id) { mutableStateOf<String?>(null) }
    var utrCopied by remember(record.id, record.utrNumber) { mutableStateOf(false) }

    LaunchedEffect(utrCopied) {
        if (utrCopied) {
            delay(2000L)
            utrCopied = false
        }
    }

    val statusColor = when (record.paymentStatus) {
        UpiPaymentConstants.STATUS_VERIFIED, UpiPaymentConstants.STATUS_FULLY_PAID -> Color(0xFF22C55E)
        UpiPaymentConstants.STATUS_SUBMITTED -> GoldPrimary
        UpiPaymentConstants.STATUS_REJECTED -> Color(0xFFEF4444)
        else -> if (StudioTheme.isLight) GoldDark else GoldLight
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, StudioOutline, RoundedCornerShape(16.dp))
            .testTag("upi_payment_card_${record.id}"),
        colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = record.serviceType.ifBlank { "Studio Service" },
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Text(
                        text = "${record.customerName} • ${record.shootDate}",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                }
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(statusColor.copy(alpha = 0.16f))
                        .border(1.dp, statusColor.copy(alpha = 0.5f), RoundedCornerShape(999.dp))
                        .padding(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = record.paymentStatus,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = statusColor
                    )
                }
            }

            if (record.priceSetByAdmin) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = (if (isHindi) "कुल: " else "Total: ") + "₹${record.totalPrice.roundToLong()}",
                        fontSize = 12.sp,
                        color = TextSecondary
                    )
                    Text(
                        text = (if (isHindi) "एडवांस: " else "Advance: ") + "₹${record.requiredAdvance.roundToLong()}",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = GoldPrimary
                    )
                    Text(
                        text = (if (isHindi) "शेष: " else "Balance: ") + "₹${record.remainingBalance.roundToLong()}",
                        fontSize = 12.sp,
                        color = TextSecondary
                    )
                }
            } else {
                Text(
                    text = if (isHindi) {
                        "Admin द्वारा पैकेज शुल्क तय किए जाने की प्रतीक्षा है।"
                    } else {
                        "Waiting for Admin to finalize package pricing & advance amount."
                    },
                    fontSize = 12.sp,
                    color = TextSecondary
                )
            }

            if (record.utrNumber.isNotBlank()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(StudioElevatedSurface)
                        .border(1.dp, StudioOutline, RoundedCornerShape(10.dp))
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .padding(end = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.CheckCircle,
                            contentDescription = null,
                            tint = statusColor,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "UTR: ${record.utrNumber}",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = TextPrimary,
                            modifier = Modifier.testTag("upi_utr_value_${record.id}")
                        )
                    }
                    OutlinedButton(
                        onClick = {
                            copyUpiTextToClipboard(context, "UTR", record.utrNumber)
                            utrCopied = true
                            Toast.makeText(
                                context,
                                if (isHindi) "UTR कॉपी हो गया: ${record.utrNumber}" else "UTR copied: ${record.utrNumber}",
                                Toast.LENGTH_SHORT
                            ).show()
                        },
                        border = BorderStroke(
                            1.dp,
                            if (utrCopied) Color(0xFF22C55E) else GoldPrimary
                        ),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .testTag("copy_utr_button_${record.id}")
                    ) {
                        Icon(
                            imageVector = if (utrCopied) Icons.Default.Check else Icons.Default.ContentCopy,
                            contentDescription = if (isHindi) "UTR नंबर कॉपी करें" else "Copy UTR Number",
                            tint = if (utrCopied) Color(0xFF22C55E) else GoldPrimary,
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(modifier = Modifier.size(4.dp))
                        Text(
                            text = if (utrCopied) {
                                if (isHindi) "कॉपी हुआ" else "Copied"
                            } else {
                                if (isHindi) "कॉपी" else "Copy"
                            },
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (utrCopied) Color(0xFF22C55E) else GoldPrimary
                        )
                    }
                }
            }

            if (record.rejectionReason.isNotBlank()) {
                Text(
                    text = (if (isHindi) "अस्वीकृति कारण: " else "Rejection Reason: ") + record.rejectionReason,
                    fontSize = 12.sp,
                    color = Color(0xFFEF4444)
                )
            }

            if (record.canSubmitUtr()) {
                val payableNow = record.requiredAdvance.coerceAtMost(record.remainingBalance).coerceAtLeast(1.0)
                OutlinedButton(
                    onClick = { onLaunchUpiWithAmount(payableNow) },
                    border = BorderStroke(1.dp, GoldPrimary),
                    modifier = Modifier
                        .fillMaxWidth()
                        .minimumInteractiveComponentSize()
                        .testTag("upi_pay_now_${record.id}")
                ) {
                    Text(
                        text = if (isHindi) {
                            "UPI से ₹${payableNow.roundToLong()} भुगतान करें ($upiId)"
                        } else {
                            "Pay ₹${payableNow.roundToLong()} via UPI ($upiId)"
                        },
                        color = GoldPrimary,
                        fontWeight = FontWeight.Bold
                    )
                }

                OutlinedTextField(
                    value = utrInput,
                    onValueChange = { utrInput = it; utrError = null },
                    label = { Text(if (isHindi) "12-अंकीय UTR / रेफ़रेंस नंबर *" else "12-Digit UTR / Reference Number *") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("upi_utr_input_${record.id}")
                )

                utrError?.let { err ->
                    Text(
                        text = err,
                        color = Color(0xFFEF4444),
                        fontSize = 12.sp
                    )
                }

                Button(
                    onClick = {
                        val err = UpiPaymentConstants.validateUtr(utrInput, isHindi)
                        if (err != null) {
                            utrError = err
                        } else {
                            utrError = null
                            onSubmitUtr(utrInput)
                        }
                    },
                    enabled = !isSubmitting,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = GoldPrimary,
                        contentColor = DarkStudioBlack
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .minimumInteractiveComponentSize()
                        .testTag("upi_submit_utr_${record.id}")
                ) {
                    Text(
                        text = if (isHindi) "UTR सत्यापन के लिए सबमिट करें" else "Submit UTR for Verification",
                        fontWeight = FontWeight.ExtraBold
                    )
                }
            }

            if (record.canRequestRefund()) {
                OutlinedButton(
                    onClick = onOpenRefundDialog,
                    border = BorderStroke(1.dp, StudioOutline),
                    modifier = Modifier
                        .fillMaxWidth()
                        .minimumInteractiveComponentSize()
                        .testTag("upi_request_refund_${record.id}")
                ) {
                    Text(
                        text = if (isHindi) "रिफंड का अनुरोध करें" else "Request Refund",
                        color = TextPrimary
                    )
                }
            }
        }
    }
}

private fun copyUpiTextToClipboard(context: Context, label: String, text: String) {
    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
    clipboard?.setPrimaryClip(ClipData.newPlainText(label, text))
}

private fun launchUpiIntent(context: Context, upiUriString: String, isHindi: Boolean) {
    try {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(upiUriString)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    } catch (_: Exception) {
        Toast.makeText(
            context,
            if (isHindi) "कोई UPI ऐप नहीं मिला — कृपया ऊपर दिया QR स्कैन करें।" else "No UPI app found — please scan the QR code above.",
            Toast.LENGTH_LONG
        ).show()
    }
}
