package com.example

import com.example.data.repository.PartialUserDataDeletionException
import com.example.data.repository.StudioRepository
import com.example.data.repository.UserDataDeletionOps
import com.example.ui.viewmodel.StudioViewModel
import java.io.IOException
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Phase 1B Final Safety Hardening Unit Tests (Pure JVM JUnit 4):
 * - Source.SERVER fail-closed pre-flight reads (initial models query + non-admin publicModels reads)
 * - Strict read-before-delete ordering
 * - Mid-delete PartialUserDataDeletionException reporting (no false success)
 * - Retry-safe exact 1-doc / 2-doc counting in Admin atomic deletion
 * - Safe user-facing error reporting without internal/PII leakage
 */
class Phase1BDeletionSafetyTest {

    private class RecordingDeletionOps(
        private val callerIsAdmin: Boolean = false,
        private val modelIds: List<String> = emptyList(),
        private val initialModelsError: Throwable? = null,
        private val publicModelExists: Map<String, Boolean> = emptyMap(),
        private val publicModelReadErrorIds: Set<String> = emptySet(),
        private val failModelDeleteId: String? = null,
        private val adminAtomicDeleteHandler: ((String) -> Result<Int>)? = null,
        private val bookingIds: List<String> = listOf("bk_1", "bk_2"),
        private val bookingsReadError: Throwable? = null,
        private val failBookingDeleteId: String? = null,
        private val galleryIds: List<String> = listOf("gal_1"),
        private val galleryReadError: Throwable? = null,
        private val reviewIds: List<String> = listOf("rev_1"),
        private val reviewsReadError: Throwable? = null,
        private val notificationIds: List<String> = listOf("notif_1"),
        private val notificationsReadError: Throwable? = null
    ) : UserDataDeletionOps {

        val events = mutableListOf<String>()
        val deletedModels = mutableListOf<String>()
        val deletedBookings = mutableListOf<String>()
        val deletedGallery = mutableListOf<String>()
        val deletedReviews = mutableListOf<String>()
        val deletedNotifications = mutableListOf<String>()
        var deletedUserProfile = false
        var modelsReadCount = 0
        var publicModelReadCount = 0
        var bookingsReadCount = 0
        var galleryReadCount = 0
        var reviewsReadCount = 0
        var notificationsReadCount = 0
        var adminAtomicDeleteCalls = 0

        val totalNonAdminDeleteCalls: Int
            get() = deletedModels.size +
                deletedBookings.size +
                deletedGallery.size +
                deletedReviews.size +
                deletedNotifications.size +
                if (deletedUserProfile) 1 else 0

        val totalAnyDeleteCalls: Int
            get() = adminAtomicDeleteCalls + totalNonAdminDeleteCalls

        override suspend fun isCallerAdmin(): Boolean {
            events.add("auth:isCallerAdmin")
            return callerIsAdmin
        }

        override suspend fun fetchUserModelIdsFromServer(): List<String> {
            modelsReadCount++
            events.add("read:models:server")
            initialModelsError?.let { throw it }
            return modelIds
        }

        override suspend fun checkPublicModelExistsFromServer(modelId: String): Boolean {
            publicModelReadCount++
            events.add("read:publicModels/$modelId:server")
            if (modelId in publicModelReadErrorIds) {
                throw IOException("Simulated network failure reading publicModels/$modelId")
            }
            return publicModelExists[modelId] == true
        }

        override suspend fun deleteModelAtomicallyAsAdmin(modelId: String): Result<Int> {
            adminAtomicDeleteCalls++
            events.add("delete:adminAtomic/$modelId")
            val handler = adminAtomicDeleteHandler
                ?: error("adminAtomicDeleteHandler must be configured for admin tests")
            return handler(modelId)
        }

        override suspend fun deleteModelDocument(modelId: String) {
            events.add("delete:models/$modelId")
            if (modelId == failModelDeleteId) {
                throw IOException("Simulated timeout deleting models/$modelId")
            }
            deletedModels.add(modelId)
        }

        override suspend fun fetchBookingDocIds(): List<String> {
            bookingsReadCount++
            events.add("read:bookings:server")
            bookingsReadError?.let { throw it }
            return bookingIds
        }

        override suspend fun deleteBookingDocument(docId: String) {
            events.add("delete:bookings/$docId")
            if (docId == failBookingDeleteId) {
                throw IOException("Simulated unavailable deleting bookings/$docId")
            }
            deletedBookings.add(docId)
        }

        override suspend fun fetchGalleryDocIds(): List<String> {
            galleryReadCount++
            events.add("read:gallery:server")
            galleryReadError?.let { throw it }
            return galleryIds
        }

        override suspend fun deleteGalleryDocument(docId: String) {
            events.add("delete:gallery/$docId")
            deletedGallery.add(docId)
        }

        override suspend fun fetchReviewDocIds(): List<String> {
            reviewsReadCount++
            events.add("read:reviews:server")
            reviewsReadError?.let { throw it }
            return reviewIds
        }

        override suspend fun deleteReviewDocument(docId: String) {
            events.add("delete:reviews/$docId")
            deletedReviews.add(docId)
        }

        override suspend fun fetchNotificationDocIds(): List<String> {
            notificationsReadCount++
            events.add("read:notifications:server")
            notificationsReadError?.let { throw it }
            return notificationIds
        }

        override suspend fun deleteNotificationDocument(docId: String) {
            events.add("delete:notifications/$docId")
            deletedNotifications.add(docId)
        }

        override suspend fun deleteUserProfileDocument() {
            events.add("delete:users/self")
            deletedUserProfile = true
        }
    }

    /**
     * Simulates Firestore's runTransaction retry semantics: invokes [attempt] multiple times
     * before committing on the final attempt and returning only that final attempt's result.
     */
    private fun simulateFirestoreTransactionWithRetries(
        retriesBeforeCommit: Int,
        attempt: () -> Int
    ): Int {
        var attemptNumber = 0
        while (true) {
            attemptNumber++
            val committedValue = attempt()
            if (attemptNumber > retriesBeforeCommit) {
                return committedValue
            }
        }
    }

    @Test
    fun initialModelsServerQueryFailure_performsZeroDeletesAndReturnsOriginalError() = runTest {
        val offlineError = IOException("Device offline for Source.SERVER models query")
        val ops = RecordingDeletionOps(
            callerIsAdmin = false,
            initialModelsError = offlineError
        )
        val loggedMessages = mutableListOf<String>()

        val result = StudioRepository.executeUserDataDeletion(ops) { msg, _ ->
            loggedMessages.add(msg)
        }

        assertTrue("Offline initial models query must fail closed", result.isFailure)
        assertSame(offlineError, result.exceptionOrNull())
        assertFalse(
            "Zero-write pre-flight failure must NOT be wrapped as PartialUserDataDeletionException",
            result.exceptionOrNull() is PartialUserDataDeletionException
        )
        assertEquals(0, ops.publicModelReadCount)
        assertEquals(0, ops.totalNonAdminDeleteCalls)
        assertTrue(loggedMessages.any { it.contains("before any writes at stage=preflight_models_query") })
    }

    @Test
    fun nonAdminPreFlightPublicModelReadFailure_performsZeroDeletesAcrossAllCollections() = runTest {
        val ops = RecordingDeletionOps(
            callerIsAdmin = false,
            modelIds = listOf("m_1", "m_2", "m_3"),
            publicModelExists = mapOf("m_1" to true, "m_3" to false),
            publicModelReadErrorIds = setOf("m_2")
        )
        val loggedMessages = mutableListOf<String>()

        val result = StudioRepository.executeUserDataDeletion(ops) { msg, _ ->
            loggedMessages.add(msg)
        }

        assertTrue("Pre-flight publicModels Source.SERVER read error must abort", result.isFailure)
        val error = result.exceptionOrNull()
        assertTrue(
            "Original read exception should propagate when 0 writes happened",
            error is IOException
        )
        assertFalse(error is PartialUserDataDeletionException)
        assertEquals(2, ops.publicModelReadCount)
        assertEquals(0, ops.totalNonAdminDeleteCalls)
        assertTrue(ops.events.none { it.startsWith("delete:") })
        assertTrue(loggedMessages.any { it.contains("before any writes at stage=preflight_public_models_read") })
    }

    @Test
    fun nonAdminPreFlightSuccess_completesAllPublicModelReadsStrictlyBeforeAnyDelete() = runTest {
        val ops = RecordingDeletionOps(
            callerIsAdmin = false,
            modelIds = listOf("m_1", "m_2", "m_3"),
            publicModelExists = mapOf("m_1" to true, "m_2" to false, "m_3" to true)
        )

        val result = StudioRepository.executeUserDataDeletion(ops) { _, _ -> }

        assertTrue(result.isSuccess)
        val report = result.getOrThrow()
        assertEquals(3, report.deletedModelCount)
        assertEquals(2, report.remainingPublicModelOrphans)

        val lastPublicReadIndex = ops.events.indexOfLast { it.startsWith("read:publicModels/") }
        val firstDeleteIndex = ops.events.indexOfFirst { it.startsWith("delete:") }
        assertTrue("All publicModels reads must run", lastPublicReadIndex >= 0)
        assertTrue("Deletes must run after pre-flight succeeds", firstDeleteIndex > lastPublicReadIndex)
        assertEquals(listOf("m_1", "m_2", "m_3"), ops.deletedModels)
        assertEquals(listOf("bk_1", "bk_2"), ops.deletedBookings)
        assertEquals(listOf("gal_1"), ops.deletedGallery)
        assertEquals(listOf("rev_1"), ops.deletedReviews)
        assertEquals(listOf("notif_1"), ops.deletedNotifications)
        assertTrue(ops.deletedUserProfile)
    }

    @Test
    fun nonAdminMidDeleteFailure_inModelsStage_reportsExplicitPartialFailureNeverSuccess() = runTest {
        val ops = RecordingDeletionOps(
            callerIsAdmin = false,
            modelIds = listOf("m_1", "m_2", "m_3"),
            publicModelExists = mapOf("m_1" to true, "m_2" to true, "m_3" to false),
            failModelDeleteId = "m_2"
        )
        val loggedMessages = mutableListOf<String>()

        val result = StudioRepository.executeUserDataDeletion(ops) { msg, _ ->
            loggedMessages.add(msg)
        }

        assertTrue("Mid-delete failure must NEVER return success", result.isFailure)
        val partial = result.exceptionOrNull() as? PartialUserDataDeletionException
        assertTrue("Expected PartialUserDataDeletionException", partial != null)
        requireNotNull(partial)
        assertEquals("models_non_admin_delete", partial.failedStage)
        assertEquals(1, partial.deletedModels)
        assertEquals(3, partial.totalModels)
        assertEquals(1, partial.deletedDocuments)
        assertEquals(1, partial.remainingPublicModelOrphans)
        assertTrue(partial.cause is IOException)
        assertEquals(listOf("m_1"), ops.deletedModels)
        assertTrue(ops.deletedBookings.isEmpty())
        assertFalse(ops.deletedUserProfile)
        assertTrue(loggedMessages.any { it.contains("Partial failure") && it.contains("models_non_admin_delete") })
    }

    @Test
    fun nonAdminMidDeleteFailure_inBookingsStage_reportsAccurateCumulativeCounts() = runTest {
        val ops = RecordingDeletionOps(
            callerIsAdmin = false,
            modelIds = listOf("m_1", "m_2"),
            publicModelExists = mapOf("m_1" to true, "m_2" to false),
            bookingIds = listOf("bk_1", "bk_2"),
            failBookingDeleteId = "bk_2"
        )

        val result = StudioRepository.executeUserDataDeletion(ops) { _, _ -> }

        assertTrue(result.isFailure)
        val partial = result.exceptionOrNull() as PartialUserDataDeletionException
        assertEquals("bookings_delete", partial.failedStage)
        assertEquals(2, partial.deletedModels)
        assertEquals(2, partial.totalModels)
        assertEquals(3, partial.deletedDocuments) // 2 models + 1 booking
        assertEquals(1, partial.remainingPublicModelOrphans)
        assertFalse(ops.deletedUserProfile)
    }

    @Test
    fun adminAtomicModelDeleteAttempt_countsOneOrTwoDocsAccuratelyEvenAcrossTransactionRetries() {
        var publicDeleteAttempts = 0
        var modelDeleteAttempts = 0

        // Case 1: Pending/Disabled model (only models/{id} exists) retried 2 times -> must return 1, NOT 3
        val pendingCount = simulateFirestoreTransactionWithRetries(retriesBeforeCommit = 2) {
            StudioRepository.executeAtomicModelDeleteAttempt(
                modelId = "m_pending",
                modelDocExists = true,
                publicDocExists = false,
                deletePublicDoc = { publicDeleteAttempts++ },
                deleteModelDoc = { modelDeleteAttempts++ }
            )
        }
        assertEquals(1, pendingCount)
        assertEquals(0, publicDeleteAttempts)
        assertEquals(3, modelDeleteAttempts) // invoked 3 times across retries, yet returned count is strictly 1

        // Case 2: Approved model (both models/{id} and publicModels/{id} exist) retried 2 times -> must return 2, NOT 6
        publicDeleteAttempts = 0
        modelDeleteAttempts = 0
        val approvedCount = simulateFirestoreTransactionWithRetries(retriesBeforeCommit = 2) {
            StudioRepository.executeAtomicModelDeleteAttempt(
                modelId = "m_approved",
                modelDocExists = true,
                publicDocExists = true,
                deletePublicDoc = { publicDeleteAttempts++ },
                deleteModelDoc = { modelDeleteAttempts++ }
            )
        }
        assertEquals(2, approvedCount)
        assertEquals(3, publicDeleteAttempts)
        assertEquals(3, modelDeleteAttempts)

        // Case 3: Both docs missing -> throws NoSuchElementException
        var threwNotFound = false
        try {
            StudioRepository.executeAtomicModelDeleteAttempt(
                modelId = "m_missing",
                modelDocExists = false,
                publicDocExists = false,
                deletePublicDoc = {},
                deleteModelDoc = {}
            )
        } catch (_: NoSuchElementException) {
            threwNotFound = true
        }
        assertTrue("Missing both models and publicModels must throw NoSuchElementException", threwNotFound)
    }

    @Test
    fun adminDeleteFlow_countsExactOneAndTwoDocsAcrossRetriesAndReportsPartialFailureAccurately() = runTest {
        val ops = RecordingDeletionOps(
            callerIsAdmin = true,
            modelIds = listOf("m_pending", "m_approved"),
            bookingIds = listOf("bk_1"),
            failBookingDeleteId = "bk_1",
            adminAtomicDeleteHandler = { modelId ->
                val hasPublicDoc = modelId == "m_approved"
                val committedDeletedDocs = simulateFirestoreTransactionWithRetries(retriesBeforeCommit = 2) {
                    StudioRepository.executeAtomicModelDeleteAttempt(
                        modelId = modelId,
                        modelDocExists = true,
                        publicDocExists = hasPublicDoc,
                        deletePublicDoc = {},
                        deleteModelDoc = {}
                    )
                }
                Result.success(committedDeletedDocs)
            }
        )

        val result = StudioRepository.executeUserDataDeletion(ops) { _, _ -> }

        assertTrue(result.isFailure)
        assertEquals("Admin path must NOT run non-admin publicModels pre-flight reads", 0, ops.publicModelReadCount)

        val partial = result.exceptionOrNull() as PartialUserDataDeletionException
        assertEquals("bookings_delete", partial.failedStage)
        assertEquals(2, partial.deletedModels)
        assertEquals(2, partial.totalModels)
        // m_pending deleted 1 doc + m_approved deleted 2 docs = 3 Firestore docs total
        assertEquals(3, partial.deletedDocuments)
        assertEquals(0, partial.remainingPublicModelOrphans)
    }

    @Test
    fun adminDeleteFailureOnFirstModel_returnsOriginalError_andSecondModelReportsTwoDocsDeleted() = runTest {
        val firstFailureCause = IOException("Aborted on first model")
        val firstOps = RecordingDeletionOps(
            callerIsAdmin = true,
            modelIds = listOf("m_approved_1", "m_approved_2"),
            adminAtomicDeleteHandler = { Result.failure(firstFailureCause) }
        )
        val firstResult = StudioRepository.executeUserDataDeletion(firstOps) { _, _ -> }
        assertTrue(firstResult.isFailure)
        assertSame(firstFailureCause, firstResult.exceptionOrNull())
        assertFalse(firstResult.exceptionOrNull() is PartialUserDataDeletionException)

        val secondFailureCause = IOException("Aborted on second model")
        val secondOps = RecordingDeletionOps(
            callerIsAdmin = true,
            modelIds = listOf("m_approved_1", "m_approved_2"),
            adminAtomicDeleteHandler = { modelId ->
                if (modelId == "m_approved_1") {
                    Result.success(2)
                } else {
                    Result.failure(secondFailureCause)
                }
            }
        )
        val secondResult = StudioRepository.executeUserDataDeletion(secondOps) { _, _ -> }
        assertTrue(secondResult.isFailure)
        val partial = secondResult.exceptionOrNull() as PartialUserDataDeletionException
        assertEquals("models_admin_delete", partial.failedStage)
        assertEquals(1, partial.deletedModels)
        assertEquals(2, partial.totalModels)
        assertEquals(2, partial.deletedDocuments)
        assertSame(secondFailureCause, partial.cause)
    }

    @Test
    fun partialUserDataDeletionException_andSafeFormatter_neverLeakSecretsOrWrongAdminPrompt() {
        val sensitiveCause = IOException(
            "projects/gen-lang-client-0548683163/databases/ai-studio/documents/models/uid_secret_999 " +
                "token=AIzaSecretLeak phone=+919812890081"
        )
        val partialError = PartialUserDataDeletionException(
            deletedModels = 1,
            totalModels = 3,
            deletedDocuments = 2,
            remainingPublicModelOrphans = 1,
            failedStage = "models_non_admin_delete",
            cause = sensitiveCause
        )

        val internalMsg = partialError.message.orEmpty()
        assertFalse(internalMsg.contains("gen-lang-client"))
        assertFalse(internalMsg.contains("uid_secret_999"))
        assertFalse(internalMsg.contains("AIzaSecretLeak"))
        assertFalse(internalMsg.contains("+919812890081"))
        assertTrue(internalMsg.contains("models_non_admin_delete"))
        assertTrue(internalMsg.contains("deletedDocuments=2"))

        val safeEn = StudioViewModel.formatSafeAdminModelError(partialError, isHindi = false)
        val safeHi = StudioViewModel.formatSafeAdminModelError(partialError, isHindi = true)
        assertEquals("Action could not be completed. Please try again shortly.", safeEn)
        assertEquals("कार्रवाई पूरी नहीं हो सकी। कृपया कुछ क्षण बाद पुनः प्रयास करें।", safeHi)
        assertFalse(safeEn.contains("admin", ignoreCase = true))
        assertFalse(safeHi.contains("एडमिन"))
        assertFalse(safeEn.contains("AIzaSecretLeak"))
        assertFalse(safeHi.contains("uid_secret_999"))

        // Pre-flight zero-write IOException also formats safely without leaking internals
        val preFlightEn = StudioViewModel.formatSafeAdminModelError(sensitiveCause, isHindi = false)
        val preFlightHi = StudioViewModel.formatSafeAdminModelError(sensitiveCause, isHindi = true)
        assertEquals("Action could not be completed. Please try again shortly.", preFlightEn)
        assertEquals("कार्रवाई पूरी नहीं हो सकी। कृपया कुछ क्षण बाद पुनः प्रयास करें।", preFlightHi)
        assertFalse(preFlightEn.contains("AIzaSecretLeak"))
        assertFalse(preFlightHi.contains("+919812890081"))
    }

    @Test
    fun preFlightBookingsReadFailure_performsZeroDeletesAcrossAllCollections() = runTest {
        val bookingsError = IOException("Simulated bookings Source.SERVER read failure")
        val ops = RecordingDeletionOps(
            callerIsAdmin = false,
            modelIds = listOf("m_1", "m_2"),
            publicModelExists = mapOf("m_1" to true, "m_2" to false),
            bookingsReadError = bookingsError
        )
        val loggedMessages = mutableListOf<String>()

        val result = StudioRepository.executeUserDataDeletion(ops) { msg, _ ->
            loggedMessages.add(msg)
        }

        assertTrue(result.isFailure)
        assertSame(bookingsError, result.exceptionOrNull())
        assertFalse(result.exceptionOrNull() is PartialUserDataDeletionException)
        assertEquals(0, ops.totalAnyDeleteCalls)
        assertTrue(ops.events.none { it.startsWith("delete:") })
        assertTrue(loggedMessages.any { it.contains("before any writes at stage=preflight_bookings_query") })
    }

    @Test
    fun preFlightGalleryReadFailure_performsZeroDeletesAcrossAllCollections() = runTest {
        val galleryError = IOException("Simulated gallery Source.SERVER read failure")
        val ops = RecordingDeletionOps(
            callerIsAdmin = false,
            modelIds = listOf("m_1"),
            publicModelExists = mapOf("m_1" to true),
            galleryReadError = galleryError
        )
        val loggedMessages = mutableListOf<String>()

        val result = StudioRepository.executeUserDataDeletion(ops) { msg, _ ->
            loggedMessages.add(msg)
        }

        assertTrue(result.isFailure)
        assertSame(galleryError, result.exceptionOrNull())
        assertFalse(result.exceptionOrNull() is PartialUserDataDeletionException)
        assertEquals(0, ops.totalAnyDeleteCalls)
        assertTrue(ops.events.none { it.startsWith("delete:") })
        assertTrue(loggedMessages.any { it.contains("before any writes at stage=preflight_gallery_query") })
    }

    @Test
    fun preFlightReviewsReadFailure_performsZeroDeletesAcrossAllCollections() = runTest {
        val reviewsError = IOException("Simulated reviews Source.SERVER read failure")
        val ops = RecordingDeletionOps(
            callerIsAdmin = false,
            modelIds = listOf("m_1"),
            publicModelExists = mapOf("m_1" to false),
            reviewsReadError = reviewsError
        )
        val loggedMessages = mutableListOf<String>()

        val result = StudioRepository.executeUserDataDeletion(ops) { msg, _ ->
            loggedMessages.add(msg)
        }

        assertTrue(result.isFailure)
        assertSame(reviewsError, result.exceptionOrNull())
        assertFalse(result.exceptionOrNull() is PartialUserDataDeletionException)
        assertEquals(0, ops.totalAnyDeleteCalls)
        assertTrue(ops.events.none { it.startsWith("delete:") })
        assertTrue(loggedMessages.any { it.contains("before any writes at stage=preflight_reviews_query") })
    }

    @Test
    fun preFlightNotificationsReadFailure_performsZeroDeletesAcrossAllCollections() = runTest {
        // Non-Admin caller
        val nonAdminError = IOException("Simulated non-admin notifications Source.SERVER read failure")
        val nonAdminOps = RecordingDeletionOps(
            callerIsAdmin = false,
            modelIds = listOf("m_1"),
            publicModelExists = mapOf("m_1" to true),
            notificationsReadError = nonAdminError
        )
        val nonAdminLogs = mutableListOf<String>()
        val nonAdminResult = StudioRepository.executeUserDataDeletion(nonAdminOps) { msg, _ ->
            nonAdminLogs.add(msg)
        }
        assertTrue(nonAdminResult.isFailure)
        assertSame(nonAdminError, nonAdminResult.exceptionOrNull())
        assertFalse(nonAdminResult.exceptionOrNull() is PartialUserDataDeletionException)
        assertEquals(0, nonAdminOps.totalAnyDeleteCalls)
        assertTrue(nonAdminOps.events.none { it.startsWith("delete:") })
        assertTrue(nonAdminLogs.any { it.contains("before any writes at stage=preflight_notifications_query") })

        // Admin caller
        val adminError = IOException("Simulated admin notifications Source.SERVER read failure")
        val adminOps = RecordingDeletionOps(
            callerIsAdmin = true,
            modelIds = listOf("m_approved"),
            notificationsReadError = adminError,
            adminAtomicDeleteHandler = { Result.success(2) }
        )
        val adminResult = StudioRepository.executeUserDataDeletion(adminOps) { _, _ -> }
        assertTrue(adminResult.isFailure)
        assertSame(adminError, adminResult.exceptionOrNull())
        assertFalse(adminResult.exceptionOrNull() is PartialUserDataDeletionException)
        assertEquals(0, adminOps.publicModelReadCount)
        assertEquals(0, adminOps.totalAnyDeleteCalls)
        assertTrue(adminOps.events.none { it.startsWith("delete:") })
    }

    @Test
    fun allPreFlightReadsCompleteStrictlyBeforeAnyDelete_withoutRequeryingDuringDelete() = runTest {
        // 1. Non-Admin full flow
        val nonAdminOps = RecordingDeletionOps(
            callerIsAdmin = false,
            modelIds = listOf("m_1", "m_2"),
            publicModelExists = mapOf("m_1" to true, "m_2" to false),
            bookingIds = listOf("bk_1"),
            galleryIds = listOf("gal_1"),
            reviewIds = listOf("rev_1"),
            notificationIds = listOf("notif_1")
        )
        val nonAdminResult = StudioRepository.executeUserDataDeletion(nonAdminOps) { _, _ -> }
        assertTrue(nonAdminResult.isSuccess)
        assertEquals(2, nonAdminResult.getOrThrow().deletedModelCount)
        assertEquals(1, nonAdminResult.getOrThrow().remainingPublicModelOrphans)

        val nonAdminLastReadIndex = nonAdminOps.events.indexOfLast { it.startsWith("read:") }
        val nonAdminFirstDeleteIndex = nonAdminOps.events.indexOfFirst { it.startsWith("delete:") }
        assertTrue("Non-Admin must perform pre-flight reads", nonAdminLastReadIndex >= 0)
        assertTrue(
            "Every Non-Admin read must complete strictly before the first delete",
            nonAdminFirstDeleteIndex > nonAdminLastReadIndex
        )
        assertEquals(1, nonAdminOps.modelsReadCount)
        assertEquals(2, nonAdminOps.publicModelReadCount)
        assertEquals(1, nonAdminOps.bookingsReadCount)
        assertEquals(1, nonAdminOps.galleryReadCount)
        assertEquals(1, nonAdminOps.reviewsReadCount)
        assertEquals(1, nonAdminOps.notificationsReadCount)

        // 2. Admin full flow (skips non-admin publicModels pre-flight, queries each collection once before delete)
        val adminOps = RecordingDeletionOps(
            callerIsAdmin = true,
            modelIds = listOf("m_pending", "m_approved"),
            bookingIds = listOf("bk_1"),
            galleryIds = listOf("gal_1"),
            reviewIds = listOf("rev_1"),
            notificationIds = listOf("notif_1"),
            adminAtomicDeleteHandler = { modelId ->
                Result.success(if (modelId == "m_approved") 2 else 1)
            }
        )
        val adminResult = StudioRepository.executeUserDataDeletion(adminOps) { _, _ -> }
        assertTrue(adminResult.isSuccess)
        assertEquals(2, adminResult.getOrThrow().deletedModelCount)
        assertEquals(0, adminResult.getOrThrow().remainingPublicModelOrphans)

        val adminLastReadIndex = adminOps.events.indexOfLast { it.startsWith("read:") }
        val adminFirstDeleteIndex = adminOps.events.indexOfFirst { it.startsWith("delete:") }
        assertTrue("Admin must perform pre-flight reads", adminLastReadIndex >= 0)
        assertTrue(
            "Every Admin read must complete strictly before the first delete",
            adminFirstDeleteIndex > adminLastReadIndex
        )
        assertEquals(1, adminOps.modelsReadCount)
        assertEquals(0, adminOps.publicModelReadCount)
        assertEquals(1, adminOps.bookingsReadCount)
        assertEquals(1, adminOps.galleryReadCount)
        assertEquals(1, adminOps.reviewsReadCount)
        assertEquals(1, adminOps.notificationsReadCount)
        assertEquals(2, adminOps.adminAtomicDeleteCalls)
    }
}
