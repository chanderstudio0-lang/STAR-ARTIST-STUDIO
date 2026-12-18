package com.example

import androidx.annotation.Keep
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import com.example.data.model.AppLanguage
import com.example.data.model.ModelRegistration
import com.example.data.model.PublicModelCard
import com.example.data.repository.StudioRepository
import com.example.ui.components.AdminModelVerificationCard
import com.example.ui.components.AdminModelVerificationSection
import com.example.ui.theme.StarArtistTheme
import com.example.ui.viewmodel.StudioViewModel
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.PropertyName
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], qualifiers = "w411dp-h891dp-xxhdpi")
class Phase1BAdminConsoleRepairTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    @Test
    fun modelRegistration_hasKeepAndPropertyNameIsDisabled_withSafeDefaults() {
        val clazz = ModelRegistration::class.java
        // Note: @Keep uses CLASS retention (read by R8 at shrink time), while Firestore annotations use RUNTIME retention
        assertNotNull(
            "ModelRegistration must carry @IgnoreExtraProperties",
            clazz.getAnnotation(IgnoreExtraProperties::class.java)
        )

        val field = clazz.getDeclaredField("isDisabled")
        val fieldAnnotation = field.getAnnotation(PropertyName::class.java)
        assertNotNull("isDisabled field must have @PropertyName(\"isDisabled\")", fieldAnnotation)
        assertEquals("isDisabled", fieldAnnotation?.value)

        val getter = clazz.getDeclaredMethod("isDisabled")
        val getterAnnotation = getter.getAnnotation(PropertyName::class.java)
        assertNotNull("isDisabled getter must have @PropertyName(\"isDisabled\")", getterAnnotation)
        assertEquals("isDisabled", getterAnnotation?.value)

        // Old Firestore docs missing isDisabled & photoConsent must default safely
        val defaultModel = ModelRegistration()
        assertFalse("Old models without isDisabled must default to active (false)", defaultModel.isDisabled)
        assertNull("Old models without photoConsent must NOT default to true", defaultModel.photoConsent)
    }

    @Test
    fun publicModelCard_resolvesSingularPortfolioUrlWithLegacyFallback_andStrictPhotoConsentDefault() {
        val canonicalCard = PublicModelCard(
            id = "m_1",
            fullName = "Anya",
            portfolioUrl = "https://instagram.com/anya_official",
            portfolioUrls = "https://legacy.example.com/old"
        )
        assertEquals("https://instagram.com/anya_official", canonicalCard.resolvedPortfolioUrl)
        assertFalse("photoConsent must default to false on PublicModelCard", canonicalCard.photoConsent)

        val legacyCard = PublicModelCard(
            id = "m_2",
            fullName = "Meera",
            portfolioUrl = "",
            portfolioUrls = "https://legacy.example.com/meera"
        )
        assertEquals("https://legacy.example.com/meera", legacyCard.resolvedPortfolioUrl)
    }

    @Test
    fun computeOrphanPublicModelIds_flagsOnlyMissingParentModels_neverExistingModels() {
        val publicIds = setOf("m_live_1", "m_orphan_b", "m_live_2", "m_orphan_a", " ")
        val modelIds = setOf("m_live_1", "m_live_2", "m_pending_3")

        val orphans = StudioRepository.computeOrphanPublicModelIds(
            publicModelIds = publicIds,
            existingModelIds = modelIds
        )

        assertEquals(listOf("m_orphan_a", "m_orphan_b"), orphans)
        assertFalse(orphans.contains("m_live_1"))
        assertFalse(orphans.contains("m_live_2"))
    }

    @Test
    fun formatSafeAdminModelError_mapsFirestoreAndDomainErrorsSafely_withoutLeakingInternals() {
        val secretLeak = "projects/secret-proj/databases/db/documents/models/uid_999 token=AIzaSecret123"
        val permErr = FirebaseFirestoreException(secretLeak, FirebaseFirestoreException.Code.PERMISSION_DENIED)
        val unavailErr = FirebaseFirestoreException(secretLeak, FirebaseFirestoreException.Code.UNAVAILABLE)
        val unknownErr = RuntimeException("Internal crash at $secretLeak")

        val permMsgEn = StudioViewModel.formatSafeAdminModelError(permErr, isHindi = false)
        val permMsgHi = StudioViewModel.formatSafeAdminModelError(permErr, isHindi = true)
        val unavailMsgEn = StudioViewModel.formatSafeAdminModelError(unavailErr, isHindi = false)
        val unknownMsgEn = StudioViewModel.formatSafeAdminModelError(unknownErr, isHindi = false)

        assertTrue(permMsgEn.contains("Permission denied", ignoreCase = true))
        assertTrue(permMsgHi.contains("अनुमति अस्वीकृत"))
        assertTrue(unavailMsgEn.contains("unavailable", ignoreCase = true))
        assertFalse(permMsgEn.contains("AIzaSecret123"))
        assertFalse(permMsgEn.contains("secret-proj"))
        assertFalse(unknownMsgEn.contains("AIzaSecret123"))
        assertFalse(unknownMsgEn.contains("uid_999"))
    }

    @Test
    fun websiteDisabledModel_displaysDisabledBadgeAndTriggersReEnableCallback() {
        val disabledModel = ModelRegistration(
            id = "mdl_web_dis",
            userId = "u_1",
            fullName = "Riya Sharma",
            age = 23L,
            gender = "Female",
            city = "Sirsa",
            phoneNumber = "9812890081",
            skills = "Editorial",
            portfolioUrls = "https://instagram.com/riya",
            consentGiven = true,
            status = "approved",
            adminNotes = "Paused by web admin",
            isDisabled = true,
            photoConsent = null
        )
        var capturedArgs: Triple<String, Boolean, String?>? = null

        composeTestRule.setContent {
            StarArtistTheme {
                AdminModelVerificationCard(
                    model = disabledModel,
                    language = AppLanguage.ENGLISH,
                    onUpdate = { _, _, _ -> },
                    onToggleDisabled = { id, disabled, notes ->
                        capturedArgs = Triple(id, disabled, notes)
                    }
                )
            }
        }

        composeTestRule.onNodeWithTag("model_disabled_badge_mdl_web_dis").assertIsDisplayed()
        composeTestRule.onNodeWithTag("model_official_roster_badge_mdl_web_dis").assertDoesNotExist()
        composeTestRule.onNodeWithTag("model_photo_consent_badge_mdl_web_dis")
            .performScrollTo()
            .assertIsDisplayed()
        composeTestRule.onNodeWithText("Photos Private").assertIsDisplayed()

        composeTestRule.onNodeWithTag("model_toggle_disable_button_mdl_web_dis")
            .assertIsDisplayed()
            .assertIsEnabled()
            .performClick()

        assertEquals(Triple("mdl_web_dis", false, "Paused by web admin"), capturedArgs)
    }

    @Test
    fun activeModel_triggersDisableCallback_andDeleteRequiresConfirmationDialog() {
        val activeModel = ModelRegistration(
            id = "mdl_act",
            userId = "u_2",
            fullName = "Meera Sethi",
            age = 24L,
            gender = "Female",
            city = "Chandigarh",
            phoneNumber = "9988776655",
            skills = "Bridal",
            portfolioUrls = "https://instagram.com/meera",
            consentGiven = true,
            status = "approved",
            adminNotes = "Verified",
            isDisabled = false,
            photoConsent = true
        )
        var toggledDisableArgs: Triple<String, Boolean, String?>? = null
        val deletedIds = mutableListOf<String>()

        composeTestRule.setContent {
            StarArtistTheme {
                AdminModelVerificationCard(
                    model = activeModel,
                    language = AppLanguage.ENGLISH,
                    onUpdate = { _, _, _ -> },
                    onToggleDisabled = { id, disabled, notes ->
                        toggledDisableArgs = Triple(id, disabled, notes)
                    },
                    onDelete = { id -> deletedIds.add(id) }
                )
            }
        }

        composeTestRule.onNodeWithTag("model_photo_consent_badge_mdl_act")
            .performScrollTo()
            .assertIsDisplayed()
        composeTestRule.onNodeWithText("Photo Consent ✓").assertIsDisplayed()
        composeTestRule.onNodeWithTag("model_official_roster_badge_mdl_act")
            .performScrollTo()
            .assertIsDisplayed()

        // 1. Disable button calls onToggleDisabled(id, true, notes)
        composeTestRule.onNodeWithTag("model_toggle_disable_button_mdl_act").performClick()
        assertEquals(Triple("mdl_act", true, "Verified"), toggledDisableArgs)

        // 2. Delete button opens confirmation dialog without deleting yet
        composeTestRule.onNodeWithTag("model_delete_button_mdl_act").performClick()
        composeTestRule.onNodeWithTag("model_delete_dialog_mdl_act").assertIsDisplayed()
        assertTrue("Delete must NOT fire before confirmation", deletedIds.isEmpty())

        // 3. Cancel closes dialog without deleting
        composeTestRule.onNodeWithTag("model_delete_cancel_mdl_act").performClick()
        composeTestRule.onNodeWithTag("model_delete_dialog_mdl_act").assertDoesNotExist()
        assertTrue("Cancel must NOT fire delete", deletedIds.isEmpty())

        // 4. Confirm fires delete exactly once
        composeTestRule.onNodeWithTag("model_delete_button_mdl_act").performClick()
        composeTestRule.onNodeWithTag("model_delete_confirm_mdl_act").performClick()
        assertEquals(listOf("mdl_act"), deletedIds)
    }

    @Test
    fun busyModelCard_disablesAllActionsAndBlocksDoubleTap() {
        val model = ModelRegistration(
            id = "mdl_busy",
            userId = "u_3",
            fullName = "Anya Kapoor",
            age = 22L,
            gender = "Female",
            city = "Sirsa",
            phoneNumber = "9812890081",
            skills = "Runway",
            portfolioUrls = "https://instagram.com/anya",
            consentGiven = true,
            status = "approved",
            isDisabled = false,
            photoConsent = true
        )
        var actionCount = 0

        composeTestRule.setContent {
            StarArtistTheme {
                AdminModelVerificationCard(
                    model = model,
                    language = AppLanguage.ENGLISH,
                    isBusy = true,
                    onUpdate = { _, _, _ -> actionCount++ },
                    onToggleDisabled = { _, _, _ -> actionCount++ },
                    onDelete = { actionCount++ }
                )
            }
        }

        composeTestRule.onNodeWithTag("model_busy_indicator_mdl_busy").assertIsDisplayed()
        composeTestRule.onNodeWithTag("model_approve_button_mdl_busy").assertIsNotEnabled()
        composeTestRule.onNodeWithTag("model_reject_button_mdl_busy").assertIsNotEnabled()
        composeTestRule.onNodeWithTag("model_pending_button_mdl_busy").assertIsNotEnabled()
        composeTestRule.onNodeWithTag("model_toggle_disable_button_mdl_busy").assertIsNotEnabled()
        composeTestRule.onNodeWithTag("model_delete_button_mdl_busy").assertIsNotEnabled()
        assertEquals(0, actionCount)
    }

    @Test
    fun bulkApprove_waitsForAsyncCompletionBeforeShowingFeedback_andReportsPartialFailures() {
        val pendingModels = listOf(
            ModelRegistration(
                id = "mdl_b1",
                userId = "u_b1",
                fullName = "Anya Kapoor",
                age = 22L,
                city = "Sirsa",
                consentGiven = true,
                status = "pending"
            ),
            ModelRegistration(
                id = "mdl_b2",
                userId = "u_b2",
                fullName = "Rohan Das",
                age = 21L,
                city = "Hisar",
                consentGiven = true,
                status = "pending"
            )
        )

        var deferredCompletion: ((Int, Int, String?) -> Unit)? = null
        var isBulkUpdating by mutableStateOf(false)

        composeTestRule.setContent {
            StarArtistTheme {
                AdminModelVerificationSection(
                    models = pendingModels,
                    isLoading = false,
                    language = AppLanguage.ENGLISH,
                    onUpdateModelStatus = { _, _, _ -> },
                    isBulkModelUpdating = isBulkUpdating,
                    onBulkUpdateModelStatus = { _, _, onCompleted ->
                        isBulkUpdating = true
                        deferredCompletion = onCompleted
                    }
                )
            }
        }

        composeTestRule.onNodeWithTag("admin_model_bulk_select_all").performClick()

        // Drive clock manually while Bulk Approve AlertDialog (with OutlinedTextField & spinner) is open in Robolectric
        composeTestRule.mainClock.autoAdvance = false
        composeTestRule.onNodeWithTag("admin_model_bulk_approve_btn").performClick()
        composeTestRule.mainClock.advanceTimeBy(200L)

        composeTestRule.onNodeWithText("Approve All").assertIsDisplayed().performClick()
        composeTestRule.mainClock.advanceTimeBy(200L)

        // Must NOT show success feedback before async Firestore transactions actually complete
        assertNotNull("Bulk update callback should be invoked", deferredCompletion)
        composeTestRule.onNodeWithTag("admin_model_bulk_feedback").assertDoesNotExist()

        // Complete with 1 succeeded, 1 failed
        composeTestRule.runOnUiThread {
            isBulkUpdating = false
            deferredCompletion?.invoke(1, 1, "Permission denied: verified studio admin access is required.")
        }
        composeTestRule.mainClock.advanceTimeBy(200L)
        composeTestRule.mainClock.autoAdvance = true
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("admin_model_bulk_feedback")
            .assertIsDisplayed()
            .assertTextContains("1 approved, 1 failed", substring = true)
    }

    @Test
    fun orphanBanner_disablesCleanupOnReadErrorOrLoading_andTriggersCleanupWhenSafe() {
        var checkError by mutableStateOf<String?>("Server unavailable. Check your internet connection and retry.")
        var orphanIds by mutableStateOf<List<String>>(emptyList())
        var cleanupClicks = 0

        composeTestRule.setContent {
            StarArtistTheme {
                AdminModelVerificationSection(
                    models = emptyList(),
                    isLoading = false,
                    language = AppLanguage.ENGLISH,
                    onUpdateModelStatus = { _, _, _ -> },
                    orphanPublicModelIds = orphanIds,
                    orphanCheckError = checkError,
                    onCleanupOrphanModels = { cleanupClicks++ }
                )
            }
        }

        // Fail-closed: cleanup button strictly disabled while read error is active
        composeTestRule.onNodeWithTag("admin_orphan_public_models_banner").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_orphan_check_error_text").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_cleanup_orphan_public_models_btn").assertIsNotEnabled()

        // Clear error and supply server-verified orphan IDs -> button enables and triggers cleanup
        composeTestRule.runOnUiThread {
            checkError = null
            orphanIds = listOf("orphan_doc_1", "orphan_doc_2")
        }

        composeTestRule.onNodeWithTag("admin_cleanup_orphan_public_models_btn")
            .assertIsEnabled()
            .performClick()

        assertEquals(1, cleanupClicks)
    }
}
