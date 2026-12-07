package com.example.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.model.AppLanguage
import com.example.data.model.CompanyBookingRequestRecord
import com.example.data.model.CompanyProfileRecord
import com.example.data.model.ProfessionalHiringRequestRecord
import com.example.data.model.ProfessionalProfileRecord
import com.example.data.model.PublicProfessionalRecord
import com.example.data.repository.StudioPartnerNetworkRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class PartnerNetworkViewModel(
    private val repository: StudioPartnerNetworkRepository,
    private val currentUserId: String
) : ViewModel() {

    val myCompanyProfile: StateFlow<CompanyProfileRecord?> = repository
        .observeMyCompanyProfile(currentUserId)
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), null)

    val myCompanyBookings: StateFlow<List<CompanyBookingRequestRecord>> = repository
        .observeMyCompanyBookings(currentUserId)
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), emptyList())

    val publicProfessionals: StateFlow<List<PublicProfessionalRecord>> = repository
        .observePublicProfessionals(currentUserId)
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), emptyList())

    val myProfessionalProfiles: StateFlow<List<ProfessionalProfileRecord>> = repository
        .observeMyProfessionalProfiles(currentUserId)
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), emptyList())

    val myHiringRequests: StateFlow<List<ProfessionalHiringRequestRecord>> = repository
        .observeMyHiringRequests(currentUserId)
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), emptyList())

    private val _isSubmitting = MutableStateFlow(false)
    val isSubmitting: StateFlow<Boolean> = _isSubmitting.asStateFlow()

    private val _feedbackMessage = MutableStateFlow<String?>(null)
    val feedbackMessage: StateFlow<String?> = _feedbackMessage.asStateFlow()

    fun saveCompanyProfile(
        companyName: String,
        organizationType: String,
        contactPerson: String,
        mobileNumber: String,
        email: String,
        address: String,
        language: AppLanguage
    ) {
        val isHindi = language == AppLanguage.HINDI
        if (_isSubmitting.value) return
        viewModelScope.launch {
            _isSubmitting.value = true
            val result = repository.saveCompanyProfile(
                companyName = companyName,
                organizationType = organizationType,
                contactPerson = contactPerson,
                mobileNumber = mobileNumber,
                email = email,
                address = address
            )
            _isSubmitting.value = false
            _feedbackMessage.value = result.fold(
                onSuccess = {
                    if (isHindi) "प्रोडक्शन हाउस प्रोफ़ाइल सफलतापूर्वक सेव हो गई।" else "Production House profile saved successfully."
                },
                onFailure = {
                    it.localizedMessage ?: if (isHindi) "प्रोफ़ाइल सेव नहीं हो सकी।" else "Unable to save company profile."
                }
            )
        }
    }

    fun submitCompanyBooking(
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
        detailedRequirements: String,
        language: AppLanguage
    ) {
        val isHindi = language == AppLanguage.HINDI
        if (_isSubmitting.value) return
        viewModelScope.launch {
            _isSubmitting.value = true
            val result = repository.submitCompanyBooking(
                companyName = companyName,
                organizationType = organizationType,
                contactPerson = contactPerson,
                mobileNumber = mobileNumber,
                email = email,
                address = address,
                modelRequirement = modelRequirement,
                modelsCount = modelsCount,
                eventType = eventType,
                eventDate = eventDate,
                eventLocation = eventLocation,
                budget = budget,
                detailedRequirements = detailedRequirements
            )
            _isSubmitting.value = false
            _feedbackMessage.value = result.fold(
                onSuccess = {
                    if (isHindi) "प्रोडक्शन बुकिंग अनुरोध Admin समीक्षा के लिए सबमिट हो गया।" else "Production booking request submitted for Admin review."
                },
                onFailure = {
                    it.localizedMessage ?: if (isHindi) "अनुरोध सबमिट नहीं हो सका।" else "Unable to submit production booking."
                }
            )
        }
    }

    fun cancelCompanyBooking(requestId: String, language: AppLanguage) {
        val isHindi = language == AppLanguage.HINDI
        if (_isSubmitting.value) return
        viewModelScope.launch {
            _isSubmitting.value = true
            val result = repository.cancelCompanyBooking(requestId)
            _isSubmitting.value = false
            _feedbackMessage.value = result.fold(
                onSuccess = {
                    if (isHindi) "प्रोडक्शन अनुरोध रद्द कर दिया गया।" else "Production booking request cancelled."
                },
                onFailure = {
                    it.localizedMessage ?: if (isHindi) "अनुरोध रद्द नहीं हो सका।" else "Unable to cancel request."
                }
            )
        }
    }

    fun registerProfessionalProfile(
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
        availabilityStatus: String,
        language: AppLanguage
    ) {
        val isHindi = language == AppLanguage.HINDI
        if (_isSubmitting.value) return
        viewModelScope.launch {
            _isSubmitting.value = true
            val result = repository.registerProfessionalProfile(
                fullName = fullName,
                mobileNumber = mobileNumber,
                email = email,
                city = city,
                state = state,
                category = category,
                yearsExperience = yearsExperience,
                skills = skills,
                equipmentDetails = equipmentDetails,
                workingLocations = workingLocations,
                expectedCharges = expectedCharges,
                shortIntro = shortIntro,
                availabilityStatus = availabilityStatus
            )
            _isSubmitting.value = false
            _feedbackMessage.value = result.fold(
                onSuccess = {
                    if (isHindi) "फ़ोटोग्राफ़र पंजीकरण सबमिट हो गया (Admin सत्यापन लंबित)।" else "Photographer registration submitted (pending Admin approval)."
                },
                onFailure = { err ->
                    if (err.message == "DUPLICATE_PROFESSIONAL_REGISTRATION") {
                        if (isHindi) {
                            "आपका सक्रिय फ़ोटोग्राफ़र प्रोफ़ाइल पहले से पंजीकृत है। डुप्लिकेट पंजीकरण की अनुमति नहीं है।"
                        } else {
                            "You already have an active professional registration. Duplicate submissions are blocked."
                        }
                    } else {
                        err.localizedMessage ?: if (isHindi) "पंजीकरण सबमिट नहीं हो सका।" else "Unable to submit registration."
                    }
                }
            )
        }
    }

    fun submitHiringRequest(
        customerName: String,
        contactNumber: String,
        eventType: String,
        requiredService: String,
        eventDate: String,
        eventTime: String,
        eventLocation: String,
        workingDuration: String,
        budgetRange: String,
        specialRequirements: String,
        language: AppLanguage
    ) {
        val isHindi = language == AppLanguage.HINDI
        if (_isSubmitting.value) return
        viewModelScope.launch {
            _isSubmitting.value = true
            val result = repository.submitHiringRequest(
                customerName = customerName,
                contactNumber = contactNumber,
                eventType = eventType,
                requiredService = requiredService,
                eventDate = eventDate,
                eventTime = eventTime,
                eventLocation = eventLocation,
                workingDuration = workingDuration,
                budgetRange = budgetRange,
                specialRequirements = specialRequirements
            )
            _isSubmitting.value = false
            _feedbackMessage.value = result.fold(
                onSuccess = {
                    if (isHindi) "फ़ोटोग्राफ़र हायरिंग अनुरोध Admin समीक्षा के लिए भेज दिया गया।" else "Photographer hiring request sent for Admin review."
                },
                onFailure = {
                    it.localizedMessage ?: if (isHindi) "हायरिंग अनुरोध विफल रहा।" else "Unable to submit hiring request."
                }
            )
        }
    }

    fun respondToHiringProposal(requestId: String, accept: Boolean, language: AppLanguage) {
        val isHindi = language == AppLanguage.HINDI
        if (_isSubmitting.value) return
        viewModelScope.launch {
            _isSubmitting.value = true
            val result = repository.respondToHiringProposal(requestId = requestId, accept = accept)
            _isSubmitting.value = false
            _feedbackMessage.value = result.fold(
                onSuccess = {
                    if (accept) {
                        if (isHindi) "प्रस्तावित फ़ोटोग्राफ़र को स्वीकार कर लिया गया (Admin अंतिम पुष्टि करेंगे)।" else "Proposed photographer accepted (awaiting Admin final confirmation)."
                    } else {
                        if (isHindi) "प्रस्ताव अस्वीकार किया गया — Admin नया विकल्प प्रस्तावित करेंगे।" else "Proposal declined — Admin will suggest another professional."
                    }
                },
                onFailure = {
                    it.localizedMessage ?: if (isHindi) "प्रतिक्रिया सेव नहीं हो सकी।" else "Unable to respond to proposal."
                }
            )
        }
    }

    fun cancelHiringRequest(requestId: String, language: AppLanguage) {
        val isHindi = language == AppLanguage.HINDI
        if (_isSubmitting.value) return
        viewModelScope.launch {
            _isSubmitting.value = true
            val result = repository.cancelHiringRequest(requestId)
            _isSubmitting.value = false
            _feedbackMessage.value = result.fold(
                onSuccess = {
                    if (isHindi) "हायरिंग अनुरोध रद्द कर दिया गया।" else "Hiring request cancelled."
                },
                onFailure = {
                    it.localizedMessage ?: if (isHindi) "अनुरोध रद्द नहीं हो सका।" else "Unable to cancel hiring request."
                }
            )
        }
    }

    fun clearFeedback() {
        _feedbackMessage.value = null
    }
}
