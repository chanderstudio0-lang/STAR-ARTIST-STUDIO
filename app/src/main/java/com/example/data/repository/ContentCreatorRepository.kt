package com.example.data.repository

import android.util.Log
import com.example.data.model.CompanyBookingRequestRecord
import com.example.data.model.ContentCreatorConstants
import com.example.data.model.ContentCreatorProfile
import com.example.data.model.PartnerNetworkConstants
import com.example.data.model.PublicModelCard
import com.example.data.model.UpiPaymentConstants
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import java.util.UUID

/**
 * Firestore repository for Content Creator Registration, Profile Management,
 * Approved Model Browsing (`publicModels`), Creator Model/Casting Bookings (`companyBookings`),
 * and Admin Moderation — synced 1:1 with Web PWA collections and `firestore.rules`.
 */
class ContentCreatorRepository(
    private val db: FirebaseFirestore,
    private val emailRelay: SparkEmailRelayService? = null
) {
    private fun requireSignedInUid(): String {
        return Firebase.auth.currentUser?.uid
            ?: throw IllegalStateException("Please sign in with Google to continue.")
    }

    fun observeMyCreatorProfile(userId: String): Flow<ContentCreatorProfile?> {
        return db.collection(ContentCreatorConstants.COLLECTION_CREATORS)
            .document(userId)
            .snapshots()
            .map { snap ->
                if (snap.exists()) snap.toObject(ContentCreatorProfile::class.java) else null
            }
            .catch { err ->
                Log.w(TAG, "observeMyCreatorProfile error: ${err.message}")
                emit(null)
            }
    }

    fun observePublicApprovedModels(): Flow<List<PublicModelCard>> {
        return db.collection(ContentCreatorConstants.COLLECTION_PUBLIC_MODELS)
            .snapshots()
            .map { snap ->
                snap.toObjects(PublicModelCard::class.java)
                    .filter { it.status.equals("approved", ignoreCase = true) || it.status.isBlank() }
                    .sortedBy { it.fullName.lowercase() }
            }
            .catch { err ->
                Log.w(TAG, "observePublicApprovedModels error: ${err.message}")
                emit(emptyList())
            }
    }

    fun observeMyCreatorBookings(userId: String): Flow<List<CompanyBookingRequestRecord>> {
        return db.collection(PartnerNetworkConstants.COLLECTION_COMPANY_BOOKINGS)
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snap ->
                snap.toObjects(CompanyBookingRequestRecord::class.java)
                    .sortedByDescending { it.createdAt?.toDate()?.time ?: 0L }
            }
            .catch { err ->
                Log.w(TAG, "observeMyCreatorBookings error: ${err.message}")
                emit(emptyList())
            }
    }

    suspend fun saveCreatorProfile(
        fullName: String,
        creatorName: String,
        city: String,
        state: String,
        email: String,
        mobileNumber: String,
        contentCategory: String,
        experience: String,
        portfolioLinks: List<String>,
        profilePhotoUrl: String = ""
    ): Result<String> {
        return try {
            val uid = requireSignedInUid()
            val docRef = db.collection(ContentCreatorConstants.COLLECTION_CREATORS).document(uid)
            val existing = docRef.get().await()
            val safePhoto = profilePhotoUrl.trim().takeIf {
                it.isEmpty() || UpiPaymentConstants.isValidPaymentImageDataUrl(it)
            } ?: ""

            val baseFields = hashMapOf<String, Any>(
                "fullName" to fullName.trim().take(100),
                "creatorName" to creatorName.trim().take(120),
                "city" to city.trim().take(80),
                "state" to state.trim().take(80),
                "email" to email.trim().lowercase().take(128),
                "mobileNumber" to PartnerNetworkConstants.normalizePhone(mobileNumber),
                "contentCategory" to (contentCategory.takeIf { it in ContentCreatorConstants.CONTENT_CATEGORIES } ?: "YouTube"),
                "experience" to (experience.takeIf { it in ContentCreatorConstants.EXPERIENCE_LEVELS } ?: "1-2 Years"),
                "portfolioLinks" to portfolioLinks.take(6),
                "profilePhotoUrl" to safePhoto,
                "profileCompleted" to true,
                "authProvider" to "google",
                "updatedAt" to FieldValue.serverTimestamp()
            )

            if (existing.exists()) {
                docRef.update(baseFields).await()
            } else {
                baseFields["userId"] = uid
                baseFields["accountStatus"] = "active"
                baseFields["createdAt"] = FieldValue.serverTimestamp()
                docRef.set(baseFields).await()
            }

            emailRelay?.triggerAsync(SparkEmailRelayService.EVENT_CREATOR_REGISTERED, uid)
            Result.success(uid)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "saveCreatorProfile failed: ${e.message}", e)
            Result.failure(e)
        }
    }

    suspend fun submitCreatorModelBooking(
        profile: ContentCreatorProfile,
        requestKind: String,
        modelRequirement: String,
        modelsCount: Int,
        eventType: String,
        eventDate: String,
        eventLocation: String,
        budget: String,
        detailedRequirements: String,
        requestedModelIds: List<String>,
        requestedModelNames: List<String>
    ): Result<String> {
        return try {
            val uid = requireSignedInUid()
            val reqId = "crb_${UUID.randomUUID().toString().replace("-", "").take(16)}"
            val docRef = db.collection(PartnerNetworkConstants.COLLECTION_COMPANY_BOOKINGS).document(reqId)
            val safeKind = requestKind.takeIf { it in ContentCreatorConstants.REQUEST_KINDS } ?: "Model Shoot Booking"
            val addressLine = "${profile.city}, ${profile.state}".trim().trim(',').ifBlank { "India" }.take(300)

            val payload = hashMapOf<String, Any>(
                "userId" to uid,
                "companyName" to profile.creatorName.ifBlank { profile.fullName }.trim().take(120),
                "organizationType" to "Verified Content Creator",
                "contactPerson" to profile.fullName.trim().take(100),
                "mobileNumber" to PartnerNetworkConstants.normalizePhone(profile.mobileNumber),
                "email" to profile.email.trim().lowercase().take(128),
                "address" to if (addressLine.length >= 5) addressLine else "$addressLine, India",
                "modelRequirement" to (modelRequirement.takeIf { it in PartnerNetworkConstants.MODEL_REQUIREMENTS } ?: "Multiple Models"),
                "modelsCount" to modelsCount.coerceIn(1, 200),
                "eventType" to (eventType.takeIf { it in PartnerNetworkConstants.COMPANY_EVENT_TYPES } ?: "Music Video"),
                "eventDate" to eventDate.trim().take(50),
                "eventLocation" to eventLocation.trim().take(200),
                "budget" to budget.trim().take(80),
                "detailedRequirements" to detailedRequirements.trim().take(2000),
                "requestedModelIds" to requestedModelIds.take(20),
                "requestedModelNames" to requestedModelNames.take(20),
                "requestKind" to safeKind,
                "creatorCategory" to profile.contentCategory.take(80),
                "status" to "Pending",
                "adminNotes" to "",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            docRef.set(payload).await()
            emailRelay?.triggerAsync(SparkEmailRelayService.EVENT_CREATOR_BOOKING_CREATED, reqId)
            Result.success(reqId)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "submitCreatorModelBooking failed: ${e.message}", e)
            Result.failure(e)
        }
    }

    suspend fun cancelMyCreatorBooking(requestId: String): Result<Unit> {
        return try {
            requireSignedInUid()
            db.collection(PartnerNetworkConstants.COLLECTION_COMPANY_BOOKINGS)
                .document(requestId)
                .update(
                    mapOf(
                        "status" to "Cancelled",
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                .await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // --- ADMIN STREAMS & MODERATION ---

    fun observeAllCreatorsForAdmin(): Flow<List<ContentCreatorProfile>> {
        return db.collection(ContentCreatorConstants.COLLECTION_CREATORS)
            .snapshots()
            .map { snap ->
                snap.toObjects(ContentCreatorProfile::class.java)
                    .sortedByDescending { it.createdAt?.toDate()?.time ?: 0L }
            }
            .catch { err ->
                Log.w(TAG, "observeAllCreatorsForAdmin error: ${err.message}")
                emit(emptyList())
            }
    }

    fun observeAllCompanyBookingsForAdmin(): Flow<List<CompanyBookingRequestRecord>> {
        return db.collection(PartnerNetworkConstants.COLLECTION_COMPANY_BOOKINGS)
            .snapshots()
            .map { snap ->
                snap.toObjects(CompanyBookingRequestRecord::class.java)
                    .sortedByDescending { it.createdAt?.toDate()?.time ?: 0L }
            }
            .catch { err ->
                Log.w(TAG, "observeAllCompanyBookingsForAdmin error: ${err.message}")
                emit(emptyList())
            }
    }

    suspend fun adminUpdateCompanyBookingStatus(
        requestId: String,
        newStatus: String,
        adminNotes: String = ""
    ): Result<Unit> {
        return try {
            db.collection(PartnerNetworkConstants.COLLECTION_COMPANY_BOOKINGS)
                .document(requestId)
                .update(
                    mapOf(
                        "status" to newStatus,
                        "adminNotes" to adminNotes.trim().take(1000),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                .await()
            emailRelay?.triggerAsync(SparkEmailRelayService.EVENT_CREATOR_BOOKING_STATUS_CHANGED, requestId)
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    companion object {
        private const val TAG = "ContentCreatorRepo"
    }
}
