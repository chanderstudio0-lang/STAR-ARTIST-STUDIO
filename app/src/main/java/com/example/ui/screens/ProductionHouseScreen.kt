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
import androidx.compose.material.icons.filled.Business
import androidx.compose.material.icons.filled.MovieCreation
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
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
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
import com.example.data.model.CompanyBookingRequestRecord
import com.example.data.model.CompanyProfileRecord
import com.example.data.model.PartnerNetworkConstants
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
fun ProductionHouseScreen(
    language: AppLanguage,
    myCompanyProfile: CompanyProfileRecord?,
    myCompanyBookings: List<CompanyBookingRequestRecord>,
    defaultEmail: String = "",
    defaultContactName: String = "",
    isSubmitting: Boolean = false,
    onSaveCompanyProfile: (
        companyName: String,
        organizationType: String,
        contactPerson: String,
        mobileNumber: String,
        email: String,
        address: String
    ) -> Unit,
    onSubmitCompanyBooking: (
        companyName: String,
        organizationType: String,
        contactPerson: String,
        mobileNumber: String,
        email: String,
        address: String,
        modelRequirement: String,
        modelsCount: Int,
        eventType: String,
        eventDate: String,
        eventLocation: String,
        budget: String,
        detailedRequirements: String
    ) -> Unit,
    onCancelCompanyBooking: (String) -> Unit,
    onBack: () -> Unit
) {
    val isHindi = language == AppLanguage.HINDI
    BackHandler(onBack = onBack)

    var selectedTab by rememberSaveable { mutableIntStateOf(0) }

    var companyName by rememberSaveable(myCompanyProfile?.companyName) {
        mutableStateOf(myCompanyProfile?.companyName.orEmpty())
    }
    var orgType by rememberSaveable(myCompanyProfile?.organizationType) {
        mutableStateOf(myCompanyProfile?.organizationType?.ifBlank { "Production House" } ?: "Production House")
    }
    var contactPerson by rememberSaveable(myCompanyProfile?.contactPerson, defaultContactName) {
        mutableStateOf(myCompanyProfile?.contactPerson?.ifBlank { defaultContactName } ?: defaultContactName)
    }
    var mobileNumber by rememberSaveable(myCompanyProfile?.mobileNumber) {
        mutableStateOf(myCompanyProfile?.mobileNumber.orEmpty())
    }
    var email by rememberSaveable(myCompanyProfile?.email, defaultEmail) {
        mutableStateOf(myCompanyProfile?.email?.ifBlank { defaultEmail } ?: defaultEmail)
    }
    var address by rememberSaveable(myCompanyProfile?.address) {
        mutableStateOf(myCompanyProfile?.address.orEmpty())
    }

    var modelRequirement by rememberSaveable { mutableStateOf("Multiple Models") }
    var modelsCountText by rememberSaveable { mutableStateOf("3") }
    var eventType by rememberSaveable { mutableStateOf("Music Video") }
    var eventDate by rememberSaveable { mutableStateOf(com.example.data.model.SlotBookingConstants.defaultNextBookingDate()) }
    var eventLocation by rememberSaveable { mutableStateOf("Sirsa / Chandigarh") }
    var budget by rememberSaveable { mutableStateOf("₹50,000 - ₹1,00,000") }
    var detailedRequirements by rememberSaveable { mutableStateOf("") }
    var formError by remember { mutableStateOf<String?>(null) }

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
                .testTag("production_house_screen"),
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
                            .testTag("production_back_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = if (isHindi) "वापस जाएँ" else "Go Back",
                            tint = GoldPrimary
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (isHindi) "प्रोडक्शन हाउस और ब्रांड पोर्टल" else "Production House & Brand Portal",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.ExtraBold,
                            color = GoldPrimary
                        )
                        Text(
                            text = if (isHindi) {
                                "कंपनी पंजीकरण, म्यूज़िक वीडियो व विज्ञापन के लिए मॉडल्स बुक करें"
                            } else {
                                "Register Production House & book verified models for Music Videos, Ads & Events"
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
                        text = { Text(if (isHindi) "पंजीकरण / प्रोफ़ाइल" else "Register Profile") },
                        modifier = Modifier.testTag("prod_tab_profile")
                    )
                    Tab(
                        selected = selectedTab == 1,
                        onClick = { selectedTab = 1; formError = null },
                        text = { Text(if (isHindi) "प्रोडक्शन बुकिंग (${myCompanyBookings.size})" else "Book Talent (${myCompanyBookings.size})") },
                        modifier = Modifier.testTag("prod_tab_bookings")
                    )
                }
            }

            if (selectedTab == 0) {
                item {
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, StudioOutline, RoundedCornerShape(16.dp))
                            .testTag("prod_profile_card"),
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
                                Icon(Icons.Default.Business, contentDescription = null, tint = GoldPrimary)
                                Text(
                                    text = if (isHindi) "कंपनी / प्रोडक्शन हाउस विवरण" else "Company / Production House Details",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = TextPrimary
                                )
                            }

                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                PartnerNetworkConstants.ORGANIZATION_TYPES.forEach { type ->
                                    FilterChip(
                                        selected = orgType == type,
                                        onClick = { orgType = type },
                                        label = { Text(type, fontSize = 11.5.sp) },
                                        colors = FilterChipDefaults.filterChipColors(
                                            selectedContainerColor = GoldPrimary,
                                            selectedLabelColor = DarkStudioBlack
                                        )
                                    )
                                }
                            }

                            OutlinedTextField(
                                value = companyName,
                                onValueChange = { companyName = it; formError = null },
                                label = { Text(if (isHindi) "प्रोडक्शन हाउस / कंपनी का नाम *" else "Production House / Company Name *") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().testTag("prod_company_name_input")
                            )
                            OutlinedTextField(
                                value = contactPerson,
                                onValueChange = { contactPerson = it; formError = null },
                                label = { Text(if (isHindi) "संपर्क व्यक्ति *" else "Contact Person *") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().testTag("prod_contact_person_input")
                            )
                            OutlinedTextField(
                                value = mobileNumber,
                                onValueChange = { mobileNumber = it; formError = null },
                                label = { Text(if (isHindi) "मोबाइल नंबर *" else "Mobile Number *") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().testTag("prod_mobile_input")
                            )
                            OutlinedTextField(
                                value = email,
                                onValueChange = { email = it; formError = null },
                                label = { Text(if (isHindi) "ईमेल पता *" else "Email Address *") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().testTag("prod_email_input")
                            )
                            OutlinedTextField(
                                value = address,
                                onValueChange = { address = it; formError = null },
                                label = { Text(if (isHindi) "ऑफ़िस / स्टूडियो पता *" else "Office / Studio Address *") },
                                modifier = Modifier.fillMaxWidth().testTag("prod_address_input")
                            )

                            formError?.let { err ->
                                Text(err, color = Color(0xFFEF4444), fontSize = 12.sp)
                            }

                            Button(
                                onClick = {
                                    val err = PartnerNetworkConstants.validateCompanyProfile(
                                        companyName, contactPerson, mobileNumber, email, address, isHindi
                                    )
                                    if (err != null) {
                                        formError = err
                                    } else {
                                        formError = null
                                        onSaveCompanyProfile(companyName, orgType, contactPerson, mobileNumber, email, address)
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
                                    .testTag("prod_save_profile_button")
                            ) {
                                if (isSubmitting) {
                                    CircularProgressIndicator(modifier = Modifier.size(18.dp), color = DarkStudioBlack, strokeWidth = 2.dp)
                                } else {
                                    Text(
                                        text = if (isHindi) "प्रोडक्शन हाउस प्रोफ़ाइल सेव करें" else "Save Production House Profile",
                                        fontWeight = FontWeight.ExtraBold
                                    )
                                }
                            }
                        }
                    }
                }
            } else {
                item {
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, StudioOutline, RoundedCornerShape(16.dp))
                            .testTag("prod_booking_form_card"),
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
                                Icon(Icons.Default.MovieCreation, contentDescription = null, tint = GoldPrimary)
                                Text(
                                    text = if (isHindi) "नया प्रोडक्शन / मॉडल बुकिंग अनुरोध" else "New Production / Model Booking Request",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = TextPrimary
                                )
                            }

                            if (companyName.isBlank() || contactPerson.isBlank() || mobileNumber.isBlank()) {
                                OutlinedButton(
                                    onClick = { selectedTab = 0 },
                                    border = BorderStroke(1.dp, GoldPrimary.copy(alpha = 0.7f)),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .minimumInteractiveComponentSize()
                                        .testTag("prod_complete_profile_banner")
                                ) {
                                    Text(
                                        text = if (isHindi) {
                                            "पहले कंपनी प्रोफ़ाइल भरें (टैब 1 पर जाएँ)"
                                        } else {
                                            "Complete Company Profile First (Go to Register Tab)"
                                        },
                                        color = GoldPrimary,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }

                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                PartnerNetworkConstants.COMPANY_EVENT_TYPES.forEach { ev ->
                                    FilterChip(
                                        selected = eventType == ev,
                                        onClick = { eventType = ev },
                                        label = { Text(ev, fontSize = 11.5.sp) },
                                        colors = FilterChipDefaults.filterChipColors(
                                            selectedContainerColor = GoldPrimary,
                                            selectedLabelColor = DarkStudioBlack
                                        )
                                    )
                                }
                            }

                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                PartnerNetworkConstants.MODEL_REQUIREMENTS.forEach { req ->
                                    FilterChip(
                                        selected = modelRequirement == req,
                                        onClick = { modelRequirement = req },
                                        label = { Text(req, fontSize = 11.5.sp) },
                                        colors = FilterChipDefaults.filterChipColors(
                                            selectedContainerColor = GoldPrimary,
                                            selectedLabelColor = DarkStudioBlack
                                        )
                                    )
                                }
                            }

                            OutlinedTextField(
                                value = modelsCountText,
                                onValueChange = { modelsCountText = it.filter(Char::isDigit).take(3); formError = null },
                                label = { Text(if (isHindi) "मॉडल्स की संख्या (1–200) *" else "Models Count (1–200) *") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().testTag("prod_models_count_input")
                            )
                            OutlinedTextField(
                                value = eventDate,
                                onValueChange = { eventDate = it; formError = null },
                                label = { Text(if (isHindi) "शूट तारीख (YYYY-MM-DD) *" else "Shoot Date (YYYY-MM-DD) *") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().testTag("prod_event_date_input")
                            )
                            OutlinedTextField(
                                value = eventLocation,
                                onValueChange = { eventLocation = it; formError = null },
                                label = { Text(if (isHindi) "शूट लोकेशन *" else "Shoot Location *") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().testTag("prod_event_location_input")
                            )
                            OutlinedTextField(
                                value = budget,
                                onValueChange = { budget = it; formError = null },
                                label = { Text(if (isHindi) "अनुमानित बजट *" else "Estimated Budget *") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().testTag("prod_budget_input")
                            )
                            OutlinedTextField(
                                value = detailedRequirements,
                                onValueChange = { detailedRequirements = it; formError = null },
                                label = { Text(if (isHindi) "विस्तृत आवश्यकता (कम से कम 10 अक्षर) *" else "Detailed Requirements (min 10 chars) *") },
                                modifier = Modifier.fillMaxWidth().testTag("prod_requirements_input")
                            )

                            formError?.let { err ->
                                Text(err, color = Color(0xFFEF4444), fontSize = 12.sp)
                            }

                            Button(
                                onClick = {
                                    val count = modelsCountText.toIntOrNull() ?: 0
                                    val err = PartnerNetworkConstants.validateCompanyBooking(
                                        companyName = companyName,
                                        contactPerson = contactPerson,
                                        mobileNumber = mobileNumber,
                                        email = email,
                                        address = address,
                                        modelsCount = count,
                                        eventDate = eventDate,
                                        eventLocation = eventLocation,
                                        budget = budget,
                                        detailedRequirements = detailedRequirements,
                                        isHindi = isHindi
                                    )
                                    if (err != null) {
                                        formError = err
                                    } else {
                                        formError = null
                                        onSubmitCompanyBooking(
                                            companyName, orgType, contactPerson, mobileNumber, email, address,
                                            modelRequirement, count, eventType, eventDate, eventLocation, budget, detailedRequirements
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
                                    .testTag("prod_submit_booking_button")
                            ) {
                                Text(
                                    text = if (isHindi) "प्रोडक्शन बुकिंग अनुरोध सबमिट करें" else "Submit Production Booking Request",
                                    fontWeight = FontWeight.ExtraBold
                                )
                            }
                        }
                    }
                }

                items(myCompanyBookings, key = { it.id.ifBlank { it.eventDate + it.eventType } }) { req ->
                    val statusColor = when (req.status) {
                        "Approved", "Completed" -> Color(0xFF22C55E)
                        "Cancelled", "Rejected" -> Color(0xFFEF4444)
                        else -> if (StudioTheme.isLight) GoldDark else GoldLight
                    }
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, StudioOutline, RoundedCornerShape(14.dp))
                            .testTag("prod_booking_item_${req.id}"),
                        colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
                        shape = RoundedCornerShape(14.dp)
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
                                Text(
                                    text = "${req.companyName} • ${req.eventType}",
                                    fontWeight = FontWeight.Bold,
                                    color = TextPrimary,
                                    modifier = Modifier.weight(1f)
                                )
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(999.dp))
                                        .background(statusColor.copy(alpha = 0.16f))
                                        .padding(horizontal = 10.dp, vertical = 4.dp)
                                ) {
                                    Text(req.status, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = statusColor)
                                }
                            }
                            Text(
                                text = "${req.modelsCount} ${req.modelRequirement} • ${req.eventDate} • ${req.eventLocation}",
                                fontSize = 12.sp,
                                color = TextSecondary
                            )
                            if (req.status.equals("Pending", ignoreCase = true) && req.id.isNotBlank()) {
                                OutlinedButton(
                                    onClick = { onCancelCompanyBooking(req.id) },
                                    border = BorderStroke(1.dp, Color(0xFFEF4444)),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .minimumInteractiveComponentSize()
                                        .testTag("prod_cancel_booking_${req.id}")
                                ) {
                                    Text(if (isHindi) "अनुरोध रद्द करें" else "Cancel Request", color = Color(0xFFEF4444))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
