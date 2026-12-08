package com.example.ui.screens

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.MovieCreation
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.Verified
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
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.ScrollableTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRowDefaults
import androidx.compose.material3.TabRowDefaults.tabIndicatorOffset
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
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
import com.example.data.model.AppLanguage
import com.example.data.model.CompanyBookingRequestRecord
import com.example.data.model.ContentCreatorConstants
import com.example.data.model.ContentCreatorProfile
import com.example.data.model.PartnerNetworkConstants
import com.example.data.model.PublicModelCard
import com.example.ui.components.makeStudioCall
import com.example.ui.components.openWhatsApp
import com.example.ui.theme.GoldContainer
import com.example.ui.theme.GoldDark
import com.example.ui.theme.GoldLight
import com.example.ui.theme.GoldPrimary
import com.example.ui.theme.StudioBlack
import com.example.ui.theme.StudioCardSurface
import com.example.ui.theme.StudioElevatedSurface
import com.example.ui.theme.StudioOutline
import com.example.ui.theme.SuccessGreen
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.example.util.StudioContactDetails
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ContentCreatorScreen(
    language: AppLanguage,
    myProfile: ContentCreatorProfile?,
    publicModels: List<PublicModelCard>,
    myBookings: List<CompanyBookingRequestRecord>,
    defaultFullName: String,
    defaultEmail: String,
    isSubmitting: Boolean,
    onSaveProfile: (
        fullName: String,
        creatorName: String,
        city: String,
        state: String,
        email: String,
        mobileNumber: String,
        contentCategory: String,
        experience: String,
        portfolioLinksRaw: String,
        profilePhotoUrl: String
    ) -> Unit,
    onSubmitBooking: (
        requestKind: String,
        modelRequirement: String,
        modelsCount: Int,
        eventType: String,
        eventDate: String,
        eventLocation: String,
        budget: String,
        detailedRequirements: String,
        selectedModels: List<PublicModelCard>
    ) -> Unit,
    onCancelBooking: (requestId: String) -> Unit,
    onBack: () -> Unit
) {
    BackHandler(onBack = onBack)

    val isHindi = language == AppLanguage.HINDI
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var selectedTab by remember { mutableIntStateOf(0) }

    // Profile Form State
    var fullName by remember(myProfile?.id) { mutableStateOf(myProfile?.fullName?.ifBlank { defaultFullName } ?: defaultFullName) }
    var creatorName by remember(myProfile?.id) { mutableStateOf(myProfile?.creatorName.orEmpty()) }
    var city by remember(myProfile?.id) { mutableStateOf(myProfile?.city.orEmpty()) }
    var stateName by remember(myProfile?.id) { mutableStateOf(myProfile?.state.orEmpty()) }
    var email by remember(myProfile?.id) { mutableStateOf(myProfile?.email?.ifBlank { defaultEmail } ?: defaultEmail) }
    var mobileNumber by remember(myProfile?.id) { mutableStateOf(myProfile?.mobileNumber.orEmpty()) }
    var contentCategory by remember(myProfile?.id) { mutableStateOf(myProfile?.contentCategory?.ifBlank { "YouTube" } ?: "YouTube") }
    var experience by remember(myProfile?.id) { mutableStateOf(myProfile?.experience?.ifBlank { "1-2 Years" } ?: "1-2 Years") }
    var portfolioLinksRaw by remember(myProfile?.id) { mutableStateOf(myProfile?.portfolioLinks?.joinToString("\n").orEmpty()) }
    var profilePhotoDataUrl by remember(myProfile?.id) { mutableStateOf(myProfile?.profilePhotoUrl.orEmpty()) }

    LaunchedEffect(myProfile) {
        if (myProfile != null) {
            if (myProfile.fullName.isNotBlank()) fullName = myProfile.fullName
            if (myProfile.creatorName.isNotBlank()) creatorName = myProfile.creatorName
            if (myProfile.city.isNotBlank()) city = myProfile.city
            if (myProfile.state.isNotBlank()) stateName = myProfile.state
            if (myProfile.email.isNotBlank()) email = myProfile.email
            if (myProfile.mobileNumber.isNotBlank()) mobileNumber = myProfile.mobileNumber
            if (myProfile.contentCategory.isNotBlank()) contentCategory = myProfile.contentCategory
            if (myProfile.experience.isNotBlank()) experience = myProfile.experience
            if (myProfile.portfolioLinks.isNotEmpty()) portfolioLinksRaw = myProfile.portfolioLinks.joinToString("\n")
            if (myProfile.profilePhotoUrl.isNotBlank()) profilePhotoDataUrl = myProfile.profilePhotoUrl
        }
    }

    // Zero-permission Android Photo Picker (Google Play policy compliant)
    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        if (uri != null) {
            scope.launch {
                val encoded = encodeCreatorPhotoToBase64(context, uri)
                if (encoded != null) {
                    profilePhotoDataUrl = encoded
                }
            }
        }
    }

    // Model Browsing & Booking State
    var modelSearch by remember { mutableStateOf("") }
    var shortlistedModelIds by remember { mutableStateOf<Set<String>>(emptySet()) }
    var requestKind by remember { mutableStateOf("Model Shoot Booking") }
    var modelRequirement by remember { mutableStateOf("Multiple Models") }
    var modelsCountText by remember { mutableStateOf("1") }
    var eventType by remember { mutableStateOf("Music Video") }
    var eventDate by remember { mutableStateOf("") }
    var eventLocation by remember { mutableStateOf("") }
    var budget by remember { mutableStateOf("") }
    var detailedRequirements by remember { mutableStateOf("") }

    val shortlistedModels = remember(publicModels, shortlistedModelIds) {
        publicModels.filter { it.id in shortlistedModelIds }
    }

    val textFieldColors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = GoldPrimary,
        unfocusedBorderColor = StudioOutline,
        focusedLabelColor = GoldLight,
        unfocusedLabelColor = TextSecondary,
        focusedTextColor = TextPrimary,
        unfocusedTextColor = TextPrimary,
        cursorColor = GoldPrimary
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(StudioBlack)
            .testTag("content_creator_screen")
    ) {
        // Header Bar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(StudioCardSurface)
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(
                onClick = onBack,
                modifier = Modifier
                    .minimumInteractiveComponentSize()
                    .testTag("creator_back_button")
            ) {
                Icon(
                    imageVector = Icons.Default.ArrowBack,
                    contentDescription = if (isHindi) "वापस जाएँ" else "Back",
                    tint = GoldPrimary
                )
            }
            Spacer(modifier = Modifier.width(4.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = if (isHindi) "कंटेंट क्रिएटर डैशबोर्ड" else "Content Creator Studio",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = GoldPrimary
                )
                Text(
                    text = if (myProfile?.profileCompleted == true) {
                        "${myProfile.creatorName} • ${myProfile.contentCategory}"
                    } else {
                        if (isHindi) "रजिस्ट्रेशन करें और वेरिफाइड 18+ मॉडल बुक करें" else "Register & book verified 18+ studio models"
                    },
                    style = MaterialTheme.typography.labelSmall,
                    color = TextSecondary
                )
            }
            if (myProfile?.profileCompleted == true) {
                Icon(
                    imageVector = Icons.Default.Verified,
                    contentDescription = "Verified Creator Profile",
                    tint = SuccessGreen,
                    modifier = Modifier.size(22.dp)
                )
            }
        }

        // Tabs
        val tabs = listOf(
            if (isHindi) "मेरी प्रोफ़ाइल" else "My Profile",
            if (isHindi) "मॉडल्स (${publicModels.size})" else "Models (${publicModels.size})",
            if (isHindi) "मॉडल बुक करें" else "Book Model",
            if (isHindi) "मेरे अनुरोध (${myBookings.size})" else "My Requests (${myBookings.size})",
            if (isHindi) "एडमिन संपर्क" else "Contact Admin"
        )
        ScrollableTabRow(
            selectedTabIndex = selectedTab,
            edgePadding = 12.dp,
            containerColor = StudioBlack,
            contentColor = GoldPrimary,
            indicator = { tabPositions ->
                TabRowDefaults.SecondaryIndicator(
                    modifier = Modifier.tabIndicatorOffset(tabPositions[selectedTab]),
                    color = GoldPrimary
                )
            }
        ) {
            tabs.forEachIndexed { index, label ->
                Tab(
                    selected = selectedTab == index,
                    onClick = { selectedTab = index },
                    modifier = Modifier.testTag("creator_tab_$index"),
                    text = {
                        Text(
                            text = label,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (selectedTab == index) GoldPrimary else TextSecondary
                        )
                    }
                )
            }
        }

        when (selectedTab) {
            0 -> {
                // TAB 0: CONTENT CREATOR REGISTRATION & PROFILE
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    item {
                        Card(
                            colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                            border = BorderStroke(1.dp, GoldPrimary.copy(alpha = 0.45f)),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Box(
                                        modifier = Modifier
                                            .size(40.dp)
                                            .clip(CircleShape)
                                            .background(GoldContainer)
                                            .border(1.dp, GoldPrimary, CircleShape),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(Icons.Default.MovieCreation, contentDescription = null, tint = GoldPrimary)
                                    }
                                    Spacer(modifier = Modifier.width(10.dp))
                                    Column {
                                        Text(
                                            text = if (isHindi) "कंटेंट क्रिएटर रजिस्ट्रेशन" else "Content Creator Registration",
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.Bold,
                                            color = GoldLight
                                        )
                                        Text(
                                            text = if (isHindi)
                                                "YouTube, Reels, Music Video और Brand Creators के लिए"
                                            else
                                                "For YouTube, Reels, Music Video & Brand Creators",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = TextSecondary
                                        )
                                    }
                                }
                            }
                        }
                    }

                    item {
                        OutlinedTextField(
                            value = fullName,
                            onValueChange = { fullName = it },
                            label = { Text(if (isHindi) "पूरा नाम *" else "Full Name *") },
                            singleLine = true,
                            colors = textFieldColors,
                            modifier = Modifier.fillMaxWidth().testTag("creator_full_name_input")
                        )
                    }
                    item {
                        OutlinedTextField(
                            value = creatorName,
                            onValueChange = { creatorName = it },
                            label = { Text(if (isHindi) "क्रिएटर / चैनल / कंपनी का नाम *" else "Creator / Channel / Company Name *") },
                            singleLine = true,
                            colors = textFieldColors,
                            modifier = Modifier.fillMaxWidth().testTag("creator_brand_name_input")
                        )
                    }
                    item {
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            OutlinedTextField(
                                value = city,
                                onValueChange = { city = it },
                                label = { Text(if (isHindi) "शहर *" else "City *") },
                                singleLine = true,
                                colors = textFieldColors,
                                modifier = Modifier.weight(1f).testTag("creator_city_input")
                            )
                            OutlinedTextField(
                                value = stateName,
                                onValueChange = { stateName = it },
                                label = { Text(if (isHindi) "राज्य *" else "State *") },
                                singleLine = true,
                                colors = textFieldColors,
                                modifier = Modifier.weight(1f).testTag("creator_state_input")
                            )
                        }
                    }
                    item {
                        OutlinedTextField(
                            value = email,
                            onValueChange = { email = it },
                            label = { Text(if (isHindi) "ईमेल पता *" else "Email Address *") },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                            colors = textFieldColors,
                            modifier = Modifier.fillMaxWidth().testTag("creator_email_input")
                        )
                    }
                    item {
                        OutlinedTextField(
                            value = mobileNumber,
                            onValueChange = { mobileNumber = it },
                            label = { Text(if (isHindi) "मोबाइल / WhatsApp नंबर *" else "Mobile / WhatsApp Number *") },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                            colors = textFieldColors,
                            modifier = Modifier.fillMaxWidth().testTag("creator_mobile_input")
                        )
                    }
                    item {
                        Text(
                            text = if (isHindi) "कंटेंट कैटेगरी *" else "Content Category *",
                            style = MaterialTheme.typography.labelMedium,
                            color = GoldLight,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            ContentCreatorConstants.CONTENT_CATEGORIES.forEach { cat ->
                                FilterChip(
                                    selected = contentCategory == cat,
                                    onClick = { contentCategory = cat },
                                    label = { Text(cat, fontSize = 11.5.sp) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = GoldPrimary,
                                        selectedLabelColor = Color(0xFF141000),
                                        containerColor = StudioElevatedSurface,
                                        labelColor = TextPrimary
                                    )
                                )
                            }
                        }
                    }
                    item {
                        Text(
                            text = if (isHindi) "अनुभव स्तर *" else "Experience Level *",
                            style = MaterialTheme.typography.labelMedium,
                            color = GoldLight,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            ContentCreatorConstants.EXPERIENCE_LEVELS.forEach { exp ->
                                FilterChip(
                                    selected = experience == exp,
                                    onClick = { experience = exp },
                                    label = { Text(exp, fontSize = 12.sp) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = GoldPrimary,
                                        selectedLabelColor = Color(0xFF141000),
                                        containerColor = StudioElevatedSurface,
                                        labelColor = TextPrimary
                                    )
                                )
                            }
                        }
                    }
                    item {
                        OutlinedTextField(
                            value = portfolioLinksRaw,
                            onValueChange = { portfolioLinksRaw = it },
                            label = { Text(if (isHindi) "पोर्टफोलियो लिंक (YouTube / Instagram URLs) *" else "Portfolio Links (YouTube / Instagram URLs) *") },
                            placeholder = { Text("https://youtube.com/@yourchannel", color = TextSecondary) },
                            minLines = 2,
                            maxLines = 4,
                            colors = textFieldColors,
                            modifier = Modifier.fillMaxWidth().testTag("creator_portfolio_links_input")
                        )
                    }
                    item {
                        OutlinedButton(
                            onClick = {
                                photoPickerLauncher.launch(
                                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                )
                            },
                            border = BorderStroke(1.dp, GoldPrimary.copy(alpha = 0.65f)),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .testTag("creator_pick_photo_button")
                        ) {
                            Icon(Icons.Default.PhotoCamera, contentDescription = null, tint = GoldPrimary, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = if (profilePhotoDataUrl.isNotBlank()) {
                                    if (isHindi) "प्रोफ़ाइल फ़ोटो चयनित (बदलने के लिए टैप करें)" else "Profile Photo Attached (Tap to change)"
                                } else {
                                    if (isHindi) "प्रोफ़ाइल फ़ोटो चुनें (वैकल्पिक)" else "Attach Profile Photo (Optional)"
                                },
                                color = GoldLight,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                    item {
                        Button(
                            onClick = {
                                onSaveProfile(
                                    fullName,
                                    creatorName,
                                    city,
                                    stateName,
                                    email,
                                    mobileNumber,
                                    contentCategory,
                                    experience,
                                    portfolioLinksRaw,
                                    profilePhotoDataUrl
                                )
                            },
                            enabled = !isSubmitting,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = GoldPrimary,
                                contentColor = Color(0xFF141000)
                            ),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(52.dp)
                                .testTag("creator_save_profile_button")
                        ) {
                            if (isSubmitting) {
                                CircularProgressIndicator(
                                    color = Color(0xFF141000),
                                    strokeWidth = 2.dp,
                                    modifier = Modifier.size(20.dp)
                                )
                            } else {
                                Text(
                                    text = if (myProfile?.profileCompleted == true) {
                                        if (isHindi) "क्रिएटर प्रोफ़ाइल अपडेट करें" else "Update Creator Profile"
                                    } else {
                                        if (isHindi) "रजिस्ट्रेशन पूरा करें और पुष्टि ईमेल पाएं" else "Complete Creator Registration"
                                    },
                                    fontWeight = FontWeight.ExtraBold
                                )
                            }
                        }
                    }
                }
            }

            1 -> {
                // TAB 1: BROWSE APPROVED 18+ MODELS
                val filteredModels = remember(publicModels, modelSearch) {
                    val q = modelSearch.trim().lowercase()
                    if (q.isEmpty()) publicModels
                    else publicModels.filter {
                        it.fullName.lowercase().contains(q) ||
                            it.city.lowercase().contains(q) ||
                            it.skills.lowercase().contains(q)
                    }
                }
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    item {
                        OutlinedTextField(
                            value = modelSearch,
                            onValueChange = { modelSearch = it },
                            label = { Text(if (isHindi) "नाम, शहर या स्किल खोजें" else "Search by name, city, or skill") },
                            singleLine = true,
                            colors = textFieldColors,
                            modifier = Modifier.fillMaxWidth().testTag("creator_model_search_input")
                        )
                    }
                    if (shortlistedModels.isNotEmpty()) {
                        item {
                            Button(
                                onClick = {
                                    modelsCountText = shortlistedModels.size.toString()
                                    selectedTab = 2
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = GoldPrimary, contentColor = Color(0xFF141000)),
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.fillMaxWidth().height(48.dp).testTag("creator_proceed_book_shortlisted_btn")
                            ) {
                                Text(
                                    text = if (isHindi)
                                        "चयनित ${shortlistedModels.size} मॉडल के लिए बुकिंग करें →"
                                    else
                                        "Book ${shortlistedModels.size} Shortlisted Model(s) →",
                                    fontWeight = FontWeight.ExtraBold
                                )
                            }
                        }
                    }
                    if (filteredModels.isEmpty()) {
                        item {
                            Card(
                                colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                                border = BorderStroke(1.dp, StudioOutline),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Text(
                                    text = if (isHindi)
                                        "कोई स्वीकृत मॉडल नहीं मिला। आप सीधे 'मॉडल बुक करें' टैब से कास्टिंग अनुरोध भेज सकते हैं।"
                                    else
                                        "No approved models match your filter. You can still submit a direct casting request in 'Book Model'.",
                                    color = TextSecondary,
                                    modifier = Modifier.padding(16.dp)
                                )
                            }
                        }
                    } else {
                        items(filteredModels, key = { it.id }) { model ->
                            val isSelected = model.id in shortlistedModelIds
                            Card(
                                colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                                border = BorderStroke(1.dp, if (isSelected) GoldPrimary else StudioOutline),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Column(modifier = Modifier.padding(14.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Box(
                                                modifier = Modifier
                                                    .size(38.dp)
                                                    .clip(CircleShape)
                                                    .background(GoldContainer),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Icon(Icons.Default.Person, contentDescription = null, tint = GoldPrimary)
                                            }
                                            Spacer(modifier = Modifier.width(10.dp))
                                            Column {
                                                Text(model.fullName, color = GoldLight, fontWeight = FontWeight.Bold)
                                                Text(
                                                    text = "${model.gender} • ${model.age} yrs • ${model.city}",
                                                    color = TextSecondary,
                                                    fontSize = 12.sp
                                                )
                                            }
                                        }
                                        OutlinedButton(
                                            onClick = {
                                                shortlistedModelIds = if (isSelected) {
                                                    shortlistedModelIds - model.id
                                                } else {
                                                    shortlistedModelIds + model.id
                                                }
                                            },
                                            border = BorderStroke(1.dp, if (isSelected) SuccessGreen else GoldPrimary),
                                            shape = RoundedCornerShape(8.dp),
                                            modifier = Modifier.minimumInteractiveComponentSize()
                                        ) {
                                            Text(
                                                text = if (isSelected) (if (isHindi) "चयनित ✓" else "Selected ✓")
                                                else (if (isHindi) "चुनें +" else "Shortlist +"),
                                                color = if (isSelected) SuccessGreen else GoldPrimary,
                                                fontSize = 11.5.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    }
                                    if (model.skills.isNotBlank()) {
                                        Spacer(modifier = Modifier.height(6.dp))
                                        Text(
                                            text = model.skills,
                                            color = TextPrimary,
                                            fontSize = 12.sp
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            2 -> {
                // TAB 2: BOOK MODEL / CASTING INQUIRY / AUDITION REQUEST
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    if (myProfile?.profileCompleted != true) {
                        item {
                            Card(
                                colors = CardDefaults.cardColors(containerColor = GoldContainer.copy(alpha = 0.25f)),
                                border = BorderStroke(1.dp, GoldPrimary),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Column(modifier = Modifier.padding(14.dp)) {
                                    Text(
                                        text = if (isHindi)
                                            "पहले 'मेरी प्रोफ़ाइल' टैब में अपनी क्रिएटर प्रोफ़ाइल पूरी करें।"
                                        else
                                            "Complete your Content Creator Profile in 'My Profile' first to unlock instant booking.",
                                        color = GoldLight,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    Spacer(modifier = Modifier.height(8.dp))
                                    OutlinedButton(
                                        onClick = { selectedTab = 0 },
                                        border = BorderStroke(1.dp, GoldPrimary)
                                    ) {
                                        Text(if (isHindi) "प्रोफ़ाइल पूरी करें" else "Go to My Profile", color = GoldPrimary)
                                    }
                                }
                            }
                        }
                    }

                    if (shortlistedModels.isNotEmpty()) {
                        item {
                            Text(
                                text = if (isHindi)
                                    "शॉर्टलिस्टेड मॉडल्स: ${shortlistedModels.joinToString { it.fullName }}"
                                else
                                    "Shortlisted Models: ${shortlistedModels.joinToString { it.fullName }}",
                                color = SuccessGreen,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 12.5.sp
                            )
                        }
                    }

                    item {
                        Text(
                            text = if (isHindi) "अनुरोध का प्रकार" else "Request Kind",
                            style = MaterialTheme.typography.labelMedium,
                            color = GoldLight,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            ContentCreatorConstants.REQUEST_KINDS.forEach { kind ->
                                FilterChip(
                                    selected = requestKind == kind,
                                    onClick = { requestKind = kind },
                                    label = { Text(kind, fontSize = 11.5.sp) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = GoldPrimary,
                                        selectedLabelColor = Color(0xFF141000),
                                        containerColor = StudioElevatedSurface,
                                        labelColor = TextPrimary
                                    )
                                )
                            }
                        }
                    }

                    item {
                        Text(
                            text = if (isHindi) "मॉडल आवश्यकता" else "Model Requirement",
                            style = MaterialTheme.typography.labelMedium,
                            color = GoldLight,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            PartnerNetworkConstants.MODEL_REQUIREMENTS.forEach { req ->
                                FilterChip(
                                    selected = modelRequirement == req,
                                    onClick = { modelRequirement = req },
                                    label = { Text(req, fontSize = 11.5.sp) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = GoldPrimary,
                                        selectedLabelColor = Color(0xFF141000),
                                        containerColor = StudioElevatedSurface,
                                        labelColor = TextPrimary
                                    )
                                )
                            }
                        }
                    }

                    item {
                        Text(
                            text = if (isHindi) "प्रोजेक्ट / इवेंट प्रकार" else "Project / Shoot Type",
                            style = MaterialTheme.typography.labelMedium,
                            color = GoldLight,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            PartnerNetworkConstants.COMPANY_EVENT_TYPES.forEach { ev ->
                                FilterChip(
                                    selected = eventType == ev,
                                    onClick = { eventType = ev },
                                    label = { Text(ev, fontSize = 11.5.sp) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = GoldPrimary,
                                        selectedLabelColor = Color(0xFF141000),
                                        containerColor = StudioElevatedSurface,
                                        labelColor = TextPrimary
                                    )
                                )
                            }
                        }
                    }

                    item {
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            OutlinedTextField(
                                value = modelsCountText,
                                onValueChange = { modelsCountText = it.filter(Char::isDigit).take(3) },
                                label = { Text(if (isHindi) "मॉडल्स संख्या *" else "Models Count *") },
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                colors = textFieldColors,
                                modifier = Modifier.weight(1f)
                            )
                            OutlinedTextField(
                                value = eventDate,
                                onValueChange = { eventDate = it },
                                label = { Text(if (isHindi) "शूट तारीख (YYYY-MM-DD) *" else "Shoot Date (YYYY-MM-DD) *") },
                                placeholder = { Text("2026-12-25", color = TextSecondary) },
                                singleLine = true,
                                colors = textFieldColors,
                                modifier = Modifier.weight(1.4f).testTag("creator_booking_date_input")
                            )
                        }
                    }

                    item {
                        OutlinedTextField(
                            value = eventLocation,
                            onValueChange = { eventLocation = it },
                            label = { Text(if (isHindi) "शूट लोकेशन *" else "Shoot Location *") },
                            singleLine = true,
                            colors = textFieldColors,
                            modifier = Modifier.fillMaxWidth().testTag("creator_booking_location_input")
                        )
                    }

                    item {
                        OutlinedTextField(
                            value = budget,
                            onValueChange = { budget = it },
                            label = { Text(if (isHindi) "अनुमानित बजट (जैसे ₹15,000) *" else "Estimated Budget (e.g. ₹15,000) *") },
                            singleLine = true,
                            colors = textFieldColors,
                            modifier = Modifier.fillMaxWidth().testTag("creator_booking_budget_input")
                        )
                    }

                    item {
                        OutlinedTextField(
                            value = detailedRequirements,
                            onValueChange = { detailedRequirements = it },
                            label = { Text(if (isHindi) "शूट / कास्टिंग विवरण (कम से कम 10 अक्षर) *" else "Shoot / Casting Brief (min 10 chars) *") },
                            minLines = 3,
                            maxLines = 5,
                            colors = textFieldColors,
                            modifier = Modifier.fillMaxWidth().testTag("creator_booking_brief_input")
                        )
                    }

                    item {
                        Button(
                            onClick = {
                                onSubmitBooking(
                                    requestKind,
                                    modelRequirement,
                                    modelsCountText.toIntOrNull() ?: 1,
                                    eventType,
                                    eventDate,
                                    eventLocation,
                                    budget,
                                    detailedRequirements,
                                    shortlistedModels
                                )
                            },
                            enabled = !isSubmitting && myProfile?.profileCompleted == true,
                            colors = ButtonDefaults.buttonColors(containerColor = GoldPrimary, contentColor = Color(0xFF141000)),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(52.dp)
                                .testTag("creator_submit_booking_button")
                        ) {
                            if (isSubmitting) {
                                CircularProgressIndicator(color = Color(0xFF141000), strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                            } else {
                                Text(
                                    text = if (isHindi) "मॉडल बुकिंग अनुरोध भेजें" else "Submit Creator Model Booking",
                                    fontWeight = FontWeight.ExtraBold
                                )
                            }
                        }
                    }
                }
            }

            3 -> {
                // TAB 3: MY BOOKING REQUESTS
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (myBookings.isEmpty()) {
                        item {
                            Card(
                                colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                                border = BorderStroke(1.dp, StudioOutline),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Text(
                                    text = if (isHindi)
                                        "अभी तक कोई मॉडल बुकिंग अनुरोध नहीं भेजा गया है।"
                                    else
                                        "No creator model booking requests yet. Submit one from the 'Book Model' tab.",
                                    color = TextSecondary,
                                    modifier = Modifier.padding(16.dp)
                                )
                            }
                        }
                    } else {
                        items(myBookings, key = { it.id }) { req ->
                            val statusColor = when (req.status.lowercase()) {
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
                                        Text(
                                            text = "${req.eventType} (${req.modelsCount} models)",
                                            color = GoldLight,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Box(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(6.dp))
                                                .background(statusColor.copy(alpha = 0.16f))
                                                .border(1.dp, statusColor, RoundedCornerShape(6.dp))
                                                .padding(horizontal = 8.dp, vertical = 3.dp)
                                        ) {
                                            Text(req.status, color = statusColor, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
                                        }
                                    }
                                    Text(
                                        text = "${req.eventDate} • ${req.eventLocation} • ${req.budget}",
                                        color = TextSecondary,
                                        fontSize = 12.sp
                                    )
                                    if (req.detailedRequirements.isNotBlank()) {
                                        Text(req.detailedRequirements, color = TextPrimary, fontSize = 12.5.sp)
                                    }
                                    if (req.adminNotes.isNotBlank()) {
                                        Text(
                                            text = "Admin Note: ${req.adminNotes}",
                                            color = GoldPrimary,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    }
                                    if (req.status.equals("Pending", ignoreCase = true)) {
                                        OutlinedButton(
                                            onClick = { onCancelBooking(req.id) },
                                            border = BorderStroke(1.dp, Color(0xFFF87171)),
                                            shape = RoundedCornerShape(8.dp),
                                            modifier = Modifier.minimumInteractiveComponentSize()
                                        ) {
                                            Text(if (isHindi) "अनुरोध रद्द करें" else "Cancel Request", color = Color(0xFFF87171), fontSize = 12.sp)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            4 -> {
                // TAB 4: CONTACT ADMIN
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    item {
                        Card(
                            colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                            border = BorderStroke(1.dp, GoldPrimary.copy(alpha = 0.55f)),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Text(
                                    text = if (isHindi) "STAR ARTIST STUDIO — क्रिएटर सपोर्ट डेस्क" else "STAR ARTIST STUDIO — Creator Desk",
                                    color = GoldPrimary,
                                    fontWeight = FontWeight.ExtraBold,
                                    style = MaterialTheme.typography.titleMedium
                                )
                                Text(
                                    text = if (isHindi)
                                        "कास्टिंग, मॉडल उपलब्धता, कॉमर्शियल शूट और म्यूज़िक वीडियो के लिए सीधे एडमिन टीम से जुड़ें।"
                                    else
                                        "Connect directly with our Admin casting team for verified 18+ models, commercial shoots, and music videos.",
                                    color = TextSecondary,
                                    style = MaterialTheme.typography.bodySmall
                                )
                                Text(
                                    text = "Admin Email: ${StudioContactDetails.ADMIN_EMAIL}",
                                    color = GoldLight,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    Button(
                                        onClick = { makeStudioCall(context) },
                                        colors = ButtonDefaults.buttonColors(containerColor = GoldPrimary, contentColor = Color(0xFF141000)),
                                        modifier = Modifier.weight(1f).height(48.dp)
                                    ) {
                                        Icon(Icons.Default.Call, contentDescription = null, modifier = Modifier.size(16.dp))
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(if (isHindi) "कॉल करें" else "Call Studio", fontWeight = FontWeight.Bold)
                                    }
                                    OutlinedButton(
                                        onClick = {
                                            openWhatsApp(
                                                context,
                                                "Hello Star Artist Studio, I am a Content Creator (${creatorName.ifBlank { fullName }}) inquiring about model booking."
                                            )
                                        },
                                        border = BorderStroke(1.dp, SuccessGreen),
                                        modifier = Modifier.weight(1f).height(48.dp)
                                    ) {
                                        Icon(Icons.Default.CheckCircle, contentDescription = null, tint = SuccessGreen, modifier = Modifier.size(16.dp))
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text("WhatsApp", color = SuccessGreen, fontWeight = FontWeight.Bold)
                                    }
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.Email, contentDescription = null, tint = GoldPrimary, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = if (isHindi)
                                            "बुकिंग स्वीकृति/अस्वीकृति पर आपको स्वतः ईमेल अलर्ट मिलेगा।"
                                        else
                                            "Automatic email alerts are sent on registration and Admin booking decisions.",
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
    }
}

private suspend fun encodeCreatorPhotoToBase64(context: Context, uri: Uri): String? = withContext(Dispatchers.IO) {
    runCatching {
        context.contentResolver.openInputStream(uri)?.use { stream ->
            val decoded = BitmapFactory.decodeStream(stream) ?: return@withContext null
            val maxDim = 420
            val scale = minOf(1f, maxDim.toFloat() / maxOf(decoded.width, decoded.height).toFloat())
            val target = if (scale < 1f) {
                Bitmap.createScaledBitmap(
                    decoded,
                    (decoded.width * scale).toInt().coerceAtLeast(1),
                    (decoded.height * scale).toInt().coerceAtLeast(1),
                    true
                )
            } else {
                decoded
            }
            val out = ByteArrayOutputStream()
            target.compress(Bitmap.CompressFormat.JPEG, 72, out)
            val dataUrl = "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
            if (dataUrl.length <= 240_000) dataUrl else null
        }
    }.getOrNull()
}
