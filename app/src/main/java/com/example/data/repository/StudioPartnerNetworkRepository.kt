package com.example.data.repository

import android.content.Context
import com.example.R
import com.example.data.model.CompanyBookingRequestRecord
import com.example.data.model.CompanyProfileRecord
import com.example.data.model.PartnerNetworkConstants
import com.example.data.model.ProfessionalHiringRequestRecord
import com.example.data.model.ProfessionalProfileRecord
import com.example.data.model.PublicProfessionalRecord
import com.example.util.OperationType
import com.example.util.handleFirestoreError
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import java.util.UUID

/**
 * Firestore repository for Production House (`companies`, `companyBookings`) and
 * Photographer Network (`professionals`, `publicProfessionals`, `professionalHiringRequests`).
 */
class StudioPartnerNetworkRepository(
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
            throw IllegalStateException("Please sign in with Google first.")
        }
        return user.uid
    }

    // ==================== PRODUCTION HOUSE ====================

    fun observeMyCompanyProfile(userId: String): Flow<CompanyProfileRecord?> {
        if (userId.isBlank()) return flowOf(null)
        val docRef = db.collection(PartnerNetworkConstants.COLLECTION_COMPANIES).document(userId)
        return docRef.snapshots()
            .map { snapshot ->
                if (snapshot.exists()) {
                    snapshot.toObject(
                        CompanyProfileRecord::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    )
                } else null
            }
            .catch { err ->
                if (err is CancellationException) throw err
                handleFirestoreError(err, OperationType.GET, docRef.path)
                emit(null)
            }
    }

    suspend fun saveCompanyProfile(
        companyName: String,
        organizationType: String,
        contactPerson: String,
        mobileNumber: String,
        email: String,
        address: String
    ): Result<Unit> {
        return try {
            val uid = requireSignedInUid()
            val docRef = db.collection(PartnerNetworkConstants.COLLECTION_COMPANIES).document(uid)
            val existing = docRef.get().await()
            val safeOrgType = organizationType.takeIf { it in PartnerNetworkConstants.ORGANIZATION_TYPES }
                ?: "Production House"
            val baseFields = hashMapOf<String, Any>(
                "companyName" to companyName.trim().take(120),
                "organizationType" to safeOrgType,
                "contactPerson" to contactPerson.trim().take(100),
                "mobileNumber" to PartnerNetworkConstants.normalizePhone(mobileNumber),
                "email" to email.trim().lowercase().take(128),
                "address" to address.trim().take(300),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (existing.exists()) {
                docRef.update(baseFields).await()
            } else {
                baseFields["userId"] = uid
                baseFields["createdAt"] = FieldValue.serverTimestamp()
                docRef.set(baseFields).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, PartnerNetworkConstants.COLLECTION_COMPANIES)
            Result.failure(e)
        }
    }

    fun observeMyCompanyBookings(userId: String): Flow<List<CompanyBookingRequestRecord>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection(PartnerNetworkConstants.COLLECTION_COMPANY_BOOKINGS)
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snapshot ->
                snapshot.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            CompanyBookingRequestRecord::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedByDescending { it.createdAt?.seconds ?: 0L }
            }
            .catch { err ->
                if (err is CancellationException) throw err
                handleFirestoreError(err, OperationType.LIST, PartnerNetworkConstants.COLLECTION_COMPANY_BOOKINGS)
                emit(emptyList())
            }
    }

    suspend fun submitCompanyBooking(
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
    ): Result<String> {
        return try {
            val uid = requireSignedInUid()
            val reqId = "cb_${UUID.randomUUID().toString().replace("-", "").take(16)}"
            val docRef = db.collection(PartnerNetworkConstants.COLLECTION_COMPANY_BOOKINGS).document(reqId)
            val normalizedEmail = email.trim().lowercase().take(128)
            val normalizedPhone = PartnerNetworkConstants.normalizePhone(mobileNumber)
            val safeOrgType = organizationType.takeIf { it in PartnerNetworkConstants.ORGANIZATION_TYPES }
                ?: "Production House"
            val payload = hashMapOf<String, Any>(
                "userId" to uid,
                "companyName" to companyName.trim().take(120),
                "organizationType" to safeOrgType,
                "contactPerson" to contactPerson.trim().take(100),
                "mobileNumber" to normalizedPhone,
                "email" to normalizedEmail,
                "address" to address.trim().take(300),
                "modelRequirement" to (modelRequirement.takeIf { it in PartnerNetworkConstants.MODEL_REQUIREMENTS } ?: "Multiple Models"),
                "modelsCount" to modelsCount.coerceIn(1, 200),
                "eventType" to (eventType.takeIf { it in PartnerNetworkConstants.COMPANY_EVENT_TYPES } ?: "Music Video"),
                "eventDate" to eventDate.trim().take(50),
                "eventLocation" to eventLocation.trim().take(200),
                "budget" to budget.trim().take(80),
                "detailedRequirements" to detailedRequirements.trim().take(2000),
                "requestedModelIds" to emptyList<String>(),
                "requestedModelNames" to emptyList<String>(),
                "status" to "Pending",
                "adminNotes" to "",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            docRef.set(payload).await()
            emailRelay.triggerAsync(SparkEmailRelayService.EVENT_CREATOR_BOOKING_CREATED, reqId)
            // Keep registered company profile in sync best-effort (matching Website parity)
            runCatching {
                saveCompanyProfile(
                    companyName = companyName,
                    organizationType = safeOrgType,
                    contactPerson = contactPerson,
                    mobileNumber = normalizedPhone,
                    email = normalizedEmail,
                    address = address
                )
            }
            Result.success(reqId)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, PartnerNetworkConstants.COLLECTION_COMPANY_BOOKINGS)
            Result.failure(e)
        }
    }

    suspend fun cancelCompanyBooking(requestId: String): Result<Unit> {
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
            handleFirestoreError(e, OperationType.UPDATE, "${PartnerNetworkConstants.COLLECTION_COMPANY_BOOKINGS}/$requestId")
            Result.failure(e)
        }
    }

    // ==================== PHOTOGRAPHER NETWORK ====================

    fun observePublicProfessionals(userId: String): Flow<List<PublicProfessionalRecord>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection(PartnerNetworkConstants.COLLECTION_PUBLIC_PROFESSIONALS)
            .snapshots()
            .map { snapshot ->
                snapshot.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            PublicProfessionalRecord::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedByDescending { it.yearsExperience }
            }
            .catch { err ->
                if (err is CancellationException) throw err
                handleFirestoreError(err, OperationType.LIST, PartnerNetworkConstants.COLLECTION_PUBLIC_PROFESSIONALS)
                emit(emptyList())
            }
    }

    fun observeMyProfessionalProfiles(userId: String): Flow<List<ProfessionalProfileRecord>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection(PartnerNetworkConstants.COLLECTION_PROFESSIONALS)
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snapshot ->
                snapshot.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            ProfessionalProfileRecord::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedByDescending { it.createdAt?.seconds ?: 0L }
            }
            .catch { err ->
                if (err is CancellationException) throw err
                handleFirestoreError(err, OperationType.LIST, PartnerNetworkConstants.COLLECTION_PROFESSIONALS)
                emit(emptyList())
            }
    }

    suspend fun registerProfessionalProfile(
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
    ): Result<String> {
        return try {
            val uid = requireSignedInUid()
            // Duplicate Registration Guard: block creating a second active (pending/approved) profile for the same UID
            val existingSnap = db.collection(PartnerNetworkConstants.COLLECTION_PROFESSIONALS)
                .whereEqualTo("userId", uid)
                .get()
                .await()
            val existingProfiles = existingSnap.documents.mapNotNull { doc ->
                runCatching {
                    doc.toObject(
                        ProfessionalProfileRecord::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    )
                }.getOrNull()
            }
            if (PartnerNetworkConstants.hasActiveProfessionalRegistration(existingProfiles)) {
                return Result.failure(
                    IllegalStateException("DUPLICATE_PROFESSIONAL_REGISTRATION")
                )
            }

            val profId = "pro_${UUID.randomUUID().toString().replace("-", "").take(16)}"
            val docRef = db.collection(PartnerNetworkConstants.COLLECTION_PROFESSIONALS).document(profId)
            val payload = hashMapOf<String, Any>(
                "userId" to uid,
                "fullName" to fullName.trim().take(100),
                "mobileNumber" to PartnerNetworkConstants.normalizePhone(mobileNumber),
                "email" to email.trim().lowercase().take(128),
                "city" to city.trim().take(80),
                "state" to state.trim().take(80),
                "category" to (category.takeIf { it in PartnerNetworkConstants.PROFESSIONAL_CATEGORIES } ?: "Photographer"),
                "yearsExperience" to yearsExperience.coerceIn(0, 60),
                "skills" to skills.trim().take(500),
                "equipmentDetails" to equipmentDetails.trim().take(600),
                "workingLocations" to workingLocations.trim().take(300),
                "expectedCharges" to expectedCharges.trim().take(120),
                "shortIntro" to shortIntro.trim().take(1000),
                "availabilityStatus" to (availabilityStatus.takeIf { it in PartnerNetworkConstants.AVAILABILITY_STATUSES } ?: "Available"),
                "status" to "pending",
                "adminNotes" to "",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            docRef.set(payload).await()
            Result.success(profId)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, PartnerNetworkConstants.COLLECTION_PROFESSIONALS)
            Result.failure(e)
        }
    }

    fun observeMyHiringRequests(userId: String): Flow<List<ProfessionalHiringRequestRecord>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection(PartnerNetworkConstants.COLLECTION_HIRING_REQUESTS)
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snapshot ->
                snapshot.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            ProfessionalHiringRequestRecord::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedByDescending { it.createdAt?.seconds ?: 0L }
            }
            .catch { err ->
                if (err is CancellationException) throw err
                handleFirestoreError(err, OperationType.LIST, PartnerNetworkConstants.COLLECTION_HIRING_REQUESTS)
                emit(emptyList())
            }
    }

    suspend fun submitHiringRequest(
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
    ): Result<String> {
        return try {
            val uid = requireSignedInUid()
            val reqId = "hire_${UUID.randomUUID().toString().replace("-", "").take(16)}"
            val docRef = db.collection(PartnerNetworkConstants.COLLECTION_HIRING_REQUESTS).document(reqId)
            val payload = hashMapOf<String, Any>(
                "userId" to uid,
                "customerName" to customerName.trim().take(100),
                "contactNumber" to PartnerNetworkConstants.normalizePhone(contactNumber),
                "eventType" to (eventType.takeIf { it in PartnerNetworkConstants.HIRING_EVENT_TYPES } ?: "Wedding"),
                "requiredService" to (requiredService.takeIf { it in PartnerNetworkConstants.HIRING_REQUIRED_SERVICES } ?: "Photography"),
                "eventDate" to eventDate.trim().take(30),
                "eventTime" to eventTime.trim().take(30),
                "eventLocation" to eventLocation.trim().take(200),
                "workingDuration" to workingDuration.trim().take(80),
                "budgetRange" to budgetRange.trim().take(100),
                "specialRequirements" to specialRequirements.trim().take(1500),
                "status" to "Pending Admin Review",
                "customerAcceptance" to "pending",
                "assignedProfessionalId" to "",
                "assignedProfessionalUid" to "",
                "assignedProfessionalName" to "",
                "adminNotes" to "",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            docRef.set(payload).await()
            emailRelay.triggerAsync(SparkEmailRelayService.EVENT_PRO_HIRING_CREATED, reqId)
            Result.success(reqId)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, PartnerNetworkConstants.COLLECTION_HIRING_REQUESTS)
            Result.failure(e)
        }
    }

    suspend fun respondToHiringProposal(
        requestId: String,
        accept: Boolean,
        responseNote: String = ""
    ): Result<Unit> {
        return try {
            requireSignedInUid()
            db.collection(PartnerNetworkConstants.COLLECTION_HIRING_REQUESTS)
                .document(requestId)
                .update(
                    mapOf(
                        "customerAcceptance" to if (accept) "accepted" else "declined",
                        "status" to if (accept) "Customer Accepted" else "Proposal Declined",
                        "customerResponseNote" to responseNote.trim().take(500),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                .await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, "${PartnerNetworkConstants.COLLECTION_HIRING_REQUESTS}/$requestId")
            Result.failure(e)
        }
    }

    suspend fun cancelHiringRequest(requestId: String): Result<Unit> {
        return try {
            requireSignedInUid()
            db.collection(PartnerNetworkConstants.COLLECTION_HIRING_REQUESTS)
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
            handleFirestoreError(e, OperationType.UPDATE, "${PartnerNetworkConstants.COLLECTION_HIRING_REQUESTS}/$requestId")
            Result.failure(e)
        }
    }
}
