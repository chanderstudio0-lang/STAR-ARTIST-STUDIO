package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import com.example.data.model.AppLanguage
import com.example.data.model.CompanyBookingRequestRecord
import com.example.data.model.PartnerNetworkConstants
import com.example.data.model.ProfessionalHiringRequestRecord
import com.example.data.model.ProfessionalProfileRecord
import com.example.data.model.PublicProfessionalRecord
import com.example.ui.screens.PhotographerNetworkScreen
import com.example.ui.screens.ProductionHouseScreen
import com.example.ui.theme.StarArtistTheme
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
@Config(sdk = [36])
class PartnerNetworkFeatureTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    @Test
    fun partnerValidators_matchFirestoreRulesConstraints_andBlockFakePhonesBadDatesAndDuplicates() {
        assertNull(
            PartnerNetworkConstants.validateCompanyProfile(
                "Golden Frame Films", "Arjun Mehta", "9812890081", "arjun@goldenframe.in", "Sector 17, Chandigarh", false
            )
        )
        assertNotNull(
            PartnerNetworkConstants.validateCompanyProfile(
                "Golden Frame Films", "Arjun Mehta", "--------", "arjun@goldenframe.in", "Sector 17, Chandigarh", false
            )
        )
        assertNotNull(
            PartnerNetworkConstants.validateCompanyProfile(
                "A", "Arjun", "123", "bad-email", "Hi", true
            )
        )
        assertNull(
            PartnerNetworkConstants.validateProfessionalRegistration(
                "Kabir Photography", "9541024098", "kabir@studio.in", "Sirsa", "Haryana",
                4, "Candid Wedding", "Sony A7 IV", "Sirsa, Hisar", "Experienced wedding cinematographer & portrait artist.", false
            )
        )
        assertNull(
            PartnerNetworkConstants.validateHiringRequest(
                "Neha Kapoor", "9541024098", "2026-12-28", "10:00 AM", "Sirsa", "Full Day", "₹25,000", false
            )
        )
        assertNotNull(
            PartnerNetworkConstants.validateHiringRequest(
                "Neha Kapoor", "9541024098", "28-12-2026", "10:00 AM", "Sirsa", "Full Day", "₹25,000", false
            )
        )

        // Duplicate active registration helper blocks pending/approved, allows re-apply after rejected
        assertTrue(
            PartnerNetworkConstants.hasActiveProfessionalRegistration(
                listOf(ProfessionalProfileRecord(id = "pro_1", status = "pending"))
            )
        )
        assertTrue(
            PartnerNetworkConstants.hasActiveProfessionalRegistration(
                listOf(ProfessionalProfileRecord(id = "pro_2", status = "approved"))
            )
        )
        assertFalse(
            PartnerNetworkConstants.hasActiveProfessionalRegistration(
                listOf(ProfessionalProfileRecord(id = "pro_3", status = "rejected"))
            )
        )
    }

    @Test
    fun productionHouseScreen_savesCompanyProfile_andCancelsPendingCompanyBooking() {
        var savedCompany = ""
        var savedEmail = ""
        var cancelledReqId = ""

        val pendingBookings = listOf(
            CompanyBookingRequestRecord(
                id = "cb_test_1",
                userId = "uid_1",
                companyName = "Starlight Films",
                organizationType = "Production House",
                eventType = "Music Video",
                modelRequirement = "Multiple Models",
                modelsCount = 3L,
                eventDate = "2026-12-28",
                eventLocation = "Sirsa",
                status = "Pending"
            )
        )

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                ProductionHouseScreen(
                    language = AppLanguage.ENGLISH,
                    myCompanyProfile = null,
                    myCompanyBookings = pendingBookings,
                    onSaveCompanyProfile = { name, _, _, _, email, _ ->
                        savedCompany = name
                        savedEmail = email
                    },
                    onSubmitCompanyBooking = { _, _, _, _, _, _, _, _, _, _, _, _, _ -> },
                    onCancelCompanyBooking = { cancelledReqId = it },
                    onBack = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("production_house_screen")
            .performScrollToNode(hasTestTag("prod_profile_card"))
        composeTestRule.onNodeWithTag("prod_company_name_input").performScrollTo().performTextInput("Starlight Films")
        composeTestRule.onNodeWithTag("prod_contact_person_input").performScrollTo().performTextInput("Ritu Sharma")
        composeTestRule.onNodeWithTag("prod_mobile_input").performScrollTo().performTextInput("9812890081")
        composeTestRule.onNodeWithTag("prod_email_input").performScrollTo().performTextInput("ritu@starlight.in")
        composeTestRule.onNodeWithTag("prod_address_input").performScrollTo().performTextInput("Model Town, Sirsa")
        composeTestRule.onNodeWithTag("prod_save_profile_button").performScrollTo().performClick()
        composeTestRule.waitForIdle()

        assertEquals("Starlight Films", savedCompany)
        assertEquals("ritu@starlight.in", savedEmail)

        composeTestRule.onNodeWithTag("production_house_screen")
            .performScrollToNode(hasTestTag("prod_tab_bookings"))
        composeTestRule.onNodeWithTag("prod_tab_bookings").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("production_house_screen")
            .performScrollToNode(hasTestTag("prod_booking_item_cb_test_1"))
        composeTestRule.onNodeWithTag("prod_cancel_booking_cb_test_1").performScrollTo().performClick()
        composeTestRule.waitForIdle()

        assertEquals("cb_test_1", cancelledReqId)
    }

    @Test
    fun photographerNetworkScreen_rendersVerifiedDirectory_submitsHiring_handlesProposalAndBlocksDuplicateRegistration() {
        var hiredCustomer = ""
        var hiredService = ""
        var respondedId = ""
        var respondedAccept = false
        var cancelledHireId = ""

        val verifiedPros = listOf(
            PublicProfessionalRecord(
                id = "pro_1",
                professionalId = "pro_1",
                fullName = "Amanpreet CineLens",
                city = "Sirsa",
                state = "Haryana",
                category = "Photographer",
                yearsExperience = 6,
                equipmentDetails = "Sony FX3, 85mm GM",
                shortIntro = "Luxury bridal and music video cinematographer.",
                availabilityStatus = "Available",
                verifiedBadge = true
            )
        )
        val activeRegistration = listOf(
            ProfessionalProfileRecord(
                id = "pro_existing_1",
                userId = "uid_1",
                fullName = "Amanpreet CineLens",
                city = "Sirsa",
                state = "Haryana",
                category = "Photographer",
                status = "pending"
            )
        )
        val hiringRequests = listOf(
            ProfessionalHiringRequestRecord(
                id = "hr_proposed_1",
                userId = "uid_1",
                customerName = "Simran Kaur",
                eventType = "Wedding",
                requiredService = "Photography",
                eventDate = "2026-12-28",
                eventTime = "10:00 AM",
                eventLocation = "Sirsa",
                status = "Assignment Proposed",
                assignedProfessionalName = "Amanpreet CineLens",
                customerAcceptance = "pending"
            )
        )

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = true) {
                PhotographerNetworkScreen(
                    language = AppLanguage.HINDI,
                    publicProfessionals = verifiedPros,
                    myProfessionalProfiles = activeRegistration,
                    myHiringRequests = hiringRequests,
                    onRegisterProfessional = { _, _, _, _, _, _, _, _, _, _, _, _, _ -> },
                    onSubmitHiringRequest = { name, _, _, svc, _, _, _, _, _, _ ->
                        hiredCustomer = name
                        hiredService = svc
                    },
                    onRespondToHiringProposal = { reqId, accept ->
                        respondedId = reqId
                        respondedAccept = accept
                    },
                    onCancelHiringRequest = { cancelledHireId = it },
                    onBack = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("pro_card_pro_1").assertIsDisplayed()
        composeTestRule.onNodeWithTag("pro_tab_hire").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("photographer_network_screen")
            .performScrollToNode(hasTestTag("pro_hire_form_card"))
        composeTestRule.onNodeWithTag("hire_name_input").performScrollTo().performTextInput("Simran Kaur")
        composeTestRule.onNodeWithTag("hire_contact_input").performScrollTo().performTextInput("9541024098")
        composeTestRule.onNodeWithTag("hire_submit_button").performScrollTo().performClick()
        composeTestRule.waitForIdle()

        assertEquals("Simran Kaur", hiredCustomer)
        assertEquals("Photography", hiredService)

        // Proposal Accept & Cancel actions
        composeTestRule.onNodeWithTag("photographer_network_screen")
            .performScrollToNode(hasTestTag("hire_request_item_hr_proposed_1"))
        composeTestRule.onNodeWithTag("hire_accept_hr_proposed_1").performScrollTo().performClick()
        composeTestRule.onNodeWithTag("hire_cancel_hr_proposed_1").performScrollTo().performClick()
        composeTestRule.waitForIdle()

        assertEquals("hr_proposed_1", respondedId)
        assertTrue(respondedAccept)
        assertEquals("hr_proposed_1", cancelledHireId)

        // Duplicate Registration Protection on Join Network tab
        composeTestRule.onNodeWithTag("photographer_network_screen")
            .performScrollToNode(hasTestTag("pro_tab_register"))
        composeTestRule.onNodeWithTag("pro_tab_register").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("photographer_network_screen")
            .performScrollToNode(hasTestTag("pro_register_form_card"))
        composeTestRule.onNodeWithTag("pro_duplicate_guard_banner").assertIsDisplayed()
        composeTestRule.onNodeWithTag("pro_reg_submit_button").performScrollTo().assertIsNotEnabled()
    }
}
