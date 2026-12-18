package com.example.ui.components

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.keyframes
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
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
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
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
import androidx.compose.material.icons.filled.PhotoLibrary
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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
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
 * Booking, Portal (My Bookings), Casting (18+ Model Registration), and Gallery from any screen.
 */
@Composable
fun StudioQuickActionsMenu(
    currentScreen: StudioScreen,
    language: AppLanguage,
    isStudioLight: Boolean,
    onNavigate: (StudioScreen) -> Unit,
    unreadNotificationsCount: Int = 0,
    modifier: Modifier = Modifier
) {
    var isExpanded by rememberSaveable { mutableStateOf(false) }
    var highlightedActionId by remember { mutableStateOf<String?>(null) }
    val coroutineScope = rememberCoroutineScope()

    // Collapse automatically whenever the user navigates via top bar or bottom bar
    LaunchedEffect(currentScreen) {
        isExpanded = false
        highlightedActionId = null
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
            ),
            QuickActionItem(
                id = "gallery",
                label = if (isHindi) "गैलरी" else "Gallery",
                subtitle = if (isHindi) "स्टूडियो फ़ोटो और वीडियो" else "Studio Photo & Video",
                icon = Icons.Default.PhotoLibrary,
                target = StudioScreen.Gallery,
                isActive = currentScreen is StudioScreen.Gallery || currentScreen is StudioScreen.Portfolio,
                testTag = "quick_action_gallery"
            )
        )
    }

    val iconStackRotation by animateFloatAsState(
        targetValue = if (isExpanded) 180f else 0f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMediumLow
        ),
        label = "quickActionsIconStackRotation"
    )
    val openIconRotation by animateFloatAsState(
        targetValue = if (isExpanded) 135f else 0f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMediumLow
        ),
        label = "quickActionsOpenIconRotation"
    )
    val closeIconRotation by animateFloatAsState(
        targetValue = if (isExpanded) 0f else -135f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMediumLow
        ),
        label = "quickActionsCloseIconRotation"
    )
    val openIconAlpha by animateFloatAsState(
        targetValue = if (isExpanded) 0f else 1f,
        animationSpec = tween(durationMillis = 220),
        label = "quickActionsOpenIconAlpha"
    )
    val closeIconAlpha by animateFloatAsState(
        targetValue = if (isExpanded) 1f else 0f,
        animationSpec = tween(durationMillis = 220),
        label = "quickActionsCloseIconAlpha"
    )
    val fabContainerColor by animateColorAsState(
        targetValue = if (isExpanded) {
            if (isStudioLight) Color(0xFF1A1A1A) else StudioCardSurface
        } else {
            GoldPrimary
        },
        animationSpec = tween(durationMillis = 280, easing = FastOutSlowInEasing),
        label = "quickActionsFabContainerColor"
    )
    val fabContentColor by animateColorAsState(
        targetValue = if (isExpanded) GoldLight else DarkStudioBlack,
        animationSpec = tween(durationMillis = 280, easing = FastOutSlowInEasing),
        label = "quickActionsFabContentColor"
    )
    val fabToggleScale = remember { Animatable(1f) }
    val fabToggleRingScale = remember { Animatable(0.92f) }
    val fabToggleRingAlpha = remember { Animatable(0f) }
    var hasInitializedToggle by remember { mutableStateOf(false) }
    LaunchedEffect(isExpanded) {
        if (!hasInitializedToggle) {
            hasInitializedToggle = true
            return@LaunchedEffect
        }
        launch {
            fabToggleRingScale.snapTo(0.92f)
            fabToggleRingAlpha.snapTo(0.85f)
            launch {
                fabToggleRingScale.animateTo(
                    targetValue = 1.46f,
                    animationSpec = tween(durationMillis = 440, easing = FastOutSlowInEasing)
                )
            }
            fabToggleRingAlpha.animateTo(
                targetValue = 0f,
                animationSpec = tween(durationMillis = 440, easing = FastOutSlowInEasing)
            )
        }
        fabToggleScale.snapTo(1f)
        fabToggleScale.animateTo(
            targetValue = 1f,
            animationSpec = keyframes {
                durationMillis = 460
                1f at 0 using FastOutSlowInEasing
                0.84f at 115 using FastOutSlowInEasing
                1.16f at 270 using FastOutSlowInEasing
                0.97f at 375 using FastOutSlowInEasing
                1f at 460 using FastOutSlowInEasing
            }
        )
    }

    val hasUnreadPulse = unreadNotificationsCount > 0 && !isExpanded
    val pulseTransition = rememberInfiniteTransition(label = "quickActionsUnreadPulse")
    val haloScale by pulseTransition.animateFloat(
        initialValue = 1.0f,
        targetValue = 1.44f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1600, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "quickActionsHaloScale"
    )
    val haloAlpha by pulseTransition.animateFloat(
        initialValue = 0.68f,
        targetValue = 0f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1600, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "quickActionsHaloAlpha"
    )
    val iconPulseScale by pulseTransition.animateFloat(
        initialValue = 1.0f,
        targetValue = 1.18f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 850, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "quickActionsIconPulse"
    )
    val fabInteractionSource = remember { MutableInteractionSource() }
    val isFabHovered by fabInteractionSource.collectIsHoveredAsState()
    val hoverPulseScale by pulseTransition.animateFloat(
        initialValue = 1.035f,
        targetValue = 1.085f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 925, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "quickActionsFabHoverPulse"
    )
    val hoverFloatOffset by pulseTransition.animateFloat(
        initialValue = -4f,
        targetValue = -11f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 925, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "quickActionsFabHoverFloat"
    )
    val hoverGlowAlpha by animateFloatAsState(
        targetValue = if (isFabHovered) 0.72f else 0f,
        animationSpec = tween(durationMillis = 280, easing = FastOutSlowInEasing),
        label = "quickActionsFabHoverGlowAlpha"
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
                    actions.forEachIndexed { index, action ->
                        val staggerOrder = actions.lastIndex - index
                        QuickActionPill(
                            item = action,
                            isStudioLight = isStudioLight,
                            isHindi = isHindi,
                            isMenuExpanded = isExpanded,
                            staggerOrder = staggerOrder,
                            isHighlighted = highlightedActionId == action.id,
                            onClick = {
                                highlightedActionId = action.id
                                coroutineScope.launch {
                                    delay(140L)
                                    isExpanded = false
                                    highlightedActionId = null
                                    onNavigate(action.target)
                                }
                            }
                        )
                    }
                }
            }

            // Primary Black & Gold Floating Trigger Button with Unread Notification Pulse
            Box(contentAlignment = Alignment.Center) {
                if (hasUnreadPulse) {
                    Box(
                        modifier = Modifier
                            .size(54.dp)
                            .scale(haloScale)
                            .alpha(haloAlpha)
                            .border(
                                width = 2.dp,
                                color = if (isStudioLight) GoldDark else GoldLight,
                                shape = CircleShape
                            )
                            .testTag("quick_actions_unread_pulse_ring")
                    )
                }

                if (fabToggleRingAlpha.value > 0.01f) {
                    Box(
                        modifier = Modifier
                            .size(54.dp)
                            .scale(fabToggleRingScale.value)
                            .alpha(fabToggleRingAlpha.value)
                            .border(
                                width = 2.dp,
                                color = if (isStudioLight) GoldDark else GoldLight,
                                shape = CircleShape
                            )
                            .testTag("quick_actions_toggle_pulse_ring")
                    )
                }

                if (hoverGlowAlpha > 0.01f) {
                    Box(
                        modifier = Modifier
                            .size(72.dp)
                            .graphicsLayer {
                                val glowScale = if (isFabHovered) hoverPulseScale * 1.06f else 0.94f
                                scaleX = glowScale
                                scaleY = glowScale
                                translationY = if (isFabHovered) hoverFloatOffset else 0f
                                alpha = hoverGlowAlpha
                            }
                            .clip(CircleShape)
                            .background(
                                Brush.radialGradient(
                                    colors = if (isStudioLight) {
                                        listOf(
                                            GoldDark.copy(alpha = 0.42f),
                                            GoldPrimary.copy(alpha = 0.16f),
                                            Color.Transparent
                                        )
                                    } else {
                                        listOf(
                                            GoldLight.copy(alpha = 0.52f),
                                            GoldPrimary.copy(alpha = 0.22f),
                                            Color.Transparent
                                        )
                                    }
                                )
                            )
                            .testTag("quick_actions_hover_glow")
                    )
                }

                FloatingActionButton(
                    onClick = { isExpanded = !isExpanded },
                    interactionSource = fabInteractionSource,
                    shape = CircleShape,
                    containerColor = fabContainerColor,
                    contentColor = fabContentColor,
                    elevation = FloatingActionButtonDefaults.elevation(
                        defaultElevation = if (isFabHovered) 14.dp else 8.dp,
                        pressedElevation = 12.dp,
                        hoveredElevation = 16.dp
                    ),
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .size(54.dp)
                        .hoverable(interactionSource = fabInteractionSource)
                        .graphicsLayer {
                            val combinedScale = fabToggleScale.value * if (isFabHovered) hoverPulseScale else 1f
                            scaleX = combinedScale
                            scaleY = combinedScale
                            translationY = if (isFabHovered) hoverFloatOffset else 0f
                        }
                        .border(
                            BorderStroke(
                                1.5.dp,
                                Brush.linearGradient(listOf(GoldLight, GoldPrimary, GoldDark))
                            ),
                            CircleShape
                        )
                        .testTag("quick_actions_fab")
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier.graphicsLayer {
                            rotationZ = iconStackRotation
                        }
                    ) {
                        Icon(
                            imageVector = Icons.Default.Bolt,
                            contentDescription = if (!isExpanded) {
                                if (unreadNotificationsCount > 0) {
                                    if (isHindi) {
                                        "त्वरित नेविगेशन मेनू खोलें ($unreadNotificationsCount नई सूचनाएँ)"
                                    } else {
                                        "Open Quick Actions Menu ($unreadNotificationsCount unread notifications)"
                                    }
                                } else {
                                    if (isHindi) "त्वरित नेविगेशन मेनू खोलें" else "Open Quick Actions Menu"
                                }
                            } else {
                                null
                            },
                            tint = DarkStudioBlack,
                            modifier = Modifier
                                .size(26.dp)
                                .alpha(openIconAlpha)
                                .scale((if (hasUnreadPulse) iconPulseScale else 1f) * (0.5f + 0.5f * openIconAlpha))
                                .rotate(openIconRotation)
                        )
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = if (isExpanded) {
                                if (isHindi) "त्वरित मेनू बंद करें" else "Close Quick Actions Menu"
                            } else {
                                null
                            },
                            tint = GoldLight,
                            modifier = Modifier
                                .size(26.dp)
                                .alpha(closeIconAlpha)
                                .scale(0.5f + 0.5f * closeIconAlpha)
                                .rotate(closeIconRotation)
                        )
                    }
                }

                if (unreadNotificationsCount > 0) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .size(20.dp)
                            .clip(CircleShape)
                            .background(Color(0xFFDC2626))
                            .border(
                                1.5.dp,
                                if (isStudioLight) Color.White else DarkStudioBlack,
                                CircleShape
                            )
                            .testTag("quick_actions_unread_badge"),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = if (unreadNotificationsCount > 9) "9+" else unreadNotificationsCount.toString(),
                            color = Color.White,
                            fontSize = 9.5.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun QuickActionPill(
    item: QuickActionItem,
    isStudioLight: Boolean,
    isHindi: Boolean,
    isMenuExpanded: Boolean = true,
    staggerOrder: Int = 0,
    isHighlighted: Boolean = false,
    onClick: () -> Unit
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isHovered by interactionSource.collectIsHoveredAsState()
    val isPressed by interactionSource.collectIsPressedAsState()

    val slideProgress = remember { Animatable(0f) }
    LaunchedEffect(isMenuExpanded, staggerOrder) {
        if (isMenuExpanded) {
            slideProgress.snapTo(0f)
            delay(staggerOrder * 50L)
            slideProgress.animateTo(
                targetValue = 1f,
                animationSpec = spring(
                    dampingRatio = Spring.DampingRatioMediumBouncy,
                    stiffness = Spring.StiffnessMediumLow
                )
            )
        } else {
            slideProgress.snapTo(0f)
        }
    }

    val targetContainerColor = when {
        isHighlighted && isStudioLight -> Color(0xFFFEF08A)
        isHighlighted -> Color(0xFF3A2D0C)
        isHovered && isStudioLight -> Color(0xFFFFFBEB)
        isHovered -> Color(0xFF28200D)
        item.isActive && isStudioLight -> Color(0xFFFFF8E1)
        item.isActive -> Color(0xFF231D0F)
        isStudioLight -> Color.White
        else -> Color(0xFF141416)
    }
    val containerColor by animateColorAsState(
        targetValue = targetContainerColor,
        animationSpec = tween(durationMillis = 180),
        label = "quickActionContainerColor"
    )
    val borderColor by animateColorAsState(
        targetValue = when {
            isHighlighted || isHovered -> GoldLight
            item.isActive -> GoldPrimary
            isStudioLight -> Color(0xFFD1D5DB)
            else -> StudioOutline
        },
        animationSpec = tween(durationMillis = 180),
        label = "quickActionBorderColor"
    )
    val pillScale by animateFloatAsState(
        targetValue = when {
            isPressed -> 0.97f
            isHighlighted || isHovered -> 1.055f
            else -> 1f
        },
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMedium
        ),
        label = "quickActionHighlightScale"
    )
    val iconHoverScale by animateFloatAsState(
        targetValue = if (isHovered || isHighlighted) 1.12f else 1f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMedium
        ),
        label = "quickActionIconHoverScale"
    )
    val titleColor = when {
        item.isActive && isStudioLight -> Color(0xFF78350F)
        item.isActive -> GoldLight
        isStudioLight -> Color(0xFF111827)
        else -> Color(0xFFF5F5F7)
    }
    val subtitleColor = if (isStudioLight) Color(0xFF4B5563) else Color(0xFFA3A3A3)

    Surface(
        onClick = onClick,
        interactionSource = interactionSource,
        shape = RoundedCornerShape(18.dp),
        color = containerColor,
        border = BorderStroke(if (isHighlighted || isHovered || item.isActive) 2.dp else 1.dp, borderColor),
        shadowElevation = if (isHighlighted || isHovered) 14.dp else 8.dp,
        modifier = Modifier
            .minimumInteractiveComponentSize()
            .hoverable(interactionSource = interactionSource)
            .graphicsLayer {
                val p = slideProgress.value.coerceIn(0f, 1.2f)
                translationX = (1f - p) * -42f
                translationY = (1f - p) * 18f
                alpha = slideProgress.value.coerceIn(0f, 1f)
                val combinedScale = (0.86f + 0.14f * p) * pillScale
                scaleX = combinedScale
                scaleY = combinedScale
            }
            .testTag(item.testTag)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .scale(iconHoverScale)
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
