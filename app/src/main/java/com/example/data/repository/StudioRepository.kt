package com.example.data.repository

import android.content.Context
import android.util.Log
import com.example.R
import com.example.data.model.AdminEmailAlert
import com.example.data.model.AppointmentNotification
import com.example.data.model.BlogPost
import com.example.data.model.GalleryItem
import com.example.data.model.ModelRegistration
import com.example.data.model.ServiceReview
import com.example.data.model.ShootBooking
import com.example.data.model.StudioAnnouncement
import com.example.data.model.UserProfile
import com.example.data.model.WEDDING_ALBUM_ORDER_MARKER
import com.example.data.model.WeddingAlbumCalculator
import com.example.data.model.WeddingAlbumOrderStatus
import com.example.util.OperationType
import com.example.util.StudioConstants
import com.example.util.StudioContactDetails
import com.example.util.handleFirestoreError
import com.google.firebase.Firebase
import com.google.firebase.Timestamp
import com.google.firebase.auth.auth
import com.google.firebase.auth.userProfileChangeRequest
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.Source
import com.google.firebase.firestore.Transaction
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

enum class OrphanDeleteResult {
    DELETED,
    SKIPPED_MODEL_EXISTS,
    SKIPPED_NOT_FOUND
}

data class OrphanCleanupSummary(
    val cleaned: Int,
    val skipped: Int,
    val failed: Int,
    val firstError: Throwable? = null
)

data class UserDataDeletionReport(
    val deletedModelCount: Int,
    val remainingPublicModelOrphans: Int
)

class PartialUserDataDeletionException(
    val deletedModels: Int,
    val totalModels: Int,
    val deletedDocuments: Int,
    val remainingPublicModelOrphans: Int,
    val failedStage: String,
    cause: Throwable
) : RuntimeException(
    "Partial user data deletion failure at stage '$failedStage' " +
        "(deletedModels=$deletedModels/$totalModels, deletedDocuments=$deletedDocuments, " +
        "remainingPublicModelOrphans=$remainingPublicModelOrphans)",
    cause
)

internal interface UserDataDeletionOps {
    suspend fun isCallerAdmin(): Boolean
    suspend fun fetchUserModelIdsFromServer(): List<String>
    suspend fun checkPublicModelExistsFromServer(modelId: String): Boolean
    suspend fun deleteModelAtomicallyAsAdmin(modelId: String): Result<Int>
    suspend fun deleteModelDocument(modelId: String)
    suspend fun fetchBookingDocIds(): List<String>
    suspend fun deleteBookingDocument(docId: String)
    suspend fun fetchGalleryDocIds(): List<String>
    suspend fun deleteGalleryDocument(docId: String)
    suspend fun fetchReviewDocIds(): List<String>
    suspend fun deleteReviewDocument(docId: String)
    suspend fun fetchNotificationDocIds(): List<String>
    suspend fun deleteNotificationDocument(docId: String)
    suspend fun deleteUserProfileDocument()
}

class StudioRepository(
    private val db: FirebaseFirestore,
    private val emailRelay: SparkEmailRelayService = SparkEmailRelayService(db)
) {

    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private val auth = Firebase.auth

    private fun requireUserId(): String {
        return auth.currentUser?.uid
            ?: throw IllegalStateException("User must be signed in with Google before performing this operation.")
    }

    // --- USER PROFILE & ADMIN CHECK ---

    suspend fun getOrCreateUserProfile(
        userId: String,
        email: String,
        displayName: String,
        photoUrl: String = ""
    ): UserProfile {
        val docRef = db.collection("users").document(userId)
        val snapshot = try {
            docRef.get().await()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.GET, docRef.path)
            throw e
        }
        val currentUser = auth.currentUser
        val isVerifiedAdminEmail = email.equals(StudioConstants.ADMIN_EMAIL, ignoreCase = true) &&
            (currentUser == null || currentUser.uid != userId || currentUser.isEmailVerified)
        val role = if (isVerifiedAdminEmail) "admin" else "user"
        val cleanPhotoUrl = photoUrl.trim().takeIf {
            it.isNotEmpty() && it.length <= 500_000 &&
                (it.startsWith("https://") || it.startsWith("http://"))
        }.orEmpty()

        if (!snapshot.exists()) {
            val profile = UserProfile(
                userId = userId,
                email = email,
                displayName = displayName,
                photoUrl = cleanPhotoUrl,
                role = role
            )
            val data = buildMap<String, Any> {
                put("userId", userId)
                put("email", email)
                put("displayName", displayName)
                if (cleanPhotoUrl.isNotEmpty()) {
                    put("photoUrl", cleanPhotoUrl)
                }
                put("role", role)
                put("createdAt", FieldValue.serverTimestamp())
                put("updatedAt", FieldValue.serverTimestamp())
            }
            try {
                docRef.set(data).await()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                handleFirestoreError(e, OperationType.CREATE, docRef.path)
                throw e
            }

            // If verified designated studio admin, also record in /admins collection
            if (isVerifiedAdminEmail) {
                try {
                    db.collection("admins").document(userId).set(
                        mapOf(
                            "userId" to userId,
                            "email" to email,
                            "createdAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    Log.w("StudioRepository", "Admin doc creation skipped: ${e.message}")
                }
            }
            return profile
        } else {
            val existing = snapshot.toObject(UserProfile::class.java) ?: UserProfile(userId = userId, email = email)
            if (isVerifiedAdminEmail && existing.role != "admin") {
                try {
                    docRef.update("role", "admin", "updatedAt", FieldValue.serverTimestamp()).await()
                    db.collection("admins").document(userId).set(
                        mapOf("userId" to userId, "email" to email, "createdAt" to FieldValue.serverTimestamp())
                    ).await()
                    return existing.copy(role = "admin")
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    handleFirestoreError(e, OperationType.UPDATE, docRef.path)
                    Log.w("StudioRepository", "Admin role sync skipped: ${e.message}")
                }
            }
            return existing
        }
    }

    suspend fun isUserAdmin(userId: String): Boolean {
        val user = auth.currentUser ?: return false
        if (user.uid != userId) return false
        if (user.email.equals(StudioConstants.ADMIN_EMAIL, ignoreCase = true) && user.isEmailVerified) {
            return true
        }
        return try {
            val adminDoc = db.collection("admins").document(userId).get().await()
            adminDoc.exists()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w("StudioRepository", "Admin check fallback to false: ${e.message}")
            false
        }
    }

    fun observeUserProfile(userId: String): Flow<UserProfile?> {
        val path = "users/$userId"
        return db.collection("users").document(userId)
            .snapshots()
            .map { snapshot ->
                if (snapshot.exists()) snapshot.toObject(UserProfile::class.java) else null
            }
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                val exceptionToLog = firestoreError ?: (error as? Exception)
                if (exceptionToLog != null && auth.currentUser?.uid == userId) {
                    handleFirestoreError(exceptionToLog, OperationType.GET, path)
                }
                throw error
            }
    }

    suspend fun updateUserProfile(
        userId: String,
        displayName: String,
        avatarUrl: String = "",
        phoneNumber: String? = null,
        city: String? = null,
        instagramHandle: String? = null,
        specialty: String? = null,
        bio: String? = null,
        portfolioLinks: List<String>? = null
    ): Result<UserProfile> {
        val docRef = db.collection("users").document(userId)
        return try {
            val uid = requireUserId()
            val existingSnap = docRef.get().await()
            val trimmedName = displayName.trim()
            val trimmedAvatar = avatarUrl.trim()
            val sanitizedLinks = portfolioLinks
                ?.map { it.trim() }
                ?.filter { it.isNotBlank() && it.length <= 300 }
                ?.distinct()
                ?.take(10)

            if (!existingSnap.exists()) {
                val currentUser = auth.currentUser
                val email = currentUser?.email.orEmpty()
                val isAdminEmail = email.equals(StudioConstants.ADMIN_EMAIL, ignoreCase = true) && currentUser?.isEmailVerified == true
                val role = if (isAdminEmail) "admin" else "user"
                val newDocData = mutableMapOf<String, Any>(
                    "userId" to uid,
                    "email" to email,
                    "displayName" to trimmedName,
                    "role" to role,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                if (trimmedAvatar.isNotBlank()) {
                    newDocData["avatarUrl"] = trimmedAvatar
                    newDocData["photoUrl"] = trimmedAvatar
                }
                if (phoneNumber != null) newDocData["phoneNumber"] = phoneNumber.trim()
                if (city != null) newDocData["city"] = city.trim()
                if (instagramHandle != null) newDocData["instagramHandle"] = instagramHandle.trim()
                if (sanitizedLinks != null) newDocData["portfolioLinks"] = sanitizedLinks
                if (specialty != null) newDocData["specialty"] = specialty.trim()
                if (bio != null) newDocData["bio"] = bio.trim()
                docRef.set(newDocData).await()
            } else {
                val updates = mutableMapOf<String, Any>(
                    "displayName" to trimmedName,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                if (trimmedAvatar.isNotBlank()) {
                    updates["avatarUrl"] = trimmedAvatar
                    updates["photoUrl"] = trimmedAvatar
                }
                if (phoneNumber != null) updates["phoneNumber"] = phoneNumber.trim()
                if (city != null) updates["city"] = city.trim()
                if (instagramHandle != null) updates["instagramHandle"] = instagramHandle.trim()
                if (sanitizedLinks != null) updates["portfolioLinks"] = sanitizedLinks
                if (specialty != null) updates["specialty"] = specialty.trim()
                if (bio != null) updates["bio"] = bio.trim()
                docRef.update(updates).await()
            }

            // Also update Firebase Auth profile so currentUser reflects new displayName and photoUri
            val user = auth.currentUser
            if (user != null && user.uid == userId) {
                try {
                    user.updateProfile(
                        userProfileChangeRequest {
                            this.displayName = trimmedName
                            if (trimmedAvatar.isNotBlank() && (trimmedAvatar.startsWith("http://") || trimmedAvatar.startsWith("https://"))) {
                                this.photoUri = android.net.Uri.parse(trimmedAvatar)
                            }
                        }
                    ).await()
                } catch (e: Exception) {
                    Log.w("StudioRepository", "Auth profile update skipped: ${e.message}")
                }
            }

            val updatedDoc = docRef.get().await()
            val profile = updatedDoc.toObject(UserProfile::class.java) ?: UserProfile(
                userId = userId,
                displayName = trimmedName,
                avatarUrl = trimmedAvatar,
                photoUrl = trimmedAvatar,
                phoneNumber = phoneNumber?.trim().orEmpty(),
                city = city?.trim().orEmpty(),
                instagramHandle = instagramHandle?.trim().orEmpty(),
                portfolioLinks = sanitizedLinks ?: emptyList(),
                specialty = specialty?.trim().orEmpty(),
                bio = bio?.trim().orEmpty()
            )
            Result.success(profile)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun updateProfilePhoto(
        userId: String,
        avatarUrl: String
    ): Result<UserProfile> {
        val trimmedAvatar = avatarUrl.trim()
        if (trimmedAvatar.length > 500_000) {
            return Result.failure(IllegalArgumentException("Profile photo size exceeds Firestore 500 KB limit."))
        }
        val docRef = db.collection("users").document(userId)
        return try {
            val uid = requireUserId()
            val existingSnap = docRef.get().await()
            if (!existingSnap.exists()) {
                val currentUser = auth.currentUser
                val email = currentUser?.email.orEmpty()
                val role = if (email.equals(StudioConstants.ADMIN_EMAIL, ignoreCase = true) && currentUser?.isEmailVerified == true) "admin" else "user"
                val displayName = currentUser?.displayName?.takeIf { it.isNotBlank() } ?: "Star Artist Member"
                val newDocData = mapOf(
                    "userId" to uid,
                    "email" to email,
                    "displayName" to displayName,
                    "avatarUrl" to trimmedAvatar,
                    "photoUrl" to trimmedAvatar,
                    "role" to role,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                docRef.set(newDocData).await()
            } else {
                docRef.update(
                    mapOf(
                        "avatarUrl" to trimmedAvatar,
                        "photoUrl" to trimmedAvatar,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }

            val user = auth.currentUser
            if (user != null && user.uid == userId && (trimmedAvatar.startsWith("http://") || trimmedAvatar.startsWith("https://"))) {
                try {
                    user.updateProfile(
                        userProfileChangeRequest {
                            this.photoUri = android.net.Uri.parse(trimmedAvatar)
                        }
                    ).await()
                } catch (e: Exception) {
                    Log.w("StudioRepository", "Auth photo update skipped: ${e.message}")
                }
            }

            val updatedDoc = docRef.get().await()
            val profile = updatedDoc.toObject(UserProfile::class.java) ?: UserProfile(
                userId = userId,
                avatarUrl = trimmedAvatar,
                photoUrl = trimmedAvatar
            )
            Result.success(profile)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    // --- MODEL REGISTRATION ---

    fun observeMyModelRegistrations(userId: String): Flow<List<ModelRegistration>> {
        val path = "models"
        return db.collection(path)
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { it.toObjects(ModelRegistration::class.java) }
            .catch { error ->
                handleFirestoreError(error, OperationType.LIST, path)
                throw error
            }
    }

    fun observeAllModelRegistrations(): Flow<List<ModelRegistration>> {
        val path = "models"
        return db.collection(path)
            .snapshots()
            .map { it.toObjects(ModelRegistration::class.java) }
            .catch { error ->
                handleFirestoreError(error, OperationType.LIST, path)
                throw error
            }
    }

    suspend fun submitModelRegistration(model: ModelRegistration): Result<String> {
        val uid = requireUserId()
        val path = "models"
        return try {
            val docRef = db.collection(path).document()
            val payload = mapOf(
                "userId" to uid,
                "fullName" to model.fullName.trim(),
                "age" to model.age,
                "gender" to model.gender,
                "city" to model.city.trim(),
                "phoneNumber" to model.phoneNumber.trim(),
                "skills" to model.skills.trim(),
                "portfolioUrls" to model.portfolioUrls.trim(),
                "consentGiven" to true,
                "status" to "pending",
                "adminNotes" to "",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            docRef.set(payload).await()
            emailRelay.triggerAsync(SparkEmailRelayService.EVENT_NEW_MODEL, docRef.id)
            Result.success(docRef.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    private data class ModelSyncCommitSnapshot(
        val rawData: Map<String, Any?>,
        val effectiveStatus: String,
        val effectiveDisabled: Boolean,
        val effectiveAdminNotes: String
    )

    /**
     * Transaction-scoped sync helper used atomically by `updateModelStatus`, `setModelDisabled`,
     * and standalone `syncPublicModelCatalogDoc`.
     * All reads MUST be completed before calling this helper.
     */
    private fun applyPublicModelSyncInTransaction(
        transaction: Transaction,
        modelId: String,
        rawModelData: Map<String, Any?>,
        modelCreatedAt: Timestamp?,
        existingPublicSnap: DocumentSnapshot,
        effectiveStatus: String,
        isDisabled: Boolean
    ) {
        val publicRef = db.collection("publicModels").document(modelId)
        val shouldBePublic = effectiveStatus == "approved" && !isDisabled
        if (shouldBePublic) {
            val publicPayload = buildPublicModelPayload(
                modelId = modelId,
                rawData = rawModelData,
                existingPublicDocExists = existingPublicSnap.exists(),
                existingPublicCreatedAt = if (existingPublicSnap.exists()) {
                    existingPublicSnap.getTimestamp("createdAt")
                } else {
                    null
                },
                modelCreatedAt = modelCreatedAt
            ) ?: throw IllegalStateException(
                "Model '$modelId' does not satisfy publicModels validation rules; transaction aborted to prevent desync."
            )
            transaction.set(publicRef, publicPayload)
        } else if (existingPublicSnap.exists()) {
            transaction.delete(publicRef)
        }
    }

    /**
     * Standalone idempotent recovery/re-sync method.
     * Reconciles `publicModels/{modelId}` from the authoritative `models/{modelId}` document
     * inside a Firestore Transaction without modifying `models/{modelId}` or overwriting `createdAt`.
     */
    suspend fun syncPublicModelCatalogDoc(modelId: String): Result<Unit> {
        val cleanModelId = modelId.trim()
        if (!isValidFirestoreDocId(cleanModelId)) {
            return Result.failure(IllegalArgumentException("Invalid model ID."))
        }
        val modelRef = db.collection("models").document(cleanModelId)
        val publicRef = db.collection("publicModels").document(cleanModelId)
        return try {
            requireUserId()
            db.runTransaction { transaction ->
                val modelSnap = transaction.get(modelRef)
                val publicSnap = transaction.get(publicRef)
                if (!modelSnap.exists()) {
                    if (publicSnap.exists()) {
                        transaction.delete(publicRef)
                    }
                    return@runTransaction null
                }
                val rawData = modelSnap.data.orEmpty()
                val status = (rawData["status"] as? String)?.trim()?.lowercase().orEmpty()
                val disabled = (rawData["isDisabled"] as? Boolean) == true
                applyPublicModelSyncInTransaction(
                    transaction = transaction,
                    modelId = cleanModelId,
                    rawModelData = rawData,
                    modelCreatedAt = modelSnap.getTimestamp("createdAt"),
                    existingPublicSnap = publicSnap,
                    effectiveStatus = status,
                    isDisabled = disabled
                )
                null
            }.await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, publicRef.path)
            Result.failure(e)
        }
    }

    /**
     * Post-commit non-critical side-effect: dispatches status notification to `users/{uid}/notifications/{notifId}`.
     * Failures are logged cleanly and never roll back an already committed model status sync.
     */
    private suspend fun writeModelStatusNotification(
        modelId: String,
        rawData: Map<String, Any?>,
        status: String,
        adminNotes: String,
        isDisabled: Boolean
    ) {
        val targetUserId = (rawData["userId"] as? String)?.trim().orEmpty()
        val fullName = (rawData["fullName"] as? String)?.trim().orEmpty()
        val payload = buildModelStatusNotificationPayload(
            modelId = modelId,
            userId = targetUserId,
            fullName = fullName,
            status = status,
            adminNotes = adminNotes,
            isDisabled = isDisabled
        ) ?: return

        val notifId = "model_${modelId}_${System.currentTimeMillis()}"
            .replace(NON_DOC_ID_CHAR_REGEX, "_")
            .take(120)
        val notifRef = db.collection("users")
            .document(targetUserId)
            .collection("notifications")
            .document(notifId)
        try {
            notifRef.set(payload).await()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w("StudioRepository", "Model notification dispatch skipped for $modelId: ${e.message}")
        }
    }

    suspend fun updateModelStatus(modelId: String, newStatus: String, adminNotes: String = ""): Result<Unit> {
        val cleanModelId = modelId.trim()
        val normalizedStatus = newStatus.trim().lowercase()
        val cleanNotes = adminNotes.trim().take(1000)

        if (!isValidFirestoreDocId(cleanModelId)) {
            return Result.failure(IllegalArgumentException("Invalid model ID."))
        }
        if (normalizedStatus !in VALID_MODEL_STATUSES) {
            return Result.failure(IllegalArgumentException("Invalid model status: $newStatus"))
        }

        val modelRef = db.collection("models").document(cleanModelId)
        val publicRef = db.collection("publicModels").document(cleanModelId)
        return try {
            requireUserId()
            val commitSnapshot = db.runTransaction { transaction ->
                // 1. All reads FIRST
                val modelSnap = transaction.get(modelRef)
                val publicSnap = transaction.get(publicRef)
                if (!modelSnap.exists()) {
                    throw NoSuchElementException("Model registration not found: $cleanModelId")
                }

                val rawData = modelSnap.data.orEmpty()
                val nextDisabled = if (normalizedStatus == "approved") {
                    false
                } else {
                    (rawData["isDisabled"] as? Boolean) == true
                }

                // 2. Validate & prepare publicModels write BEFORE mutating models/{modelId}
                val modelUpdates = mapOf(
                    "status" to normalizedStatus,
                    "isDisabled" to nextDisabled,
                    "adminNotes" to cleanNotes,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                applyPublicModelSyncInTransaction(
                    transaction = transaction,
                    modelId = cleanModelId,
                    rawModelData = rawData,
                    modelCreatedAt = modelSnap.getTimestamp("createdAt"),
                    existingPublicSnap = publicSnap,
                    effectiveStatus = normalizedStatus,
                    isDisabled = nextDisabled
                )
                transaction.update(modelRef, modelUpdates)

                ModelSyncCommitSnapshot(
                    rawData = rawData,
                    effectiveStatus = normalizedStatus,
                    effectiveDisabled = nextDisabled,
                    effectiveAdminNotes = cleanNotes
                )
            }.await()

            // 3. Post-commit non-critical side-effects (isolated from core DB atomicity)
            writeModelStatusNotification(
                modelId = cleanModelId,
                rawData = commitSnapshot.rawData,
                status = commitSnapshot.effectiveStatus,
                adminNotes = commitSnapshot.effectiveAdminNotes,
                isDisabled = commitSnapshot.effectiveDisabled
            )
            if (normalizedStatus == "approved" || normalizedStatus == "rejected") {
                emailRelay.triggerAsync(SparkEmailRelayService.EVENT_MODEL_STATUS_CHANGED, cleanModelId)
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, modelRef.path)
            Result.failure(e)
        }
    }

    suspend fun setModelDisabled(
        modelId: String,
        isDisabled: Boolean,
        adminNotes: String? = null
    ): Result<Unit> {
        val cleanModelId = modelId.trim()
        if (!isValidFirestoreDocId(cleanModelId)) {
            return Result.failure(IllegalArgumentException("Invalid model ID."))
        }

        val modelRef = db.collection("models").document(cleanModelId)
        val publicRef = db.collection("publicModels").document(cleanModelId)
        return try {
            requireUserId()
            val commitSnapshot = db.runTransaction { transaction ->
                // 1. All reads FIRST
                val modelSnap = transaction.get(modelRef)
                val publicSnap = transaction.get(publicRef)
                if (!modelSnap.exists()) {
                    throw NoSuchElementException("Model registration not found: $cleanModelId")
                }

                val rawData = modelSnap.data.orEmpty()
                val currentStatus = (rawData["status"] as? String)?.trim()?.lowercase().orEmpty()
                val resolvedNotes = adminNotes?.trim()?.take(1000)
                    ?: (rawData["adminNotes"] as? String)?.trim()?.take(1000).orEmpty()

                val modelUpdates = linkedMapOf<String, Any>(
                    "isDisabled" to isDisabled,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                if (adminNotes != null) {
                    modelUpdates["adminNotes"] = resolvedNotes
                }

                // 2. Atomic publicModels sync + models update
                applyPublicModelSyncInTransaction(
                    transaction = transaction,
                    modelId = cleanModelId,
                    rawModelData = rawData,
                    modelCreatedAt = modelSnap.getTimestamp("createdAt"),
                    existingPublicSnap = publicSnap,
                    effectiveStatus = currentStatus,
                    isDisabled = isDisabled
                )
                transaction.update(modelRef, modelUpdates)

                ModelSyncCommitSnapshot(
                    rawData = rawData,
                    effectiveStatus = currentStatus,
                    effectiveDisabled = isDisabled,
                    effectiveAdminNotes = resolvedNotes
                )
            }.await()

            // 3. Post-commit notification (send on disable, or when re-enabling an approved model)
            if (isDisabled || commitSnapshot.effectiveStatus == "approved") {
                writeModelStatusNotification(
                    modelId = cleanModelId,
                    rawData = commitSnapshot.rawData,
                    status = commitSnapshot.effectiveStatus,
                    adminNotes = commitSnapshot.effectiveAdminNotes,
                    isDisabled = commitSnapshot.effectiveDisabled
                )
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, modelRef.path)
            Result.failure(e)
        }
    }

    private suspend fun deleteModelRegistrationDetailed(modelId: String): Result<Int> {
        val cleanModelId = modelId.trim()
        if (!isValidFirestoreDocId(cleanModelId)) {
            return Result.failure(IllegalArgumentException("Invalid model ID."))
        }

        val modelRef = db.collection("models").document(cleanModelId)
        val publicRef = db.collection("publicModels").document(cleanModelId)
        return try {
            requireUserId()
            val deletedDocCount = db.runTransaction { transaction ->
                // 1. Explicitly inspect existence of BOTH documents before deleting
                val modelSnap = transaction.get(modelRef)
                val publicSnap = transaction.get(publicRef)

                // 2. Atomic dual delete — count is computed freshly inside each attempt and returned
                // as the committed transaction result so Firestore retries never double-count.
                executeAtomicModelDeleteAttempt(
                    modelId = cleanModelId,
                    modelDocExists = modelSnap.exists(),
                    publicDocExists = publicSnap.exists(),
                    deletePublicDoc = { transaction.delete(publicRef) },
                    deleteModelDoc = { transaction.delete(modelRef) }
                )
            }.await()
            Result.success(deletedDocCount)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, modelRef.path)
            Result.failure(e)
        }
    }

    suspend fun deleteModelRegistration(modelId: String): Result<Unit> {
        return deleteModelRegistrationDetailed(modelId).map { Unit }
    }

    /**
     * Authoritative server-only orphan detection for `publicModels`.
     * Always reads BOTH `models` and `publicModels` from `Source.SERVER` (never cache, never partial ViewModel state).
     * Fails closed on any read error so cleanup can never run against incomplete data.
     */
    suspend fun findOrphanPublicModelIds(): Result<List<String>> {
        return try {
            requireUserId()
            val modelsSnap = db.collection("models").get(Source.SERVER).await()
            val publicSnap = db.collection("publicModels").get(Source.SERVER).await()
            val modelIds = modelsSnap.documents.map { it.id }.toSet()
            val publicIds = publicSnap.documents.map { it.id }.toSet()
            Result.success(computeOrphanPublicModelIds(publicModelIds = publicIds, existingModelIds = modelIds))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.LIST, "publicModels")
            Result.failure(e)
        }
    }

    /**
     * Deletes a single orphaned `publicModels/{modelId}` document inside its own Firestore Transaction.
     * Re-reads BOTH `models/{modelId}` and `publicModels/{modelId}` before any write.
     * Hard Guard: If `models/{modelId}` exists, performs ZERO writes and returns [OrphanDeleteResult.SKIPPED_MODEL_EXISTS].
     */
    suspend fun deleteOrphanPublicModelIfMissing(modelId: String): Result<OrphanDeleteResult> {
        val cleanId = modelId.trim()
        if (!isValidFirestoreDocId(cleanId)) {
            return Result.failure(IllegalArgumentException("Invalid model document ID."))
        }
        val modelRef = db.collection("models").document(cleanId)
        val publicRef = db.collection("publicModels").document(cleanId)
        return try {
            requireUserId()
            val outcome = db.runTransaction { transaction ->
                // All reads strictly before any write
                val modelSnap = transaction.get(modelRef)
                val publicSnap = transaction.get(publicRef)

                if (modelSnap.exists()) {
                    // Hard safety guard: never touch publicModels or models if parent model exists
                    OrphanDeleteResult.SKIPPED_MODEL_EXISTS
                } else if (!publicSnap.exists()) {
                    OrphanDeleteResult.SKIPPED_NOT_FOUND
                } else {
                    transaction.delete(publicRef)
                    OrphanDeleteResult.DELETED
                }
            }.await()
            Result.success(outcome)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, publicRef.path)
            Result.failure(e)
        }
    }

    /**
     * Cleans up a list of candidate orphan IDs by running a separate transaction per ID.
     * Failure on one ID never aborts other IDs and never modifies valid `models` documents.
     */
    suspend fun cleanupOrphanPublicModels(orphanIds: List<String>): OrphanCleanupSummary {
        var cleaned = 0
        var skipped = 0
        var failed = 0
        var firstError: Throwable? = null

        for (rawId in orphanIds.distinct()) {
            val result = deleteOrphanPublicModelIfMissing(rawId)
            result.fold(
                onSuccess = { outcome ->
                    when (outcome) {
                        OrphanDeleteResult.DELETED -> cleaned++
                        OrphanDeleteResult.SKIPPED_MODEL_EXISTS,
                        OrphanDeleteResult.SKIPPED_NOT_FOUND -> skipped++
                    }
                },
                onFailure = { error ->
                    failed++
                    if (firstError == null) {
                        firstError = error
                    }
                }
            )
        }

        return OrphanCleanupSummary(
            cleaned = cleaned,
            skipped = skipped,
            failed = failed,
            firstError = firstError
        )
    }

    // --- SHOOT BOOKINGS ---

    fun observeMyBookings(userId: String): Flow<List<ShootBooking>> {
        val path = "bookings"
        return db.collection(path)
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snapshot ->
                snapshot.toObjects(ShootBooking::class.java)
                    .sortedByDescending { it.createdAt?.toDate()?.time ?: 0L }
            }
            .catch { error ->
                handleFirestoreError(error, OperationType.LIST, path)
                throw error
            }
    }

    fun observeAllBookings(): Flow<List<ShootBooking>> {
        val path = "bookings"
        return db.collection(path)
            .snapshots()
            .map { snapshot ->
                snapshot.toObjects(ShootBooking::class.java)
                    .sortedByDescending { it.createdAt?.toDate()?.time ?: 0L }
            }
            .catch { error ->
                handleFirestoreError(error, OperationType.LIST, path)
                throw error
            }
    }

    suspend fun createBooking(booking: ShootBooking): Result<String> {
        val uid = requireUserId()
        val path = "bookings"

        val cleanName = booking.clientName.trim()
        val cleanPhone = booking.contactNumber.trim()
        val cleanService = booking.serviceType.trim()
        val cleanDate = booking.preferredDate.trim()
        val cleanTime = booking.preferredTime.trim().take(50)
        val cleanLocation = booking.location.trim().ifEmpty { "Studio (Talwara Khurd)" }.take(200)
        val cleanNotes = booking.notes.trim().take(1000)

        if (cleanName.length !in 2..100) {
            return Result.failure(IllegalArgumentException("Client name must be between 2 and 100 characters."))
        }
        if (cleanPhone.length !in 8..20) {
            return Result.failure(IllegalArgumentException("Contact number must be between 8 and 20 characters."))
        }
        if (cleanService.isEmpty() || cleanService.length > 100) {
            return Result.failure(IllegalArgumentException("Please select a valid service type (Modeling, Photography, or Video Production)."))
        }
        if (cleanDate.isEmpty() || cleanDate.length > 50) {
            return Result.failure(IllegalArgumentException("Please provide a valid preferred shoot date."))
        }

        return try {
            val docRef = db.collection(path).document()
            val payload = mapOf(
                "userId" to uid,
                "clientName" to cleanName,
                "contactNumber" to cleanPhone,
                "serviceType" to cleanService,
                "preferredDate" to cleanDate,
                "preferredTime" to cleanTime,
                "location" to cleanLocation,
                "notes" to cleanNotes,
                "status" to "Pending",
                "fcmToken" to booking.fcmToken,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            docRef.set(payload).await()
            emailRelay.triggerAsync(SparkEmailRelayService.EVENT_NEW_BOOKING, docRef.id)
            Result.success(docRef.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun updateBookingStatus(bookingId: String, newStatus: String): Result<Unit> {
        val docRef = db.collection("bookings").document(bookingId)
        return try {
            val snapshot = docRef.get().await()
            val existingNotes = snapshot.getString("notes").orEmpty()
            val existingService = snapshot.getString("serviceType").orEmpty()
            val isAlbumOrder = existingNotes.startsWith(WEDDING_ALBUM_ORDER_MARKER) ||
                existingService.startsWith("Wedding Album Order", ignoreCase = true)

            val updates = if (isAlbumOrder) {
                val albumStatus = WeddingAlbumOrderStatus.fromLabel(newStatus)
                val updatedNotes = WeddingAlbumCalculator.updateStatusInNotes(existingNotes, albumStatus)
                mapOf(
                    "status" to albumStatus.toFirestoreBookingStatus(),
                    "notes" to updatedNotes.take(1000),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            } else {
                mapOf(
                    "status" to newStatus,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            }
            docRef.update(updates).await()
            emailRelay.triggerAsync(SparkEmailRelayService.EVENT_BOOKING_STATUS_CHANGED, bookingId)
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun updateWeddingAlbumOrderStatus(
        bookingId: String,
        firestoreStatus: String,
        updatedNotes: String
    ): Result<Unit> {
        val docRef = db.collection("bookings").document(bookingId)
        return try {
            docRef.update(
                mapOf(
                    "status" to firestoreStatus,
                    "notes" to updatedNotes.take(1000),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            emailRelay.triggerAsync(SparkEmailRelayService.EVENT_BOOKING_STATUS_CHANGED, bookingId)
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun cancelUserBooking(bookingId: String): Result<Unit> {
        requireUserId()
        val cleanId = bookingId.trim()
        if (cleanId.isEmpty()) {
            return Result.failure(IllegalArgumentException("Booking ID cannot be empty."))
        }
        val docRef = db.collection("bookings").document(cleanId)
        return try {
            docRef.update(
                mapOf(
                    "status" to "Cancelled",
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun deleteBooking(bookingId: String): Result<Unit> {
        val docRef = db.collection("bookings").document(bookingId)
        return try {
            docRef.delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, docRef.path)
            Result.failure(e)
        }
    }

    // --- GALLERY ITEMS ---

    fun observeApprovedGallery(): Flow<List<GalleryItem>> {
        val path = "gallery"
        return db.collection(path)
            .whereEqualTo("status", "approved")
            .snapshots()
            .map { it.toObjects(GalleryItem::class.java) }
            .catch { error ->
                handleFirestoreError(error, OperationType.LIST, path)
                throw error
            }
    }

    fun observeMyGalleryItems(userId: String): Flow<List<GalleryItem>> {
        val path = "gallery"
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection(path)
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { it.toObjects(GalleryItem::class.java) }
            .catch { error ->
                handleFirestoreError(error, OperationType.LIST, path)
                throw error
            }
    }

    fun observeAllGalleryItems(): Flow<List<GalleryItem>> {
        val path = "gallery"
        return db.collection(path)
            .snapshots()
            .map { it.toObjects(GalleryItem::class.java) }
            .catch { error ->
                handleFirestoreError(error, OperationType.LIST, path)
                throw error
            }
    }

    suspend fun addGalleryItem(item: GalleryItem, autoApprove: Boolean = false): Result<String> {
        val uid = requireUserId()
        val path = "gallery"
        val cleanTitle = item.title.trim()
        val cleanMediaUrl = item.mediaUrl.trim()
        val cleanThumbnailUrl = if (
            cleanMediaUrl.startsWith("data:image/", ignoreCase = true) &&
            (item.thumbnailUrl.trim() == cleanMediaUrl || item.thumbnailUrl.trim().length > 200_000)
        ) {
            ""
        } else {
            item.thumbnailUrl.trim()
        }
        if (cleanTitle.isEmpty() || cleanTitle.length > 120) {
            return Result.failure(IllegalArgumentException("Portfolio title must be between 1 and 120 characters."))
        }
        if (cleanMediaUrl.isEmpty() || cleanMediaUrl.length > 850_000) {
            return Result.failure(IllegalArgumentException("Portfolio media exceeds the 850 KB upload limit."))
        }
        val status = if (autoApprove) "approved" else "pending"
        return try {
            val docRef = db.collection(path).document()
            val payload = mapOf(
                "userId" to uid,
                "title" to cleanTitle,
                "category" to item.category,
                "mediaType" to item.mediaType,
                "mediaUrl" to cleanMediaUrl,
                "thumbnailUrl" to cleanThumbnailUrl,
                "isDemo" to item.isDemo,
                "status" to status,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            docRef.set(payload).await()
            Result.success(docRef.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun updateGalleryStatus(itemId: String, status: String): Result<Unit> {
        val docRef = db.collection("gallery").document(itemId)
        return try {
            docRef.update(
                mapOf(
                    "status" to status,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun deleteGalleryItem(itemId: String): Result<Unit> {
        val docRef = db.collection("gallery").document(itemId)
        return try {
            docRef.delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, docRef.path)
            Result.failure(e)
        }
    }

    // --- DATA DELETION REQUEST COMPLIANCE ---

    suspend fun deleteUserData(userId: String): Result<Unit> {
        return deleteUserDataDetailed(userId).map { Unit }
    }

    /**
     * Deletes user-owned Firestore documents while strictly respecting `firestore.rules`:
     * - Full Fail-Closed Pre-Flight: `models`, `publicModels` (non-admin only), `bookings`, `gallery`,
     *   `reviews`, and `users/{userId}/notifications` are ALL read from `Source.SERVER` BEFORE any delete
     *   begins. If ANY pre-flight read fails, 0 documents are deleted across all collections and the
     *   original `Result.failure` is returned.
     * - Delete phase reuses only the pre-fetched server document IDs without re-querying.
     * - Admin callers atomically remove both `models/{id}` and `publicModels/{id}` via
     *   [deleteModelRegistrationDetailed], returning the exact retry-safe committed document count (1 or 2).
     * - Non-admin callers never delete `publicModels`; any mid-delete error returns
     *   `Result.failure(PartialUserDataDeletionException(...))` (never false success).
     */
    suspend fun deleteUserDataDetailed(userId: String): Result<UserDataDeletionReport> {
        val ops = object : UserDataDeletionOps {
            override suspend fun isCallerAdmin(): Boolean {
                val callerUid = requireUserId()
                return isUserAdmin(callerUid)
            }

            override suspend fun fetchUserModelIdsFromServer(): List<String> {
                return db.collection("models")
                    .whereEqualTo("userId", userId)
                    .get(Source.SERVER)
                    .await()
                    .documents
                    .map { it.id }
            }

            override suspend fun checkPublicModelExistsFromServer(modelId: String): Boolean {
                return db.collection("publicModels")
                    .document(modelId)
                    .get(Source.SERVER)
                    .await()
                    .exists()
            }

            override suspend fun deleteModelAtomicallyAsAdmin(modelId: String): Result<Int> {
                return deleteModelRegistrationDetailed(modelId)
            }

            override suspend fun deleteModelDocument(modelId: String) {
                db.collection("models").document(modelId).delete().await()
            }

            override suspend fun fetchBookingDocIds(): List<String> {
                return db.collection("bookings")
                    .whereEqualTo("userId", userId)
                    .get(Source.SERVER)
                    .await()
                    .documents
                    .map { it.id }
            }

            override suspend fun deleteBookingDocument(docId: String) {
                db.collection("bookings").document(docId).delete().await()
            }

            override suspend fun fetchGalleryDocIds(): List<String> {
                return db.collection("gallery")
                    .whereEqualTo("userId", userId)
                    .get(Source.SERVER)
                    .await()
                    .documents
                    .map { it.id }
            }

            override suspend fun deleteGalleryDocument(docId: String) {
                db.collection("gallery").document(docId).delete().await()
            }

            override suspend fun fetchReviewDocIds(): List<String> {
                return db.collection("reviews")
                    .whereEqualTo("userId", userId)
                    .get(Source.SERVER)
                    .await()
                    .documents
                    .map { it.id }
            }

            override suspend fun deleteReviewDocument(docId: String) {
                db.collection("reviews").document(docId).delete().await()
            }

            override suspend fun fetchNotificationDocIds(): List<String> {
                return db.collection("users")
                    .document(userId)
                    .collection("notifications")
                    .get(Source.SERVER)
                    .await()
                    .documents
                    .map { it.id }
            }

            override suspend fun deleteNotificationDocument(docId: String) {
                db.collection("users")
                    .document(userId)
                    .collection("notifications")
                    .document(docId)
                    .delete()
                    .await()
            }

            override suspend fun deleteUserProfileDocument() {
                db.collection("users").document(userId).delete().await()
            }
        }
        return executeUserDataDeletion(ops)
    }

    // Seed default DEMO gallery items if collection is empty
    suspend fun seedInitialDemoGalleryIfNeeded(adminUid: String) {
        try {
            val existing = db.collection("gallery").limit(1).get().await()
            if (existing.isEmpty) {
                val demoItems = listOf(
                    GalleryItem(
                        userId = adminUid,
                        title = "Royal Gold Bridal Shoot",
                        category = "Bridal",
                        mediaType = "photo",
                        mediaUrl = "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&q=80",
                        thumbnailUrl = "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=400&q=80",
                        isDemo = true,
                        status = "approved"
                    ),
                    GalleryItem(
                        userId = adminUid,
                        title = "Vogue Runway High Fashion",
                        category = "Fashion",
                        mediaType = "photo",
                        mediaUrl = "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&q=80",
                        thumbnailUrl = "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=400&q=80",
                        isDemo = true,
                        status = "approved"
                    ),
                    GalleryItem(
                        userId = adminUid,
                        title = "4K Cinema Ad Reel Production",
                        category = "Video Reel",
                        mediaType = "video",
                        mediaUrl = "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=800&q=80",
                        thumbnailUrl = "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=400&q=80",
                        isDemo = true,
                        status = "approved"
                    ),
                    GalleryItem(
                        userId = adminUid,
                        title = "Luxury Watch Commercial Campaign",
                        category = "Commercial",
                        mediaType = "photo",
                        mediaUrl = "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=800&q=80",
                        thumbnailUrl = "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=400&q=80",
                        isDemo = true,
                        status = "approved"
                    ),
                    GalleryItem(
                        userId = adminUid,
                        title = "Star Artist Studio Editorial Stills",
                        category = "Editorial",
                        mediaType = "photo",
                        mediaUrl = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&q=80",
                        thumbnailUrl = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=80",
                        isDemo = true,
                        status = "approved"
                    ),
                    GalleryItem(
                        userId = adminUid,
                        title = "Classic Studio Monochromatic Portrait",
                        category = "Portrait",
                        mediaType = "photo",
                        mediaUrl = "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&q=80",
                        thumbnailUrl = "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&q=80",
                        isDemo = true,
                        status = "approved"
                    )
                )

                for (item in demoItems) {
                    addGalleryItem(item, autoApprove = true)
                }
            }
        } catch (e: Exception) {
            Log.w("StudioRepository", "Demo seed check completed or skipped: ${e.message}")
        }
    }

    // --- STUDIO BLOG, NEWS & PHOTOGRAPHY TIPS ---

    fun observeBlogPosts(): Flow<List<BlogPost>> {
        val path = "posts"
        return db.collection(path)
            .whereEqualTo("status", "published")
            .snapshots()
            .map { snapshot ->
                val posts = snapshot.toObjects(BlogPost::class.java)
                if (posts.isEmpty()) {
                    defaultSeedBlogPosts()
                } else {
                    posts.sortedByDescending { it.createdAt?.toDate()?.time ?: 0L }
                }
            }
            .catch { e ->
                if (e is CancellationException) throw e
                Log.w("StudioRepository", "Failed observing posts, falling back to seed: ${e.message}")
                emit(defaultSeedBlogPosts())
            }
    }

    fun observeAllBlogPostsForAdmin(): Flow<List<BlogPost>> {
        val path = "posts"
        return db.collection(path)
            .snapshots()
            .map { snapshot ->
                val posts = snapshot.toObjects(BlogPost::class.java)
                if (posts.isEmpty()) {
                    defaultSeedBlogPosts()
                } else {
                    posts.sortedByDescending { it.createdAt?.toDate()?.time ?: 0L }
                }
            }
            .catch { e ->
                if (e is CancellationException) throw e
                Log.w("StudioRepository", "Admin posts listener error: ${e.message}")
                emit(defaultSeedBlogPosts())
            }
    }

    suspend fun createBlogPost(
        title: String,
        category: String,
        content: String,
        summary: String,
        imageUrl: String,
        tags: String,
        status: String = "published",
        authorName: String = "Star Artist Studio",
        readTimeMinutes: Long = 3L
    ): Result<String> {
        val uid = requireUserId()
        val path = "posts"
        return try {
            val docRef = db.collection(path).document()
            val data = hashMapOf<String, Any>(
                "authorId" to uid,
                "authorName" to authorName,
                "title" to title.trim(),
                "category" to category,
                "content" to content.trim(),
                "summary" to summary.trim(),
                "imageUrl" to imageUrl.trim(),
                "tags" to tags.trim(),
                "status" to status,
                "readTimeMinutes" to readTimeMinutes,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            docRef.set(data).await()
            Result.success(docRef.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun updateBlogPost(
        postId: String,
        title: String,
        category: String,
        content: String,
        summary: String,
        imageUrl: String,
        tags: String,
        status: String
    ): Result<Unit> {
        val path = "posts"
        return try {
            val updates = mapOf(
                "title" to title.trim(),
                "category" to category,
                "content" to content.trim(),
                "summary" to summary.trim(),
                "imageUrl" to imageUrl.trim(),
                "tags" to tags.trim(),
                "status" to status,
                "updatedAt" to FieldValue.serverTimestamp()
            )
            db.collection(path).document(postId).update(updates).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun deleteBlogPost(postId: String): Result<Unit> {
        val path = "posts"
        return try {
            db.collection(path).document(postId).delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, path)
            Result.failure(e)
        }
    }

    // --- SERVICE RATINGS & REVIEWS ---

    fun observeReviews(): Flow<List<ServiceReview>> {
        val path = "reviews"
        return db.collection(path)
            .snapshots()
            .map { snapshot ->
                snapshot.toObjects(ServiceReview::class.java)
                    .sortedByDescending { it.createdAt?.toDate()?.time ?: 0L }
            }
            .catch { error ->
                handleFirestoreError(error, OperationType.LIST, path)
                throw error
            }
    }

    fun observeMyReviews(userId: String): Flow<List<ServiceReview>> {
        val path = "reviews"
        return db.collection(path)
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snapshot ->
                snapshot.toObjects(ServiceReview::class.java)
                    .sortedByDescending { it.createdAt?.toDate()?.time ?: 0L }
            }
            .catch { error ->
                handleFirestoreError(error, OperationType.LIST, path)
                throw error
            }
    }

    suspend fun submitServiceReview(
        bookingId: String,
        serviceType: String,
        rating: Int,
        comment: String,
        reviewerName: String,
        reviewerAvatarUrl: String = ""
    ): Result<String> {
        val uid = requireUserId()
        val cleanBookingId = bookingId.trim()
        val reviewId = "${uid}_${cleanBookingId}"
        val docRef = db.collection("reviews").document(reviewId)
        val safeReviewerName = reviewerName.trim().ifEmpty { "Studio Member" }.take(100)
        val safeServiceType = serviceType.trim().ifEmpty { "Studio Session" }.take(100)
        val safeAvatar = reviewerAvatarUrl.trim()
        val cleanComment = comment.trim()

        return try {
            val existingSnap = docRef.get().await()
            if (!existingSnap.exists()) {
                val payload = hashMapOf<String, Any>(
                    "userId" to uid,
                    "bookingId" to cleanBookingId,
                    "reviewerName" to safeReviewerName,
                    "reviewerAvatarUrl" to safeAvatar,
                    "serviceType" to safeServiceType,
                    "rating" to rating.toLong(),
                    "comment" to cleanComment,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                docRef.set(payload).await()
            } else {
                val updates = hashMapOf<String, Any>(
                    "rating" to rating.toLong(),
                    "comment" to cleanComment,
                    "reviewerName" to safeReviewerName,
                    "reviewerAvatarUrl" to safeAvatar,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                docRef.update(updates).await()
            }
            Result.success(reviewId)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docRef.path)
            Result.failure(e)
        }
    }

    // --- FIREBASE CLOUD MESSAGING: STUDIO ANNOUNCEMENTS & APPOINTMENT NOTIFICATIONS ---

    fun observeStudioAnnouncements(): Flow<List<StudioAnnouncement>> {
        val path = "announcements"
        return db.collection(path)
            .snapshots()
            .map { snapshot ->
                snapshot.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            StudioAnnouncement::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull() ?: parseStudioAnnouncementFallback(doc)
                }.sortedByDescending {
                    (it.createdAt ?: it.updatedAt)?.toDate()?.time ?: 0L
                }
            }
            .catch { error ->
                if (error is CancellationException) throw error
                handleFirestoreError(error, OperationType.LIST, path)
                throw error
            }
    }

    suspend fun publishStudioAnnouncement(
        title: String,
        message: String,
        category: String = "Studio Update",
        priority: String = "normal",
        actionRoute: String = "home",
        authorName: String = "Star Artist Studio"
    ): Result<String> {
        val uid = requireUserId()
        val path = "announcements"
        val cleanTitle = title.trim()
        val cleanMessage = message.trim()
        if (cleanTitle.length < 3 || cleanTitle.length > 140) {
            return Result.failure(IllegalArgumentException("Announcement title must be between 3 and 140 characters."))
        }
        if (cleanMessage.length < 5 || cleanMessage.length > 2000) {
            return Result.failure(IllegalArgumentException("Announcement message must be between 5 and 2000 characters."))
        }
        val validCategories = setOf("Studio Update", "Casting Call", "Offer & Discount", "Schedule Alert", "Workshop & Gear")
        val safeCategory = if (category in validCategories) category else "Studio Update"
        val safePriority = if (priority == "urgent") "urgent" else "normal"
        val validRoutes = setOf("home", "bookings", "catalog", "portfolio", "models")
        val safeRoute = if (actionRoute in validRoutes) actionRoute else "home"

        return try {
            val docRef = db.collection(path).document()
            val payload = hashMapOf<String, Any>(
                "authorId" to uid,
                "authorName" to authorName.trim().ifEmpty { "Star Artist Studio" }.take(100),
                "title" to cleanTitle,
                "message" to cleanMessage,
                "category" to safeCategory,
                "priority" to safePriority,
                "targetTopic" to "studio_announcements",
                "actionRoute" to safeRoute,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            docRef.set(payload).await()
            Result.success(docRef.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun deleteStudioAnnouncement(announcementId: String): Result<Unit> {
        requireUserId()
        val cleanId = announcementId.trim()
        if (cleanId.isEmpty()) {
            return Result.failure(IllegalArgumentException("Announcement ID cannot be empty."))
        }
        val docRef = db.collection("announcements").document(cleanId)
        return try {
            docRef.delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, docRef.path)
            Result.failure(e)
        }
    }

    fun observeUserNotifications(userId: String): Flow<List<AppointmentNotification>> {
        if (userId.isBlank()) return flowOf(emptyList())
        val path = "users/$userId/notifications"
        return db.collection("users")
            .document(userId)
            .collection("notifications")
            .snapshots()
            .map { snapshot ->
                snapshot.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            AppointmentNotification::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull() ?: parseAppointmentNotificationFallback(doc)
                }.sortedByDescending {
                    (it.createdAt ?: it.updatedAt)?.toDate()?.time ?: 0L
                }
            }
            .catch { error ->
                if (error is CancellationException) throw error
                handleFirestoreError(error, OperationType.LIST, path)
                throw error
            }
    }

    fun observeAdminEmailAlerts(): Flow<List<AdminEmailAlert>> {
        val path = "adminEmailAlerts"
        return db.collection(path)
            .snapshots()
            .map { snapshot ->
                snapshot.documents.mapNotNull { doc ->
                    parseAdminEmailAlertSafely(doc)
                }.sortedByDescending {
                    (it.createdAt ?: it.updatedAt)?.toDate()?.time ?: 0L
                }
            }
            .catch { error ->
                if (error is CancellationException) throw error
                handleFirestoreError(error, OperationType.LIST, path)
                throw error
            }
    }

    suspend fun createAppointmentNotification(
        targetUserId: String,
        bookingId: String,
        title: String,
        message: String,
        status: String,
        serviceType: String = "",
        targetFcmToken: String = ""
    ): Result<String> {
        requireUserId()
        val cleanTargetUserId = targetUserId.trim()
        val cleanBookingId = bookingId.trim()
        val cleanTitle = title.trim()
        val cleanMessage = message.trim()
        if (cleanTargetUserId.isEmpty() || cleanBookingId.isEmpty()) {
            return Result.failure(IllegalArgumentException("Target user and booking ID are required."))
        }
        if (cleanTitle.length < 2 || cleanMessage.length < 3) {
            return Result.failure(IllegalArgumentException("Notification title and message cannot be empty."))
        }
        val validStatuses = setOf("Pending", "Confirmed", "Completed", "Cancelled", "Rescheduled")
        val safeStatus = if (status in validStatuses) status else "Confirmed"
        val path = "users/$cleanTargetUserId/notifications"
        return try {
            val docRef = db.collection("users")
                .document(cleanTargetUserId)
                .collection("notifications")
                .document()
            val payload = hashMapOf<String, Any>(
                "userId" to cleanTargetUserId,
                "bookingId" to cleanBookingId,
                "title" to cleanTitle.take(160),
                "message" to cleanMessage.take(2000),
                "status" to safeStatus,
                "serviceType" to serviceType.trim().take(120),
                "targetFcmToken" to targetFcmToken.trim().take(512),
                "isRead" to false,
                "channelType" to "appointment_status",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            docRef.set(payload).await()
            Result.success(docRef.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun markNotificationRead(userId: String, notificationId: String): Result<Unit> {
        requireUserId()
        val cleanUserId = userId.trim()
        val cleanNotificationId = notificationId.trim()
        if (cleanUserId.isEmpty() || cleanNotificationId.isEmpty()) {
            return Result.failure(IllegalArgumentException("User ID and notification ID cannot be empty."))
        }
        val docRef = db.collection("users")
            .document(cleanUserId)
            .collection("notifications")
            .document(cleanNotificationId)
        return try {
            docRef.update(
                mapOf(
                    "isRead" to true,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun markAllNotificationsRead(userId: String, notificationIds: List<String> = emptyList()): Result<Unit> {
        requireUserId()
        val cleanUserId = userId.trim()
        if (cleanUserId.isEmpty()) {
            return Result.success(Unit)
        }
        val path = "users/$cleanUserId/notifications"
        return try {
            val colRef = db.collection("users").document(cleanUserId).collection("notifications")
            val providedIds = notificationIds.map { it.trim() }.filter { it.isNotEmpty() }.distinct()
            val targetIds = if (providedIds.isNotEmpty()) {
                providedIds
            } else {
                colRef.get().await().documents
                    .filter { it.getBoolean("isRead") != true }
                    .map { it.id }
            }
            if (targetIds.isEmpty()) {
                return Result.success(Unit)
            }
            targetIds.chunked(450).forEach { chunk ->
                val batch = db.batch()
                chunk.forEach { notifId ->
                    batch.update(
                        colRef.document(notifId),
                        mapOf(
                            "isRead" to true,
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    )
                }
                batch.commit().await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun markAdminAlertRead(alertId: String): Result<Unit> {
        requireUserId()
        val cleanId = alertId.trim()
        if (cleanId.isEmpty()) {
            return Result.failure(IllegalArgumentException("Admin alert ID cannot be empty."))
        }
        val docRef = db.collection("adminEmailAlerts").document(cleanId)
        return try {
            docRef.update(
                mapOf(
                    "isRead" to true,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun markAllAdminAlertsRead(alertIds: List<String> = emptyList()): Result<Unit> {
        requireUserId()
        val path = "adminEmailAlerts"
        return try {
            val colRef = db.collection(path)
            val providedIds = alertIds.map { it.trim() }.filter { it.isNotEmpty() }.distinct()
            val targetIds = if (providedIds.isNotEmpty()) {
                providedIds
            } else {
                colRef.get().await().documents
                    .filter { doc ->
                        val status = (doc.get("status") as? String).orEmpty()
                        val rawRead = doc.get("isRead")
                        val isAlreadyRead = if (rawRead != null) {
                            parseFlexibleBoolean(rawRead, false)
                        } else {
                            status.equals("acknowledged", ignoreCase = true)
                        }
                        !isAlreadyRead
                    }
                    .map { it.id }
            }
            if (targetIds.isEmpty()) {
                return Result.success(Unit)
            }
            targetIds.chunked(450).forEach { chunk ->
                val batch = db.batch()
                chunk.forEach { alertId ->
                    batch.update(
                        colRef.document(alertId),
                        mapOf(
                            "isRead" to true,
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    )
                }
                batch.commit().await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    private fun parseStudioAnnouncementFallback(doc: DocumentSnapshot): StudioAnnouncement? {
        val data = doc.data ?: return null
        val title = (data["title"] as? String)?.trim().orEmpty()
        val message = (data["message"] as? String)?.trim().orEmpty()
        if (title.isBlank() && message.isBlank()) return null
        return StudioAnnouncement(
            id = doc.id,
            authorId = (data["authorId"] as? String).orEmpty(),
            authorName = (data["authorName"] as? String)?.takeIf { it.isNotBlank() } ?: "Star Artist Studio",
            title = title.ifBlank { "Studio Update" },
            message = message,
            category = (data["category"] as? String)?.takeIf { it.isNotBlank() } ?: "Studio Update",
            priority = (data["priority"] as? String)?.takeIf { it.isNotBlank() } ?: "normal",
            targetTopic = (data["targetTopic"] as? String).orEmpty().ifBlank { "studio_announcements" },
            actionRoute = (data["actionRoute"] as? String).orEmpty().ifBlank { "home" },
            createdAt = parseFlexibleTimestamp(data["createdAt"]),
            updatedAt = parseFlexibleTimestamp(data["updatedAt"])
        )
    }

    private fun parseAppointmentNotificationFallback(doc: DocumentSnapshot): AppointmentNotification? {
        val data = doc.data ?: return null
        val title = (data["title"] as? String)?.trim().orEmpty()
        val message = (data["message"] as? String)?.trim().orEmpty()
        if (title.isBlank() && message.isBlank()) return null
        return AppointmentNotification(
            id = doc.id,
            userId = (data["userId"] as? String).orEmpty(),
            bookingId = (data["bookingId"] as? String).orEmpty(),
            title = title.ifBlank { "Studio Notification" },
            message = message,
            status = (data["status"] as? String)?.takeIf { it.isNotBlank() } ?: "Pending",
            serviceType = (data["serviceType"] as? String).orEmpty(),
            targetFcmToken = (data["targetFcmToken"] as? String).orEmpty(),
            isRead = parseFlexibleBoolean(data["isRead"], default = false),
            channelType = (data["channelType"] as? String)?.takeIf { it.isNotBlank() } ?: "appointment_status",
            createdAt = parseFlexibleTimestamp(data["createdAt"]),
            updatedAt = parseFlexibleTimestamp(data["updatedAt"])
        )
    }

    private fun parseAdminEmailAlertSafely(doc: DocumentSnapshot): AdminEmailAlert? {
        val data = doc.data ?: return null
        val parsed = runCatching {
            doc.toObject(
                AdminEmailAlert::class.java,
                DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
            )
        }.getOrNull()
        val status = parsed?.status ?: (data["status"] as? String)?.takeIf { it.isNotBlank() } ?: "queued"
        val rawIsRead = data["isRead"]
        val resolvedIsRead = if (rawIsRead != null) {
            parseFlexibleBoolean(rawIsRead, default = false)
        } else {
            status.equals("acknowledged", ignoreCase = true)
        }
        return if (parsed != null) {
            parsed.copy(isRead = resolvedIsRead)
        } else {
            val subject = (data["subject"] as? String)?.trim().orEmpty()
            val summary = (data["summary"] as? String)?.trim().orEmpty()
            if (subject.isBlank() && summary.isBlank()) return null
            AdminEmailAlert(
                id = doc.id,
                type = (data["type"] as? String)?.takeIf { it.isNotBlank() } ?: "booking",
                recordId = (data["recordId"] as? String).orEmpty(),
                recipientEmail = (data["recipientEmail"] as? String).orEmpty(),
                subject = subject.ifBlank { "Studio Admin Alert" },
                summary = summary,
                status = status,
                source = (data["source"] as? String).orEmpty(),
                messageId = (data["messageId"] as? String).orEmpty(),
                errorMessage = (data["errorMessage"] as? String).orEmpty(),
                isRead = resolvedIsRead,
                createdAt = parseFlexibleTimestamp(data["createdAt"]),
                updatedAt = parseFlexibleTimestamp(data["updatedAt"])
            )
        }
    }

    private fun parseFlexibleBoolean(raw: Any?, default: Boolean): Boolean {
        return when (raw) {
            is Boolean -> raw
            is Number -> raw.toInt() != 0
            is String -> when (raw.trim().lowercase(Locale.US)) {
                "true", "1", "yes" -> true
                "false", "0", "no" -> false
                else -> default
            }
            else -> default
        }
    }

    private fun parseFlexibleTimestamp(raw: Any?): Timestamp? {
        return when (raw) {
            is Timestamp -> raw
            is Date -> Timestamp(raw)
            is Number -> {
                val num = raw.toLong()
                if (num <= 0L) null else {
                    val millis = if (num < 10_000_000_000L) num * 1000L else num
                    Timestamp(Date(millis))
                }
            }
            is String -> {
                val clean = raw.trim()
                if (clean.isEmpty()) null else {
                    val patterns = listOf(
                        "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
                        "yyyy-MM-dd'T'HH:mm:ss'Z'",
                        "yyyy-MM-dd'T'HH:mm:ss",
                        "yyyy-MM-dd HH:mm:ss",
                        "yyyy-MM-dd"
                    )
                    patterns.firstNotNullOfOrNull { pattern ->
                        runCatching {
                            SimpleDateFormat(pattern, Locale.US).apply {
                                timeZone = TimeZone.getTimeZone("UTC")
                                isLenient = true
                            }.parse(clean)?.let { Timestamp(it) }
                        }.getOrNull()
                    }
                }
            }
            else -> null
        }
    }

    suspend fun updateNotificationPreferences(
        userId: String,
        announcementsOptIn: Boolean,
        appointmentPushOptIn: Boolean,
        fcmToken: String? = null
    ): Result<Unit> {
        requireUserId()
        val cleanUserId = userId.trim()
        if (cleanUserId.isEmpty()) {
            return Result.failure(IllegalArgumentException("User ID cannot be empty."))
        }
        val docRef = db.collection("users").document(cleanUserId)
        return try {
            val updates = mutableMapOf<String, Any>(
                "announcementsOptIn" to announcementsOptIn,
                "appointmentPushOptIn" to appointmentPushOptIn,
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (!fcmToken.isNullOrBlank()) {
                updates["fcmToken"] = fcmToken.trim().take(512)
                updates["fcmTokenUpdatedAt"] = FieldValue.serverTimestamp()
            }
            docRef.update(updates).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    // --- CLIENT FAVORITE SERVICE PACKAGES ---

    suspend fun updateFavoriteServicePackages(
        userId: String,
        favoritePackageIds: List<String>
    ): Result<List<String>> {
        val sanitized = favoritePackageIds
            .map { it.trim() }
            .filter { it.isNotBlank() && it.length <= 64 }
            .distinct()
            .take(30)
        val docRef = db.collection("users").document(userId)
        return try {
            val uid = requireUserId()
            if (uid != userId) {
                return Result.failure(IllegalAccessException("Cannot update favorites for another user."))
            }
            val snap = docRef.get().await()
            if (!snap.exists()) {
                val currentUser = auth.currentUser
                val email = currentUser?.email.orEmpty()
                val role = if (email.equals(StudioConstants.ADMIN_EMAIL, ignoreCase = true) && currentUser?.isEmailVerified == true) "admin" else "user"
                val displayName = currentUser?.displayName?.takeIf { it.isNotBlank() } ?: "Star Artist Member"
                docRef.set(
                    mapOf(
                        "userId" to uid,
                        "email" to email,
                        "displayName" to displayName,
                        "role" to role,
                        "favoritePackageIds" to sanitized,
                        "createdAt" to FieldValue.serverTimestamp(),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            } else {
                docRef.update(
                    mapOf(
                        "favoritePackageIds" to sanitized,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }
            Result.success(sanitized)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    suspend fun toggleFavoriteServicePackage(
        userId: String,
        packageId: String
    ): Result<List<String>> {
        val cleanId = packageId.trim()
        if (cleanId.isEmpty()) {
            return Result.failure(IllegalArgumentException("Service package ID cannot be empty."))
        }
        val docRef = db.collection("users").document(userId)
        return try {
            val uid = requireUserId()
            if (uid != userId) {
                return Result.failure(IllegalAccessException("Cannot modify another user's favorite packages."))
            }
            val snap = docRef.get().await()
            val currentList = if (snap.exists()) {
                @Suppress("UNCHECKED_CAST")
                (snap.get("favoritePackageIds") as? List<*>)
                    ?.mapNotNull { it as? String }
                    .orEmpty()
            } else {
                emptyList()
            }
            val nextList = if (cleanId in currentList) {
                currentList.filterNot { it == cleanId }
            } else {
                (currentList + cleanId).distinct().take(30)
            }
            updateFavoriteServicePackages(userId, nextList)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docRef.path)
            Result.failure(e)
        }
    }

    companion object {
        private val VALID_MODEL_STATUSES = setOf("pending", "approved", "rejected")
        private val FIRESTORE_DOC_ID_REGEX = Regex("^[a-zA-Z0-9_\\-]+$")
        private val NON_DOC_ID_CHAR_REGEX = Regex("[^a-zA-Z0-9_-]")
        private val STRICT_UNSIGNED_INT_REGEX = Regex("^\\d+$")
        private val SAFE_HTTP_URL_REGEX = Regex("^https?://[^\\s]+$", RegexOption.IGNORE_CASE)
        private val DATA_IMAGE_PREFIX_REGEX = Regex("^data:image/(jpeg|jpg|png|webp);base64,", RegexOption.IGNORE_CASE)
        private const val MAX_PUBLIC_PORTFOLIO_PHOTOS = 4
        private const val MAX_PUBLIC_PHOTO_CHARS = 150_000

        internal val PUBLIC_MODEL_ALLOWED_KEYS: Set<String> = setOf(
            "modelId", "fullName", "gender", "age", "city", "state", "heightCm",
            "languages", "experienceLevel", "skills", "bio", "portfolioUrl",
            "portfolioPhotos", "introVideoUrl", "portfolioAvailable",
            "photoConsent", "avatarUrl", "category", "isOfficialRoster",
            "createdAt", "updatedAt"
        )

        internal fun isValidFirestoreDocId(id: String): Boolean {
            return id.length in 1..128 && FIRESTORE_DOC_ID_REGEX.matches(id)
        }

        private fun parseStrictLong(raw: Any?): Long? {
            return when (raw) {
                is Long -> raw
                is Int -> raw.toLong()
                is Short -> raw.toLong()
                is Byte -> raw.toLong()
                is Double -> if (raw.isFinite() && raw % 1.0 == 0.0) raw.toLong() else null
                is Float -> if (raw.isFinite() && raw % 1.0f == 0.0f) raw.toLong() else null
                is String -> {
                    val trimmed = raw.trim()
                    if (STRICT_UNSIGNED_INT_REGEX.matches(trimmed)) trimmed.toLongOrNull() else null
                }
                else -> null
            }
        }

        private fun extractSafeHttpUrl(raw: Any?): String? {
            val text = (raw as? String)?.trim().orEmpty()
            if (text.isEmpty()) return null
            return text
                .split('\n', ',', ' ')
                .map { it.trim() }
                .firstOrNull { candidate ->
                    candidate.length in 1..2000 && SAFE_HTTP_URL_REGEX.matches(candidate)
                }
        }

        private fun sanitizePublicImageSrc(raw: Any?): String? {
            val clean = (raw as? String)?.trim().orEmpty()
            if (clean.isEmpty() || clean.length > MAX_PUBLIC_PHOTO_CHARS) return null
            val allowed = DATA_IMAGE_PREFIX_REGEX.containsMatchIn(clean) ||
                clean.startsWith("/images/") ||
                SAFE_HTTP_URL_REGEX.matches(clean)
            return if (allowed) clean else null
        }

        private fun sanitizePublicPortfolioPhotos(raw: Any?): List<String> {
            val list = raw as? List<*> ?: return emptyList()
            val seen = LinkedHashSet<String>()
            for (item in list) {
                val clean = sanitizePublicImageSrc(item) ?: continue
                seen.add(clean)
                if (seen.size >= MAX_PUBLIC_PORTFOLIO_PHOTOS) break
            }
            return seen.toList()
        }

        /**
         * Builds a strictly privacy-safe, 21-key whitelisted payload for `publicModels/{modelId}`
         * matching `isValidPublicModel()` in `firestore.rules` 1:1.
         */
        internal fun buildPublicModelPayload(
            modelId: String,
            rawData: Map<String, Any?>,
            existingPublicDocExists: Boolean = false,
            existingPublicCreatedAt: Timestamp? = null,
            modelCreatedAt: Timestamp? = null
        ): Map<String, Any>? {
            val cleanModelId = modelId.trim()
            if (!isValidFirestoreDocId(cleanModelId)) return null

            val fullName = (rawData["fullName"] as? String)?.trim().orEmpty()
            if (fullName.length !in 2..100) return null

            val city = (rawData["city"] as? String)?.trim().orEmpty()
            if (city.length !in 1..100) return null

            // Strict opt-in photo consent: missing/null/non-boolean strictly defaults to false
            val consentGiven = (rawData["consentGiven"] as? Boolean) == true
            val rawPhotoConsent = (rawData["photoConsent"] as? Boolean) == true
            val effectivePhotoConsent = consentGiven && rawPhotoConsent

            val safePortfolioPhotos: List<String> = if (effectivePhotoConsent) {
                sanitizePublicPortfolioPhotos(rawData["portfolioPhotos"])
            } else {
                emptyList()
            }

            // firestore.rules:206 — if portfolioPhotos is non-empty, avatarUrl MUST be ""
            val safeAvatarUrl: String = if (effectivePhotoConsent && safePortfolioPhotos.isEmpty()) {
                sanitizePublicImageSrc(rawData["avatarUrl"]) ?: ""
            } else {
                ""
            }

            val validPortfolioUrl = extractSafeHttpUrl(rawData["portfolioUrl"])
                ?: extractSafeHttpUrl(rawData["portfolioUrls"])
            val validIntroVideoUrl = extractSafeHttpUrl(rawData["introVideoUrl"])
            val hasPortfolio = (validPortfolioUrl != null) || safePortfolioPhotos.isNotEmpty()

            val payload = linkedMapOf<String, Any>(
                "modelId" to cleanModelId,
                "fullName" to fullName,
                "city" to city,
                "portfolioPhotos" to safePortfolioPhotos,
                "portfolioAvailable" to hasPortfolio,
                "photoConsent" to effectivePhotoConsent,
                "avatarUrl" to safeAvatarUrl,
                "isOfficialRoster" to true,
                "updatedAt" to FieldValue.serverTimestamp()
            )

            // Preserve original createdAt; never overwrite an existing publicModels.createdAt
            if (existingPublicDocExists) {
                val preservedCreatedAt = existingPublicCreatedAt ?: modelCreatedAt
                if (preservedCreatedAt != null) {
                    payload["createdAt"] = preservedCreatedAt
                }
            } else {
                payload["createdAt"] = modelCreatedAt ?: FieldValue.serverTimestamp()
            }

            // Optional fields preserved strictly when valid; omitted when missing/invalid (no fake defaults)
            (rawData["gender"] as? String)?.trim()?.takeIf { it.isNotEmpty() && it.length <= 50 }?.let {
                payload["gender"] = it
            }
            parseStrictLong(rawData["age"])?.takeIf { it in 18L..100L }?.let {
                payload["age"] = it
            }
            (rawData["state"] as? String)?.trim()?.takeIf { it.isNotEmpty() && it.length <= 60 }?.let {
                payload["state"] = it
            }
            parseStrictLong(rawData["heightCm"])?.takeIf { it in 120L..230L }?.let {
                payload["heightCm"] = it
            }
            (rawData["languages"] as? String)?.trim()?.takeIf { it.isNotEmpty() && it.length <= 300 }?.let {
                payload["languages"] = it
            }
            (rawData["experienceLevel"] as? String)?.trim()?.takeIf { it.isNotEmpty() && it.length <= 40 }?.let {
                payload["experienceLevel"] = it
            }
            (rawData["skills"] as? String)?.trim()?.takeIf { it.isNotEmpty() && it.length <= 1000 }?.let {
                payload["skills"] = it
            }
            (rawData["bio"] as? String)?.trim()?.takeIf { it.isNotEmpty() && it.length <= 500 }?.let {
                payload["bio"] = it
            }
            if (validPortfolioUrl != null) {
                payload["portfolioUrl"] = validPortfolioUrl
            }
            if (validIntroVideoUrl != null) {
                payload["introVideoUrl"] = validIntroVideoUrl
            }
            (rawData["category"] as? String)?.trim()?.takeIf { it.isNotEmpty() && it.length <= 60 }?.let {
                payload["category"] = it
            }

            if (!payload.keys.all { it in PUBLIC_MODEL_ALLOWED_KEYS }) {
                return null
            }
            return payload
        }

        /**
         * Pure builder for user notification payload on model status/disable changes.
         * Matches `isValidAppointmentNotification()` in `firestore.rules:166-179` and Web `model-portal.js:264-319`.
         */
        internal fun buildModelStatusNotificationPayload(
            modelId: String,
            userId: String,
            fullName: String,
            status: String,
            adminNotes: String,
            isDisabled: Boolean
        ): Map<String, Any>? {
            val cleanUid = userId.trim()
            val cleanModelId = modelId.trim()
            if (cleanUid.isEmpty() || cleanUid.length > 128 || !isValidFirestoreDocId(cleanModelId)) {
                return null
            }
            val displayName = fullName.trim().ifEmpty { "Artist" }.take(100)
            val cleanNotes = adminNotes.trim().take(1000)
            val noteSuffix = if (cleanNotes.isNotEmpty()) " Studio Note: $cleanNotes" else ""
            val normalizedStatus = status.trim().lowercase()

            val (notifStatus, title, message) = when {
                isDisabled -> Triple(
                    "Disabled",
                    "Model Profile Temporarily Disabled",
                    "Hi $displayName, your Star Artist Studio model profile is currently hidden from the public catalog.$noteSuffix"
                )
                normalizedStatus == "approved" -> Triple(
                    "Approved",
                    "Congratulations! Model Profile Approved",
                    "Welcome to the Official Star Artist Studio Roster, $displayName! Your profile is now live in our Casting & Model Discovery Catalog.$noteSuffix"
                )
                normalizedStatus == "rejected" -> Triple(
                    "Rejected",
                    "Model Application Update",
                    "Hi $displayName, your model application was not approved at this time. You can update your profile and photos anytime.$noteSuffix"
                )
                else -> return null
            }

            return linkedMapOf<String, Any>(
                "userId" to cleanUid,
                "bookingId" to "model_$cleanModelId".take(128),
                "title" to title.take(160),
                "message" to message.take(1900),
                "status" to notifStatus,
                "serviceType" to "Model Roster Verification",
                "channelType" to "model_status",
                "isRead" to false,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
        }

        /**
         * Pure helper computing orphan `publicModels` document IDs:
         * returns IDs present in `publicModelIds` that do NOT exist in `existingModelIds`.
         */
        internal fun computeOrphanPublicModelIds(
            publicModelIds: Set<String>,
            existingModelIds: Set<String>
        ): List<String> {
            return publicModelIds
                .asSequence()
                .map { it.trim() }
                .filter { it.isNotEmpty() && it !in existingModelIds }
                .distinct()
                .sorted()
                .toList()
        }

        /**
         * Retry-safe single transaction attempt helper for atomic dual deletion of
         * `models/{modelId}` and `publicModels/{modelId}`.
         * Uses a fresh local counter on every invocation so Firestore transaction retries
         * never accumulate stale counts across aborted attempts.
         */
        internal fun executeAtomicModelDeleteAttempt(
            modelId: String,
            modelDocExists: Boolean,
            publicDocExists: Boolean,
            deletePublicDoc: () -> Unit,
            deleteModelDoc: () -> Unit
        ): Int {
            if (!modelDocExists && !publicDocExists) {
                throw NoSuchElementException("Model registration not found: $modelId")
            }
            var deletedInAttempt = 0
            if (publicDocExists) {
                deletePublicDoc()
                deletedInAttempt++
            }
            if (modelDocExists) {
                deleteModelDoc()
                deletedInAttempt++
            }
            return deletedInAttempt
        }

        /**
         * Core fail-closed user data deletion orchestration shared directly by
         * [StudioRepository.deleteUserDataDetailed] and unit tests.
         */
        internal suspend fun executeUserDataDeletion(
            ops: UserDataDeletionOps,
            onLogError: (String, Throwable) -> Unit = { message, error ->
                Log.e("StudioRepository", message, error)
            }
        ): Result<UserDataDeletionReport> {
            var deletedModelCount = 0
            var totalModelCount = 0
            var deletedDocumentCount = 0
            var remainingPublicModelOrphans = 0
            var currentStage = "preflight_auth"

            return try {
                val callerIsAdmin = ops.isCallerAdmin()

                // === FULL FAIL-CLOSED PRE-FLIGHT PHASE (ALL Source.SERVER READS BEFORE ANY DELETE) ===
                // Any read error below propagates immediately with deletedDocumentCount == 0 (0 deletes).
                currentStage = "preflight_models_query"
                val modelIds = ops.fetchUserModelIdsFromServer()
                totalModelCount = modelIds.size

                val publicModelExistsById = LinkedHashMap<String, Boolean>(modelIds.size)
                if (!callerIsAdmin) {
                    // Non-admin cannot delete publicModels per firestore.rules (allow delete: if isAdmin()).
                    // Verify ALL publicModels docs from Source.SERVER BEFORE deleting any document.
                    currentStage = "preflight_public_models_read"
                    for (modelId in modelIds) {
                        publicModelExistsById[modelId] = ops.checkPublicModelExistsFromServer(modelId)
                    }
                }

                currentStage = "preflight_bookings_query"
                val bookingDocIds = ops.fetchBookingDocIds()

                currentStage = "preflight_gallery_query"
                val galleryDocIds = ops.fetchGalleryDocIds()

                currentStage = "preflight_reviews_query"
                val reviewDocIds = ops.fetchReviewDocIds()

                currentStage = "preflight_notifications_query"
                val notificationDocIds = ops.fetchNotificationDocIds()

                // === DELETE PHASE (REUSES ONLY PRE-FETCHED SERVER DOCUMENT IDs; ZERO RE-QUERIES) ===
                // 1. Delete user's model registrations
                if (callerIsAdmin) {
                    currentStage = "models_admin_delete"
                    for (modelId in modelIds) {
                        val deleteResult = ops.deleteModelAtomicallyAsAdmin(modelId)
                        if (deleteResult.isFailure) {
                            val failure = deleteResult.exceptionOrNull()
                                ?: IllegalStateException("Failed to delete model registration.")
                            if (deletedDocumentCount > 0) {
                                onLogError(
                                    "Partial failure during deleteUserDataDetailed at stage=$currentStage " +
                                        "(deletedModels=$deletedModelCount/$totalModelCount, " +
                                        "deletedDocuments=$deletedDocumentCount)",
                                    failure
                                )
                                return Result.failure(
                                    PartialUserDataDeletionException(
                                        deletedModels = deletedModelCount,
                                        totalModels = totalModelCount,
                                        deletedDocuments = deletedDocumentCount,
                                        remainingPublicModelOrphans = remainingPublicModelOrphans,
                                        failedStage = currentStage,
                                        cause = failure
                                    )
                                )
                            }
                            return Result.failure(failure)
                        }
                        val deletedInTx = deleteResult.getOrThrow()
                        deletedModelCount++
                        deletedDocumentCount += deletedInTx
                    }
                } else {
                    currentStage = "models_non_admin_delete"
                    for (modelId in modelIds) {
                        ops.deleteModelDocument(modelId)
                        deletedModelCount++
                        deletedDocumentCount++
                        if (publicModelExistsById[modelId] == true) {
                            remainingPublicModelOrphans++
                        }
                    }
                }

                // 2. Delete user's shoot bookings (pre-fetched IDs)
                currentStage = "bookings_delete"
                for (docId in bookingDocIds) {
                    ops.deleteBookingDocument(docId)
                    deletedDocumentCount++
                }
                // 3. Delete user's uploaded gallery media items (pre-fetched IDs)
                currentStage = "gallery_delete"
                for (docId in galleryDocIds) {
                    ops.deleteGalleryDocument(docId)
                    deletedDocumentCount++
                }
                // 4. Delete user's service reviews (pre-fetched IDs)
                currentStage = "reviews_delete"
                for (docId in reviewDocIds) {
                    ops.deleteReviewDocument(docId)
                    deletedDocumentCount++
                }
                // 5. Delete user's appointment notifications subcollection (pre-fetched IDs)
                currentStage = "notifications_delete"
                for (docId in notificationDocIds) {
                    ops.deleteNotificationDocument(docId)
                    deletedDocumentCount++
                }
                // 6. Delete user profile document from Firestore
                currentStage = "user_profile_delete"
                ops.deleteUserProfileDocument()
                deletedDocumentCount++

                Result.success(
                    UserDataDeletionReport(
                        deletedModelCount = deletedModelCount,
                        remainingPublicModelOrphans = remainingPublicModelOrphans
                    )
                )
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                if (deletedDocumentCount > 0) {
                    onLogError(
                        "Partial failure during deleteUserDataDetailed at stage=$currentStage " +
                            "(deletedModels=$deletedModelCount/$totalModelCount, " +
                            "deletedDocuments=$deletedDocumentCount, " +
                            "remainingPublicModelOrphans=$remainingPublicModelOrphans)",
                        e
                    )
                    Result.failure(
                        PartialUserDataDeletionException(
                            deletedModels = deletedModelCount,
                            totalModels = totalModelCount,
                            deletedDocuments = deletedDocumentCount,
                            remainingPublicModelOrphans = remainingPublicModelOrphans,
                            failedStage = currentStage,
                            cause = e
                        )
                    )
                } else {
                    onLogError(
                        "Failed to delete user data before any writes at stage=$currentStage",
                        e
                    )
                    Result.failure(e)
                }
            }
        }

        fun defaultSeedBlogPosts(): List<BlogPost> {
            return listOf(
                BlogPost(
                    id = "seed_post_1",
                    authorId = "studio_admin",
                    authorName = "Chander Studio",
                    title = "Cinematic 3-Point Lighting Guide for Fashion Portfolios",
                    category = "Photography Tips",
                    content = """Cinematic lighting elevates high-fashion photography from standard catalog shots to striking editorial imagery. At Star Artist Studio in Talwara Khurd, we utilize a specialized three-point lighting bay:

1. Key Light: A 600W daylight-balanced strobe or continuous LED diffused through a 120cm parabolic softbox, positioned 45 degrees relative to the model.
2. Fill Light: A secondary large 5-in-1 reflector or soft diffused strip box to soften harsh shadow transitions on the cheekbones without flattening dimension.
3. Hair & Rim Accent: A grid-focused backlight angled down from a 45-degree angle behind the talent to separate hair and shoulders cleanly against deep obsidian backdrops.

Pro Tip for Sirsa Sunlight Shoots: When taking models outdoor around Ellenabad during Golden Hour, always angle talent with backlighting and bounce warm specular reflections back into their eyes using our gold reflector foil.""",
                    summary = "Discover how to set up key, fill, and hair lights for high-fashion editorial portraits with deep obsidian separation.",
                    imageUrl = "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=800&q=80",
                    tags = "lighting,fashion,editorial,tips",
                    status = "published",
                    readTimeMinutes = 4L
                ),
                BlogPost(
                    id = "seed_post_2",
                    authorId = "studio_admin",
                    authorName = "Star Artist Studio",
                    title = "Studio Upgrade: In-House 4K Cinema Stage Launched in Talwara Khurd",
                    category = "Studio News",
                    content = """We are thrilled to announce the completion of our upgraded production facility at Star Artist Studio, Talwara Khurd, Tehsil Ellenabad, District Sirsa, Haryana - 125102!

Key Facilities Available Now:
• In-house 18ft acoustic soundstage with full overhead lighting grid
• High-speed motorized camera slider and 3-axis stabilization gimbal rigs
• 4K Cinema camera package tuned for Punjabi music videos and commercial brand advertisements
• Dedicated climate-controlled makeup, wardrobe, and green room suites for verified 18+ models
• Instant on-set preview calibrated monitors for client approval

Appointments for pre-wedding productions, fashion agency portfolios, and music video directing can now be booked online or via WhatsApp.""",
                    summary = "Tour our newly expanded 4K soundstage, acoustic bays, and professional model green rooms in Talwara Khurd, Sirsa.",
                    imageUrl = "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=800&q=80",
                    tags = "news,soundstage,4k,studio",
                    status = "published",
                    readTimeMinutes = 3L
                ),
                BlogPost(
                    id = "seed_post_3",
                    authorId = "studio_admin",
                    authorName = "Star Artist Studio",
                    title = "Behind The Scenes: Directing a High-Energy 30-Second Music Video Reel",
                    category = "Behind The Scenes",
                    content = """Go behind the scenes of our latest commercial music video production directed at Star Artist Studio:

Scene Planning & Framing:
Before rolling cameras, our director and lighting team mapped each beat to camera movements. Using slow-motion 60fps gimbal tracking, we opened with an intense dynamic walk-in as haze diffused the rim lights.

Color Grading & Gold Contrast:
To achieve the signature Black & Gold aesthetic, we controlled wardrobe colors with custom black silk kurtas and gold-embroidered shawls. In post-production, we pushed warm amber skin tones while pinning pure obsidian blacks.

Director Note: Seamless transitions depend 90% on precise talent blocking and eye-line consistency across cut points.""",
                    summary = "Step behind the lens to see how our production crew directs, lights, and color grades high-energy music video reels.",
                    imageUrl = "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=800&q=80",
                    tags = "bts,musicvideo,cinematography,directing",
                    status = "published",
                    readTimeMinutes = 5L
                )
            )
        }
    }
}
