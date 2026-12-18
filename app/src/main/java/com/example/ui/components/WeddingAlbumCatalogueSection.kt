package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Book
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ElevatedCard
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.AppLanguage
import com.example.data.model.WeddingAlbumBox
import com.example.data.model.WeddingAlbumCover
import com.example.data.model.WeddingAlbumPaper
import com.example.data.model.WeddingAlbumPricingMatrix
import com.example.data.model.WeddingAlbumSize
import com.example.data.model.formatInrAmount
import com.example.ui.theme.GoldDark
import com.example.ui.theme.GoldLight
import com.example.ui.theme.GoldPrimary
import com.example.ui.theme.StudioBlack
import com.example.ui.theme.StudioCardSurface
import com.example.ui.theme.StudioOutline
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

/**
 * STAR ARTIST STUDIO – Wedding Album Catalogue
 *
 * Crisp responsive Black & Gold luxury poster + complete 4-Size Price List
 * (Paper Per Sheet, Album Cover, Album Box separated clearly) with per-size
 * "Order Now" buttons linking directly into the existing WeddingAlbumDesignerScreen
 * with the chosen size pre-selected.
 */
@Composable
fun WeddingAlbumCatalogueSection(
    language: AppLanguage,
    pricing: WeddingAlbumPricingMatrix,
    onOrderAlbumSize: (WeddingAlbumSize) -> Unit,
    modifier: Modifier = Modifier
) {
    val isHi = language == AppLanguage.HINDI
    var selectedFilter by remember { mutableStateOf<WeddingAlbumSize?>(null) }
    val visibleSizes = remember(selectedFilter) {
        if (selectedFilter == null) WeddingAlbumSize.entries else listOf(selectedFilter!!)
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .testTag("wedding_album_catalogue_section"),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // 1. CRISP BLACK & GOLD LUXURY CATALOGUE POSTER
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(
                    Brush.linearGradient(
                        listOf(
                            Color(0xFFF3D778),
                            GoldPrimary,
                            GoldDark,
                            Color(0xFFE8C766)
                        )
                    )
                )
                .padding(1.5.dp)
                .testTag("wedding_album_catalogue_poster")
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(19.dp))
                    .background(
                        Brush.verticalGradient(
                            listOf(
                                Color(0xFF15120B),
                                Color(0xFF0A0906),
                                Color(0xFF171208)
                            )
                        )
                    )
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(
                        color = GoldPrimary,
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Text(
                            text = "✦ STAR ARTIST STUDIO ✦",
                            color = StudioBlack,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 1.1.sp,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                        )
                    }
                    Surface(
                        color = GoldPrimary.copy(alpha = 0.14f),
                        shape = RoundedCornerShape(999.dp),
                        border = BorderStroke(1.dp, GoldPrimary.copy(alpha = 0.5f))
                    ) {
                        Text(
                            text = if (isHi) "आधिकारिक रेट कार्ड" else "OFFICIAL RATE CARD",
                            color = GoldLight,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                        )
                    }
                }

                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = if (isHi) "वेडिंग एल्बम कैटलॉग • लक्ज़री कलेक्शन" else "WEDDING ALBUM CATALOGUE • LUXURY COLLECTION",
                        color = GoldPrimary,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 0.9.sp
                    )
                    Text(
                        text = if (isHi) {
                            "STAR ARTIST STUDIO – प्रीमियम वेडिंग एल्बम कलेक्शन"
                        } else {
                            "STAR ARTIST STUDIO – Premium Wedding Album Collection"
                        },
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFFFFF6D6)
                    )
                    Text(
                        text = if (isHi) {
                            "4 रॉयल साइज़ • 8 प्रीमियम पेपर • 6 लक्ज़री कवर • 3 बॉक्स विकल्प"
                        } else {
                            "4 Royal Sizes • 8 Archival Papers • 6 Luxury Covers • 3 Protective Boxes"
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFFD7CCB2)
                    )
                }

                Surface(
                    color = GoldPrimary.copy(alpha = 0.12f),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, GoldPrimary.copy(alpha = 0.42f))
                ) {
                    Text(
                        text = if (isHi) {
                            "फ़ॉर्मूला: (प्रति शीट कीमत × शीट्स) + कवर कीमत + बॉक्स कीमत\nनोट: डिज़ाइनिंग, GST व डिलीवरी चार्ज अलग से लागू हैं।"
                        } else {
                            "Formula: (Per Sheet Price × Sheets) + Cover Price + Box Price\nNote: Designing, GST & Delivery Charges are separate."
                        },
                        color = Color(0xFFF7E6AD),
                        fontSize = 11.5.sp,
                        lineHeight = 16.sp,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp)
                    )
                }

                Button(
                    onClick = { onOrderAlbumSize(WeddingAlbumSize.SIZE_12X18) },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = GoldPrimary,
                        contentColor = StudioBlack
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = 48.dp)
                        .testTag("catalogue_poster_order_now_btn")
                ) {
                    Icon(
                        imageVector = Icons.Default.AutoAwesome,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (isHi) "अभी ऑर्डर / कैलकुलेटर खोलें" else "Order Now / Open Price Calculator",
                        fontWeight = FontWeight.ExtraBold
                    )
                }
            }
        }

        // 2. SIZE FILTER CHIPS (ALL 4 SIZES OR SINGLE SIZE)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            FilterChip(
                selected = selectedFilter == null,
                onClick = { selectedFilter = null },
                label = {
                    Text(
                        text = if (isHi) "सभी 4 साइज़" else "All 4 Sizes",
                        fontWeight = FontWeight.Bold
                    )
                },
                colors = FilterChipDefaults.filterChipColors(
                    selectedContainerColor = GoldPrimary,
                    selectedLabelColor = StudioBlack
                ),
                modifier = Modifier
                    .defaultMinSize(minHeight = 48.dp)
                    .testTag("catalogue_filter_all")
            )
            WeddingAlbumSize.entries.forEach { sz ->
                FilterChip(
                    selected = selectedFilter == sz,
                    onClick = { selectedFilter = sz },
                    label = {
                        Text(
                            text = if (isHi) sz.labelHi else sz.labelEn,
                            fontWeight = FontWeight.Bold
                        )
                    },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = GoldPrimary,
                        selectedLabelColor = StudioBlack
                    ),
                    modifier = Modifier
                        .defaultMinSize(minHeight = 48.dp)
                        .testTag("catalogue_filter_${sz.id}")
                )
            }
        }

        // 3. COMPLETE 4-SIZE PRICE LIST CARDS
        visibleSizes.forEach { sz ->
            val table = pricing.tableFor(sz)
            val minSheetPrice = WeddingAlbumPaper.entries.minOf { pricing.paperPrice(sz, it) }

            ElevatedCard(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(
                        BorderStroke(1.dp, GoldPrimary.copy(alpha = 0.45f)),
                        RoundedCornerShape(18.dp)
                    )
                    .testTag("catalogue_size_card_${sz.id}"),
                colors = CardDefaults.elevatedCardColors(containerColor = StudioCardSurface),
                shape = RoundedCornerShape(18.dp)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = if (isHi) "एल्बम साइज़" else "ALBUM SIZE",
                                color = GoldPrimary,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.ExtraBold,
                                letterSpacing = 1.sp
                            )
                            Text(
                                text = if (isHi) sz.labelHi else sz.labelEn,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.ExtraBold,
                                color = GoldLight
                            )
                        }
                        Surface(
                            color = GoldPrimary.copy(alpha = 0.14f),
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, GoldPrimary.copy(alpha = 0.35f))
                        ) {
                            Text(
                                text = "${formatInrAmount(minSheetPrice)}/${if (isHi) "शीट से" else "sh+"}",
                                color = GoldLight,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                            )
                        }
                    }

                    HorizontalDivider(color = StudioOutline.copy(alpha = 0.55f))

                    // Paper Price Per Sheet (8 options)
                    CatalogueRateGroup(
                        title = if (isHi) "📄 पेपर कीमत प्रति शीट (8 विकल्प)" else "📄 Paper Price Per Sheet (8 Qualities)",
                        rows = WeddingAlbumPaper.entries.map { p ->
                            (if (isHi) p.labelHi else p.labelEn) to "${formatInrAmount(table.papers.getValue(p.id))}/${if (isHi) "शीट" else "sh"}"
                        }
                    )

                    // Album Cover (6 options)
                    CatalogueRateGroup(
                        title = if (isHi) "📕 एल्बम कवर (6 विकल्प)" else "📕 Album Cover (6 Options)",
                        rows = WeddingAlbumCover.entries.map { c ->
                            (if (isHi) c.labelHi else c.labelEn) to formatInrAmount(table.covers.getValue(c.id))
                        }
                    )

                    // Album Box (3 options)
                    CatalogueRateGroup(
                        title = if (isHi) "🎁 एल्बम बॉक्स (3 विकल्प)" else "🎁 Album Box (3 Options)",
                        rows = WeddingAlbumBox.entries.map { b ->
                            (if (isHi) b.labelHi else b.labelEn) to formatInrAmount(table.boxes.getValue(b.id))
                        }
                    )

                    Spacer(modifier = Modifier.height(2.dp))

                    Button(
                        onClick = { onOrderAlbumSize(sz) },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = GoldPrimary,
                            contentColor = StudioBlack
                        ),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = 48.dp)
                            .testTag("catalogue_order_now_${sz.id}")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Book,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (isHi) {
                                "Order Now — ${sz.labelEn} कैलकुलेटर खोलें"
                            } else {
                                "Order Now — ${sz.labelEn}"
                            },
                            fontWeight = FontWeight.ExtraBold
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CatalogueRateGroup(
    title: String,
    rows: List<Pair<String, String>>
) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(
            text = title,
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.Bold,
            color = GoldLight
        )
        rows.chunked(2).forEach { pairRow ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                pairRow.forEach { (label, value) ->
                    Surface(
                        color = StudioBlack.copy(alpha = 0.45f),
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(0.75.dp, StudioOutline.copy(alpha = 0.65f)),
                        modifier = Modifier.weight(1f)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 10.dp, vertical = 7.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = label,
                                style = MaterialTheme.typography.labelMedium,
                                color = TextPrimary,
                                modifier = Modifier.weight(1f)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = value,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.ExtraBold,
                                color = GoldLight
                            )
                        }
                    }
                }
                if (pairRow.size == 1) {
                    Spacer(modifier = Modifier.weight(1f))
                }
            }
        }
    }
}
