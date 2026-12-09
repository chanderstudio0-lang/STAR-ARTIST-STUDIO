package com.example.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.model.AppLanguage
import com.example.data.model.BookingPaymentRecord
import com.example.data.model.PaymentSettingsConfig
import com.example.data.model.UpiPaymentConstants
import com.example.data.model.UtrSubmissionOutcome
import com.example.data.repository.StudioUpiPaymentRepository
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

data class DuplicateUtrAlertState(
    val utrKey: String,
    val message: String
)

class UpiPaymentViewModel(
    private val repository: StudioUpiPaymentRepository,
    private val currentUserId: String
) : ViewModel() {

    val paymentSettings: StateFlow<PaymentSettingsConfig> = repository
        .observePaymentSettings(currentUserId)
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000L),
            initialValue = PaymentSettingsConfig()
        )

    val myPayments: StateFlow<List<BookingPaymentRecord>> = repository
        .observeMyBookingPayments(currentUserId)
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000L),
            initialValue = emptyList()
        )

    private val _isAdminMode = MutableStateFlow(false)

    @OptIn(ExperimentalCoroutinesApi::class)
    val allBookingPayments: StateFlow<List<BookingPaymentRecord>> = _isAdminMode
        .flatMapLatest { adminEnabled ->
            repository.observeAllBookingPayments(adminEnabled)
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000L),
            initialValue = emptyList()
        )

    fun setAdminMode(isAdmin: Boolean) {
        if (_isAdminMode.value != isAdmin) {
            _isAdminMode.value = isAdmin
        }
    }

    private val _isSubmitting = MutableStateFlow(false)
    val isSubmitting: StateFlow<Boolean> = _isSubmitting.asStateFlow()

    private val _feedbackMessage = MutableStateFlow<String?>(null)
    val feedbackMessage: StateFlow<String?> = _feedbackMessage.asStateFlow()

    private val _duplicateUtrAlert = MutableStateFlow<DuplicateUtrAlertState?>(null)
    val duplicateUtrAlert: StateFlow<DuplicateUtrAlertState?> = _duplicateUtrAlert.asStateFlow()

    fun createPaymentRequest(
        customerName: String,
        paymentCategory: String,
        serviceType: String,
        shootDate: String,
        language: AppLanguage,
        onSuccess: () -> Unit = {}
    ) {
        val isHindi = language == AppLanguage.HINDI
        if (_isSubmitting.value) return
        viewModelScope.launch {
            _isSubmitting.value = true
            val result = repository.createPaymentRequest(
                customerName = customerName,
                paymentCategory = paymentCategory,
                serviceType = serviceType,
                shootDate = shootDate
            )
            _isSubmitting.value = false
            result.fold(
                onSuccess = {
                    _feedbackMessage.value = if (isHindi) {
                        "भुगतान अनुरोध सबमिट हो गया। Admin शुल्क तय करने के बाद आप UTR दर्ज कर सकेंगे।"
                    } else {
                        "Payment request submitted. Once Admin sets pricing, you can submit your UPI UTR."
                    }
                    onSuccess()
                },
                onFailure = { err ->
                    _feedbackMessage.value = err.localizedMessage
                        ?: if (isHindi) "भुगतान अनुरोध सेव नहीं हो सका।" else "Could not create payment request."
                }
            )
        }
    }

    fun submitUtr(
        paymentId: String,
        rawUtr: String,
        language: AppLanguage,
        onSuccess: () -> Unit = {}
    ) {
        val isHindi = language == AppLanguage.HINDI
        if (_isSubmitting.value) return
        viewModelScope.launch {
            _isSubmitting.value = true
            val outcome = repository.submitUtrAtomically(
                paymentId = paymentId,
                rawUtr = rawUtr,
                isHindi = isHindi
            )
            _isSubmitting.value = false
            when (outcome) {
                is UtrSubmissionOutcome.Submitted -> {
                    _feedbackMessage.value = if (isHindi) {
                        "UTR (${outcome.utrKey}) सत्यापन के लिए सफलतापूर्वक सबमिट हो गया।"
                    } else {
                        "UTR (${outcome.utrKey}) submitted for Admin verification."
                    }
                    onSuccess()
                }
                is UtrSubmissionOutcome.DuplicateDetected -> {
                    _duplicateUtrAlert.value = DuplicateUtrAlertState(
                        utrKey = outcome.utrKey,
                        message = outcome.message
                    )
                }
                is UtrSubmissionOutcome.ValidationError -> {
                    _feedbackMessage.value = outcome.message
                }
                is UtrSubmissionOutcome.Error -> {
                    _feedbackMessage.value = outcome.message
                }
            }
        }
    }

    fun requestRefund(paymentId: String, reason: String, language: AppLanguage) {
        val isHindi = language == AppLanguage.HINDI
        if (_isSubmitting.value) return
        viewModelScope.launch {
            _isSubmitting.value = true
            val result = repository.requestRefund(paymentId, reason)
            _isSubmitting.value = false
            result.fold(
                onSuccess = {
                    _feedbackMessage.value = if (isHindi) {
                        "रिफंड अनुरोध Admin समीक्षा के लिए भेज दिया गया है।"
                    } else {
                        "Refund request submitted for Admin review."
                    }
                },
                onFailure = { err ->
                    _feedbackMessage.value = err.localizedMessage
                        ?: if (isHindi) "रिफंड अनुरोध विफल रहा।" else "Refund request failed."
                }
            )
        }
    }

    fun clearFeedback() {
        _feedbackMessage.value = null
    }

    fun dismissDuplicateUtrAlert() {
        _duplicateUtrAlert.value = null
    }
}
