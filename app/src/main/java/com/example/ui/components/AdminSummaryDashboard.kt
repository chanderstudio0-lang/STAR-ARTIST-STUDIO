package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.HourglassTop
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.TrendingUp
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.AppLanguage
import com.example.data.model.BlogPost
import com.example.data.model.GalleryItem
import com.example.data.model.ModelRegistration
import com.example.data.model.ShootBooking
import com.example.ui.theme.GoldContainer
import com.example.ui.theme.GoldLight
import com.example.ui.theme.GoldPrimary
import com.example.ui.theme.StudioCardSurface
import com.example.ui.theme.StudioElevatedSurface
import com.example.ui.theme.StudioOutline
import com.example.ui.theme.SuccessGreen
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.example.util.StudioStrings

/**
 * Encapsulated operational metric calculations for STAR ARTIST STUDIO administrative console.
 */
data class AdminDashboardMetrics(
    val pendingApprovalsTotal: Int,
    val pendingModelsCount: Int,
    val pendingBookingsCount: Int,
    val pendingGalleryCount: Int,
    val upcomingBookingsTotal: Int,
    val confirmedBookingsCount: Int,
    val activeUsersTotal: Int,
    val totalModelsCount: Int,
    val totalBookingsCount: Int,
    val approvedGalleryCount: Int,
    val totalGalleryCount: Int,
    val blogPostsCount: Int = 0,
    val completedBookingsCount: Int = 0,
    val cancelledBookingsCount: Int = 0
) {
    companion object {
        fun compute(
            models: List<ModelRegistration>,
            bookings: List<ShootBooking>,
            galleryItems: List<GalleryItem>,
            blogPosts: List<BlogPost> = emptyList()
        ): AdminDashboardMetrics {
            val pendingModels = models.count { it.status.isBlank() || it.status.equals("pending", ignoreCase = true) }
            val pendingBookings = bookings.count { it.status.isBlank() || it.status.equals("pending", ignoreCase = true) }
            val pendingGallery = galleryItems.count { it.status.isBlank() || it.status.equals("pending", ignoreCase = true) }
            val pendingTotal = pendingModels + pendingBookings + pendingGallery

            val confirmedBookings = bookings.count {
                val normalized = it.status.trim().lowercase()
                normalized == "confirmed" || normalized == "approved"
            }
            val completedBookings = bookings.count { it.status.trim().equals("completed", ignoreCase = true) }
            val cancelledBookings = bookings.count {
                val normalized = it.status.trim().lowercase()
                normalized == "cancelled" || normalized == "canceled" || normalized == "rejected"
            }
            val upcomingTotal = confirmedBookings + pendingBookings

            val uniqueUserIds = (models.map { it.userId } + bookings.map { it.userId } + galleryItems.map { it.userId })
                .filter { it.isNotBlank() && !it.equals("anonymous", ignoreCase = true) && !it.contains("demo", ignoreCase = true) }
                .toSet()

            val uniquePhones = (models.mapNotNull { it.phoneNumber.takeIf { p -> p.isNotBlank() } } +
                    bookings.mapNotNull { it.contactNumber.takeIf { p -> p.isNotBlank() } }).toSet()

            val activeUsers = maxOf(uniqueUserIds.size, uniquePhones.size)

            val approvedGallery = galleryItems.count { it.status.equals("approved", ignoreCase = true) }

            return AdminDashboardMetrics(
                pendingApprovalsTotal = pendingTotal,
                pendingModelsCount = pendingModels,
                pendingBookingsCount = pendingBookings,
                pendingGalleryCount = pendingGallery,
                upcomingBookingsTotal = upcomingTotal,
                confirmedBookingsCount = confirmedBookings,
                activeUsersTotal = activeUsers,
                totalModelsCount = models.size,
                totalBookingsCount = bookings.size,
                approvedGalleryCount = approvedGallery,
                totalGalleryCount = galleryItems.size,
                blogPostsCount = blogPosts.size,
                completedBookingsCount = completedBookings,
                cancelledBookingsCount = cancelledBookings
            )
        }
    }
}

/**
 * Summary dashboard component for studio administrators.
 * Displays real-time operational indicators:
 * - Pending Approvals (Model registrations + Shoot bookings + Gallery submissions)
 * - Upcoming Bookings (Confirmed + Pending scheduled shoots)
 * - Total Active Users (Deduplicated talent & client roster)
 * - Approved Showcase (Live portfolio media works)
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AdminSummaryDashboard(
    metrics: AdminDashboardMetrics,
    language: AppLanguage,
    modifier: Modifier = Modifier,
    onSelectTab: (Int) -> Unit = {},
    isExpanded: Boolean = true,
    onToggleExpanded: (() -> Unit)? = null,
    selectedBookingStatusFilter: String? = null,
    onSelectBookingStatus: ((String) -> Unit)? = null
) {
    val s = StudioStrings(language)
    val isHindi = language == AppLanguage.HINDI

    Card(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 6.dp)
            .testTag("admin_summary_dashboard")
            .border(
                BorderStroke(
                    1.dp,
                    Brush.horizontalGradient(
                        listOf(
                            GoldPrimary.copy(alpha = 0.5f),
                            StudioOutline.copy(alpha = 0.4f),
                            GoldPrimary.copy(alpha = 0.3f)
                        )
                    )
                ),
                RoundedCornerShape(16.dp)
            ),
        colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = if (isExpanded) 12.dp else 6.dp)
        ) {
            // Header Row: Section Title, Quick Collapse Toggle & Live Status
            val collapseToggle: @Composable (() -> Unit)? = onToggleExpanded?.let { toggle ->
                {
                    IconButton(
                        onClick = toggle,
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .testTag("admin_summary_collapse_toggle")
                    ) {
                        Icon(
                            imageVector = if (isExpanded) Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown,
                            contentDescription = if (isExpanded) {
                                if (isHindi) "सारांश कार्ड समेटें" else "Collapse summary card"
                            } else {
                                if (isHindi) "सारांश कार्ड खोलें" else "Expand summary card"
                            },
                            tint = GoldLight,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                }
            }

            if (!isExpanded) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .let { mod ->
                            if (onToggleExpanded != null) mod.clickable(onClick = onToggleExpanded) else mod
                        },
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        modifier = Modifier.weight(1f),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(26.dp)
                                .clip(CircleShape)
                                .background(GoldContainer)
                                .border(1.dp, GoldPrimary.copy(alpha = 0.4f), CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.TrendingUp,
                                contentDescription = "Studio Metrics",
                                tint = GoldPrimary,
                                modifier = Modifier.size(14.dp)
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = s.adminMetricsTitle,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = GoldLight,
                                fontSize = 12.5.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = if (isHindi) {
                                    "${metrics.pendingApprovalsTotal} लंबित • ${metrics.totalModelsCount} मॉडल • ${metrics.totalBookingsCount} बुकिंग"
                                } else {
                                    "${metrics.pendingApprovalsTotal} Pending • ${metrics.totalModelsCount} Models • ${metrics.totalBookingsCount} Bookings"
                                },
                                color = TextSecondary,
                                fontSize = 10.5.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                    collapseToggle?.invoke()
                }
                return@Column
            }

            BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
                val isCompactHeader = maxWidth < 420.dp || LocalDensity.current.fontScale > 1.15f
                val titleBlock: @Composable (Modifier) -> Unit = { titleModifier ->
                    Row(
                        modifier = titleModifier,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(28.dp)
                                .clip(CircleShape)
                                .background(GoldContainer)
                                .border(1.dp, GoldPrimary.copy(alpha = 0.4f), CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.TrendingUp,
                                contentDescription = "Studio Metrics",
                                tint = GoldPrimary,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Column {
                            Text(
                                text = s.adminMetricsTitle,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = GoldLight,
                                fontSize = 13.5.sp,
                                maxLines = 2,
                                lineHeight = 16.sp,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }

                val statusChipsRow: @Composable () -> Unit = {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        // Analytics Quick Action Button (48dp M3 touch target; jumps to Visual Analytics tab)
                        Surface(
                            onClick = { onSelectTab(4) },
                            shape = RoundedCornerShape(8.dp),
                            color = GoldPrimary.copy(alpha = 0.16f),
                            border = BorderStroke(1.dp, GoldPrimary.copy(alpha = 0.65f)),
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .defaultMinSize(minHeight = 36.dp)
                                .testTag("admin_summary_analytics_chip")
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.TrendingUp,
                                    contentDescription = "View Visual Analytics",
                                    tint = GoldPrimary,
                                    modifier = Modifier.size(14.dp)
                                )
                                Text(
                                    text = if (language == AppLanguage.HINDI) "एनालिटिक्स" else "ANALYTICS",
                                    color = GoldLight,
                                    fontSize = 11.sp,
                                    lineHeight = 13.sp,
                                    fontWeight = FontWeight.Bold,
                                    letterSpacing = 0.4.sp,
                                    maxLines = 1,
                                    softWrap = false
                                )
                            }
                        }

                        // Live Sync Badge with glowing emerald dot
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = Color(0xFF0F2618),
                            border = BorderStroke(1.dp, SuccessGreen.copy(alpha = 0.5f)),
                            modifier = Modifier.defaultMinSize(minHeight = 36.dp)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(6.dp)
                                        .clip(CircleShape)
                                        .background(SuccessGreen)
                                )
                                Text(
                                    text = s.adminLiveSyncLabel,
                                    color = SuccessGreen,
                                    fontSize = 10.5.sp,
                                    lineHeight = 13.sp,
                                    fontWeight = FontWeight.Bold,
                                    letterSpacing = 0.4.sp,
                                    maxLines = 1,
                                    softWrap = false
                                )
                            }
                        }
                    }
                }

                if (isCompactHeader) {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            titleBlock(Modifier.weight(1f).padding(end = 4.dp))
                            collapseToggle?.invoke()
                        }
                        statusChipsRow()
                    }
                } else {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        titleBlock(Modifier.weight(1f).padding(end = 8.dp))
                        statusChipsRow()
                        collapseToggle?.invoke()
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Responsive 2x2 or 4x1 metrics grid depending on screen width
            val isHindi = language == AppLanguage.HINDI
            val pendingSubtitle = if (isHindi) {
                "${metrics.pendingModelsCount} मॉडल • ${metrics.pendingBookingsCount} बुकिंग • ${metrics.pendingGalleryCount} गैलरी"
            } else {
                "${metrics.pendingModelsCount} M • ${metrics.pendingBookingsCount} B • ${metrics.pendingGalleryCount} G"
            }
            val upcomingSubtitle = if (isHindi) {
                "${metrics.confirmedBookingsCount} पुष्ट • ${metrics.pendingBookingsCount} लंबित"
            } else {
                "${metrics.confirmedBookingsCount} Confirmed • ${metrics.pendingBookingsCount} Pending"
            }
            val activeUsersSubtitle = if (isHindi) {
                "${metrics.totalModelsCount} मॉडल • ${metrics.totalBookingsCount} बुकिंग"
            } else {
                "${metrics.totalModelsCount} Models • ${metrics.totalBookingsCount} Bookings"
            }
            val gallerySubtitle = if (isHindi) {
                "${metrics.approvedGalleryCount} लाइव • ${metrics.totalGalleryCount} कुल"
            } else {
                "${metrics.approvedGalleryCount} Live • ${metrics.totalGalleryCount} Total"
            }

            BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
                val fontScale = LocalDensity.current.fontScale
                val isWide = maxWidth >= 540.dp && fontScale <= 1.25f
                val isUltraCompact = maxWidth < 290.dp || fontScale > 1.35f

                val pendingCard: @Composable (Modifier) -> Unit = { cardMod ->
                    AdminMetricCard(
                        modifier = cardMod,
                        title = s.metricPendingApprovals,
                        count = metrics.pendingApprovalsTotal,
                        subtitle = pendingSubtitle,
                        accentColor = Color(0xFFFBBF24), // Amber Gold
                        icon = Icons.Default.HourglassTop,
                        testTag = "metric_card_pending_approvals",
                        onClick = {
                            when {
                                metrics.pendingModelsCount > 0 -> onSelectTab(0)
                                metrics.pendingBookingsCount > 0 -> onSelectTab(1)
                                metrics.pendingGalleryCount > 0 -> onSelectTab(2)
                                else -> onSelectTab(0)
                            }
                        }
                    )
                }

                val upcomingCard: @Composable (Modifier) -> Unit = { cardMod ->
                    AdminMetricCard(
                        modifier = cardMod,
                        title = s.metricUpcomingBookings,
                        count = metrics.upcomingBookingsTotal,
                        subtitle = upcomingSubtitle,
                        accentColor = Color(0xFF10B981), // Emerald Green
                        icon = Icons.Default.CalendarMonth,
                        testTag = "metric_card_upcoming_bookings",
                        onClick = { onSelectTab(1) }
                    )
                }

                val activeUsersCard: @Composable (Modifier) -> Unit = { cardMod ->
                    AdminMetricCard(
                        modifier = cardMod,
                        title = s.metricActiveUsers,
                        count = metrics.activeUsersTotal,
                        subtitle = activeUsersSubtitle,
                        accentColor = Color(0xFF38BDF8), // Royal Sky Blue
                        icon = Icons.Default.Group,
                        testTag = "metric_card_active_users",
                        onClick = { onSelectTab(0) }
                    )
                }

                val galleryCard: @Composable (Modifier) -> Unit = { cardMod ->
                    AdminMetricCard(
                        modifier = cardMod,
                        title = s.metricGalleryShowcase,
                        count = metrics.approvedGalleryCount,
                        subtitle = gallerySubtitle,
                        accentColor = GoldPrimary,
                        icon = Icons.Default.PhotoLibrary,
                        testTag = "metric_card_gallery_showcase",
                        onClick = { onSelectTab(2) }
                    )
                }

                when {
                    isWide -> {
                        // Expanded screen / Tablet: 4 equal-height cards in single row
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(IntrinsicSize.Max),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            pendingCard(Modifier.weight(1f).fillMaxHeight())
                            upcomingCard(Modifier.weight(1f).fillMaxHeight())
                            activeUsersCard(Modifier.weight(1f).fillMaxHeight())
                            galleryCard(Modifier.weight(1f).fillMaxHeight())
                        }
                    }

                    isUltraCompact -> {
                        // Ultra-narrow phone or high accessibility font scale: 1-column stack
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            pendingCard(Modifier.fillMaxWidth())
                            upcomingCard(Modifier.fillMaxWidth())
                            activeUsersCard(Modifier.fillMaxWidth())
                            galleryCard(Modifier.fillMaxWidth())
                        }
                    }

                    else -> {
                        // Compact / Mobile Handheld: equal-height 2x2 grid
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(IntrinsicSize.Max),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                pendingCard(Modifier.weight(1f).fillMaxHeight())
                                upcomingCard(Modifier.weight(1f).fillMaxHeight())
                            }

                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(IntrinsicSize.Max),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                activeUsersCard(Modifier.weight(1f).fillMaxHeight())
                                galleryCard(Modifier.weight(1f).fillMaxHeight())
                            }
                        }
                    }
                }
            }

            // Color-coded Booking Status Indicator Chips across all Firestore booking requests
            Spacer(modifier = Modifier.height(10.dp))
            FlowRow(
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("admin_overview_booking_status_chips"),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                BookingStatusChip(
                    statusStr = "Pending",
                    language = language,
                    count = metrics.pendingBookingsCount,
                    onClick = {
                        onSelectBookingStatus?.invoke("PENDING")
                        onSelectTab(1)
                    },
                    modifier = Modifier
                        .then(
                            if (selectedBookingStatusFilter.equals("PENDING", ignoreCase = true)) {
                                Modifier.border(1.5.dp, GoldPrimary, CircleShape)
                            } else {
                                Modifier
                            }
                        )
                        .testTag("overview_chip_booking_pending")
                )
                BookingStatusChip(
                    statusStr = "Confirmed",
                    language = language,
                    count = metrics.confirmedBookingsCount,
                    onClick = {
                        onSelectBookingStatus?.invoke("CONFIRMED")
                        onSelectTab(1)
                    },
                    modifier = Modifier
                        .then(
                            if (selectedBookingStatusFilter.equals("CONFIRMED", ignoreCase = true)) {
                                Modifier.border(1.5.dp, GoldPrimary, CircleShape)
                            } else {
                                Modifier
                            }
                        )
                        .testTag("overview_chip_booking_confirmed")
                )
                BookingStatusChip(
                    statusStr = "Completed",
                    language = language,
                    count = metrics.completedBookingsCount,
                    onClick = {
                        onSelectBookingStatus?.invoke("COMPLETED")
                        onSelectTab(1)
                    },
                    modifier = Modifier
                        .then(
                            if (selectedBookingStatusFilter.equals("COMPLETED", ignoreCase = true)) {
                                Modifier.border(1.5.dp, GoldPrimary, CircleShape)
                            } else {
                                Modifier
                            }
                        )
                        .testTag("overview_chip_booking_completed")
                )
                BookingStatusChip(
                    statusStr = "Cancelled",
                    language = language,
                    count = metrics.cancelledBookingsCount,
                    onClick = {
                        onSelectBookingStatus?.invoke("CANCELLED")
                        onSelectTab(1)
                    },
                    modifier = Modifier
                        .then(
                            if (selectedBookingStatusFilter.equals("CANCELLED", ignoreCase = true)) {
                                Modifier.border(1.5.dp, GoldPrimary, CircleShape)
                            } else {
                                Modifier
                            }
                        )
                        .testTag("overview_chip_booking_cancelled")
                )
            }
        }
    }
}

/**
 * Individual metric tile featuring responsive typography, color accenting,
 * icon badge, and minimum 48dp touch target accessibility.
 */
@Composable
private fun AdminMetricCard(
    title: String,
    count: Int,
    subtitle: String,
    accentColor: Color,
    icon: ImageVector,
    testTag: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit = {}
) {
    Box(
        modifier = modifier
            .defaultMinSize(minHeight = 92.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(StudioElevatedSurface)
            .border(
                BorderStroke(1.dp, accentColor.copy(alpha = 0.35f)),
                RoundedCornerShape(12.dp)
            )
            .clickable(onClick = onClick)
            .testTag(testTag)
            .padding(horizontal = 11.dp, vertical = 10.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                // Number
                Text(
                    text = count.toString(),
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = accentColor,
                    fontSize = 22.sp,
                    lineHeight = 25.sp,
                    maxLines = 1,
                    softWrap = false
                )

                // Icon in translucent badge
                Box(
                    modifier = Modifier
                        .size(28.dp)
                        .clip(CircleShape)
                        .background(accentColor.copy(alpha = 0.15f))
                        .border(0.5.dp, accentColor.copy(alpha = 0.3f), CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = title,
                        tint = accentColor,
                        modifier = Modifier.size(15.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                // Title
                Text(
                    text = title,
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = TextPrimary,
                    fontSize = 12.sp,
                    lineHeight = 15.sp,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )

                // Subtitle / Breakdown
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary,
                    fontSize = 10.5.sp,
                    lineHeight = 13.5.sp,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}
