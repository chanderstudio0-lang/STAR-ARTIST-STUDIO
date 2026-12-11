package com.example.ui.components

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.Stars
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.FloatingActionButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.AppLanguage
import com.example.ui.theme.DarkStudioBlack
import com.example.ui.theme.GoldDark
import com.example.ui.theme.GoldLight
import com.example.ui.theme.GoldPrimary
import com.example.ui.theme.StudioCardSurface
import com.example.ui.theme.StudioOutline
import com.example.ui.viewmodel.StudioScreen

private data class QuickActionItem(
    val id: String,
    val label: String,
    val subtitle: String,
    val icon: ImageVector,
    val target: StudioScreen,
    val isActive: Boolean,
    val testTag: String
)

/**
 * Floating Speed-Dial Quick Actions Menu anchored at BottomStart (keeping BottomEnd free
 * for ScrollToTopFab and screen-specific FABs) so users can jump immediately between
 * Booking, Portal (My Bookings), and Casting (18+ Model Registration) from any screen.
 */
@Composable
fun StudioQuickActionsMenu(
    currentScreen: StudioScreen,
    language: AppLanguage,
    isStudioLight: Boolean,
    onNavigate: (StudioScreen) -> Unit,
    modifier: Modifier = Modifier
) {
    var isExpanded by rememberSaveable { mutableStateOf(false) }

    // Collapse automatically whenever the user navigates via top bar or bottom bar
    LaunchedEffect(currentScreen) {
        isExpanded = false
    }

    // Intercept hardware Back press when speed-dial menu is open
    BackHandler(enabled = isExpanded) {
        isExpanded = false
    }

    val isHindi = language == AppLanguage.HINDI
    val actions = remember(currentScreen, isHindi) {
        listOf(
            QuickActionItem(
                id = "booking",
                label = if (isHindi) "शूट बुकिंग" else "Booking",
                subtitle = if (isHindi) "शूट स्लॉट बुक करें" else "Book a Studio Shoot",
                icon = Icons.Default.CalendarMonth,
                target = StudioScreen.ShootBooking,
                isActive = currentScreen is StudioScreen.ShootBooking || currentScreen is StudioScreen.CategorySlotBooking,
                testTag = "quick_action_booking"
            ),
            QuickActionItem(
                id = "portal",
                label = if (isHindi) "मेरा पोर्टल" else "Portal",
                subtitle = if (isHindi) "बुकिंग व भुगतान स्थिति" else "Bookings & Payments",
                icon = Icons.Default.Dashboard,
                target = StudioScreen.MyBookings,
                isActive = currentScreen is StudioScreen.MyBookings || currentScreen is StudioScreen.UpiPayment,
                testTag = "quick_action_portal"
            ),
            QuickActionItem(
                id = "casting",
                label = if (isHindi) "कास्टिंग 18+" else "Casting",
                subtitle = if (isHindi) "मॉडल व टैलेंट रजिस्ट्रेशन" else "18+ Model Registration",
                icon = Icons.Default.Stars,
                target = StudioScreen.ModelRegistration,
                isActive = currentScreen is StudioScreen.ModelRegistration,
                testTag = "quick_action_casting"
            )
        )
    }

    val fabRotation by animateFloatAsState(
        targetValue = if (isExpanded) 90f else 0f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMediumLow
        ),
        label = "quickActionsFabRotation"
    )

    Box(modifier = modifier.fillMaxSize()) {
        // Translucent dismiss scrim when menu is expanded
        AnimatedVisibility(
            visible = isExpanded,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier.fillMaxSize()
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = if (isStudioLight) 0.28f else 0.56f))
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = { isExpanded = false }
                    )
                    .testTag("quick_actions_scrim")
            )
        }

        Column(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .padding(start = 16.dp, bottom = 18.dp),
            horizontalAlignment = Alignment.Start,
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            AnimatedVisibility(
                visible = isExpanded,
                enter = fadeIn() + expandVertically(
                    expandFrom = Alignment.Bottom,
                    animationSpec = spring(
                        dampingRatio = Spring.DampingRatioMediumBouncy,
                        stiffness = Spring.StiffnessMediumLow
                    )
                ) + scaleIn(initialScale = 0.92f),
                exit = fadeOut() + shrinkVertically(shrinkTowards = Alignment.Bottom) + scaleOut(targetScale = 0.92f)
            ) {
                Column(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    horizontalAlignment = Alignment.Start,
                    modifier = Modifier.testTag("quick_actions_menu_list")
                ) {
                    actions.forEach { action ->
                        QuickActionPill(
                            item = action,
                            isStudioLight = isStudioLight,
                            isHindi = isHindi,
                            onClick = {
                                isExpanded = false
                                onNavigate(action.target)
                            }
                        )
                    }
                }
            }

            // Primary Black & Gold Floating Trigger Button
            FloatingActionButton(
                onClick = { isExpanded = !isExpanded },
                shape = CircleShape,
                containerColor = if (isExpanded) {
                    if (isStudioLight) Color(0xFF1A1A1A) else StudioCardSurface
                } else {
                    GoldPrimary
                },
                contentColor = if (isExpanded) GoldLight else DarkStudioBlack,
                elevation = FloatingActionButtonDefaults.elevation(
                    defaultElevation = 8.dp,
                    pressedElevation = 12.dp
                ),
                modifier = Modifier
                    .minimumInteractiveComponentSize()
                    .size(54.dp)
                    .border(
                        BorderStroke(
                            1.5.dp,
                            Brush.linearGradient(listOf(GoldLight, GoldPrimary, GoldDark))
                        ),
                        CircleShape
                    )
                    .testTag("quick_actions_fab")
            ) {
                Icon(
                    imageVector = if (isExpanded) Icons.Default.Close else Icons.Default.Bolt,
                    contentDescription = if (isExpanded) {
                        if (isHindi) "त्वरित मेनू बंद करें" else "Close Quick Actions Menu"
                    } else {
                        if (isHindi) "त्वरित नेविगेशन मेनू खोलें" else "Open Quick Actions Menu"
                    },
                    tint = if (isExpanded) GoldLight else DarkStudioBlack,
                    modifier = Modifier
                        .size(26.dp)
                        .rotate(fabRotation)
                )
            }
        }
    }
}

@Composable
private fun QuickActionPill(
    item: QuickActionItem,
    isStudioLight: Boolean,
    isHindi: Boolean,
    onClick: () -> Unit
) {
    val containerColor = when {
        item.isActive && isStudioLight -> Color(0xFFFFF8E1)
        item.isActive -> Color(0xFF231D0F)
        isStudioLight -> Color.White
        else -> Color(0xFF141416)
    }
    val borderColor = if (item.isActive) GoldPrimary else if (isStudioLight) Color(0xFFD1D5DB) else StudioOutline
    val titleColor = when {
        item.isActive && isStudioLight -> Color(0xFF78350F)
        item.isActive -> GoldLight
        isStudioLight -> Color(0xFF111827)
        else -> Color(0xFFF5F5F7)
    }
    val subtitleColor = if (isStudioLight) Color(0xFF4B5563) else Color(0xFFA3A3A3)

    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(18.dp),
        color = containerColor,
        border = BorderStroke(if (item.isActive) 1.5.dp else 1.dp, borderColor),
        shadowElevation = 8.dp,
        modifier = Modifier
            .minimumInteractiveComponentSize()
            .testTag(item.testTag)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(CircleShape)
                    .background(
                        if (item.isActive) GoldPrimary else GoldPrimary.copy(alpha = if (isStudioLight) 0.16f else 0.18f)
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = item.icon,
                    contentDescription = null,
                    tint = if (item.isActive) DarkStudioBlack else if (isStudioLight) GoldDark else GoldLight,
                    modifier = Modifier.size(19.dp)
                )
            }
            Spacer(modifier = Modifier.width(10.dp))
            Column {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = item.label,
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = titleColor
                    )
                    if (item.isActive) {
                        Text(
                            text = if (isHindi) "यहाँ हैं" else "Active",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = DarkStudioBlack,
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(GoldPrimary)
                                .padding(horizontal = 6.dp, vertical = 1.dp)
                        )
                    }
                }
                Text(
                    text = item.subtitle,
                    fontSize = 11.sp,
                    color = subtitleColor
                )
            }
        }
    }
}
