package com.example

import android.content.Context
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.text.TextLayoutResult
import androidx.test.core.app.ApplicationProvider
import com.example.data.model.AppLanguage
import com.example.ui.components.StudioBottomNavigation
import com.example.ui.components.StudioTopAppBar
import com.example.ui.screens.AdminDashboardScreen
import com.example.ui.theme.StarArtistTheme
import com.example.ui.viewmodel.StudioScreen
import com.example.util.StudioConstants
import com.example.util.StudioContactDetails
import com.example.util.StudioStrings
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], qualifiers = "w360dp-h800dp-xhdpi")
class AdminLayoutVerificationTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private fun density(): Float =
        ApplicationProvider.getApplicationContext<Context>().resources.displayMetrics.density

    private fun checkTextLayout(
        tagLabel: String,
        expectedText: String,
        maxAllowedLines: Int,
        failures: MutableList<String>
    ): Rect? {
        val nodes = composeTestRule
            .onAllNodesWithText(expectedText, useUnmergedTree = true)
            .fetchSemanticsNodes()
        val textNode: SemanticsNode? = nodes.firstOrNull { node ->
            node.config.contains(SemanticsActions.GetTextLayoutResult)
        }
        if (textNode == null) {
            failures.add("[$tagLabel] text node not found for '$expectedText'")
            return null
        }

        val results = mutableListOf<TextLayoutResult>()
        val getTextLayoutAction = textNode.config.getOrNull(SemanticsActions.GetTextLayoutResult)?.action
        getTextLayoutAction?.invoke(results)
        if (results.isEmpty()) {
            failures.add("[$tagLabel] TextLayoutResult unavailable for '$expectedText'")
            return textNode.boundsInRoot
        }

        val layout = results.first()
        val d = density()
        val widthDp = textNode.boundsInRoot.width / d
        val heightDp = textNode.boundsInRoot.height / d
        val actualSourceText = layout.layoutInput.text.text
        val visibleEnd = layout.getLineEnd(layout.lineCount - 1, visibleEnd = true)
        val isEllipsized = (0 until layout.lineCount).any { layout.isLineEllipsized(it) }
        val visibleSubstring = actualSourceText.substring(0, visibleEnd.coerceIn(0, actualSourceText.length))
        val lines = (0 until layout.lineCount).map { i ->
            val start = layout.getLineStart(i)
            val end = layout.getLineEnd(i, visibleEnd = true)
            actualSourceText.substring(
                start.coerceIn(0, actualSourceText.length),
                end.coerceIn(0, actualSourceText.length)
            )
        }

        val maxRenderedLineWidthPx = (0 until layout.lineCount).maxOfOrNull { i ->
            layout.getLineRight(i) - layout.getLineLeft(i)
        } ?: 0f
        val layoutBoxWidthPx = layout.size.width.toFloat()
        val intrinsicWidthPx = layout.multiParagraph.maxIntrinsicWidth

        val summary =
            "[360dp][$tagLabel] text='$expectedText' | lines=${layout.lineCount}/$maxAllowedLines | " +
                "overflowH=${layout.didOverflowHeight} | overflowW=${layout.didOverflowWidth} | " +
                "ellipsized=$isEllipsized | visibleEnd=$visibleEnd/${expectedText.length} | " +
                "box=${"%.1f".format(widthDp)}x${"%.1f".format(heightDp)}dp | " +
                "lineMaxW=${"%.1f".format(maxRenderedLineWidthPx / d)}dp | mpW=${"%.1f".format(layout.multiParagraph.width / d)}dp | " +
                "rendered=${lines.joinToString(" / ")}"
        println(summary)

        if (actualSourceText != expectedText) {
            failures.add("$summary -> FAIL: source text mismatch (actual='$actualSourceText')")
        }
        if (layout.lineCount > maxAllowedLines) {
            failures.add("$summary -> FAIL: lineCount ${layout.lineCount} > $maxAllowedLines")
        }
        if (layout.size.width <= 0 || layout.size.height <= 0) {
            failures.add("$summary -> FAIL: zero/empty layout box (${layout.size.width}x${layout.size.height}px)")
        }
        if (layout.didOverflowHeight) {
            failures.add("$summary -> FAIL: didOverflowHeight == true")
        }
        if (maxRenderedLineWidthPx > layoutBoxWidthPx + 0.5f) {
            failures.add(
                "$summary -> FAIL: rendered line width (${"%.1f".format(maxRenderedLineWidthPx / d)}dp) " +
                    "> box width (${"%.1f".format(layoutBoxWidthPx / d)}dp)"
            )
        }
        if (!layout.layoutInput.softWrap && intrinsicWidthPx > layoutBoxWidthPx + 0.5f) {
            failures.add(
                "$summary -> FAIL: non-wrapping intrinsic width (${"%.1f".format(intrinsicWidthPx / d)}dp) " +
                    "> box width (${"%.1f".format(layoutBoxWidthPx / d)}dp)"
            )
        }
        if (isEllipsized) {
            failures.add("$summary -> FAIL: isLineEllipsized == true")
        }
        if (visibleEnd != expectedText.length || visibleSubstring != expectedText) {
            failures.add("$summary -> FAIL: full text not visible ($visibleEnd != ${expectedText.length})")
        }

        return textNode.boundsInRoot
    }

    private fun verifyTopAppBarAt360dp(language: AppLanguage) {
        val langTag = if (language == AppLanguage.HINDI) "HI" else "EN"
        val failures = mutableListOf<String>()

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                StudioTopAppBar(
                    language = language,
                    isAdmin = true,
                    unreadNotificationsCount = 3,
                    onToggleLanguage = {},
                    onOpenNotifications = {},
                    onOpenPrivacy = {},
                    onSignOut = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        val titleRect = checkTextLayout(
            "TopAppBar.$langTag.Title",
            StudioConstants.STUDIO_NAME,
            maxAllowedLines = 2,
            failures = failures
        )
        val subtitleRect = checkTextLayout(
            "TopAppBar.$langTag.Subtitle",
            "Sirsa, Haryana",
            maxAllowedLines = 1,
            failures = failures
        )

        val d = density()
        val actionTags = listOf(
            "notifications_bell_button",
            "user_profile_button",
            "privacy_button",
            "signout_button"
        )
        val buttonBounds = actionTags.map { tag ->
            val node = composeTestRule.onNodeWithTag(tag).assertIsDisplayed().fetchSemanticsNode()
            val visualRect = node.boundsInRoot
            val touchRect = node.touchBoundsInRoot
            val leftDp = visualRect.left / d
            val rightDp = visualRect.right / d
            val visualWidthDp = visualRect.width / d
            val touchWidthDp = touchRect.width / d
            println(
                "[360dp][TopAppBar.$langTag.$tag] left=${"%.1f".format(leftDp)}dp " +
                    "right=${"%.1f".format(rightDp)}dp visualWidth=${"%.1f".format(visualWidthDp)}dp " +
                    "touchWidth=${"%.1f".format(touchWidthDp)}dp"
            )
            if (touchWidthDp < 48f) {
                failures.add("[TopAppBar.$langTag.$tag] touchWidth ${"%.1f".format(touchWidthDp)}dp < 48.0dp")
            }
            if (leftDp < 0f || rightDp > 360f) {
                failures.add(
                    "[TopAppBar.$langTag.$tag] out of 0..360dp bounds " +
                        "(left=${"%.1f".format(leftDp)}dp, right=${"%.1f".format(rightDp)}dp)"
                )
            }
            tag to visualRect
        }

        for (i in buttonBounds.indices) {
            for (j in i + 1 until buttonBounds.size) {
                val (tagA, rectA) = buttonBounds[i]
                val (tagB, rectB) = buttonBounds[j]
                if (rectA.overlaps(rectB)) {
                    failures.add("[TopAppBar.$langTag] '$tagA' overlaps '$tagB' ($rectA vs $rectB)")
                }
            }
        }

        buttonBounds.forEach { (tag, btnRect) ->
            if (titleRect != null && btnRect.overlaps(titleRect)) {
                failures.add("[TopAppBar.$langTag] '$tag' overlaps Title ($btnRect vs $titleRect)")
            }
            if (subtitleRect != null && btnRect.overlaps(subtitleRect)) {
                failures.add("[TopAppBar.$langTag] '$tag' overlaps Subtitle ($btnRect vs $subtitleRect)")
            }
        }

        assertTrue(
            "TopAppBar $langTag 360dp layout failures:\n${failures.joinToString("\n")}",
            failures.isEmpty()
        )
    }

    @Test
    fun topAppBarAt360dp_english_brandVisibleAndActionButtonsIntact() {
        verifyTopAppBarAt360dp(AppLanguage.ENGLISH)
    }

    @Test
    fun topAppBarAt360dp_hindi_brandVisibleAndActionButtonsIntact() {
        verifyTopAppBarAt360dp(AppLanguage.HINDI)
    }

    @Test
    fun bottomNavigationAt360dp_english_all8LabelsFitMax2LinesWithoutOverflow() {
        val s = StudioStrings(AppLanguage.ENGLISH)
        val failures = mutableListOf<String>()

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                StudioBottomNavigation(
                    currentScreen = StudioScreen.AdminDashboard,
                    isAdmin = true,
                    language = AppLanguage.ENGLISH,
                    onNavigate = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("studio_bottom_nav_container").assertIsDisplayed()
        composeTestRule.onNodeWithTag("studio_bottom_nav").assertIsDisplayed()

        listOf(
            "BottomNav.EN.Home" to s.navHome,
            "BottomNav.EN.ModelReg" to s.navModelReg,
            "BottomNav.EN.Booking" to s.navBooking,
            "BottomNav.EN.Gallery" to s.navGallery,
            "BottomNav.EN.AiStudio" to s.navAiStudio,
            "BottomNav.EN.Blog" to s.navBlog,
            "BottomNav.EN.Admin" to s.navAdmin,
            "BottomNav.EN.Contact" to s.navContact
        ).forEach { (label, expectedText) ->
            checkTextLayout(label, expectedText, maxAllowedLines = 2, failures = failures)
        }

        assertTrue(
            "BottomNav English 360dp layout failures:\n${failures.joinToString("\n")}",
            failures.isEmpty()
        )
    }

    @Test
    fun bottomNavigationAt360dp_hindi_all8LabelsFitMax2LinesWithoutOverflow() {
        val s = StudioStrings(AppLanguage.HINDI)
        val failures = mutableListOf<String>()

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                StudioBottomNavigation(
                    currentScreen = StudioScreen.AdminDashboard,
                    isAdmin = true,
                    language = AppLanguage.HINDI,
                    onNavigate = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("studio_bottom_nav_container").assertIsDisplayed()
        composeTestRule.onNodeWithTag("studio_bottom_nav").assertIsDisplayed()

        listOf(
            "BottomNav.HI.Home" to s.navHome,
            "BottomNav.HI.ModelReg" to s.navModelReg,
            "BottomNav.HI.Booking" to s.navBooking,
            "BottomNav.HI.Gallery" to s.navGallery,
            "BottomNav.HI.AiStudio" to s.navAiStudio,
            "BottomNav.HI.Blog" to s.navBlog,
            "BottomNav.HI.Admin" to s.navAdmin,
            "BottomNav.HI.Contact" to s.navContact
        ).forEach { (label, expectedText) ->
            checkTextLayout(label, expectedText, maxAllowedLines = 2, failures = failures)
        }

        assertTrue(
            "BottomNav Hindi 360dp layout failures:\n${failures.joinToString("\n")}",
            failures.isEmpty()
        )
    }

    @Test
    fun adminDashboardAndSummaryAt360dp_english_verifiedAnalyticsLiveSyncSingleLine() {
        val s = StudioStrings(AppLanguage.ENGLISH)
        val failures = mutableListOf<String>()

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                AdminDashboardScreen(
                    language = AppLanguage.ENGLISH,
                    isAdmin = true,
                    allModels = emptyList(),
                    allBookings = emptyList(),
                    allGalleryItems = emptyList(),
                    onUpdateModelStatus = { _, _, _ -> },
                    onUpdateBookingStatus = { _, _ -> },
                    onUpdateGalleryStatus = { _, _ -> },
                    onDeleteGalleryItem = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("admin_dashboard_screen").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_summary_dashboard").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_summary_analytics_chip").assertIsDisplayed()

        checkTextLayout("AdminHeader.EN.Title", s.adminTitle, maxAllowedLines = 2, failures = failures)
        checkTextLayout(
            "AdminHeader.EN.Email",
            "Admin: ${StudioContactDetails.ADMIN_EMAIL}",
            maxAllowedLines = 2,
            failures = failures
        )
        checkTextLayout("AdminHeader.EN.Verified", "VERIFIED", maxAllowedLines = 1, failures = failures)
        checkTextLayout("Summary.EN.Title", s.adminMetricsTitle, maxAllowedLines = 2, failures = failures)
        checkTextLayout("Summary.EN.Analytics", "ANALYTICS", maxAllowedLines = 1, failures = failures)
        checkTextLayout("Summary.EN.LiveSync", s.adminLiveSyncLabel, maxAllowedLines = 1, failures = failures)

        assertTrue(
            "AdminDashboard English 360dp layout failures:\n${failures.joinToString("\n")}",
            failures.isEmpty()
        )
    }

    @Test
    fun adminDashboardAndSummaryAt360dp_hindi_verifiedAnalyticsLiveSyncSingleLine() {
        val s = StudioStrings(AppLanguage.HINDI)
        val failures = mutableListOf<String>()

        composeTestRule.setContent {
            StarArtistTheme(isStudioLight = false) {
                AdminDashboardScreen(
                    language = AppLanguage.HINDI,
                    isAdmin = true,
                    allModels = emptyList(),
                    allBookings = emptyList(),
                    allGalleryItems = emptyList(),
                    onUpdateModelStatus = { _, _, _ -> },
                    onUpdateBookingStatus = { _, _ -> },
                    onUpdateGalleryStatus = { _, _ -> },
                    onDeleteGalleryItem = {}
                )
            }
        }
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("admin_dashboard_screen").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_summary_dashboard").assertIsDisplayed()
        composeTestRule.onNodeWithTag("admin_summary_analytics_chip").assertIsDisplayed()

        checkTextLayout("AdminHeader.HI.Title", s.adminTitle, maxAllowedLines = 2, failures = failures)
        checkTextLayout(
            "AdminHeader.HI.Email",
            "एडमिन: ${StudioContactDetails.ADMIN_EMAIL}",
            maxAllowedLines = 2,
            failures = failures
        )
        checkTextLayout("AdminHeader.HI.Verified", "सत्यापित", maxAllowedLines = 1, failures = failures)
        checkTextLayout("Summary.HI.Title", s.adminMetricsTitle, maxAllowedLines = 2, failures = failures)
        checkTextLayout("Summary.HI.Analytics", "एनालिटिक्स", maxAllowedLines = 1, failures = failures)
        checkTextLayout("Summary.HI.LiveSync", s.adminLiveSyncLabel, maxAllowedLines = 1, failures = failures)
        checkTextLayout("Summary.HI.MetricPendingSub", "0 मॉडल • 0 बुकिंग • 0 गैलरी", maxAllowedLines = 1, failures = failures)
        checkTextLayout("Summary.HI.MetricUpcomingSub", "0 पुष्ट • 0 लंबित", maxAllowedLines = 1, failures = failures)
        checkTextLayout("Summary.HI.MetricUsersSub", "0 मॉडल • 0 बुकिंग", maxAllowedLines = 1, failures = failures)
        checkTextLayout("Summary.HI.MetricGallerySub", "0 लाइव • 0 कुल", maxAllowedLines = 1, failures = failures)

        assertTrue(
            "AdminDashboard Hindi 360dp layout failures:\n${failures.joinToString("\n")}",
            failures.isEmpty()
        )
    }
}
