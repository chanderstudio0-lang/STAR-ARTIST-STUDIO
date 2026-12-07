package com.example.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.model.AppLanguage
import com.example.data.model.BookedSlotRecord
import com.example.data.model.CategoryBookingRecord
import com.example.data.model.SlotBookingOutcome
import com.example.data.model.StudioBookingCategory
import com.example.data.model.StudioTimeSlot
import com.example.data.repository.StudioSlotBookingRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class SlotBookingViewModel(
    private val repository: StudioSlotBookingRepository,
    private val currentUserId: String
) : ViewModel() {

    val bookedSlots: StateFlow<List<BookedSlotRecord>> = repository
        .observeBookedSlots(currentUserId)
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000L),
            initialValue = emptyList()
        )

    val myCategoryBookings: StateFlow<List<CategoryBookingRecord>> = repository
        .observeMyCategoryBookings(currentUserId)
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000L),
            initialValue = emptyList()
        )

    private val _selectedCategory = MutableStateFlow(StudioBookingCategory.WEDDING)
    val selectedCategory: StateFlow<StudioBookingCategory> = _selectedCategory.asStateFlow()

    private val _isSubmitting = MutableStateFlow(false)
    val isSubmitting: StateFlow<Boolean> = _isSubmitting.asStateFlow()

    private val _feedbackMessage = MutableStateFlow<String?>(null)
    val feedbackMessage: StateFlow<String?> = _feedbackMessage.asStateFlow()

    fun selectCategory(category: StudioBookingCategory) {
        _selectedCategory.value = category
    }

    fun selectCategoryByServiceType(serviceType: String) {
        _selectedCategory.value = StudioBookingCategory.inferFromServiceType(serviceType)
    }

    fun reserveSlot(
        category: StudioBookingCategory,
        isoDate: String,
        timeSlot: StudioTimeSlot,
        clientName: String,
        contactNumber: String,
        location: String,
        notes: String,
        language: AppLanguage,
        onSuccess: () -> Unit = {}
    ) {
        val isHindi = language == AppLanguage.HINDI
        if (_isSubmitting.value) return
        viewModelScope.launch {
            _isSubmitting.value = true
            val outcome = repository.reserveCategorySlotAtomically(
                category = category,
                isoDate = isoDate,
                timeSlot = timeSlot,
                clientName = clientName,
                contactNumber = contactNumber,
                location = location,
                notes = notes,
                isHindi = isHindi
            )
            _isSubmitting.value = false
            when (outcome) {
                is SlotBookingOutcome.Reserved -> {
                    _feedbackMessage.value = if (isHindi) {
                        "${category.labelHi} का स्लॉट ($isoDate, ${timeSlot.preferredTime}) सफलतापूर्वक बुक हो गया।"
                    } else {
                        "${category.labelEn} slot ($isoDate, ${timeSlot.preferredTime}) reserved successfully."
                    }
                    onSuccess()
                }
                is SlotBookingOutcome.SlotAlreadyBooked -> {
                    _feedbackMessage.value = outcome.message
                }
                is SlotBookingOutcome.ValidationError -> {
                    _feedbackMessage.value = outcome.message
                }
                is SlotBookingOutcome.Error -> {
                    _feedbackMessage.value = outcome.message
                }
            }
        }
    }

    fun cancelBooking(booking: CategoryBookingRecord, language: AppLanguage) {
        val isHindi = language == AppLanguage.HINDI
        if (_isSubmitting.value) return
        viewModelScope.launch {
            _isSubmitting.value = true
            val result = repository.cancelBookingAndReleaseSlot(booking)
            _isSubmitting.value = false
            result.fold(
                onSuccess = {
                    _feedbackMessage.value = if (isHindi) {
                        "बुकिंग रद्द हो गई और स्लॉट दोबारा उपलब्ध कर दिया गया।"
                    } else {
                        "Booking cancelled and slot released for reuse."
                    }
                },
                onFailure = { err ->
                    _feedbackMessage.value = err.localizedMessage
                        ?: if (isHindi) "बुकिंग रद्द नहीं हो सकी।" else "Unable to cancel booking."
                }
            )
        }
    }

    fun clearFeedback() {
        _feedbackMessage.value = null
    }
}
