package com.example

import com.example.data.repository.StudioRepository
import com.google.firebase.Timestamp
import com.google.firebase.firestore.FieldValue
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Phase 1A Unit Tests: Model <-> publicModels Privacy-Safe Sync, Strict Photo Consent Opt-In,
 * Original createdAt Preservation, No Fake Defaults, 21-Key Whitelist, and Notification Parity.
 */
class ModelPublicSyncTest {

    private val privateKeys = setOf(
        "userId", "phoneNumber", "contactEmail", "email", "mobileNumber",
        "dateOfBirth", "adminNotes", "status", "isDisabled", "consentGiven",
        "address", "fcmToken"
    )

    @Test
    fun strictPhotoConsent_defaultsFalseWhenPhotoConsentMissing() {
        val raw = mapOf<String, Any?>(
            "userId" to "uid_legacy_1",
            "fullName" to "Aarav Sharma",
            "city" to "Sirsa",
            "consentGiven" to true,
            // photoConsent intentionally omitted (legacy model)
            "portfolioPhotos" to listOf("https://example.com/photo1.jpg"),
            "avatarUrl" to "https://example.com/avatar.jpg"
        )

        val payload = StudioRepository.buildPublicModelPayload("model_legacy_1", raw)
        assertNotNull(payload)
        assertEquals(false, payload!!["photoConsent"])
        assertEquals(emptyList<String>(), payload["portfolioPhotos"])
        assertEquals("", payload["avatarUrl"])
        assertEquals(false, payload["portfolioAvailable"])
    }

    @Test
    fun strictPhotoConsent_defaultsFalseWhenConsentGivenMissing() {
        val raw = mapOf<String, Any?>(
            "fullName" to "Neha Verma",
            "city" to "Hisar",
            // consentGiven intentionally omitted
            "photoConsent" to true,
            "portfolioPhotos" to listOf("https://example.com/p1.jpg"),
            "avatarUrl" to "https://example.com/av.jpg"
        )

        val payload = StudioRepository.buildPublicModelPayload("model_noconsent_1", raw)
        assertNotNull(payload)
        assertEquals(false, payload!!["photoConsent"])
        assertEquals(emptyList<String>(), payload["portfolioPhotos"])
        assertEquals("", payload["avatarUrl"])
    }

    @Test
    fun explicitPhotoConsent_withPortfolioPhotos_enforcesEmptyAvatarRule206() {
        val raw = mapOf<String, Any?>(
            "fullName" to "Priya Kapoor",
            "city" to "Chandigarh",
            "consentGiven" to true,
            "photoConsent" to true,
            "portfolioPhotos" to listOf(
                "https://example.com/1.jpg",
                "https://example.com/2.jpg",
                "https://example.com/2.jpg", // duplicate should be deduped
                "javascript:alert(1)",       // invalid scheme should be stripped
                "https://example.com/3.jpg",
                "https://example.com/4.jpg",
                "https://example.com/5.jpg"  // 5th photo should be capped at max 4
            ),
            "avatarUrl" to "https://example.com/avatar.jpg"
        )

        val payload = StudioRepository.buildPublicModelPayload("model_photos_1", raw)
        assertNotNull(payload)
        assertEquals(true, payload!!["photoConsent"])
        assertEquals(
            listOf(
                "https://example.com/1.jpg",
                "https://example.com/2.jpg",
                "https://example.com/3.jpg",
                "https://example.com/4.jpg"
            ),
            payload["portfolioPhotos"]
        )
        // firestore.rules:206 — non-empty portfolioPhotos requires avatarUrl == ""
        assertEquals("", payload["avatarUrl"])
        assertEquals(true, payload["portfolioAvailable"])
    }

    @Test
    fun explicitPhotoConsent_withoutPhotos_preservesValidAvatarOnlyWithoutFakePlaceholder() {
        val withAvatar = mapOf<String, Any?>(
            "fullName" to "Simran Kaur",
            "city" to "Amritsar",
            "consentGiven" to true,
            "photoConsent" to true,
            "portfolioPhotos" to emptyList<String>(),
            "avatarUrl" to "https://example.com/real-avatar.jpg"
        )
        val payloadWithAvatar = StudioRepository.buildPublicModelPayload("model_av_1", withAvatar)
        assertNotNull(payloadWithAvatar)
        assertEquals("https://example.com/real-avatar.jpg", payloadWithAvatar!!["avatarUrl"])

        val withoutAvatar = mapOf<String, Any?>(
            "fullName" to "Simran Kaur",
            "city" to "Amritsar",
            "consentGiven" to true,
            "photoConsent" to true
        )
        val payloadWithoutAvatar = StudioRepository.buildPublicModelPayload("model_av_2", withoutAvatar)
        assertNotNull(payloadWithoutAvatar)
        // Must NOT fabricate /images/model-portrait.jpg
        assertEquals("", payloadWithoutAvatar!!["avatarUrl"])
    }

    @Test
    fun zeroPrivateDataLeak_andStrict21KeyWhitelist() {
        val raw = mapOf<String, Any?>(
            "userId" to "secret_uid_123",
            "phoneNumber" to "+919812890081",
            "contactEmail" to "private@example.com",
            "email" to "private2@example.com",
            "mobileNumber" to "9812890081",
            "dateOfBirth" to "1998-05-12",
            "adminNotes" to "Internal admin note",
            "status" to "approved",
            "isDisabled" to false,
            "consentGiven" to true,
            "photoConsent" to true,
            "address" to "Private Street 1",
            "fcmToken" to "fcm_secret_token",
            "fullName" to "Rohan Verma",
            "gender" to "Male",
            "age" to 25L,
            "city" to "Sirsa",
            "state" to "Haryana",
            "heightCm" to 178L,
            "languages" to "Hindi, English, Punjabi",
            "experienceLevel" to "3-5 Years",
            "skills" to "Runway, Acting",
            "bio" to "Professional fashion and commercial model.",
            "portfolioUrls" to "https://instagram.com/rohan_model",
            "introVideoUrl" to "https://youtu.be/sample123",
            "category" to "Fashion"
        )

        val payload = StudioRepository.buildPublicModelPayload("model_web_full", raw)
        assertNotNull(payload)
        val keys = payload!!.keys

        assertTrue("All keys must be in 21-key whitelist", keys.all { it in StudioRepository.PUBLIC_MODEL_ALLOWED_KEYS })
        for (forbidden in privateKeys) {
            assertFalse("Private key '$forbidden' must NEVER appear in publicModels", forbidden in keys)
        }
        // Verify Website extra fields preserved verbatim
        assertEquals("Haryana", payload["state"])
        assertEquals(178L, payload["heightCm"])
        assertEquals("Hindi, English, Punjabi", payload["languages"])
        assertEquals("3-5 Years", payload["experienceLevel"])
        assertEquals("Professional fashion and commercial model.", payload["bio"])
        assertEquals("https://instagram.com/rohan_model", payload["portfolioUrl"])
        assertEquals("https://youtu.be/sample123", payload["introVideoUrl"])
        assertEquals("Fashion", payload["category"])
        assertEquals(true, payload["isOfficialRoster"])
    }

    @Test
    fun createdAtPreservation_neverOverwritesExistingPublicCreatedAt() {
        val originalPublicTs = Timestamp(1_700_000_000L, 0)
        val originalModelTs = Timestamp(1_690_000_000L, 0)
        val raw = mapOf<String, Any?>(
            "fullName" to "Kavya Mehra",
            "city" to "Jaipur",
            "consentGiven" to true,
            "photoConsent" to false
        )

        // Case 1: Updating existing public doc -> preserves exact existingPublicCreatedAt
        val updatePayload = StudioRepository.buildPublicModelPayload(
            modelId = "model_ts_1",
            rawData = raw,
            existingPublicDocExists = true,
            existingPublicCreatedAt = originalPublicTs,
            modelCreatedAt = originalModelTs
        )
        assertNotNull(updatePayload)
        assertEquals(originalPublicTs, updatePayload!!["createdAt"])
        assertEquals(FieldValue.serverTimestamp(), updatePayload["updatedAt"])

        // Case 2: Existing legacy public doc with null createdAt -> falls back to modelCreatedAt, NOT serverTimestamp
        val legacyUpdatePayload = StudioRepository.buildPublicModelPayload(
            modelId = "model_ts_2",
            rawData = raw,
            existingPublicDocExists = true,
            existingPublicCreatedAt = null,
            modelCreatedAt = originalModelTs
        )
        assertNotNull(legacyUpdatePayload)
        assertEquals(originalModelTs, legacyUpdatePayload!!["createdAt"])

        // Case 3: Existing legacy public doc with both timestamps null -> omits createdAt rather than fabricating
        val legacyNoTsPayload = StudioRepository.buildPublicModelPayload(
            modelId = "model_ts_3",
            rawData = raw,
            existingPublicDocExists = true,
            existingPublicCreatedAt = null,
            modelCreatedAt = null
        )
        assertNotNull(legacyNoTsPayload)
        assertFalse("createdAt must be omitted when updating a doc with no existing createdAt", "createdAt" in legacyNoTsPayload!!)

        // Case 4: Brand-new public doc -> preserves modelCreatedAt if present, else serverTimestamp once
        val newWithModelTs = StudioRepository.buildPublicModelPayload(
            modelId = "model_ts_4",
            rawData = raw,
            existingPublicDocExists = false,
            existingPublicCreatedAt = null,
            modelCreatedAt = originalModelTs
        )
        assertEquals(originalModelTs, newWithModelTs!!["createdAt"])

        val newWithoutModelTs = StudioRepository.buildPublicModelPayload(
            modelId = "model_ts_5",
            rawData = raw,
            existingPublicDocExists = false,
            existingPublicCreatedAt = null,
            modelCreatedAt = null
        )
        assertEquals(FieldValue.serverTimestamp(), newWithoutModelTs!!["createdAt"])
    }

    @Test
    fun noFakeDefaults_rejectsInvalidRequiredFieldsAndOmitsInvalidOptionalFields() {
        // Missing/blank city must NOT default to "Sirsa, Haryana" -> returns null
        val missingCity = mapOf<String, Any?>(
            "fullName" to "Aanya Singh",
            "city" to "   "
        )
        assertNull(StudioRepository.buildPublicModelPayload("model_bad_city", missingCity))

        // Short fullName (< 2 chars) must return null
        val shortName = mapOf<String, Any?>(
            "fullName" to "A",
            "city" to "Delhi"
        )
        assertNull(StudioRepository.buildPublicModelPayload("model_bad_name", shortName))

        // Invalid modelId must return null
        val validMinimal = mapOf<String, Any?>(
            "fullName" to "Aanya Singh",
            "city" to "Delhi",
            "age" to 16L,             // out of 18..100 -> omit
            "heightCm" to 250L,       // out of 120..230 -> omit
            "gender" to "  ",         // blank -> omit (do NOT default to "Model")
            "category" to "",         // blank -> omit (do NOT default to "Official Studio Roster")
            "portfolioUrls" to "not-a-valid-url",
            "introVideoUrl" to "ftp://invalid.example.com/video.mp4"
        )
        assertNull(StudioRepository.buildPublicModelPayload("bad/id with spaces", validMinimal))

        val cleaned = StudioRepository.buildPublicModelPayload("model_clean_1", validMinimal)
        assertNotNull(cleaned)
        assertFalse("age" in cleaned!!)
        assertFalse("heightCm" in cleaned)
        assertFalse("gender" in cleaned)
        assertFalse("category" in cleaned)
        assertFalse("portfolioUrl" in cleaned)
        assertFalse("introVideoUrl" in cleaned)
    }

    @Test
    fun notificationPayload_matchesFirestoreRulesAndWebSchema() {
        val approved = StudioRepository.buildModelStatusNotificationPayload(
            modelId = "mdl_101",
            userId = "user_abc",
            fullName = "Riya Sharma",
            status = "approved",
            adminNotes = "Great portfolio!",
            isDisabled = false
        )
        assertNotNull(approved)
        assertEquals("user_abc", approved!!["userId"])
        assertEquals("model_mdl_101", approved["bookingId"])
        assertEquals("Approved", approved["status"])
        assertEquals("model_status", approved["channelType"])
        assertEquals("Model Roster Verification", approved["serviceType"])
        assertEquals(false, approved["isRead"])
        assertTrue((approved["title"] as String).length in 2..160)
        assertTrue((approved["message"] as String).contains("Studio Note: Great portfolio!"))
        assertEquals(FieldValue.serverTimestamp(), approved["createdAt"])
        assertEquals(FieldValue.serverTimestamp(), approved["updatedAt"])

        val rejected = StudioRepository.buildModelStatusNotificationPayload(
            modelId = "mdl_101",
            userId = "user_abc",
            fullName = "Riya Sharma",
            status = "rejected",
            adminNotes = "Please upload clear photos",
            isDisabled = false
        )
        assertNotNull(rejected)
        assertEquals("Rejected", rejected!!["status"])

        val disabled = StudioRepository.buildModelStatusNotificationPayload(
            modelId = "mdl_101",
            userId = "user_abc",
            fullName = "Riya Sharma",
            status = "approved",
            adminNotes = "Temporary hold",
            isDisabled = true
        )
        assertNotNull(disabled)
        assertEquals("Disabled", disabled!!["status"])

        // Pending (not disabled) must return null (no notification sent)
        val pending = StudioRepository.buildModelStatusNotificationPayload(
            modelId = "mdl_101",
            userId = "user_abc",
            fullName = "Riya Sharma",
            status = "pending",
            adminNotes = "",
            isDisabled = false
        )
        assertNull(pending)

        // Long modelId must cap bookingId to <= 128 chars per firestore.rules:169
        val longModelId = "m".repeat(126)
        val longIdNotif = StudioRepository.buildModelStatusNotificationPayload(
            modelId = longModelId,
            userId = "user_abc",
            fullName = "Riya Sharma",
            status = "approved",
            adminNotes = "",
            isDisabled = false
        )
        assertNotNull(longIdNotif)
        assertTrue((longIdNotif!!["bookingId"] as String).length <= 128)
    }
}
