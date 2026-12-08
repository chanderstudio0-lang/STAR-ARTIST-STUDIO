package com.example.data.repository

import android.content.Context
import com.example.R
import com.example.data.model.BookedSlotRecord
import com.example.data.model.CategoryBookingRecord
import com.example.data.model.SlotBookingConstants
import com.example.data.model.SlotBookingOutcome
import com.example.data.model.StudioBookingCategory
import com.example.data.model.StudioTimeSlot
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
 * Firestore repository for Category-wise Slot Booking & Atomic Double-Booking Lock.
 *
 * Uses `R.string.firestore_database_id` and writes atomically across `bookings/{bookingId}`
 * and `bookedSlots/{categoryId__date__slotCode}` with 1:1 parity with `firestore.rules`.
 */
class StudioSlotBookingRepository(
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
            throw IllegalStateException("Please sign in with Google before booking a slot.")
        }
        return user.uid
    }

    fun observeBookedSlots(userId: String): Flow<List<BookedSlotRecord>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection(SlotBookingConstants.COLLECTION_BOOKED_SLOTS)
            .snapshots()
            .map { snapshot ->
                snapshot.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            BookedSlotRecord::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }
            }
            .catch { err ->
                if (err is CancellationException) throw err
                handleFirestoreError(err, OperationType.LIST, SlotBookingConstants.COLLECTION_BOOKED_SLOTS)
                emit(emptyList())
            }
    }

    fun observeMyCategoryBookings(userId: String): Flow<List<CategoryBookingRecord>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection(SlotBookingConstants.COLLECTION_BOOKINGS)
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snapshot ->
                snapshot.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            CategoryBookingRecord::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedByDescending { it.createdAt?.seconds ?: 0L }
            }
            .catch { err ->
                if (err is CancellationException) throw err
                handleFirestoreError(err, OperationType.LIST, SlotBookingConstants.COLLECTION_BOOKINGS)
                emit(emptyList())
            }
    }

    suspend fun reserveCategorySlotAtomically(
        category: StudioBookingCategory,
        isoDate: String,
        timeSlot: StudioTimeSlot,
        clientName: String,
        contactNumber: String,
        location: String,
        notes: String,
        isHindi: Boolean
    ): SlotBookingOutcome {
        val validationError = SlotBookingConstants.validateInput(clientName, contactNumber, isoDate, isHindi)
        if (validationError != null) {
            return SlotBookingOutcome.ValidationError(validationError)
        }
        val cleanDate = isoDate.trim()
        val slotKey = SlotBookingConstants.buildSlotKey(category.categoryId, cleanDate, timeSlot.slotCode)
        val bookingId = "bk_${UUID.randomUUID().toString().replace("-", "").take(16)}"

        return try {
            val uid = requireSignedInUid()
            val bookingRef = db.collection(SlotBookingConstants.COLLECTION_BOOKINGS).document(bookingId)
            val slotRef = db.collection(SlotBookingConstants.COLLECTION_BOOKED_SLOTS).document(slotKey)

            val bookingPayload = hashMapOf<String, Any>(
                "userId" to uid,
                "clientName" to clientName.trim().take(100),
                "contactNumber" to contactNumber.trim().take(20),
                "serviceType" to category.defaultServiceType.take(100),
                "categoryId" to category.categoryId,
                "categoryLabel" to category.labelEn.take(80),
                "slotKey" to slotKey,
                "slotStatus" to "Booked",
                "preferredDate" to cleanDate,
                "preferredTime" to timeSlot.preferredTime,
                "location" to location.trim().ifBlank { "Studio (Talwara Khurd)" }.take(200),
                "notes" to notes.trim().take(1000),
                "status" to "Pending",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            val slotPayload = hashMapOf<String, Any>(
                "slotKey" to slotKey,
                "categoryId" to category.categoryId,
                "date" to cleanDate,
                "slotCode" to timeSlot.slotCode,
                "preferredTime" to timeSlot.preferredTime,
                "status" to "reserved",
                "bookingId" to bookingId,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )

            val batch = db.batch()
            batch.set(bookingRef, bookingPayload)
            batch.set(slotRef, slotPayload)
            batch.commit().await()
            emailRelay.triggerAsync(SparkEmailRelayService.EVENT_NEW_BOOKING, bookingId)
            SlotBookingOutcome.Reserved(bookingId = bookingId, slotKey = slotKey)
        } catch (e: CancellationException) {
            throw e
        } catch (e: FirebaseFirestoreException) {
            handleFirestoreError(e, OperationType.WRITE, "${SlotBookingConstants.COLLECTION_BOOKED_SLOTS}/$slotKey")
            if (e.code == FirebaseFirestoreException.Code.PERMISSION_DENIED ||
                e.code == FirebaseFirestoreException.Code.ALREADY_EXISTS
            ) {
                SlotBookingOutcome.SlotAlreadyBooked(
                    if (isHindi) {
                        "यह स्लॉट इस कैटेगरी में पहले ही बुक हो चुका है। कृपया कोई अन्य समय या तारीख चुनें।"
                    } else {
                        "This slot is already booked for this category. Please pick another time or date."
                    }
                )
            } else {
                SlotBookingOutcome.Error(
                    e.localizedMessage ?: if (isHindi) "स्लॉट बुक नहीं हो सका।" else "Unable to reserve slot right now."
                )
            }
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, "${SlotBookingConstants.COLLECTION_BOOKINGS}/$bookingId")
            SlotBookingOutcome.Error(
                e.localizedMessage ?: if (isHindi) "स्लॉट बुक नहीं हो सका।" else "Unable to reserve slot right now."
            )
        }
    }

    suspend fun cancelBookingAndReleaseSlot(booking: CategoryBookingRecord): Result<Unit> {
        return try {
            requireSignedInUid()
            require(booking.id.isNotBlank()) { "Booking ID is missing." }
            val bookingRef = db.collection(SlotBookingConstants.COLLECTION_BOOKINGS).document(booking.id)
            val batch = db.batch()
            batch.update(
                bookingRef,
                mapOf(
                    "status" to "Cancelled",
                    "slotStatus" to "Cancelled",
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            )
            if (booking.slotKey.isNotBlank()) {
                val slotRef = db.collection(SlotBookingConstants.COLLECTION_BOOKED_SLOTS).document(booking.slotKey)
                batch.delete(slotRef)
            }
            batch.commit().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, "${SlotBookingConstants.COLLECTION_BOOKINGS}/${booking.id}")
            Result.failure(e)
        }
    }
}
