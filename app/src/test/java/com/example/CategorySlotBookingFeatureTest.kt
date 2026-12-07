package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import com.example.data.model.AppLanguage
import com.example.data.model.BookedSlotRecord
import com.example.data.model.CategoryBookingRecord
import com.example.data.model.SlotBookingConstants
import com.example.data.model.StudioBookingCategory
import com.example.data.model.StudioTimeSlot
import com.example.ui.screens.CategorySlotBookingScreen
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
class CategorySlotBookingFeatureTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    @Test
    fun slotKeyAndCategoryIsolation_preventsSameCategoryDoubleBooking_whileAllowingOtherCategories() {
        assertEquals(
            "wedding__2026-12-25__morning_10am",
            SlotBookingConstants.buildSlotKey("wedding", "2026-12-25", "morning_10am")
        )
        assertEquals(
            StudioBookingCategory.ENTERTAINMENT_DJ,
            StudioBookingCategory.inferFromServiceType("Entertainment: DJ Booking")
        )
        assertEquals(
            StudioBookingCategory.ENTERTAINMENT_PODCAST,
            StudioBookingCategory.inferFromServiceType("Entertainment: Podcast Booking")
        )

        val existingSlots = listOf(
            BookedSlotRecord(
                id = "wedding__2026-12-25__morning_10am",
                slotKey = "wedding__2026-12-25__morning_10am",
                categoryId = "wedding",
                date = "2026-12-25",
                slotCode = "morning_10am",
                preferredTime = "10:00 AM",
                status = "reserved"
            )
        )
        assertTrue(SlotBookingConstants.isSlotTaken(existingSlots, "wedding", "2026-12-25", "morning_10am"))
        assertFalse(SlotBookingConstants.isSlotTaken(existingSlots, "entertainment_dj", "2026-12-25", "morning_10am"))
        assertFalse(SlotBookingConstants.isSlotTaken(existingSlots, "wedding", "2026-12-25", "midday_1pm"))
    }

    @Test
    fun slotBookingValidation_enforcesDatePhoneAndNameRules() {
        assertNull(SlotBookingConstants.validateInput("Vikram Singh", "9812890081", "2026-12-25", isHindi = false))
        assertNotNull(SlotBookingConstants.validateInput("A", "9812890081", "2026-12-25", isHindi = false))
        assertNotNull(SlotBookingConstants.validateInput("Vikram", "123", "2026-12-25", isHindi = true))
        assertNotNull(SlotBookingConstants.validateInput("Vikram", "9812890081", "25-12-2026", isHindi = false))
    }

    @Test
    fun categorySlotBookingScreen_showsBookedVsAvailableSlots_reservesAvailableSlot_andCancelsPendingBooking() {
        var reservedCat: StudioBookingCategory? = null
        var reservedSlot: StudioTimeSlot? = null
        var cancelledId = ""

        val today = SlotBookingConstants.defaultNextBookingDate()
        val bookedSlots = listOf(
            BookedSlotRecord(
                id = "entertainment_singer__${today}__morning_10am",
                slotKey = "entertainment_singer__${today}__morning_10am",
                categoryId = "entertainment_singer",
                date = today,
                slotCode = "morning_10am",
                preferredTime = "10:00 AM",
                status = "reserved"
            )
        )
        val myBookings = listOf(
            CategoryBookingRecord(
                id = "bk_existing_1",
                userId = "uid_1",
                clientName = "Priya Sharma",
                contactNumber = "9812890081",
                serviceType = "Entertainment: Singer Booking",
                categoryId = "entertainment_singer",
                categoryLabel = "Singer",
                slotKey = "entertainment_singer__${today}__morning_10am",
                preferredDate = today,
                preferredTime = "10:00 AM",
                status = "Pending"
            )
        )

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                CategorySlotBookingScreen(
                    language = AppLanguage.ENGLISH,
                    selectedCategory = StudioBookingCategory.ENTERTAINMENT_SINGER,
                    bookedSlots = bookedSlots,
                    myBookings = myBookings,
                    onSelectCategory = {},
                    onReserveSlot = { cat, _, slot, _, _, _, _ ->
                        reservedCat = cat
                        reservedSlot = slot
                    },
                    onCancelBooking = { cancelledId = it.id },
                    onBack = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("slot_status_morning_10am", useUnmergedTree = true).assertTextContains("Booked")
        composeTestRule.onNodeWithTag("slot_status_midday_1pm", useUnmergedTree = true).assertTextContains("Available")
        composeTestRule.onNodeWithTag("slot_option_midday_1pm").performScrollTo().performClick()

        composeTestRule.onNodeWithTag("category_slot_booking_screen")
            .performScrollToNode(hasTestTag("slot_booking_form_card"))
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("slot_client_name_input").performScrollTo().performTextInput("Karan Gill")
        composeTestRule.onNodeWithTag("slot_contact_input").performScrollTo().performTextInput("9541024098")
        composeTestRule.onNodeWithTag("slot_reserve_button").performScrollTo().performClick()
        composeTestRule.waitForIdle()

        assertEquals(StudioBookingCategory.ENTERTAINMENT_SINGER, reservedCat)
        assertEquals(StudioTimeSlot.MIDDAY, reservedSlot)

        composeTestRule.onNodeWithTag("category_slot_booking_screen")
            .performScrollToNode(hasTestTag("slot_my_booking_bk_existing_1"))
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("slot_cancel_bk_existing_1").performScrollTo().performClick()
        composeTestRule.waitForIdle()

        assertEquals("bk_existing_1", cancelledId)
    }
}
