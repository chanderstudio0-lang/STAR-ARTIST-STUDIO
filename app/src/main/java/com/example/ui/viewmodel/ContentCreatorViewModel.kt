package com.example.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.model.AppLanguage
import com.example.data.model.CompanyBookingRequestRecord
import com.example.data.model.ContentCreatorConstants
import com.example.data.model.ContentCreatorProfile
import com.example.data.model.PartnerNetworkConstants
import com.example.data.model.PublicModelCard
import com.example.data.model.SparkEmailRelayConfig
import com.example.data.model.SparkEmailRelayResult
import com.example.data.repository.ContentCreatorRepository
import com.example.data.repository.SparkEmailRelayService
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

@OptIn(ExperimentalCoroutinesApi::class)
class ContentCreatorViewModel(
    private val repository: ContentCreatorRepository,
    private val emailRelay: SparkEmailRelayService,
    private val currentUserId: String
) : ViewModel() {

    private val _isAdminMode = MutableStateFlow(false)

    val myCreatorProfile: StateFlow<ContentCreatorProfile?> = repository
        .observeMyCreatorProfile(currentUserId)
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), null)

    val publicModels: StateFlow<List<PublicModelCard>> = repository
        .observePublicApprovedModels()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), emptyList())

    val myCreatorBookings: StateFlow<List<CompanyBookingRequestRecord>> = repository
        .observeMyCreatorBookings(currentUserId)
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), emptyList())

    val allCreatorsForAdmin: StateFlow<List<ContentCreatorProfile>> = _isAdminMode
        .flatMapLatest { isAdmin ->
            if (isAdmin) repository.observeAllCreatorsForAdmin() else flowOf(emptyList())
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), emptyList())

    val allCreatorCompanyBookingsForAdmin: StateFlow<List<CompanyBookingRequestRecord>> = _isAdminMode
        .flatMapLatest { isAdmin ->
            if (isAdmin) repository.observeAllCompanyBookingsForAdmin() else flowOf(emptyList())
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000L), emptyList())

    private val _isSubmitting = MutableStateFlow(false)
    val isSubmitting: StateFlow<Boolean> = _isSubmitting.asStateFlow()

    private val _feedbackMessage = MutableStateFlow<String?>(null)
    val feedbackMessage: StateFlow<String?> = _feedbackMessage.asStateFlow()

    private val _sparkRelayConfig = MutableStateFlow(SparkEmailRelayConfig())
    val sparkRelayConfig: StateFlow<SparkEmailRelayConfig> = _sparkRelayConfig.asStateFlow()

    private val _isSavingRelay = MutableStateFlow(false)
    val isSavingRelay: StateFlow<Boolean> = _isSavingRelay.asStateFlow()

    private val _isTestingRelay = MutableStateFlow(false)
    val isTestingRelay: StateFlow<Boolean> = _isTestingRelay.asStateFlow()

    private val _lastRelayTestResult = MutableStateFlow<SparkEmailRelayResult?>(null)
    val lastRelayTestResult: StateFlow<SparkEmailRelayResult?> = _lastRelayTestResult.asStateFlow()

    fun setAdminMode(isAdmin: Boolean) {
        if (_isAdminMode.value != isAdmin) {
            _isAdminMode.value = isAdmin
            if (isAdmin) {
                refreshRelayConfig()
            }
        }
    }

    fun clearFeedback() {
        _feedbackMessage.value = null
    }

    fun refreshRelayConfig() {
        viewModelScope.launch {
            _sparkRelayConfig.value = emailRelay.fetchRelayConfig(forceRefresh = true)
        }
    }

    fun saveCreatorProfile(
        fullName: String,
        creatorName: String,
        city: String,
        state: String,
        email: String,
        mobileNumber: String,
        contentCategory: String,
        experience: String,
        portfolioLinksRaw: String,
        profilePhotoUrl: String,
        language: AppLanguage
    ) {
        val isHindi = language == AppLanguage.HINDI
        val links = ContentCreatorConstants.parsePortfolioLinks(portfolioLinksRaw)
        val validationError = ContentCreatorConstants.validateCreatorProfile(
            fullName = fullName,
            creatorName = creatorName,
            city = city,
            state = state,
            email = email,
            mobileNumber = mobileNumber,
            contentCategory = contentCategory,
            experience = experience,
            portfolioLinks = links,
            isHindi = isHindi
        )
        if (validationError != null) {
            _feedbackMessage.value = validationError
            return
        }

        viewModelScope.launch {
            _isSubmitting.value = true
            val result = repository.saveCreatorProfile(
                fullName = fullName,
                creatorName = creatorName,
                city = city,
                state = state,
                email = email,
                mobileNumber = mobileNumber,
                contentCategory = contentCategory,
                experience = experience,
                portfolioLinks = links,
                profilePhotoUrl = profilePhotoUrl
            )
            _isSubmitting.value = false
            _feedbackMessage.value = result.fold(
                onSuccess = {
                    if (isHindi) "कंटेंट क्रिएटर प्रोफ़ाइल सुरक्षित हुई! पुष्टि ईमेल भेजा गया।"
                    else "Content Creator profile saved! Confirmation email triggered."
                },
                onFailure = { err ->
                    err.message ?: if (isHindi) "प्रोफ़ाइल सहेजने में त्रुटि।" else "Unable to save creator profile."
                }
            )
        }
    }

    fun submitCreatorBooking(
        requestKind: String,
        modelRequirement: String,
        modelsCount: Int,
        eventType: String,
        eventDate: String,
        eventLocation: String,
        budget: String,
        detailedRequirements: String,
        selectedModels: List<PublicModelCard>,
        language: AppLanguage
    ) {
        val isHindi = language == AppLanguage.HINDI
        val profile = myCreatorProfile.value
        if (profile == null || !profile.profileCompleted) {
            _feedbackMessage.value = if (isHindi) {
                "मॉडल बुक करने से पहले अपनी कंटेंट क्रिएटर प्रोफ़ाइल पूरी करें।"
            } else {
                "Please complete and save your Content Creator profile first."
            }
            return
        }

        val validationError = PartnerNetworkConstants.validateCompanyBooking(
            companyName = profile.creatorName.ifBlank { profile.fullName },
            contactPerson = profile.fullName,
            mobileNumber = profile.mobileNumber,
            email = profile.email,
            address = "${profile.city}, ${profile.state}".ifBlank { "India" },
            modelsCount = modelsCount,
            eventDate = eventDate,
            eventLocation = eventLocation,
            budget = budget,
            detailedRequirements = detailedRequirements,
            isHindi = isHindi
        )
        if (validationError != null) {
            _feedbackMessage.value = validationError
            return
        }

        viewModelScope.launch {
            _isSubmitting.value = true
            val result = repository.submitCreatorModelBooking(
                profile = profile,
                requestKind = requestKind,
                modelRequirement = modelRequirement,
                modelsCount = modelsCount,
                eventType = eventType,
                eventDate = eventDate,
                eventLocation = eventLocation,
                budget = budget,
                detailedRequirements = detailedRequirements,
                requestedModelIds = selectedModels.map { it.id }.filter { it.isNotBlank() },
                requestedModelNames = selectedModels.map { it.fullName }.filter { it.isNotBlank() }
            )
            _isSubmitting.value = false
            _feedbackMessage.value = result.fold(
                onSuccess = {
                    if (isHindi) "क्रिएटर मॉडल बुकिंग सफलतापूर्वक भेजी गई! एडमिन समीक्षा के बाद आपको ईमेल मिलेगा।"
                    else "Creator booking submitted! You will receive an email once Admin reviews it."
                },
                onFailure = { err ->
                    err.message ?: if (isHindi) "बुकिंग भेजने में त्रुटि।" else "Unable to submit creator booking."
                }
            )
        }
    }

    fun cancelCreatorBooking(requestId: String, language: AppLanguage) {
        val isHindi = language == AppLanguage.HINDI
        viewModelScope.launch {
            _isSubmitting.value = true
            val result = repository.cancelMyCreatorBooking(requestId)
            _isSubmitting.value = false
            _feedbackMessage.value = result.fold(
                onSuccess = {
                    if (isHindi) "बुकिंग अनुरोध रद्द किया गया।" else "Booking request cancelled."
                },
                onFailure = { err ->
                    err.message ?: if (isHindi) "रद्द करने में त्रुटि।" else "Unable to cancel booking."
                }
            )
        }
    }

    fun adminUpdateCreatorBookingStatus(
        requestId: String,
        newStatus: String,
        adminNotes: String,
        language: AppLanguage
    ) {
        val isHindi = language == AppLanguage.HINDI
        viewModelScope.launch {
            val result = repository.adminUpdateCompanyBookingStatus(requestId, newStatus, adminNotes)
            _feedbackMessage.value = result.fold(
                onSuccess = {
                    if (isHindi) "बुकिंग स्थिति '$newStatus' अपडेट हुई और क्रिएटर को ईमेल भेजा गया।"
                    else "Booking marked '$newStatus' and creator notified via email."
                },
                onFailure = { err ->
                    err.message ?: "Unable to update creator booking status."
                }
            )
        }
    }

    fun adminSaveSparkRelayConfig(config: SparkEmailRelayConfig, language: AppLanguage) {
        val isHindi = language == AppLanguage.HINDI
        viewModelScope.launch {
            _isSavingRelay.value = true
            val result = emailRelay.saveRelayConfig(config)
            _isSavingRelay.value = false
            result.fold(
                onSuccess = { saved ->
                    _sparkRelayConfig.value = saved
                    _feedbackMessage.value = if (isHindi) {
                        "Spark-Free ईमेल रिले सेटिंग्स सुरक्षित हुईं!"
                    } else {
                        "Spark-Free Email Relay settings saved!"
                    }
                },
                onFailure = { err ->
                    _feedbackMessage.value = err.message ?: "Unable to save relay settings."
                }
            )
        }
    }

    fun adminSendSparkRelayTestEmail(language: AppLanguage) {
        val isHindi = language == AppLanguage.HINDI
        viewModelScope.launch {
            _isTestingRelay.value = true
            _lastRelayTestResult.value = null
            val res = emailRelay.sendAdminTestEmail()
            _lastRelayTestResult.value = res
            _isTestingRelay.value = false
            _feedbackMessage.value = if (res.ok && res.sent) {
                if (isHindi) "लाइव टेस्ट ईमेल Gmail Relay से सफलतापूर्वक भेजा गया!"
                else "Live test email sent via Gmail Relay!"
            } else {
                res.message.ifBlank { res.reason.ifBlank { "Relay test failed." } }
            }
        }
    }
}
