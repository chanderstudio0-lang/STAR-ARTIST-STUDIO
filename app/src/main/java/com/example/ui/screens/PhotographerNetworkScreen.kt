package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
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
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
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
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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
import com.example.data.model.PartnerNetworkConstants
import com.example.data.model.ProfessionalHiringRequestRecord
import com.example.data.model.ProfessionalProfileRecord
import com.example.data.model.PublicProfessionalRecord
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
fun PhotographerNetworkScreen(
    language: AppLanguage,
    publicProfessionals: List<PublicProfessionalRecord>,
    myProfessionalProfiles: List<ProfessionalProfileRecord>,
    myHiringRequests: List<ProfessionalHiringRequestRecord>,
    defaultName: String = "",
    defaultEmail: String = "",
    isSubmitting: Boolean = false,
    onRegisterProfessional: (
        fullName: String,
        mobileNumber: String,
        email: String,
        city: String,
        state: String,
        category: String,
        yearsExperience: Int,
        skills: String,
        equipmentDetails: String,
        workingLocations: String,
        expectedCharges: String,
        shortIntro: String,
        availabilityStatus: String
    ) -> Unit,
    onSubmitHiringRequest: (
        customerName: String,
        contactNumber: String,
        eventType: String,
        requiredService: String,
        eventDate: String,
        eventTime: String,
        eventLocation: String,
        workingDuration: String,
        budgetRange: String,
        specialRequirements: String
    ) -> Unit,
    onRespondToHiringProposal: (requestId: String, accept: Boolean) -> Unit = { _, _ -> },
    onCancelHiringRequest: (requestId: String) -> Unit = {},
    onBack: () -> Unit
) {
    val isHindi = language == AppLanguage.HINDI
    BackHandler(onBack = onBack)

    var selectedTab by rememberSaveable { mutableIntStateOf(0) }
    var directoryFilter by rememberSaveable { mutableStateOf("All") }
    var directorySearchQuery by rememberSaveable { mutableStateOf("") }

    // Hiring request fields
    var hireCustomerName by rememberSaveable(defaultName) { mutableStateOf(defaultName) }
    var hireContact by rememberSaveable { mutableStateOf("") }
    var hireEventType by rememberSaveable { mutableStateOf("Wedding") }
    var hireService by rememberSaveable { mutableStateOf("Photography") }
    var hireDate by rememberSaveable { mutableStateOf(com.example.data.model.SlotBookingConstants.defaultNextBookingDate()) }
    var hireTime by rememberSaveable { mutableStateOf("10:00 AM") }
    var hireLocation by rememberSaveable { mutableStateOf("Sirsa, Haryana") }
    var hireDuration by rememberSaveable { mutableStateOf("Full Day") }
    var hireBudget by rememberSaveable { mutableStateOf("₹15,000 - ₹35,000") }
    var hireNotes by rememberSaveable { mutableStateOf("") }

    // Registration fields
    var proName by rememberSaveable(defaultName) { mutableStateOf(defaultName) }
    var proMobile by rememberSaveable { mutableStateOf("") }
    var proEmail by rememberSaveable(defaultEmail) { mutableStateOf(defaultEmail) }
    var proCity by rememberSaveable { mutableStateOf("Sirsa") }
    var proState by rememberSaveable { mutableStateOf("Haryana") }
    var proCategory by rememberSaveable { mutableStateOf("Photographer") }
    var proExpText by rememberSaveable { mutableStateOf("3") }
    var proSkills by rememberSaveable { mutableStateOf("Candid Wedding, Portrait, Cinematic") }
    var proGear by rememberSaveable { mutableStateOf("Sony A7 IV, 85mm f/1.4, Gimbal") }
    var proWorkLocs by rememberSaveable { mutableStateOf("Sirsa, Hisar, Punjab, Rajasthan") }
    var proCharges by rememberSaveable { mutableStateOf("₹12,000 / day") }
    var proIntro by rememberSaveable { mutableStateOf("") }
    var proAvailability by rememberSaveable { mutableStateOf("Available") }

    var formError by remember { mutableStateOf<String?>(null) }

    val filteredDirectory = remember(publicProfessionals, directoryFilter, directorySearchQuery) {
        PartnerNetworkConstants.filterPublicProfessionals(
            professionals = publicProfessionals,
            categoryFilter = directoryFilter,
            searchQuery = directorySearchQuery
        )
    }
    val hasActiveRegistration = remember(myProfessionalProfiles) {
        PartnerNetworkConstants.hasActiveProfessionalRegistration(myProfessionalProfiles)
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
                .testTag("photographer_network_screen"),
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
                            .testTag("pro_net_back_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = if (isHindi) "वापस जाएँ" else "Go Back",
                            tint = GoldPrimary
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (isHindi) "फ़ोटोग्राफ़र और क्रू नेटवर्क" else "Photographer & Crew Network",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.ExtraBold,
                            color = GoldPrimary
                        )
                        Text(
                            text = if (isHindi) {
                                "सत्यापित फ़ोटोग्राफ़र, वीडियोग्राफ़र, ड्रोन व एडिटर डायरेक्टरी व हायरिंग"
                            } else {
                                "Verified Photographers, Videographers, Drone & Editors Directory & Hiring"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary
                        )
                    }
                }
            }

            item {
                TabRow(
                    selectedTabIndex = selectedTab,
                    containerColor = StudioCardSurface,
                    contentColor = GoldPrimary
                ) {
                    Tab(
                        selected = selectedTab == 0,
                        onClick = { selectedTab = 0; formError = null },
                        text = { Text(if (isHindi) "डायरेक्टरी (${publicProfessionals.size})" else "Directory (${publicProfessionals.size})", fontSize = 12.sp) },
                        modifier = Modifier.testTag("pro_tab_directory")
                    )
                    Tab(
                        selected = selectedTab == 1,
                        onClick = { selectedTab = 1; formError = null },
                        text = { Text(if (isHindi) "हायर करें" else "Hire Crew", fontSize = 12.sp) },
                        modifier = Modifier.testTag("pro_tab_hire")
                    )
                    Tab(
                        selected = selectedTab == 2,
                        onClick = { selectedTab = 2; formError = null },
                        text = { Text(if (isHindi) "जुड़ें / रजिस्टर" else "Join Network", fontSize = 12.sp) },
                        modifier = Modifier.testTag("pro_tab_register")
                    )
                }
            }

            when (selectedTab) {
                0 -> {
                    item {
                        OutlinedTextField(
                            value = directorySearchQuery,
                            onValueChange = { directorySearchQuery = it },
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("pro_directory_search_input"),
                            singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            placeholder = {
                                Text(
                                    text = if (isHindi) {
                                        "नाम, शहर, कौशल या उपकरण खोजें..."
                                    } else {
                                        "Search by name, city, skills, or gear..."
                                    },
                                    color = TextSecondary,
                                    fontSize = 13.sp
                                )
                            },
                            leadingIcon = {
                                Icon(
                                    imageVector = Icons.Default.Search,
                                    contentDescription = if (isHindi) "प्रोफ़ाइल खोजें" else "Search professional profiles",
                                    tint = GoldPrimary
                                )
                            },
                            trailingIcon = {
                                AnimatedVisibility(visible = directorySearchQuery.isNotBlank()) {
                                    IconButton(
                                        onClick = { directorySearchQuery = "" },
                                        modifier = Modifier
                                            .minimumInteractiveComponentSize()
                                            .testTag("pro_directory_search_clear")
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.Close,
                                            contentDescription = if (isHindi) "खोज साफ़ करें" else "Clear search",
                                            tint = TextSecondary
                                        )
                                    }
                                }
                            },
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = GoldPrimary,
                                unfocusedBorderColor = StudioOutline,
                                focusedContainerColor = StudioCardSurface,
                                unfocusedContainerColor = StudioCardSurface,
                                cursorColor = GoldPrimary,
                                focusedTextColor = TextPrimary,
                                unfocusedTextColor = TextPrimary
                            )
                        )
                    }

                    item {
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            (listOf("All") + PartnerNetworkConstants.PROFESSIONAL_CATEGORIES).forEach { cat ->
                                FilterChip(
                                    selected = directoryFilter == cat,
                                    onClick = { directoryFilter = cat },
                                    label = { Text(cat, fontSize = 11.5.sp) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = GoldPrimary,
                                        selectedLabelColor = DarkStudioBlack
                                    ),
                                    modifier = Modifier.testTag("pro_filter_${cat.lowercase().replace(" ", "_")}")
                                )
                            }
                        }
                    }

                    if (directorySearchQuery.isNotBlank() || directoryFilter != "All") {
                        item {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("pro_directory_filter_summary"),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = if (isHindi) {
                                        "${publicProfessionals.size} में से ${filteredDirectory.size} प्रोफ़ाइल दिख रही हैं"
                                    } else {
                                        "Showing ${filteredDirectory.size} of ${publicProfessionals.size} profiles"
                                    },
                                    style = MaterialTheme.typography.labelMedium,
                                    color = TextSecondary
                                )
                                TextButton(
                                    onClick = {
                                        directorySearchQuery = ""
                                        directoryFilter = "All"
                                    },
                                    modifier = Modifier
                                        .minimumInteractiveComponentSize()
                                        .testTag("pro_directory_reset_filters")
                                ) {
                                    Text(
                                        text = if (isHindi) "फ़िल्टर हटाएँ" else "Reset",
                                        color = GoldPrimary,
                                        fontWeight = FontWeight.SemiBold,
                                        fontSize = 12.sp
                                    )
                                }
                            }
                        }
                    }

                    if (filteredDirectory.isEmpty()) {
                        val hasActiveSearchOrFilter = directorySearchQuery.isNotBlank() || directoryFilter != "All"
                        item {
                            Card(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .border(1.dp, StudioOutline, RoundedCornerShape(14.dp))
                                    .testTag("pro_empty_directory_card"),
                                colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                                shape = RoundedCornerShape(14.dp)
                            ) {
                                Column(
                                    modifier = Modifier.fillMaxWidth().padding(20.dp),
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Icon(
                                        imageVector = if (hasActiveSearchOrFilter) Icons.Default.Search else Icons.Default.CameraAlt,
                                        contentDescription = null,
                                        tint = GoldPrimary,
                                        modifier = Modifier.size(32.dp)
                                    )
                                    Text(
                                        text = when {
                                            hasActiveSearchOrFilter && publicProfessionals.isNotEmpty() -> if (isHindi) {
                                                "आपकी खोज से मेल खाने वाली कोई प्रोफ़ाइल नहीं मिली। कृपया दूसरा नाम, शहर या कौशल आज़माएँ।"
                                            } else {
                                                "No professional profiles match your search. Try a different name, city, skill, or gear keyword."
                                            }
                                            else -> if (isHindi) {
                                                "इस श्रेणी में अभी कोई सत्यापित फ़ोटोग्राफ़र सूचीबद्ध नहीं है। आप 'हायर करें' टैब से अनुरोध भेज सकते हैं।"
                                            } else {
                                                "No verified professionals listed in this category yet. Submit a hiring request from the Hire Crew tab."
                                            }
                                        },
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TextSecondary
                                    )
                                    if (hasActiveSearchOrFilter) {
                                        OutlinedButton(
                                            onClick = {
                                                directorySearchQuery = ""
                                                directoryFilter = "All"
                                            },
                                            border = BorderStroke(1.dp, GoldPrimary.copy(alpha = 0.6f)),
                                            modifier = Modifier
                                                .minimumInteractiveComponentSize()
                                                .testTag("pro_empty_clear_search_btn")
                                        ) {
                                            Text(
                                                text = if (isHindi) "खोज और फ़िल्टर हटाएँ" else "Clear Search & Filters",
                                                color = GoldPrimary,
                                                fontWeight = FontWeight.SemiBold
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    } else {
                        items(filteredDirectory, key = { it.id.ifBlank { it.fullName } }) { pro ->
                            Card(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .border(1.dp, GoldPrimary.copy(alpha = 0.35f), RoundedCornerShape(16.dp))
                                    .testTag("pro_card_${pro.id}"),
                                colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                                shape = RoundedCornerShape(16.dp)
                            ) {
                                Column(
                                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            modifier = Modifier.weight(1f)
                                        ) {
                                            Text(
                                                text = pro.fullName,
                                                style = MaterialTheme.typography.titleMedium,
                                                fontWeight = FontWeight.ExtraBold,
                                                color = TextPrimary
                                            )
                                            if (pro.verifiedBadge) {
                                                Icon(
                                                    imageVector = Icons.Default.Verified,
                                                    contentDescription = "Verified Professional",
                                                    tint = GoldPrimary,
                                                    modifier = Modifier.size(16.dp)
                                                )
                                            }
                                        }
                                        Box(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(999.dp))
                                                .background(GoldPrimary.copy(alpha = 0.16f))
                                                .padding(horizontal = 10.dp, vertical = 4.dp)
                                        ) {
                                            Text(
                                                text = pro.category,
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = if (StudioTheme.isLight) GoldDark else GoldLight
                                            )
                                        }
                                    }
                                    Text(
                                        text = "${pro.city}, ${pro.state} • ${pro.yearsExperience} yrs • ${pro.availabilityStatus}",
                                        fontSize = 12.sp,
                                        color = TextSecondary
                                    )
                                    if (pro.equipmentDetails.isNotBlank()) {
                                        Text(
                                            text = (if (isHindi) "उपकरण: " else "Gear: ") + pro.equipmentDetails,
                                            fontSize = 12.sp,
                                            color = TextPrimary
                                        )
                                    }
                                    if (pro.shortIntro.isNotBlank()) {
                                        Text(
                                            text = pro.shortIntro,
                                            fontSize = 12.sp,
                                            color = TextSecondary
                                        )
                                    }
                                    Button(
                                        onClick = { selectedTab = 1 },
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = GoldPrimary,
                                            contentColor = DarkStudioBlack
                                        ),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .minimumInteractiveComponentSize()
                                            .testTag("pro_hire_cta_${pro.id}")
                                    ) {
                                        Text(
                                            text = if (isHindi) "स्टूडियो के माध्यम से बुक करें" else "Request Booking via Studio",
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                1 -> {
                    item {
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, StudioOutline, RoundedCornerShape(16.dp))
                                .testTag("pro_hire_form_card"),
                            colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                            shape = RoundedCornerShape(16.dp)
                        ) {
                            Column(
                                modifier = Modifier.fillMaxWidth().padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Text(
                                    text = if (isHindi) "फ़ोटोग्राफ़र / वीडियोग्राफ़र हायर करें" else "Hire a Verified Photographer / Crew",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = TextPrimary
                                )

                                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    PartnerNetworkConstants.HIRING_EVENT_TYPES.forEach { ev ->
                                        FilterChip(
                                            selected = hireEventType == ev,
                                            onClick = { hireEventType = ev },
                                            label = { Text(ev, fontSize = 11.5.sp) },
                                            colors = FilterChipDefaults.filterChipColors(
                                                selectedContainerColor = GoldPrimary,
                                                selectedLabelColor = DarkStudioBlack
                                            )
                                        )
                                    }
                                }

                                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    PartnerNetworkConstants.HIRING_REQUIRED_SERVICES.forEach { svc ->
                                        FilterChip(
                                            selected = hireService == svc,
                                            onClick = { hireService = svc },
                                            label = { Text(svc, fontSize = 11.5.sp) },
                                            colors = FilterChipDefaults.filterChipColors(
                                                selectedContainerColor = GoldPrimary,
                                                selectedLabelColor = DarkStudioBlack
                                            )
                                        )
                                    }
                                }

                                OutlinedTextField(
                                    value = hireCustomerName,
                                    onValueChange = { hireCustomerName = it; formError = null },
                                    label = { Text(if (isHindi) "आपका नाम *" else "Your Name *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("hire_name_input")
                                )
                                OutlinedTextField(
                                    value = hireContact,
                                    onValueChange = { hireContact = it; formError = null },
                                    label = { Text(if (isHindi) "मोबाइल नंबर *" else "Mobile Number *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("hire_contact_input")
                                )
                                OutlinedTextField(
                                    value = hireDate,
                                    onValueChange = { hireDate = it; formError = null },
                                    label = { Text(if (isHindi) "इवेंट तारीख (YYYY-MM-DD) *" else "Event Date (YYYY-MM-DD) *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("hire_date_input")
                                )
                                OutlinedTextField(
                                    value = hireTime,
                                    onValueChange = { hireTime = it; formError = null },
                                    label = { Text(if (isHindi) "शुरू होने का समय *" else "Start Time *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("hire_time_input")
                                )
                                OutlinedTextField(
                                    value = hireDuration,
                                    onValueChange = { hireDuration = it; formError = null },
                                    label = { Text(if (isHindi) "कार्य अवधि (जैसे Full Day / 4 Hours) *" else "Working Duration *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("hire_duration_input")
                                )
                                OutlinedTextField(
                                    value = hireLocation,
                                    onValueChange = { hireLocation = it; formError = null },
                                    label = { Text(if (isHindi) "इवेंट लोकेशन *" else "Event Location *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("hire_location_input")
                                )
                                OutlinedTextField(
                                    value = hireBudget,
                                    onValueChange = { hireBudget = it; formError = null },
                                    label = { Text(if (isHindi) "बजट रेंज *" else "Budget Range *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("hire_budget_input")
                                )
                                OutlinedTextField(
                                    value = hireNotes,
                                    onValueChange = { hireNotes = it },
                                    label = { Text(if (isHindi) "विशेष आवश्यकता (वैकल्पिक)" else "Special Requirements (Optional)") },
                                    modifier = Modifier.fillMaxWidth().testTag("hire_notes_input")
                                )

                                formError?.let { err -> Text(err, color = Color(0xFFEF4444), fontSize = 12.sp) }

                                Button(
                                    onClick = {
                                        val err = PartnerNetworkConstants.validateHiringRequest(
                                            hireCustomerName, hireContact, hireDate, hireTime,
                                            hireLocation, hireDuration, hireBudget, isHindi
                                        )
                                        if (err != null) {
                                            formError = err
                                        } else {
                                            formError = null
                                            onSubmitHiringRequest(
                                                hireCustomerName, hireContact, hireEventType, hireService,
                                                hireDate, hireTime, hireLocation, hireDuration, hireBudget, hireNotes
                                            )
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
                                        .testTag("hire_submit_button")
                                ) {
                                    if (isSubmitting) {
                                        CircularProgressIndicator(modifier = Modifier.size(18.dp), color = DarkStudioBlack, strokeWidth = 2.dp)
                                    } else {
                                        Text(
                                            text = if (isHindi) "हायरिंग अनुरोध भेजें" else "Submit Hiring Request",
                                            fontWeight = FontWeight.ExtraBold
                                        )
                                    }
                                }
                            }
                        }
                    }

                    items(myHiringRequests, key = { it.id.ifBlank { it.eventDate + it.requiredService } }) { req ->
                        val canRespond = req.status == "Assignment Proposed" && req.id.isNotBlank()
                        val canCancel = req.status in setOf("Pending Admin Review", "Assignment Proposed", "Proposal Declined") && req.id.isNotBlank()
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, StudioOutline, RoundedCornerShape(14.dp))
                                .testTag("hire_request_item_${req.id}"),
                            colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Column(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text("${req.eventType} • ${req.requiredService}", fontWeight = FontWeight.Bold, color = TextPrimary)
                                Text("${req.eventDate} • ${req.eventTime} • ${req.eventLocation}", fontSize = 12.sp, color = TextSecondary)
                                Text(
                                    text = (if (isHindi) "स्थिति: " else "Status: ") + req.status +
                                        if (req.assignedProfessionalName.isNotBlank()) " • ${req.assignedProfessionalName}" else "",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = GoldPrimary
                                )
                                if (canRespond) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Button(
                                            onClick = { onRespondToHiringProposal(req.id, true) },
                                            enabled = !isSubmitting,
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = Color(0xFF22C55E),
                                                contentColor = DarkStudioBlack
                                            ),
                                            modifier = Modifier
                                                .weight(1f)
                                                .minimumInteractiveComponentSize()
                                                .testTag("hire_accept_${req.id}")
                                        ) {
                                            Text(if (isHindi) "स्वीकार करें" else "Accept", fontWeight = FontWeight.Bold)
                                        }
                                        OutlinedButton(
                                            onClick = { onRespondToHiringProposal(req.id, false) },
                                            enabled = !isSubmitting,
                                            border = BorderStroke(1.dp, Color(0xFFEF4444)),
                                            modifier = Modifier
                                                .weight(1f)
                                                .minimumInteractiveComponentSize()
                                                .testTag("hire_decline_${req.id}")
                                        ) {
                                            Text(if (isHindi) "अस्वीकार" else "Decline", color = Color(0xFFEF4444))
                                        }
                                    }
                                }
                                if (canCancel) {
                                    OutlinedButton(
                                        onClick = { onCancelHiringRequest(req.id) },
                                        enabled = !isSubmitting,
                                        border = BorderStroke(1.dp, Color(0xFFEF4444)),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .minimumInteractiveComponentSize()
                                            .testTag("hire_cancel_${req.id}")
                                    ) {
                                        Text(if (isHindi) "हायरिंग अनुरोध रद्द करें" else "Cancel Hiring Request", color = Color(0xFFEF4444))
                                    }
                                }
                            }
                        }
                    }
                }

                else -> {
                    item {
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, StudioOutline, RoundedCornerShape(16.dp))
                                .testTag("pro_register_form_card"),
                            colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                            shape = RoundedCornerShape(16.dp)
                        ) {
                            Column(
                                modifier = Modifier.fillMaxWidth().padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Text(
                                    text = if (isHindi) "फ़ोटोग्राफ़र / क्रू के रूप में जुड़ें" else "Join Photographer & Crew Network",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = TextPrimary
                                )

                                if (hasActiveRegistration) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(GoldPrimary.copy(alpha = 0.14f))
                                            .border(1.dp, GoldPrimary.copy(alpha = 0.5f), RoundedCornerShape(12.dp))
                                            .padding(12.dp)
                                            .testTag("pro_duplicate_guard_banner")
                                    ) {
                                        Text(
                                            text = if (isHindi) {
                                                "आपका सक्रिय फ़ोटोग्राफ़र पंजीकरण पहले से मौजूद है। डुप्लिकेट पंजीकरण सुरक्षित रूप से रोका गया है।"
                                            } else {
                                                "You already have an active professional registration. Duplicate submissions are blocked."
                                            },
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = if (StudioTheme.isLight) GoldDark else GoldLight
                                        )
                                    }
                                }

                                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    PartnerNetworkConstants.PROFESSIONAL_CATEGORIES.forEach { cat ->
                                        FilterChip(
                                            selected = proCategory == cat,
                                            onClick = { proCategory = cat },
                                            label = { Text(cat, fontSize = 11.5.sp) },
                                            colors = FilterChipDefaults.filterChipColors(
                                                selectedContainerColor = GoldPrimary,
                                                selectedLabelColor = DarkStudioBlack
                                            )
                                        )
                                    }
                                }

                                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    PartnerNetworkConstants.AVAILABILITY_STATUSES.forEach { avail ->
                                        FilterChip(
                                            selected = proAvailability == avail,
                                            onClick = { proAvailability = avail },
                                            label = { Text(avail, fontSize = 11.5.sp) },
                                            colors = FilterChipDefaults.filterChipColors(
                                                selectedContainerColor = GoldPrimary,
                                                selectedLabelColor = DarkStudioBlack
                                            )
                                        )
                                    }
                                }

                                OutlinedTextField(
                                    value = proName,
                                    onValueChange = { proName = it; formError = null },
                                    label = { Text(if (isHindi) "पूरा नाम *" else "Full Name *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("pro_reg_name_input")
                                )
                                OutlinedTextField(
                                    value = proMobile,
                                    onValueChange = { proMobile = it; formError = null },
                                    label = { Text(if (isHindi) "मोबाइल नंबर *" else "Mobile Number *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("pro_reg_mobile_input")
                                )
                                OutlinedTextField(
                                    value = proEmail,
                                    onValueChange = { proEmail = it; formError = null },
                                    label = { Text(if (isHindi) "ईमेल पता *" else "Email Address *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("pro_reg_email_input")
                                )
                                OutlinedTextField(
                                    value = proCity,
                                    onValueChange = { proCity = it; formError = null },
                                    label = { Text(if (isHindi) "शहर *" else "City *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("pro_reg_city_input")
                                )
                                OutlinedTextField(
                                    value = proState,
                                    onValueChange = { proState = it; formError = null },
                                    label = { Text(if (isHindi) "राज्य *" else "State *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("pro_reg_state_input")
                                )
                                OutlinedTextField(
                                    value = proExpText,
                                    onValueChange = { proExpText = it.filter(Char::isDigit).take(2); formError = null },
                                    label = { Text(if (isHindi) "अनुभव (वर्ष, 0–60) *" else "Years of Experience (0–60) *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("pro_reg_exp_input")
                                )
                                OutlinedTextField(
                                    value = proSkills,
                                    onValueChange = { proSkills = it; formError = null },
                                    label = { Text(if (isHindi) "मुख्य स्किल्स *" else "Core Skills *") },
                                    modifier = Modifier.fillMaxWidth().testTag("pro_reg_skills_input")
                                )
                                OutlinedTextField(
                                    value = proGear,
                                    onValueChange = { proGear = it; formError = null },
                                    label = { Text(if (isHindi) "कैमरा / गियर विवरण *" else "Camera / Gear Equipment *") },
                                    modifier = Modifier.fillMaxWidth().testTag("pro_reg_gear_input")
                                )
                                OutlinedTextField(
                                    value = proWorkLocs,
                                    onValueChange = { proWorkLocs = it; formError = null },
                                    label = { Text(if (isHindi) "कार्य क्षेत्र (लोकेशन) *" else "Working Locations *") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("pro_reg_work_locs_input")
                                )
                                OutlinedTextField(
                                    value = proCharges,
                                    onValueChange = { proCharges = it; formError = null },
                                    label = { Text(if (isHindi) "अनुमानित शुल्क (वैकल्पिक)" else "Expected Charges (Optional)") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().testTag("pro_reg_charges_input")
                                )
                                OutlinedTextField(
                                    value = proIntro,
                                    onValueChange = { proIntro = it; formError = null },
                                    label = { Text(if (isHindi) "संक्षिप्त परिचय (कम से कम 10 अक्षर) *" else "Short Bio / Intro (min 10 chars) *") },
                                    modifier = Modifier.fillMaxWidth().testTag("pro_reg_intro_input")
                                )

                                formError?.let { err -> Text(err, color = Color(0xFFEF4444), fontSize = 12.sp) }

                                Button(
                                    onClick = {
                                        if (hasActiveRegistration) {
                                            formError = if (isHindi) {
                                                "आपका सक्रिय फ़ोटोग्राफ़र पंजीकरण पहले से मौजूद है।"
                                            } else {
                                                "You already have an active professional registration."
                                            }
                                            return@Button
                                        }
                                        val exp = proExpText.toIntOrNull() ?: 0
                                        val err = PartnerNetworkConstants.validateProfessionalRegistration(
                                            proName, proMobile, proEmail, proCity, proState,
                                            exp, proSkills, proGear, proWorkLocs, proIntro, isHindi
                                        )
                                        if (err != null) {
                                            formError = err
                                        } else {
                                            formError = null
                                            onRegisterProfessional(
                                                proName, proMobile, proEmail, proCity, proState,
                                                proCategory, exp, proSkills, proGear, proWorkLocs,
                                                proCharges, proIntro, proAvailability
                                            )
                                        }
                                    },
                                    enabled = !isSubmitting && !hasActiveRegistration,
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = GoldPrimary,
                                        contentColor = DarkStudioBlack
                                    ),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .minimumInteractiveComponentSize()
                                        .testTag("pro_reg_submit_button")
                                ) {
                                    Text(
                                        text = if (hasActiveRegistration) {
                                            if (isHindi) "पंजीकरण पहले से सक्रिय है" else "Registration Already Active"
                                        } else if (isHindi) {
                                            "फ़ोटोग्राफ़र पंजीकरण सबमिट करें"
                                        } else {
                                            "Submit Photographer Registration"
                                        },
                                        fontWeight = FontWeight.ExtraBold
                                    )
                                }
                            }
                        }
                    }

                    items(myProfessionalProfiles, key = { it.id.ifBlank { it.fullName } }) { profile ->
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, StudioOutline, RoundedCornerShape(14.dp)),
                            colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Column(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text("${profile.fullName} (${profile.category})", fontWeight = FontWeight.Bold, color = TextPrimary)
                                Text("${profile.city}, ${profile.state} • Status: ${profile.status}", fontSize = 12.sp, color = GoldPrimary)
                            }
                        }
                    }
                }
            }
        }
    }
}
