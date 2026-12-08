package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Podcasts
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.AppLanguage
import com.example.ui.theme.DarkStudioBlack
import com.example.ui.theme.GoldDark
import com.example.ui.theme.GoldLight
import com.example.ui.theme.GoldPrimary
import com.example.ui.theme.StudioCardSurface
import com.example.ui.theme.StudioElevatedSurface
import com.example.ui.theme.StudioOutline
import com.example.ui.theme.StudioTheme
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

data class EntertainmentServiceCardItem(
    val id: String,
    val titleEn: String,
    val titleHi: String,
    val tagEn: String,
    val tagHi: String,
    val descEn: String,
    val descHi: String,
    val highlightsEn: List<String>,
    val highlightsHi: List<String>,
    val bookingServiceValue: String,
    val icon: ImageVector
)

private val entertainmentServicesCatalog = listOf(
    EntertainmentServiceCardItem(
        id = "singer",
        titleEn = "Singer",
        titleHi = "सिंगर",
        tagEn = "Solo & Group",
        tagHi = "सोलो / ग्रुप",
        descEn = "Live Bollywood, Punjabi, Sufi & folk vocalists for weddings and events.",
        descHi = "शादी और इवेंट्स के लिए बॉलीवुड, पंजाबी, सूफी व लोक लाइव गायक।",
        highlightsEn = listOf(
            "Solo, duo & group vocalists across multilingual genres",
            "Verified stage experience & performance samples",
            "Flexible event duration with sound coordination"
        ),
        highlightsHi = listOf(
            "बॉलीवुड, पंजाबी, सूफी व हरियाणवी में सोलो व ग्रुप सिंगर",
            "सत्यापित स्टेज अनुभव और परफॉर्मेंस सैंपल",
            "इवेंट अवधि के अनुसार लचीला लाइव परफॉर्मेंस"
        ),
        bookingServiceValue = "Entertainment: Singer Booking",
        icon = Icons.Default.Mic
    ),
    EntertainmentServiceCardItem(
        id = "orchestra",
        titleEn = "Orchestra",
        titleHi = "ऑर्केस्ट्रा",
        tagEn = "Live Band",
        tagHi = "लाइव बैंड",
        descEn = "Full multi-piece musical ensembles with live instruments for grand stages.",
        descHi = "शाही शादी और संगीत नाइट के लिए लाइव वाद्ययंत्रों वाला पूरा बैंड।",
        highlightsEn = listOf(
            "Coordinated live keyboard, percussion, strings & brass",
            "Scalable team size for receptions & large audiences",
            "Verified team leaders with rehearsal-ready setlists"
        ),
        highlightsHi = listOf(
            "कीबोर्ड, ड्रम्स, गिटार व ढोलक के साथ सुसज्जित टीम",
            "छोटे व बड़े ऑडियंस इवेंट्स के लिए उपयुक्त",
            "अनुभवी टीम लीडर और तैयार लाइव प्लेलिस्ट"
        ),
        bookingServiceValue = "Entertainment: Orchestra Booking",
        icon = Icons.Default.MusicNote
    ),
    EntertainmentServiceCardItem(
        id = "dj",
        titleEn = "DJ",
        titleHi = "डीजे (DJ)",
        tagEn = "Sound & Lights",
        tagHi = "साउंड व लाइट",
        descEn = "High-energy DJs with pro console, bass sound rigs & stage lighting.",
        descHi = "पार्टी और संगीत के लिए प्रो डीजे, दमदार साउंड और स्टेज लाइटिंग।",
        highlightsEn = listOf(
            "Bollywood, Punjabi, EDM & custom couple-entry mixes",
            "High-output sound systems & intelligent LED lighting",
            "Complete setup for sangeet, cocktail & outdoor venues"
        ),
        highlightsHi = listOf(
            "बॉलीवुड, पंजाबी, EDM व कस्टम कपल-एंट्री मिक्स",
            "दमदार साउंड सिस्टम और आधुनिक LED लाइटिंग",
            "संगीत, कॉकटेल और आउटडोर इवेंट्स के लिए पूर्ण सेटअप"
        ),
        bookingServiceValue = "Entertainment: DJ Booking",
        icon = Icons.Default.Headphones
    ),
    EntertainmentServiceCardItem(
        id = "podcast",
        titleEn = "Podcast",
        titleHi = "पॉडकास्ट",
        tagEn = "Audio & 4K",
        tagHi = "ऑडियो व 4K",
        descEn = "Podcast hosting, multi-cam 4K studio recording & full audio/video editing.",
        descHi = "पॉडकास्ट होस्टिंग, 4K स्टूडियो रिकॉर्डिंग और ऑडियो/वीडियो एडिटिंग।",
        highlightsEn = listOf(
            "Broadcast condenser mics & multi-angle 4K cameras",
            "Hosting, studio space, or full end-to-end production",
            "Audio mastering, color grading & short-form reels"
        ),
        highlightsHi = listOf(
            "ब्रॉडकास्ट माइक और मल्टी-कैमरा 4K स्टूडियो सेटअप",
            "होस्टिंग, स्टूडियो बुकिंग या संपूर्ण प्रोडक्शन विकल्प",
            "क्रिस्टल-क्लियर ऑडियो मास्टरिंग व रील्स कट्स"
        ),
        bookingServiceValue = "Entertainment: Podcast Booking",
        icon = Icons.Default.Podcasts
    )
)

@Composable
fun EntertainmentServicesSection(
    language: AppLanguage,
    onBookService: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val isHindi = language == AppLanguage.HINDI
    var selectedService by remember { mutableStateOf<EntertainmentServiceCardItem?>(null) }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp, vertical = 8.dp)
            .testTag("entertainment_services_section"),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        // Section Eyebrow & Heading
        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(
                text = if (isHindi) "लाइव इवेंट्स और मीडिया" else "LIVE EVENTS & MEDIA",
                color = GoldPrimary,
                fontSize = 10.sp,
                fontWeight = FontWeight.ExtraBold,
                letterSpacing = 1.sp
            )
            Text(
                text = if (isHindi) "एंटरटेनमेंट सेवाएँ" else "Entertainment Services",
                style = MaterialTheme.typography.titleLarge,
                fontSize = 16.sp,
                color = TextPrimary,
                fontWeight = FontWeight.ExtraBold
            )
            Text(
                text = if (isHindi) {
                    "वेडिंग, इवेंट और स्टूडियो के लिए सत्यापित सिंगर, ऑर्केस्ट्रा, डीजे और पॉडकास्ट बुक करें।"
                } else {
                    "Book verified live singers, full orchestras, pro DJs, and 4K studio podcasts."
                },
                style = MaterialTheme.typography.bodySmall,
                fontSize = 11.5.sp,
                color = TextSecondary,
                lineHeight = 16.sp
            )
        }

        // 2x2 Responsive Grid (4 distinct cards)
        entertainmentServicesCatalog.chunked(2).forEach { rowItems ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                rowItems.forEach { item ->
                    EntertainmentServiceCard(
                        item = item,
                        isHindi = isHindi,
                        onViewAndBook = { selectedService = item },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }

    selectedService?.let { svc ->
        val highlights = if (isHindi) svc.highlightsHi else svc.highlightsEn
        AlertDialog(
            onDismissRequest = { selectedService = null },
            containerColor = StudioElevatedSurface,
            titleContentColor = GoldPrimary,
            textContentColor = TextPrimary,
            title = {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(GoldPrimary.copy(alpha = 0.18f))
                            .border(1.dp, GoldPrimary.copy(alpha = 0.45f), RoundedCornerShape(10.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = svc.icon,
                            contentDescription = if (isHindi) svc.titleHi else svc.titleEn,
                            tint = GoldPrimary,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                    Column {
                        Text(
                            text = if (isHindi) svc.titleHi else svc.titleEn,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 18.sp,
                            color = GoldPrimary
                        )
                        Text(
                            text = if (isHindi) svc.tagHi else svc.tagEn,
                            fontSize = 11.sp,
                            color = TextSecondary
                        )
                    }
                }
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = if (isHindi) svc.descHi else svc.descEn,
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextSecondary
                    )
                    highlights.forEach { line ->
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Icon(
                                imageVector = Icons.Default.CheckCircle,
                                contentDescription = null,
                                tint = GoldPrimary,
                                modifier = Modifier
                                    .padding(top = 2.dp)
                                    .size(16.dp)
                            )
                            Text(
                                text = line,
                                style = MaterialTheme.typography.bodySmall,
                                color = TextPrimary,
                                lineHeight = 18.sp
                            )
                        }
                    }
                    Text(
                        text = if (isHindi) {
                            "उम्र: कोई भी • एडमिन-सत्यापित • एडमिन द्वारा निर्धारित शुल्क"
                        } else {
                            "Age: Any • Admin-Verified Talent • Admin-Set Charges"
                        },
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (StudioTheme.isLight) GoldDark else GoldLight
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val target = svc.bookingServiceValue
                        selectedService = null
                        onBookService(target)
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = GoldPrimary,
                        contentColor = DarkStudioBlack
                    ),
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .testTag("ent_dialog_proceed_book_${svc.id}")
                ) {
                    Text(
                        text = if (isHindi) "बुकिंग के लिए आगे बढ़ें" else "Proceed to Book",
                        fontWeight = FontWeight.Bold
                    )
                }
            },
            dismissButton = {
                OutlinedButton(
                    onClick = { selectedService = null },
                    border = BorderStroke(1.dp, StudioOutline),
                    modifier = Modifier.minimumInteractiveComponentSize()
                ) {
                    Text(
                        text = if (isHindi) "बंद करें" else "Close",
                        color = TextPrimary
                    )
                }
            }
        )
    }
}

@Composable
private fun EntertainmentServiceCard(
    item: EntertainmentServiceCardItem,
    isHindi: Boolean,
    onViewAndBook: () -> Unit,
    modifier: Modifier = Modifier
) {
    Card(
        modifier = modifier
            .border(1.dp, GoldPrimary.copy(alpha = 0.34f), RoundedCornerShape(16.dp))
            .testTag("ent_card_${item.id}"),
        colors = CardDefaults.cardColors(containerColor = StudioCardSurface),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        listOf(
                            GoldPrimary.copy(alpha = if (StudioTheme.isLight) 0.09f else 0.11f),
                            Color.Transparent
                        )
                    )
                )
                .padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(
                            Brush.linearGradient(
                                listOf(GoldPrimary.copy(alpha = 0.28f), GoldDark.copy(alpha = 0.14f))
                            )
                        )
                        .border(1.dp, GoldPrimary.copy(alpha = 0.45f), RoundedCornerShape(10.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = item.icon,
                        contentDescription = if (isHindi) item.titleHi else item.titleEn,
                        tint = if (StudioTheme.isLight) GoldDark else GoldLight,
                        modifier = Modifier.size(19.dp)
                    )
                }

                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(GoldPrimary.copy(alpha = 0.14f))
                        .border(0.75.dp, GoldPrimary.copy(alpha = 0.32f), RoundedCornerShape(999.dp))
                        .padding(horizontal = 6.dp, vertical = 2.dp)
                ) {
                    Text(
                        text = if (isHindi) item.tagHi else item.tagEn,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (StudioTheme.isLight) GoldDark else GoldLight,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Text(
                text = if (isHindi) item.titleHi else item.titleEn,
                style = MaterialTheme.typography.titleMedium,
                fontSize = 13.5.sp,
                fontWeight = FontWeight.ExtraBold,
                color = TextPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )

            Text(
                text = if (isHindi) item.descHi else item.descEn,
                style = MaterialTheme.typography.bodySmall,
                fontSize = 11.sp,
                color = TextSecondary,
                maxLines = 3,
                overflow = TextOverflow.Ellipsis,
                lineHeight = 14.5.sp,
                modifier = Modifier.height(44.dp)
            )

            Spacer(modifier = Modifier.height(1.dp))

            Button(
                onClick = onViewAndBook,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(40.dp)
                    .testTag("ent_view_book_${item.id}"),
                shape = RoundedCornerShape(9.dp),
                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = GoldPrimary,
                    contentColor = DarkStudioBlack
                )
            ) {
                Text(
                    text = if (isHindi) "देखें और बुक करें" else "View & Book",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}
