package com.example.ui.components

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Article
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.ExitToApp
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.NightlightRound
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Translate
import androidx.compose.material.icons.filled.WbSunny
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import coil.request.ImageRequest
import com.example.data.model.AppLanguage
import com.example.ui.theme.DarkStudioBlack
import com.example.ui.theme.GoldDark
import com.example.ui.theme.GoldLight
import com.example.ui.theme.GoldPrimary
import com.example.ui.theme.StudioBlack
import com.example.ui.theme.StudioCardSurface
import com.example.ui.theme.StudioOutline
import com.example.ui.viewmodel.StudioScreen
import com.example.util.StudioConstants
import com.example.util.StudioContactDetails
import com.example.util.StudioStrings

fun openWhatsApp(context: Context, url: String = "https://wa.me/919541024098") {
    try {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    } catch (e: Exception) {
        Toast.makeText(context, "Could not open WhatsApp: ${e.message}", Toast.LENGTH_SHORT).show()
    }
}

fun makeStudioCall(context: Context, callUri: String = "tel:+919812890081") {
    try {
        val intent = Intent(Intent.ACTION_DIAL, Uri.parse(callUri)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    } catch (e: Exception) {
        Toast.makeText(context, "Could not initiate call: ${e.message}", Toast.LENGTH_SHORT).show()
    }
}

/**
 * Top App Bar theme icon button toggling between Black & Gold and High-Contrast Studio Light mode.
 */
@Composable
fun ThemeToggleIconButton(
    isStudioLight: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier
) {
    IconButton(
        onClick = onToggle,
        modifier = modifier.testTag("theme_toggle_button")
    ) {
        Icon(
            imageVector = if (isStudioLight) Icons.Default.DarkMode else Icons.Default.LightMode,
            contentDescription = if (isStudioLight)
                "Switch to Black and Gold Design"
            else
                "Switch to High-Contrast Studio Light Mode",
            tint = if (isStudioLight) GoldPrimary else GoldLight
        )
    }
}

/**
 * Pill-shaped theme mode toggle component for navigation and settings.
 */
@Composable
fun ThemeToggleComponent(
    isStudioLight: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(20.dp))
            .background(if (isStudioLight) Color(0xFFE5E7EB) else Color(0xFF221D12))
            .border(
                BorderStroke(
                    1.dp,
                    if (isStudioLight) GoldPrimary else GoldDark.copy(alpha = 0.5f)
                ),
                RoundedCornerShape(20.dp)
            )
            .clickable(onClick = onToggle)
            .padding(horizontal = 10.dp, vertical = 4.dp)
            .testTag("theme_mode_toggle"),
        contentAlignment = Alignment.Center
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Icon(
                imageVector = if (isStudioLight) Icons.Default.WbSunny else Icons.Default.NightlightRound,
                contentDescription = null,
                tint = if (isStudioLight) GoldPrimary else GoldLight,
                modifier = Modifier.size(14.dp)
            )
            Text(
                text = if (isStudioLight) "Studio Light" else "Black & Gold",
                fontSize = 11.sp,
                lineHeight = 14.sp,
                fontWeight = FontWeight.Bold,
                color = if (isStudioLight) GoldPrimary else GoldLight,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StudioTopAppBar(
    language: AppLanguage,
    isAdmin: Boolean,
    isStudioLight: Boolean = false,
    avatarUrl: String? = null,
    unreadNotificationsCount: Int = 0,
    onToggleTheme: () -> Unit = {},
    onToggleLanguage: () -> Unit,
    onOpenNotifications: () -> Unit = {},
    onOpenPrivacy: () -> Unit,
    onOpenProfile: () -> Unit = onOpenPrivacy,
    onSignOut: () -> Unit
) {
    val s = StudioStrings(language)
    TopAppBar(
        title = {
            Row(
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(CircleShape)
                        .background(GoldPrimary),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Star,
                        contentDescription = "Studio Emblem",
                        tint = if (isStudioLight) Color.White else DarkStudioBlack,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Spacer(modifier = Modifier.width(8.dp))
                Column {
                    Text(
                        text = StudioConstants.STUDIO_NAME,
                        style = MaterialTheme.typography.titleMedium,
                        fontSize = 12.sp,
                        lineHeight = 14.sp,
                        fontWeight = FontWeight.Bold,
                        color = GoldPrimary,
                        letterSpacing = 0.1.sp,
                        maxLines = 2,
                        softWrap = true,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "Sirsa, Haryana",
                        style = MaterialTheme.typography.labelSmall,
                        fontSize = 10.sp,
                        lineHeight = 12.sp,
                        color = if (isStudioLight) Color(0xFF5F6368) else GoldLight.copy(alpha = 0.7f),
                        maxLines = 1,
                        softWrap = false,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        },
        actions = {
            // Real-time Notifications & Announcements Inbox
            IconButton(
                onClick = onOpenNotifications,
                modifier = Modifier.testTag("notifications_bell_button")
            ) {
                BadgedBox(
                    badge = {
                        if (unreadNotificationsCount > 0) {
                            Badge(
                                containerColor = Color(0xFFEF4444),
                                contentColor = Color.White,
                                modifier = Modifier.testTag("notifications_unread_badge")
                            ) {
                                Text(
                                    text = if (unreadNotificationsCount > 9) "9+" else unreadNotificationsCount.toString(),
                                    fontSize = 9.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                ) {
                    Icon(
                        imageVector = Icons.Default.Notifications,
                        contentDescription = if (language == AppLanguage.HINDI) "सूचनाएं व अलर्ट" else "Notifications & Studio Alerts",
                        tint = if (unreadNotificationsCount > 0) GoldPrimary else if (isStudioLight) GoldPrimary else GoldLight
                    )
                }
            }

            // User Profile & Data Management
            IconButton(
                onClick = onOpenProfile,
                modifier = Modifier.testTag("user_profile_button")
            ) {
                if (!avatarUrl.isNullOrBlank()) {
                    AsyncImage(
                        model = ImageRequest.Builder(LocalContext.current)
                            .data(avatarUrl)
                            .crossfade(true)
                            .build(),
                        contentDescription = "Artist Profile",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .border(1.5.dp, GoldPrimary, CircleShape)
                    )
                } else {
                    Icon(
                        imageVector = Icons.Default.Person,
                        contentDescription = "Artist Profile",
                        tint = if (isStudioLight) GoldPrimary else GoldLight
                    )
                }
            }

            // Privacy & Policy
            IconButton(
                onClick = onOpenPrivacy,
                modifier = Modifier.testTag("privacy_button")
            ) {
                Icon(
                    imageVector = Icons.Default.Security,
                    contentDescription = "Privacy Policy",
                    tint = if (isStudioLight) Color(0xFF5F6368) else GoldLight.copy(alpha = 0.8f)
                )
            }

            // Sign out
            IconButton(
                onClick = onSignOut,
                modifier = Modifier.testTag("signout_button")
            ) {
                Icon(
                    imageVector = Icons.Default.ExitToApp,
                    contentDescription = "Sign Out",
                    tint = Color(0xFFE57373)
                )
            }
        },
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = StudioBlack,
            titleContentColor = GoldPrimary
        )
    )
}

@Composable
fun StudioBottomNavigation(
    currentScreen: StudioScreen,
    isAdmin: Boolean,
    language: AppLanguage,
    isStudioLight: Boolean = false,
    onToggleTheme: () -> Unit = {},
    onNavigate: (StudioScreen) -> Unit,
    onToggleLanguage: () -> Unit = {},
    onSelectLanguage: (AppLanguage) -> Unit = {}
) {
    val s = StudioStrings(language)
    Surface(
        color = StudioBlack,
        modifier = Modifier
            .fillMaxWidth()
            .border(width = 0.5.dp, color = StudioOutline)
            .testTag("studio_bottom_nav_container")
    ) {
        Column(
            modifier = Modifier.fillMaxWidth()
        ) {
            // Integrated Accessibility Bar: Language Toggle on left, Theme Mode on right
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(if (isStudioLight) Color(0xFFF3F4F6) else Color(0xFF14120A))
                    .padding(horizontal = 12.dp, vertical = 6.dp)
                    .testTag("nav_language_toggle_row"),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Translate,
                        contentDescription = "Language / भाषा",
                        tint = GoldPrimary,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = if (language == AppLanguage.ENGLISH) "Lang:" else "भाषा:",
                        style = MaterialTheme.typography.labelSmall,
                        color = if (isStudioLight) Color(0xFF374151) else GoldLight,
                        fontWeight = FontWeight.Medium
                    )
                    LanguageToggleComponent(
                        currentLanguage = language,
                        onLanguageSelected = { selected ->
                            if (selected != language) {
                                onSelectLanguage(selected)
                            }
                        }
                    )
                }

                // Global Theme Mode Toggle Chip
                ThemeToggleComponent(
                    isStudioLight = isStudioLight,
                    onToggle = onToggleTheme
                )
            }

            // Adaptive Navigation: 4x2 grid on compact screens (<520dp), single row on wide screens (>=520dp)
            val selectedIconColor = if (isStudioLight) Color.White else DarkStudioBlack
            val selectedTextColor = GoldPrimary
            val indicatorColor = GoldPrimary
            val unselectedIconColor = if (isStudioLight) Color(0xFF5F6368) else Color(0xFFB5B5B5)
            val unselectedTextColor = if (isStudioLight) Color(0xFF5F6368) else Color(0xFFB5B5B5)

            val navTabs = buildList {
                add(
                    StudioNavTab(
                        label = s.navHome,
                        selected = currentScreen is StudioScreen.Home,
                        onClick = { onNavigate(StudioScreen.Home) }
                    ) { Icon(Icons.Default.Home, contentDescription = s.navHome) }
                )
                add(
                    StudioNavTab(
                        label = s.navModelReg,
                        selected = currentScreen is StudioScreen.ModelRegistration,
                        onClick = { onNavigate(StudioScreen.ModelRegistration) }
                    ) { Icon(Icons.Default.Person, contentDescription = s.navModelReg) }
                )
                add(
                    StudioNavTab(
                        label = s.navBooking,
                        selected = currentScreen is StudioScreen.ShootBooking,
                        onClick = { onNavigate(StudioScreen.ShootBooking) }
                    ) { Icon(Icons.Default.CalendarMonth, contentDescription = s.navBooking) }
                )
                add(
                    StudioNavTab(
                        label = s.navGallery,
                        selected = currentScreen is StudioScreen.Gallery || currentScreen is StudioScreen.Portfolio,
                        onClick = { onNavigate(StudioScreen.Portfolio) },
                        modifier = Modifier.testTag("nav_gallery")
                    ) { Icon(Icons.Default.PhotoLibrary, contentDescription = s.navGallery) }
                )
                add(
                    StudioNavTab(
                        label = s.navAiStudio,
                        selected = currentScreen is StudioScreen.AiStudio,
                        onClick = { onNavigate(StudioScreen.AiStudio) }
                    ) { Icon(Icons.Default.AutoAwesome, contentDescription = s.navAiStudio) }
                )
                add(
                    StudioNavTab(
                        label = s.navBlog,
                        selected = currentScreen is StudioScreen.Blog,
                        onClick = { onNavigate(StudioScreen.Blog) }
                    ) { Icon(Icons.Default.Article, contentDescription = s.navBlog) }
                )
                if (isAdmin) {
                    add(
                        StudioNavTab(
                            label = s.navAdmin,
                            selected = currentScreen is StudioScreen.AdminDashboard,
                            onClick = { onNavigate(StudioScreen.AdminDashboard) }
                        ) {
                            BadgedBox(badge = { Badge { Text("★") } }) {
                                Icon(Icons.Default.AdminPanelSettings, contentDescription = s.navAdmin)
                            }
                        }
                    )
                }
                add(
                    StudioNavTab(
                        label = s.navContact,
                        selected = currentScreen is StudioScreen.Contact,
                        onClick = { onNavigate(StudioScreen.Contact) }
                    ) { Icon(Icons.Default.Call, contentDescription = s.navContact) }
                )
            }

            BoxWithConstraints(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(StudioBlack)
                    .navigationBarsPadding()
                    .padding(horizontal = 4.dp, vertical = 4.dp)
                    .selectableGroup()
                    .testTag("studio_bottom_nav")
            ) {
                val rows = if (maxWidth >= 520.dp) listOf(navTabs) else navTabs.chunked(4)
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    rows.forEach { rowTabs ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            rowTabs.forEach { tab ->
                                StudioAdaptiveNavTabItem(
                                    tab = tab,
                                    selectedIconColor = selectedIconColor,
                                    selectedTextColor = selectedTextColor,
                                    indicatorColor = indicatorColor,
                                    unselectedIconColor = unselectedIconColor,
                                    unselectedTextColor = unselectedTextColor,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

private data class StudioNavTab(
    val label: String,
    val selected: Boolean,
    val onClick: () -> Unit,
    val modifier: Modifier = Modifier,
    val icon: @Composable () -> Unit
)

@Composable
private fun StudioAdaptiveNavTabItem(
    tab: StudioNavTab,
    selectedIconColor: Color,
    selectedTextColor: Color,
    indicatorColor: Color,
    unselectedIconColor: Color,
    unselectedTextColor: Color,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .then(tab.modifier)
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .clip(RoundedCornerShape(10.dp))
            .selectable(
                selected = tab.selected,
                onClick = tab.onClick,
                role = Role.Tab
            )
            .padding(horizontal = 2.dp, vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Box(
            modifier = Modifier
                .background(
                    color = if (tab.selected) indicatorColor else Color.Transparent,
                    shape = RoundedCornerShape(12.dp)
                )
                .padding(horizontal = 10.dp, vertical = 2.dp),
            contentAlignment = Alignment.Center
        ) {
            CompositionLocalProvider(
                LocalContentColor provides if (tab.selected) selectedIconColor else unselectedIconColor
            ) {
                tab.icon()
            }
        }
        Spacer(modifier = Modifier.height(2.dp))
        Text(
            text = tab.label,
            fontSize = 10.sp,
            lineHeight = 12.sp,
            fontWeight = if (tab.selected) FontWeight.Bold else FontWeight.Medium,
            color = if (tab.selected) selectedTextColor else unselectedTextColor,
            maxLines = 1,
            softWrap = false,
            overflow = TextOverflow.Ellipsis,
            textAlign = TextAlign.Center
        )
    }
}
