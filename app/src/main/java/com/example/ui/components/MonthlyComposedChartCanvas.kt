package com.example.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.theme.GoldLight
import com.example.ui.theme.GoldPrimary
import com.example.ui.theme.StudioOutline
import com.example.ui.theme.StudioTheme
import com.example.ui.theme.SuccessGreen
import com.example.ui.theme.TextSecondary
import kotlin.math.roundToInt

/**
 * Dual-axis Recharts ComposedChart-style Canvas combining:
 * - Left Y-Axis: Monthly Revenue (INR) as a smooth Gold Area + Line series
 * - Right Y-Axis: Monthly Booking Volume as stacked Emerald (Confirmed) + Sky (Pending) Bars
 */
@Composable
internal fun MonthlyComposedRevenueVolumeChart(
    points: List<MonthlyAnalyticsPoint>,
    selectedPoint: MonthlyAnalyticsPoint?,
    onSelectPoint: (MonthlyAnalyticsPoint) -> Unit,
    isHindi: Boolean,
    modifier: Modifier = Modifier
) {
    if (points.isEmpty()) return
    val isLight = StudioTheme.isLight
    val maxRevenue = (points.maxOfOrNull { it.revenueInr } ?: 0.0).coerceAtLeast(1000.0)
    val maxVolume = (points.maxOfOrNull { it.bookingVolume } ?: 0).coerceAtLeast(4)

    val gridColor = if (isLight) Color(0xFFE2DAC8) else Color(0xFF2B2416)
    val goldStroke = GoldPrimary
    val goldGlow = GoldLight
    val confirmedBarColor = SuccessGreen.copy(alpha = 0.72f)
    val pendingBarColor = Color(0xFF38BDF8).copy(alpha = 0.68f)
    val emptyBarColor = StudioOutline.copy(alpha = 0.35f)

    Box(modifier = modifier) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(bottom = 22.dp),
            verticalAlignment = Alignment.Bottom
        ) {
            // Left Y-Axis: Revenue (INR)
            Column(
                modifier = Modifier
                    .height(160.dp)
                    .padding(end = 5.dp, top = 6.dp, bottom = 6.dp),
                verticalArrangement = Arrangement.SpaceBetween,
                horizontalAlignment = Alignment.End
            ) {
                Text(
                    text = AdminMonthlyAnalyticsEngine.formatCompactInr(maxRevenue),
                    color = GoldLight,
                    fontSize = 8.sp,
                    lineHeight = 10.sp,
                    fontFamily = FontFamily.Monospace
                )
                Text(
                    text = AdminMonthlyAnalyticsEngine.formatCompactInr(maxRevenue / 2.0),
                    color = GoldLight.copy(alpha = 0.8f),
                    fontSize = 8.sp,
                    lineHeight = 10.sp,
                    fontFamily = FontFamily.Monospace
                )
                Text(
                    text = "₹0",
                    color = TextSecondary,
                    fontSize = 8.sp,
                    lineHeight = 10.sp,
                    fontFamily = FontFamily.Monospace
                )
            }

            // Dual-axis Plot Canvas
            Canvas(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxSize()
                    .pointerInput(points) {
                        detectTapGestures { offset ->
                            val slotW = size.width.toFloat() / points.size.coerceAtLeast(1)
                            val idx = (offset.x / slotW).toInt().coerceIn(0, points.lastIndex)
                            onSelectPoint(points[idx])
                        }
                    }
                    .pointerInput(points) {
                        detectDragGestures { change, _ ->
                            val slotW = size.width.toFloat() / points.size.coerceAtLeast(1)
                            val idx = (change.position.x / slotW).toInt().coerceIn(0, points.lastIndex)
                            onSelectPoint(points[idx])
                        }
                    }
                    .semantics {
                        contentDescription = if (isHindi) {
                            "संयुक्त मासिक राजस्व और बुकिंग मात्रा चार्ट, ${points.size} महीने"
                        } else {
                            "Combined monthly revenue and booking volume dual-axis chart across ${points.size} months"
                        }
                    }
            ) {
                val padTop = 12f
                val padBottom = 8f
                val plotH = (size.height - padTop - padBottom).coerceAtLeast(10f)
                val baseBottom = padTop + plotH

                for (g in 0..2) {
                    val y = padTop + plotH * (g / 2f)
                    drawLine(
                        color = gridColor,
                        start = Offset(0f, y),
                        end = Offset(size.width, y),
                        strokeWidth = 1.2f,
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 6f), 0f)
                    )
                }

                val slotW = size.width / points.size.coerceAtLeast(1)
                val barW = (slotW * 0.44f).coerceIn(8f, 30f)

                // Layer 1: Booking Volume Bars (Right Y-Axis)
                points.forEachIndexed { idx, pt ->
                    val centerX = idx * slotW + slotW / 2f
                    val barLeft = centerX - barW / 2f
                    val isSelected = selectedPoint?.monthKey == pt.monthKey

                    if (isSelected) {
                        drawRoundRect(
                            color = goldStroke.copy(alpha = 0.14f),
                            topLeft = Offset(barLeft - 5f, padTop),
                            size = Size(barW + 10f, plotH),
                            cornerRadius = CornerRadius(8f, 8f)
                        )
                    }

                    val volRatio = (pt.bookingVolume.toFloat() / maxVolume.toFloat()).coerceIn(0f, 1f)
                    val totalBarH = if (pt.bookingVolume > 0) (volRatio * plotH).coerceAtLeast(8f) else 3f
                    val confirmedRatio = if (pt.bookingVolume > 0) {
                        pt.confirmedBookings.toFloat() / pt.bookingVolume.toFloat()
                    } else 0f
                    val confirmedH = totalBarH * confirmedRatio
                    val pendingH = (totalBarH - confirmedH).coerceAtLeast(0f)

                    if (pt.bookingVolume == 0) {
                        drawRoundRect(
                            color = emptyBarColor,
                            topLeft = Offset(barLeft, baseBottom - 3f),
                            size = Size(barW, 3f),
                            cornerRadius = CornerRadius(3f, 3f)
                        )
                    } else {
                        if (confirmedH > 0f) {
                            drawRoundRect(
                                color = confirmedBarColor,
                                topLeft = Offset(barLeft, baseBottom - confirmedH),
                                size = Size(barW, confirmedH),
                                cornerRadius = CornerRadius(5f, 5f)
                            )
                        }
                        if (pendingH > 0f) {
                            drawRoundRect(
                                color = pendingBarColor,
                                topLeft = Offset(barLeft, baseBottom - confirmedH - pendingH),
                                size = Size(barW, pendingH),
                                cornerRadius = CornerRadius(5f, 5f)
                            )
                        }
                    }
                }

                // Layer 2: Revenue Area + Line Overlay (Left Y-Axis)
                val revenueCoords = points.mapIndexed { idx, pt ->
                    val x = idx * slotW + slotW / 2f
                    val ratio = (pt.revenueInr / maxRevenue).toFloat().coerceIn(0f, 1f)
                    val y = padTop + plotH * (1f - ratio)
                    Offset(x, y)
                }

                if (revenueCoords.size >= 2) {
                    val linePath = Path().apply {
                        moveTo(revenueCoords.first().x, revenueCoords.first().y)
                        for (i in 1 until revenueCoords.size) {
                            val prev = revenueCoords[i - 1]
                            val curr = revenueCoords[i]
                            val midX = (prev.x + curr.x) / 2f
                            cubicTo(midX, prev.y, midX, curr.y, curr.x, curr.y)
                        }
                    }
                    val fillPath = Path().apply {
                        addPath(linePath)
                        lineTo(revenueCoords.last().x, baseBottom)
                        lineTo(revenueCoords.first().x, baseBottom)
                        close()
                    }
                    drawPath(
                        path = fillPath,
                        brush = Brush.verticalGradient(
                            colors = listOf(goldStroke.copy(alpha = 0.24f), goldStroke.copy(alpha = 0.01f)),
                            startY = padTop,
                            endY = baseBottom
                        )
                    )
                    drawPath(
                        path = linePath,
                        color = goldStroke,
                        style = Stroke(width = 3.2f, cap = StrokeCap.Round)
                    )
                }

                revenueCoords.forEachIndexed { idx, offset ->
                    val isSelected = selectedPoint?.monthKey == points[idx].monthKey
                    if (isSelected) {
                        drawLine(
                            color = goldGlow.copy(alpha = 0.6f),
                            start = Offset(offset.x, padTop),
                            end = Offset(offset.x, baseBottom),
                            strokeWidth = 1.6f,
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(5f, 4f), 0f)
                        )
                        drawCircle(
                            color = goldStroke.copy(alpha = 0.28f),
                            radius = 11f,
                            center = offset
                        )
                    }
                    drawCircle(
                        color = if (isSelected) goldGlow else goldStroke,
                        radius = if (isSelected) 5.8f else 4f,
                        center = offset
                    )
                }
            }

            // Right Y-Axis: Booking Volume Count
            Column(
                modifier = Modifier
                    .height(160.dp)
                    .padding(start = 5.dp, top = 6.dp, bottom = 6.dp),
                verticalArrangement = Arrangement.SpaceBetween,
                horizontalAlignment = Alignment.Start
            ) {
                Text(
                    text = maxVolume.toString(),
                    color = SuccessGreen,
                    fontSize = 8.sp,
                    lineHeight = 10.sp,
                    fontFamily = FontFamily.Monospace
                )
                Text(
                    text = (maxVolume / 2).toString(),
                    color = SuccessGreen.copy(alpha = 0.8f),
                    fontSize = 8.sp,
                    lineHeight = 10.sp,
                    fontFamily = FontFamily.Monospace
                )
                Text(
                    text = "0",
                    color = TextSecondary,
                    fontSize = 8.sp,
                    lineHeight = 10.sp,
                    fontFamily = FontFamily.Monospace
                )
            }
        }

        // X-Axis Month Labels
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.BottomCenter)
                .padding(start = 38.dp, end = 22.dp, bottom = 2.dp),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            val step = if (points.size > 6) 2 else 1
            points.forEachIndexed { index, pt ->
                if (index % step == 0 || index == points.lastIndex) {
                    Text(
                        text = pt.monthLabel,
                        color = if (selectedPoint?.monthKey == pt.monthKey) GoldPrimary else TextSecondary,
                        fontSize = 8.5.sp,
                        lineHeight = 11.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = if (selectedPoint?.monthKey == pt.monthKey) FontWeight.Bold else FontWeight.Normal
                    )
                }
            }
        }
    }
}
