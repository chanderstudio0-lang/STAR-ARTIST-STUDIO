package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Book
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ElevatedCard
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.AlbumSizeRateTable
import com.example.data.model.AppLanguage
import com.example.data.model.ShootBooking
import com.example.data.model.UserProfile
import com.example.data.model.WEDDING_VIDEO_ONLY_SERVICE_NAME
import com.example.data.model.WeddingAlbumBox
import com.example.data.model.WeddingAlbumCalculator
import com.example.data.model.WeddingAlbumCover
import com.example.data.model.WeddingAlbumOrderRecord
import com.example.data.model.WeddingAlbumOrderStatus
import com.example.data.model.WeddingAlbumPaper
import com.example.data.model.WeddingAlbumPricingMatrix
import com.example.data.model.WeddingAlbumSize
import com.example.data.model.WeddingVideoOnlyConfig
import com.example.data.model.formatInrAmount
import com.example.data.repository.WeddingAlbumLocalConfigStore
import com.example.ui.theme.GoldContainer
import com.example.ui.theme.GoldDark
import com.example.ui.theme.GoldLight
import com.example.ui.theme.GoldPrimary
import com.example.ui.theme.StudioBlack
import com.example.ui.theme.StudioCardSurface
import com.example.ui.theme.StudioOutline
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

/**
 * Distinct highlight card for the separate "Wedding Video Shoot Only" package (₹12,000 default).
 * Clearly separates Video-Only from complete Wedding Photography + Photo Album packages.
 */
@Composable
fun WeddingVideoOnlyHighlightCard(
    language: AppLanguage,
    config: WeddingVideoOnlyConfig,
    onBookVideoOnly: () -> Unit,
    onOpenAlbumDesigner: () -> Unit,
    modifier: Modifier = Modifier
) {
    val isHi = language == AppLanguage.HINDI
    ElevatedCard(
        modifier = modifier
            .fillMaxWidth()
            .border(
                BorderStroke(1.2.dp, Brush.horizontalGradient(listOf(GoldPrimary, GoldDark))),
                RoundedCornerShape(18.dp)
            )
            .testTag("wedding_video_only_card"),
        colors = CardDefaults.elevatedCardColors(containerColor = StudioCardSurface),
        shape = RoundedCornerShape(18.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (isHi) "अलग वेडिंग वीडियो पैकेज • केवल वीडियो" else "SEPARATE VIDEO-ONLY WEDDING PACKAGE",
                        style = MaterialTheme.typography.labelSmall,
                        color = GoldPrimary,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = if (isHi) "Wedding Video Shoot Only (केवल वीडियो)" else WEDDING_VIDEO_ONLY_SERVICE_NAME,
                        style = MaterialTheme.typography.titleMedium,
                        color = GoldLight,
                        fontWeight = FontWeight.Bold
                    )
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text(
                        text = config.formattedPrice,
                        style = MaterialTheme.typography.titleLarge,
                        color = GoldPrimary,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Surface(
                        color = if (config.available) Color(0xFF14532D) else Color(0xFF7F1D1D),
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Text(
                            text = if (config.available) {
                                if (isHi) "उपलब्ध" else "Available"
                            } else {
                                if (isHi) "अनुपलब्ध" else "Unavailable"
                            },
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
                            style = MaterialTheme.typography.labelSmall,
                            color = Color.White,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }

            Surface(
                color = Color(0x26F59E0B),
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, Color(0x66F59E0B))
            ) {
                Column(modifier = Modifier.fillMaxWidth().padding(10.dp)) {
                    Text(
                        text = if (isHi) "स्पष्ट सूचना: केवल Wedding Video Shooting" else "Clear Notice: Wedding Video Shooting Only",
                        style = MaterialTheme.typography.labelMedium,
                        color = Color(0xFFFBBF24),
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = if (isHi) {
                            "• केवल Wedding Video Shooting शामिल।\n• Photography शामिल नहीं होगी।\n• Wedding Photography या Photo Album इस पैकेज में शामिल नहीं होंगे।"
                        } else {
                            "• Only Wedding Video Shooting included.\n• Photography is NOT included.\n• Wedding Photography or Photo Album are NOT included in this package."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = TextPrimary
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Button(
                    onClick = onBookVideoOnly,
                    enabled = config.available,
                    colors = ButtonDefaults.buttonColors(containerColor = GoldPrimary, contentColor = Color.Black),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp)
                        .testTag("book_wedding_video_only_btn")
                ) {
                    Icon(Icons.Default.Videocam, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = if (isHi) "वीडियो शूट बुक करें" else "Book Video Only",
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp
                    )
                }

                OutlinedButton(
                    onClick = onOpenAlbumDesigner,
                    border = BorderStroke(1.dp, GoldPrimary),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp)
                        .testTag("open_wedding_album_designer_btn")
                ) {
                    Icon(Icons.Default.Book, contentDescription = null, tint = GoldPrimary, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = if (isHi) "एल्बम डिज़ाइनर" else "Album Designer",
                        color = GoldLight,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp
                    )
                }
            }
        }
    }
}

/**
 * Full-screen STAR ARTIST STUDIO – Premium Wedding Album Collection
 * Interactive Size/Paper/Sheets/Cover/Box Price Calculator + Standalone/Linked Order Form + Customer Order Summary.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun WeddingAlbumDesignerScreen(
    language: AppLanguage,
    myBookings: List<ShootBooking>,
    userProfile: UserProfile?,
    isSubmitting: Boolean,
    initialSize: WeddingAlbumSize = WeddingAlbumSize.SIZE_12X18,
    onBack: () -> Unit,
    onSubmitAlbumOrder: (ShootBooking, onSuccess: (String) -> Unit) -> Unit
) {
    BackHandler(onBack = onBack)
    val context = LocalContext.current
    val isHi = language == AppLanguage.HINDI
    val pricing = remember(context) { WeddingAlbumLocalConfigStore.loadAlbumPricing(context) }

    var selectedSize by remember(initialSize) { mutableStateOf(initialSize) }
    var selectedPaper by remember { mutableStateOf(WeddingAlbumPaper.GLOSSY) }
    var sheetsInput by remember { mutableStateOf("20") }
    var selectedCover by remember { mutableStateOf(WeddingAlbumCover.LEATHER) }
    var selectedBox by remember { mutableStateOf(WeddingAlbumBox.PREMIUM) }

    val existingWeddingShoots = remember(myBookings) {
        myBookings.filter {
            !WeddingAlbumCalculator.isAlbumOrder(it) &&
                it.serviceType.contains("wedding", ignoreCase = true) &&
                !it.status.equals("Cancelled", ignoreCase = true) &&
                !it.status.equals("Rejected", ignoreCase = true)
        }
    }
    val myAlbumOrders = remember(myBookings) {
        myBookings.mapNotNull { WeddingAlbumCalculator.parseOrder(it) }
    }

    var linkToExistingBooking by remember { mutableStateOf(false) }
    var selectedLinkedBookingId by remember(existingWeddingShoots) {
        mutableStateOf(existingWeddingShoots.firstOrNull()?.id.orEmpty())
    }
    var customerName by remember(userProfile) { mutableStateOf(userProfile?.displayName.orEmpty()) }
    var phoneNumber by remember(userProfile) { mutableStateOf(userProfile?.phoneNumber.orEmpty()) }
    var weddingDate by remember { mutableStateOf("") }
    var customerNotes by remember { mutableStateOf("") }
    var formError by remember { mutableStateOf<String?>(null) }
    var placedOrderSummary by remember { mutableStateOf<WeddingAlbumOrderRecord?>(null) }

    val parsedSheets = sheetsInput.toIntOrNull()?.coerceIn(1, 300) ?: 20
    val calculation = remember(selectedSize, selectedPaper, parsedSheets, selectedCover, selectedBox, pricing) {
        WeddingAlbumCalculator.calculate(
            size = selectedSize,
            paper = selectedPaper,
            sheets = parsedSheets,
            cover = selectedCover,
            box = selectedBox,
            pricing = pricing
        )
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(StudioBlack)
            .testTag("wedding_album_designer_screen"),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Header
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onBack, modifier = Modifier.testTag("album_designer_back_btn")) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Back",
                        tint = GoldPrimary
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "STAR ARTIST STUDIO",
                        style = MaterialTheme.typography.labelSmall,
                        color = GoldPrimary,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Premium Wedding Album Collection",
                        style = MaterialTheme.typography.titleMedium,
                        color = GoldLight,
                        fontWeight = FontWeight.ExtraBold
                    )
                }
            }
        }

        // Order Confirmation Banner
        if (placedOrderSummary != null) {
            item {
                val summary = placedOrderSummary!!
                ElevatedCard(
                    modifier = Modifier.fillMaxWidth().border(1.dp, Color(0xFF22C55E), RoundedCornerShape(16.dp)),
                    colors = CardDefaults.elevatedCardColors(containerColor = Color(0xFF0E2A1A)),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = Color(0xFF4ADE80))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = if (isHi) "वेडिंग एल्बम ऑर्डर सफलतापूर्वक दर्ज हो गया!" else "Wedding Album Order Confirmed!",
                                color = Color(0xFF86EFAC),
                                fontWeight = FontWeight.Bold
                            )
                        }
                        Text(
                            text = "${summary.albumSize} • ${summary.sheetQuantity} ${summary.paperQuality} (${formatInrAmount(summary.paperTotal)})\n" +
                                "${summary.coverType} (${formatInrAmount(summary.coverPrice)}) + ${summary.boxType} (${formatInrAmount(summary.boxPrice)})\n" +
                                "${if (isHi) "फाइनल कीमत (लॉक)" else "Final Album Price (Frozen)"}: ${formatInrAmount(summary.finalTotal)}",
                            style = MaterialTheme.typography.bodySmall,
                            color = Color.White
                        )
                    }
                }
            }
        }

        // Step 1: Album Size
        item {
            ElevatedCard(
                modifier = Modifier.fillMaxWidth().border(1.dp, GoldPrimary.copy(alpha = 0.35f), RoundedCornerShape(16.dp)),
                colors = CardDefaults.elevatedCardColors(containerColor = StudioCardSurface),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = if (isHi) "1. एल्बम साइज़ चुनें (Album Size)" else "1. Select Album Size",
                        color = GoldLight,
                        fontWeight = FontWeight.Bold
                    )
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        WeddingAlbumSize.entries.forEach { sz ->
                            FilterChip(
                                selected = selectedSize == sz,
                                onClick = { selectedSize = sz },
                                label = { Text(if (isHi) sz.labelHi else sz.labelEn) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = GoldPrimary,
                                    selectedLabelColor = Color.Black
                                )
                            )
                        }
                    }

                    Text(
                        text = if (isHi) "2. पेपर क्वालिटी चुनें (प्रति शीट दर)" else "2. Select Paper Quality (Per Sheet Rate)",
                        color = GoldLight,
                        fontWeight = FontWeight.Bold
                    )
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        WeddingAlbumPaper.entries.forEach { paper ->
                            val rate = pricing.paperPrice(selectedSize, paper)
                            FilterChip(
                                selected = selectedPaper == paper,
                                onClick = { selectedPaper = paper },
                                label = { Text("${paper.labelEn} (${formatInrAmount(rate)})") },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = GoldPrimary,
                                    selectedLabelColor = Color.Black
                                )
                            )
                        }
                    }

                    Text(
                        text = if (isHi) "3. शीट्स की संख्या दर्ज करें (Number of Sheets)" else "3. Number of Sheets",
                        color = GoldLight,
                        fontWeight = FontWeight.Bold
                    )
                    OutlinedTextField(
                        value = sheetsInput,
                        onValueChange = { raw -> sheetsInput = raw.filter { it.isDigit() }.take(3) },
                        label = { Text(if (isHi) "शीट्स (1 – 300)" else "Sheets (1 – 300)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("album_sheets_input")
                    )

                    Text(
                        text = if (isHi) "4. एल्बम कवर चुनें (Album Cover)" else "4. Select Album Cover",
                        color = GoldLight,
                        fontWeight = FontWeight.Bold
                    )
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        WeddingAlbumCover.entries.forEach { cover ->
                            val rate = pricing.coverPrice(selectedSize, cover)
                            FilterChip(
                                selected = selectedCover == cover,
                                onClick = { selectedCover = cover },
                                label = { Text("${cover.labelEn} (${formatInrAmount(rate)})") },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = GoldPrimary,
                                    selectedLabelColor = Color.Black
                                )
                            )
                        }
                    }

                    Text(
                        text = if (isHi) "5. एल्बम बॉक्स चुनें (Album Box)" else "5. Select Album Box",
                        color = GoldLight,
                        fontWeight = FontWeight.Bold
                    )
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        WeddingAlbumBox.entries.forEach { box ->
                            val rate = pricing.boxPrice(selectedSize, box)
                            FilterChip(
                                selected = selectedBox == box,
                                onClick = { selectedBox = box },
                                label = { Text("${box.labelEn} (${formatInrAmount(rate)})") },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = GoldPrimary,
                                    selectedLabelColor = Color.Black
                                )
                            )
                        }
                    }
                }
            }
        }

        // Live Price Breakdown Card
        item {
            ElevatedCard(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.2.dp, GoldPrimary, RoundedCornerShape(16.dp))
                    .testTag("album_price_breakdown_card"),
                colors = CardDefaults.elevatedCardColors(containerColor = GoldContainer.copy(alpha = 0.22f)),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = if (isHi) "लाइव एल्बम कीमत विवरण (INR)" else "Live Album Price Breakdown (INR)",
                        color = GoldLight,
                        fontWeight = FontWeight.Bold,
                        style = MaterialTheme.typography.titleSmall
                    )
                    PriceBreakdownRow(
                        label = "${if (isHi) "पेपर टोटल" else "Paper Total"} (${calculation.sheetQuantity} × ${calculation.paper.labelEn} @ ${formatInrAmount(calculation.perSheetPrice)})",
                        value = formatInrAmount(calculation.paperTotal)
                    )
                    PriceBreakdownRow(
                        label = "${if (isHi) "कवर" else "Cover"} (${calculation.cover.labelEn})",
                        value = formatInrAmount(calculation.coverPrice)
                    )
                    PriceBreakdownRow(
                        label = "${if (isHi) "बॉक्स" else "Box"} (${calculation.box.labelEn})",
                        value = formatInrAmount(calculation.boxPrice)
                    )
                    HorizontalDivider(color = GoldPrimary.copy(alpha = 0.45f))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (isHi) "फाइनल एल्बम कीमत" else "Final Album Price",
                            color = GoldLight,
                            fontWeight = FontWeight.Bold,
                            style = MaterialTheme.typography.titleMedium
                        )
                        Text(
                            text = formatInrAmount(calculation.finalTotal),
                            color = GoldPrimary,
                            fontWeight = FontWeight.ExtraBold,
                            style = MaterialTheme.typography.headlineSmall,
                            modifier = Modifier.testTag("album_final_price_text")
                        )
                    }
                    Surface(
                        color = StudioCardSurface,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, StudioOutline)
                    ) {
                        Row(modifier = Modifier.padding(10.dp), verticalAlignment = Alignment.Top) {
                            Icon(Icons.Default.Info, contentDescription = null, tint = GoldPrimary, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = if (isHi) {
                                    "डिज़ाइनिंग, GST व डिलीवरी शुल्क (यदि लागू हों) अलग से दिखाए जाएँगे। Studio Admin की पुष्टि के बिना इनका कोई शुल्क ऊपर की Final Price में नहीं जोड़ा गया है।"
                                } else {
                                    "Designing, GST, and Delivery Charges (if applicable) are separate and are NOT automatically added to the Final Album Price without Studio Admin confirmation."
                                },
                                style = MaterialTheme.typography.bodySmall,
                                color = TextSecondary
                            )
                        }
                    }
                }
            }
        }

        // Customer Album Order Form (Standalone OR Linked)
        item {
            ElevatedCard(
                modifier = Modifier.fillMaxWidth().border(1.dp, StudioOutline, RoundedCornerShape(16.dp)),
                colors = CardDefaults.elevatedCardColors(containerColor = StudioCardSurface),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = if (isHi) "एल्बम ऑर्डर / बुकिंग फॉर्म" else "Place Wedding Album Order",
                        color = GoldLight,
                        fontWeight = FontWeight.Bold,
                        style = MaterialTheme.typography.titleSmall
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (isHi) "मौजूदा वेडिंग बुकिंग से लिंक करें" else "Link to Existing Wedding Shoot Booking",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextPrimary,
                            modifier = Modifier.weight(1f)
                        )
                        Switch(
                            checked = linkToExistingBooking && existingWeddingShoots.isNotEmpty(),
                            onCheckedChange = { checked ->
                                if (existingWeddingShoots.isNotEmpty()) {
                                    linkToExistingBooking = checked
                                }
                            },
                            enabled = existingWeddingShoots.isNotEmpty()
                        )
                    }

                    if (linkToExistingBooking && existingWeddingShoots.isNotEmpty()) {
                        Row(
                            modifier = Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            existingWeddingShoots.forEach { bk ->
                                FilterChip(
                                    selected = selectedLinkedBookingId == bk.id,
                                    onClick = { selectedLinkedBookingId = bk.id },
                                    label = { Text("${bk.serviceType.take(24)} (${bk.preferredDate})") }
                                )
                            }
                        }
                    }

                    OutlinedTextField(
                        value = customerName,
                        onValueChange = { customerName = it },
                        label = { Text(if (isHi) "ग्राहक का नाम (Customer Name)" else "Customer Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("album_customer_name_input")
                    )
                    OutlinedTextField(
                        value = phoneNumber,
                        onValueChange = { phoneNumber = it },
                        label = { Text(if (isHi) "फ़ोन नंबर (Phone Number)" else "Phone Number") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("album_phone_input")
                    )
                    OutlinedTextField(
                        value = weddingDate,
                        onValueChange = { weddingDate = it },
                        label = { Text(if (isHi) "शादी की तारीख (YYYY-MM-DD)" else "Wedding Date (YYYY-MM-DD)") },
                        placeholder = { Text("2026-11-25") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("album_wedding_date_input")
                    )
                    OutlinedTextField(
                        value = customerNotes,
                        onValueChange = { customerNotes = it.take(240) },
                        label = { Text(if (isHi) "कवर नाम / अतिरिक्त नोट्स (वैकल्पिक)" else "Cover Names / Notes (Optional)") },
                        modifier = Modifier.fillMaxWidth()
                    )

                    if (formError != null) {
                        Text(text = formError!!, color = Color(0xFFF87171), style = MaterialTheme.typography.bodySmall)
                    }

                    Button(
                        onClick = {
                            val sheetsNum = sheetsInput.toIntOrNull()
                            when {
                                customerName.trim().length < 2 -> formError = if (isHi) "कृपया ग्राहक का नाम दर्ज करें।" else "Please enter Customer Name."
                                phoneNumber.trim().length < 8 -> formError = if (isHi) "कृपया सही फ़ोन नंबर दर्ज करें।" else "Please enter a valid Phone Number."
                                weddingDate.trim().isEmpty() -> formError = if (isHi) "कृपया शादी की तारीख दर्ज करें।" else "Please enter Wedding Date."
                                sheetsNum == null || sheetsNum !in 1..300 -> formError = if (isHi) "शीट्स की संख्या 1 से 300 के बीच होनी चाहिए।" else "Sheets must be between 1 and 300."
                                else -> {
                                    formError = null
                                    val linkedBk = if (linkToExistingBooking) {
                                        existingWeddingShoots.firstOrNull { it.id == selectedLinkedBookingId }
                                    } else null
                                    val payload = WeddingAlbumCalculator.buildShootBookingPayload(
                                        customerName = customerName,
                                        phoneNumber = phoneNumber,
                                        weddingDate = weddingDate,
                                        calculation = calculation,
                                        linkedBookingId = linkedBk?.id.orEmpty(),
                                        linkedBookingSummary = linkedBk?.let { "${it.serviceType} (${it.preferredDate})" }.orEmpty(),
                                        customerNotes = customerNotes
                                    )
                                    onSubmitAlbumOrder(payload) { createdId ->
                                        placedOrderSummary = WeddingAlbumCalculator.parseOrder(payload.copy(id = createdId))
                                        customerNotes = ""
                                    }
                                }
                            }
                        },
                        enabled = !isSubmitting,
                        colors = ButtonDefaults.buttonColors(containerColor = GoldPrimary, contentColor = Color.Black),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth().height(50.dp).testTag("submit_album_order_btn")
                    ) {
                        Icon(Icons.Default.AutoAwesome, contentDescription = null)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (isHi) {
                                "वेडिंग एल्बम ऑर्डर कन्फर्म करें (${formatInrAmount(calculation.finalTotal)})"
                            } else {
                                "Confirm Album Order (${formatInrAmount(calculation.finalTotal)})"
                            },
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }

        // Customer's Saved Album Orders Summary
        item {
            Text(
                text = if (isHi) "मेरे वेडिंग एल्बम ऑर्डर (${myAlbumOrders.size})" else "My Wedding Album Orders (${myAlbumOrders.size})",
                color = GoldPrimary,
                fontWeight = FontWeight.Bold,
                style = MaterialTheme.typography.titleMedium
            )
        }
        if (myAlbumOrders.isEmpty()) {
            item {
                Text(
                    text = if (isHi) "अभी तक कोई Wedding Album Order दर्ज नहीं हुआ है।" else "No Wedding Album Orders yet.",
                    color = TextSecondary,
                    style = MaterialTheme.typography.bodySmall
                )
            }
        } else {
            items(myAlbumOrders, key = { it.id.ifBlank { "${it.orderDate}_${it.finalTotal}" } }) { order ->
                CustomerAlbumOrderSummaryCard(order = order, isHi = isHi)
            }
        }
    }
}

@Composable
private fun PriceBreakdownRow(label: String, value: String) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(text = label, style = MaterialTheme.typography.bodySmall, color = TextSecondary, modifier = Modifier.weight(1f))
        Spacer(modifier = Modifier.width(8.dp))
        Text(text = value, style = MaterialTheme.typography.bodySmall, color = TextPrimary, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun CustomerAlbumOrderSummaryCard(order: WeddingAlbumOrderRecord, isHi: Boolean) {
    ElevatedCard(
        modifier = Modifier.fillMaxWidth().border(1.dp, GoldPrimary.copy(alpha = 0.35f), RoundedCornerShape(14.dp)),
        colors = CardDefaults.elevatedCardColors(containerColor = StudioCardSurface),
        shape = RoundedCornerShape(14.dp)
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = "${order.albumSize} • ${order.sheetQuantity} ${order.paperQuality}",
                    color = GoldLight,
                    fontWeight = FontWeight.Bold
                )
                Surface(color = GoldContainer, shape = RoundedCornerShape(999.dp)) {
                    Text(
                        text = if (isHi) order.orderStatus.labelHi else order.orderStatus.labelEn,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
                        style = MaterialTheme.typography.labelSmall,
                        color = GoldLight,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
            Text(
                text = "${order.customerName} • ${order.phoneNumber} • ${if (isHi) "शादी" else "Wedding"}: ${order.weddingDate}",
                style = MaterialTheme.typography.bodySmall,
                color = TextSecondary
            )
            Text(
                text = "${if (isHi) "पेपर" else "Paper"}: ${formatInrAmount(order.paperTotal)} | ${order.coverType}: ${formatInrAmount(order.coverPrice)} | ${order.boxType}: ${formatInrAmount(order.boxPrice)}",
                style = MaterialTheme.typography.bodySmall,
                color = TextPrimary
            )
            Text(
                text = "${if (isHi) "फाइनल कीमत (लॉक)" else "Final Total (Frozen)"}: ${formatInrAmount(order.finalTotal)} • ${if (isHi) "ऑर्डर तारीख" else "Order Date"}: ${order.orderDate}",
                style = MaterialTheme.typography.bodyMedium,
                color = GoldPrimary,
                fontWeight = FontWeight.Bold
            )
            if (order.linkedBookingId.isNotBlank()) {
                Text(
                    text = "${if (isHi) "लिंक बुकिंग" else "Linked Booking"}: ${order.linkedBookingSummary.ifBlank { order.linkedBookingId }}",
                    style = MaterialTheme.typography.labelSmall,
                    color = GoldLight
                )
            }
        }
    }
}

/**
 * Admin Dashboard Tab for:
 * 1. Wedding Album Orders List + 6-Status Updater (NO Delete Button!)
 * 2. Wedding Video Shoot Only Price & Availability Control (Option A Local Config)
 * 3. Wedding Album Price List Editor per Size (Option A Local Config; old orders immutable)
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AdminWeddingAlbumManagementTab(
    language: AppLanguage,
    allBookings: List<ShootBooking>,
    onUpdateAlbumOrderStatus: (bookingId: String, nextStatus: WeddingAlbumOrderStatus) -> Unit
) {
    val context = LocalContext.current
    val isHi = language == AppLanguage.HINDI
    val albumOrders = remember(allBookings) {
        allBookings.mapNotNull { WeddingAlbumCalculator.parseOrder(it) }
    }

    var videoConfig by remember { mutableStateOf(WeddingAlbumLocalConfigStore.loadVideoOnlyConfig(context)) }
    var videoPriceText by remember(videoConfig) { mutableStateOf(videoConfig.priceInr.toString()) }
    var videoAvailable by remember(videoConfig) { mutableStateOf(videoConfig.available) }

    var albumPricing by remember { mutableStateOf(WeddingAlbumLocalConfigStore.loadAlbumPricing(context)) }
    var editSize by remember { mutableStateOf(WeddingAlbumSize.SIZE_12X18) }
    var adminNotice by remember { mutableStateOf<String?>(null) }

    val paperDrafts = remember(editSize, albumPricing) {
        mutableStateMapOf<String, String>().apply {
            val tbl = albumPricing.tableFor(editSize)
            WeddingAlbumPaper.entries.forEach { p -> put(p.id, tbl.papers[p.id]?.toString() ?: "200") }
        }
    }
    val coverDrafts = remember(editSize, albumPricing) {
        mutableStateMapOf<String, String>().apply {
            val tbl = albumPricing.tableFor(editSize)
            WeddingAlbumCover.entries.forEach { c -> put(c.id, tbl.covers[c.id]?.toString() ?: "750") }
        }
    }
    val boxDrafts = remember(editSize, albumPricing) {
        mutableStateMapOf<String, String>().apply {
            val tbl = albumPricing.tableFor(editSize)
            WeddingAlbumBox.entries.forEach { b -> put(b.id, tbl.boxes[b.id]?.toString() ?: "500") }
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .testTag("admin_wedding_album_tab"),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        if (adminNotice != null) {
            item {
                Surface(
                    color = Color(0xFF14532D),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = adminNotice!!,
                        modifier = Modifier.padding(10.dp),
                        color = Color.White,
                        style = MaterialTheme.typography.bodySmall,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }

        // Section 1: All Wedding Album Orders (NO Delete button!)
        item {
            Text(
                text = if (isHi) "सभी वेडिंग एल्बम ऑर्डर (${albumOrders.size})" else "All Wedding Album Orders (${albumOrders.size})",
                color = GoldPrimary,
                fontWeight = FontWeight.Bold,
                style = MaterialTheme.typography.titleMedium
            )
            Text(
                text = if (isHi) "ऑर्डर डिलीट करना सुरक्षित रूप से बंद है। सभी पुराने ऑर्डर की कीमत लॉक है।" else "Deletion is disabled to protect records. All saved order prices remain permanently frozen.",
                color = TextSecondary,
                style = MaterialTheme.typography.labelSmall
            )
        }

        if (albumOrders.isEmpty()) {
            item {
                Text(
                    text = if (isHi) "अभी कोई वेडिंग एल्बम ऑर्डर नहीं आया है।" else "No Wedding Album Orders received yet.",
                    color = TextSecondary
                )
            }
        } else {
            items(albumOrders, key = { it.id }) { order ->
                ElevatedCard(
                    modifier = Modifier.fillMaxWidth().border(1.dp, GoldPrimary.copy(alpha = 0.35f), RoundedCornerShape(14.dp)),
                    colors = CardDefaults.elevatedCardColors(containerColor = StudioCardSurface),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        CustomerAlbumOrderSummaryCard(order = order, isHi = isHi)
                        Text(
                            text = if (isHi) "ऑर्डर स्टेटस अपडेट करें (6 विकल्प):" else "Update Order Status (6 States):",
                            style = MaterialTheme.typography.labelSmall,
                            color = GoldLight
                        )
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            WeddingAlbumOrderStatus.entries.forEach { st ->
                                FilterChip(
                                    selected = order.orderStatus == st,
                                    onClick = { onUpdateAlbumOrderStatus(order.id, st) },
                                    label = { Text(st.labelEn, fontSize = 11.sp) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = GoldPrimary,
                                        selectedLabelColor = Color.Black
                                    )
                                )
                            }
                        }
                    }
                }
            }
        }

        // Section 2: Admin Wedding Video Shoot Only Control
        item {
            ElevatedCard(
                modifier = Modifier.fillMaxWidth().border(1.dp, GoldPrimary.copy(alpha = 0.35f), RoundedCornerShape(14.dp)),
                colors = CardDefaults.elevatedCardColors(containerColor = StudioCardSurface),
                shape = RoundedCornerShape(14.dp)
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "🎬 $WEDDING_VIDEO_ONLY_SERVICE_NAME",
                        color = GoldPrimary,
                        fontWeight = FontWeight.Bold
                    )
                    OutlinedTextField(
                        value = videoPriceText,
                        onValueChange = { videoPriceText = it.filter(Char::isDigit).take(7) },
                        label = { Text(if (isHi) "कीमत (INR ₹)" else "Price (INR ₹)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (isHi) "बुकिंग के लिए उपलब्ध (Available)" else "Available for Booking",
                            color = TextPrimary
                        )
                        Switch(checked = videoAvailable, onCheckedChange = { videoAvailable = it })
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = {
                                val nextPrice = videoPriceText.toIntOrNull() ?: 12000
                                videoConfig = WeddingAlbumLocalConfigStore.saveVideoOnlyConfig(
                                    context,
                                    WeddingVideoOnlyConfig(priceInr = nextPrice, available = videoAvailable)
                                )
                                adminNotice = if (isHi) "Wedding Video Shoot Only अपडेट हुआ (${videoConfig.formattedPrice})" else "Saved Wedding Video Shoot Only (${videoConfig.formattedPrice})"
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = GoldPrimary, contentColor = Color.Black)
                        ) {
                            Text(if (isHi) "सहेजें" else "Save")
                        }
                        OutlinedButton(
                            onClick = {
                                videoConfig = WeddingAlbumLocalConfigStore.resetVideoOnlyConfig(context)
                                adminNotice = if (isHi) "₹12,000 डिफ़ॉल्ट पर रीसेट हुआ" else "Reset to ₹12,000 default"
                            }
                        ) {
                            Text(if (isHi) "रीसेट" else "Reset", color = GoldLight)
                        }
                    }
                }
            }
        }

        // Section 3: Admin Wedding Album Price List Editor
        item {
            ElevatedCard(
                modifier = Modifier.fillMaxWidth().border(1.dp, GoldPrimary.copy(alpha = 0.35f), RoundedCornerShape(14.dp)),
                colors = CardDefaults.elevatedCardColors(containerColor = StudioCardSurface),
                shape = RoundedCornerShape(14.dp)
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = if (isHi) "📖 एल्बम प्राइस लिस्ट संपादक" else "📖 Album Price List Editor",
                        color = GoldPrimary,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = if (isHi) "Option A: firestore.rules सुरक्षित हैं; प्राइस बदलाव इस डिवाइस पर सहेजे जाते हैं और पुराने ऑर्डर की कीमत कभी नहीं बदलती।" else "Option A: firestore.rules untouched; custom pricing is saved locally and never alters existing orders.",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary
                    )
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        WeddingAlbumSize.entries.forEach { sz ->
                            FilterChip(
                                selected = editSize == sz,
                                onClick = { editSize = sz },
                                label = { Text(sz.labelEn) }
                            )
                        }
                    }

                    Text(text = if (isHi) "पेपर प्रति शीट (₹)" else "Paper Per Sheet (₹)", color = GoldLight, fontWeight = FontWeight.Bold)
                    WeddingAlbumPaper.entries.forEach { p ->
                        OutlinedTextField(
                            value = paperDrafts[p.id] ?: "",
                            onValueChange = { paperDrafts[p.id] = it.filter(Char::isDigit).take(6) },
                            label = { Text("${p.labelEn} (₹/sheet)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    Text(text = if (isHi) "एल्बम कवर (₹)" else "Album Cover (₹)", color = GoldLight, fontWeight = FontWeight.Bold)
                    WeddingAlbumCover.entries.forEach { c ->
                        OutlinedTextField(
                            value = coverDrafts[c.id] ?: "",
                            onValueChange = { coverDrafts[c.id] = it.filter(Char::isDigit).take(6) },
                            label = { Text("${c.labelEn} (₹)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    Text(text = if (isHi) "एल्बम बॉक्स (₹)" else "Album Box (₹)", color = GoldLight, fontWeight = FontWeight.Bold)
                    WeddingAlbumBox.entries.forEach { b ->
                        OutlinedTextField(
                            value = boxDrafts[b.id] ?: "",
                            onValueChange = { boxDrafts[b.id] = it.filter(Char::isDigit).take(6) },
                            label = { Text("${b.labelEn} (₹)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = {
                                val updatedSizes = albumPricing.sizes.toMutableMap()
                                val currentTbl = albumPricing.tableFor(editSize)
                                updatedSizes[editSize.id] = AlbumSizeRateTable(
                                    papers = WeddingAlbumPaper.entries.associate { p ->
                                        p.id to (paperDrafts[p.id]?.toIntOrNull()?.coerceAtLeast(1) ?: currentTbl.papers.getValue(p.id))
                                    },
                                    covers = WeddingAlbumCover.entries.associate { c ->
                                        c.id to (coverDrafts[c.id]?.toIntOrNull()?.coerceAtLeast(1) ?: currentTbl.covers.getValue(c.id))
                                    },
                                    boxes = WeddingAlbumBox.entries.associate { b ->
                                        b.id to (boxDrafts[b.id]?.toIntOrNull()?.coerceAtLeast(1) ?: currentTbl.boxes.getValue(b.id))
                                    }
                                )
                                albumPricing = WeddingAlbumLocalConfigStore.saveAlbumPricing(
                                    context,
                                    WeddingAlbumPricingMatrix(sizes = updatedSizes)
                                )
                                adminNotice = if (isHi) "${editSize.labelEn} प्राइस लिस्ट सहेजी गई।" else "${editSize.labelEn} Price List saved."
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = GoldPrimary, contentColor = Color.Black)
                        ) {
                            Text(if (isHi) "प्राइस लिस्ट सहेजें" else "Save Price List")
                        }
                        OutlinedButton(
                            onClick = {
                                albumPricing = WeddingAlbumLocalConfigStore.resetAlbumPricing(context)
                                adminNotice = if (isHi) "डिफ़ॉल्ट एल्बम कीमतें रीसेट की गईं।" else "Reset to studio default album pricing."
                            }
                        ) {
                            Text(if (isHi) "डिफ़ॉल्ट रीसेट" else "Reset All", color = GoldLight)
                        }
                    }
                }
            }
        }
    }
}
