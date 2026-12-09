package com.example.data.repository

import android.content.Context
import com.example.R
import com.example.data.model.BookingPaymentRecord
import com.example.data.model.PaymentSettingsConfig
import com.example.data.model.UpiPaymentConstants
import com.example.data.model.UtrSubmissionOutcome
import com.example.util.OperationType
import com.example.util.handleFirestoreError
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import java.util.UUID

/**
 * Firestore repository for STAR ARTIST STUDIO UPI Payment & Atomic Duplicate UTR Protection.
 *
 * Uses the project's named Firestore database (`R.string.firestore_database_id`) and enforces
 * 1:1 parity with `firestore.rules` (`paymentConfig/paymentSettings`, `bookingPayments`,
 * `utrClaims`, and `paymentTransactions`).
 */
class StudioUpiPaymentRepository(
    private val db: FirebaseFirestore,
    private val emailRelay: SparkEmailRelayService = SparkEmailRelayService(db)
) {
    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private val auth get() = Firebase.auth

    private fun requireSignedInUid(): String {
        val user = auth.currentUser
        if (user == null || user.uid.isBlank() || user.isAnonymous) {
            throw IllegalStateException("Please sign in with Google before performing payment actions.")
        }
        return user.uid
    }

    fun observePaymentSettings(userId: String): Flow<PaymentSettingsConfig> {
        if (userId.isBlank()) return flowOf(PaymentSettingsConfig())
        val docRef = db.collection(UpiPaymentConstants.COLLECTION_PAYMENT_CONFIG)
            .document(UpiPaymentConstants.DOC_PAYMENT_SETTINGS)
        return docRef.snapshots()
            .map { snapshot ->
                snapshot.toObject(
                    PaymentSettingsConfig::class.java,
                    DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                ) ?: PaymentSettingsConfig()
            }
            .catch { err ->
                if (err is CancellationException) throw err
                handleFirestoreError(err, OperationType.GET, docRef.path)
                emit(PaymentSettingsConfig())
            }
    }

    fun observeMyBookingPayments(userId: String): Flow<List<BookingPaymentRecord>> {
        if (userId.isBlank()) return flowOf(emptyList())
        val query = db.collection(UpiPaymentConstants.COLLECTION_BOOKING_PAYMENTS)
            .whereEqualTo("customerUid", userId)
        return query.snapshots()
            .map { snapshot ->
                snapshot.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            BookingPaymentRecord::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedByDescending { it.createdAt?.seconds ?: 0L }
            }
            .catch { err ->
                if (err is CancellationException) throw err
                handleFirestoreError(err, OperationType.LIST, UpiPaymentConstants.COLLECTION_BOOKING_PAYMENTS)
                emit(emptyList())
            }
    }

    fun observeAllBookingPayments(isAdmin: Boolean): Flow<List<BookingPaymentRecord>> {
        if (!isAdmin) return flowOf(emptyList())
        val collection = db.collection(UpiPaymentConstants.COLLECTION_BOOKING_PAYMENTS)
        return collection.snapshots()
            .map { snapshot ->
                snapshot.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            BookingPaymentRecord::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedByDescending {
                    it.verifiedAt?.seconds ?: it.updatedAt?.seconds ?: it.createdAt?.seconds ?: 0L
                }
            }
            .catch { err ->
                if (err is CancellationException) throw err
                handleFirestoreError(err, OperationType.LIST, UpiPaymentConstants.COLLECTION_BOOKING_PAYMENTS)
                emit(emptyList())
            }
    }

    suspend fun createPaymentRequest(
        customerName: String,
        paymentCategory: String,
        serviceType: String,
        shootDate: String
    ): Result<String> {
        return try {
            val uid = requireSignedInUid()
            val cleanName = customerName.trim().take(100)
            val cleanService = serviceType.trim().take(120)
            val cleanDate = shootDate.trim().take(50)
            val validCategory = if (paymentCategory == UpiPaymentConstants.CATEGORY_WEDDING_BOOKING) {
                UpiPaymentConstants.CATEGORY_WEDDING_BOOKING
            } else {
                UpiPaymentConstants.CATEGORY_MODEL_ADVANCE
            }
            require(cleanName.length >= 2) { "Customer name must be at least 2 characters." }
            require(cleanService.length >= 2) { "Service type must be at least 2 characters." }
            require(cleanDate.length >= 6) { "Please select a valid shoot date." }

            val paymentId = "pay_${UUID.randomUUID().toString().replace("-", "").take(16)}"
            val docRef = db.collection(UpiPaymentConstants.COLLECTION_BOOKING_PAYMENTS).document(paymentId)

            val payload = hashMapOf<String, Any>(
                "customerUid" to uid,
                "customerName" to cleanName,
                "paymentCategory" to validCategory,
                "serviceType" to cleanService,
                "shootDate" to cleanDate,
                "totalPrice" to 0,
                "requiredAdvance" to 0,
                "paidAmount" to 0,
                "remainingBalance" to 0,
                "verifiedAmount" to 0,
                "priceSetByAdmin" to false,
                "paymentStatus" to UpiPaymentConstants.STATUS_PAYMENT_PENDING,
                "bookingStatus" to UpiPaymentConstants.BOOKING_STATUS_PENDING_ADMIN_PRICING,
                "utrNumber" to "",
                "utrKey" to "",
                "screenshotDataUrl" to "",
                "verifiedByAdminEmail" to "",
                "refundStatus" to "",
                "refundAmount" to 0,
                "refundReference" to "",
                "rejectionReason" to "",
                "adminNotes" to "",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            docRef.set(payload).await()
            Result.success(paymentId)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, UpiPaymentConstants.COLLECTION_BOOKING_PAYMENTS)
            Result.failure(e)
        }
    }

    /**
     * Submits a customer UTR reference atomically across:
     *  1. `bookingPayments/{paymentId}` (update)
     *  2. `utrClaims/{utrKey}` (create-only atomic lock)
     *  3. `paymentTransactions/{utrKey}` (create-only atomic lock)
     *
     * Matches `firestore.rules` lines 1271–1344 1:1. Duplicate UTRs are atomically
     * rejected with PERMISSION_DENIED by Firestore Security Rules.
     */
    suspend fun submitUtrAtomically(
        paymentId: String,
        rawUtr: String,
        screenshotDataUrl: String = "",
        isHindi: Boolean = false
    ): UtrSubmissionOutcome {
        val validationError = UpiPaymentConstants.validateUtr(rawUtr, isHindi)
        if (validationError != null) {
            return UtrSubmissionOutcome.ValidationError(validationError)
        }
        val cleanPaymentId = paymentId.trim()
        if (cleanPaymentId.isBlank()) {
            return UtrSubmissionOutcome.ValidationError(
                if (isHindi) "अमान्य भुगतान रिकॉर्ड।" else "Invalid payment record."
            )
        }
        val cleanScreenshot = screenshotDataUrl.trim().takeIf {
            it.isEmpty() || UpiPaymentConstants.isValidPaymentImageDataUrl(it)
        } ?: ""

        val utrDisplay = rawUtr.trim().take(60)
        val utrKey = UpiPaymentConstants.normalizeUtrKey(utrDisplay)

        return try {
            val uid = requireSignedInUid()
            val paymentRef = db.collection(UpiPaymentConstants.COLLECTION_BOOKING_PAYMENTS).document(cleanPaymentId)
            val claimRef = db.collection(UpiPaymentConstants.COLLECTION_UTR_CLAIMS).document(utrKey)
            val txnRef = db.collection(UpiPaymentConstants.COLLECTION_PAYMENT_TRANSACTIONS).document(utrKey)

            val batch = db.batch()
            batch.update(
                paymentRef,
                mapOf(
                    "utrNumber" to utrDisplay,
                    "utrKey" to utrKey,
                    "screenshotDataUrl" to cleanScreenshot,
                    "paymentStatus" to UpiPaymentConstants.STATUS_SUBMITTED,
                    "submittedAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            )
            batch.set(
                claimRef,
                mapOf(
                    "utrKey" to utrKey,
                    "utrDisplay" to utrDisplay,
                    "paymentId" to cleanPaymentId,
                    "claimedByUid" to uid,
                    "status" to "active",
                    "createdAt" to FieldValue.serverTimestamp()
                )
            )
            batch.set(
                txnRef,
                mapOf(
                    "utrKey" to utrKey,
                    "utrNumber" to utrDisplay,
                    "paymentId" to cleanPaymentId,
                    "customerUid" to uid,
                    "status" to UpiPaymentConstants.STATUS_SUBMITTED,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            )
            batch.commit().await()
            emailRelay.triggerAsync(SparkEmailRelayService.EVENT_PAYMENT_SUBMITTED, cleanPaymentId)
            UtrSubmissionOutcome.Submitted(utrKey)
        } catch (e: CancellationException) {
            throw e
        } catch (e: FirebaseFirestoreException) {
            handleFirestoreError(e, OperationType.WRITE, "${UpiPaymentConstants.COLLECTION_UTR_CLAIMS}/$utrKey")
            if (e.code == FirebaseFirestoreException.Code.PERMISSION_DENIED ||
                e.code == FirebaseFirestoreException.Code.ALREADY_EXISTS
            ) {
                UtrSubmissionOutcome.DuplicateDetected(
                    utrKey = utrKey,
                    message = if (isHindi) {
                        UpiPaymentConstants.DUPLICATE_UTR_MESSAGE_HI
                    } else {
                        UpiPaymentConstants.DUPLICATE_UTR_MESSAGE_EN
                    }
                )
            } else {
                UtrSubmissionOutcome.Error(
                    e.localizedMessage ?: if (isHindi) "UTR सबमिट नहीं हो सका।" else "Unable to submit UTR right now."
                )
            }
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, "${UpiPaymentConstants.COLLECTION_BOOKING_PAYMENTS}/$cleanPaymentId")
            UtrSubmissionOutcome.Error(
                e.localizedMessage ?: if (isHindi) "UTR सबमिट नहीं हो सका।" else "Unable to submit UTR right now."
            )
        }
    }

    suspend fun requestRefund(paymentId: String, reason: String): Result<Unit> {
        return try {
            requireSignedInUid()
            val cleanReason = reason.trim().take(500)
            require(cleanReason.length >= 4) { "Please enter a brief refund reason (at least 4 characters)." }
            val paymentRef = db.collection(UpiPaymentConstants.COLLECTION_BOOKING_PAYMENTS).document(paymentId.trim())
            paymentRef.update(
                mapOf(
                    "paymentStatus" to UpiPaymentConstants.STATUS_REFUND_REQUESTED,
                    "refundStatus" to "Requested",
                    "refundReason" to cleanReason,
                    "refundRequestedAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, "${UpiPaymentConstants.COLLECTION_BOOKING_PAYMENTS}/$paymentId")
            Result.failure(e)
        }
    }
}
