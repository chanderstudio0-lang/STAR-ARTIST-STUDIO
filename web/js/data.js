export const STUDIO_CONTACT = {
  studioName: "STAR ARTIST STUDIO",
  tagline: "Premium Modeling, Photography & 4K Cinema Video Production Studio",
  address: "Star Artist Studio, Talwara Khurd, Tehsil Ellenabad, District Sirsa, Haryana, India - 125102.",
  village: "Talwara Khurd",
  tehsil: "Ellenabad",
  district: "Sirsa",
  state: "Haryana",
  country: "India",
  pincode: "125102",
  mobileNumber: "9812890081",
  formattedMobile: "+91 9812890081",
  callUri: "tel:+919812890081",
  whatsappNumber: "9541024098",
  formattedWhatsapp: "+91 9541024098",
  whatsappUrl: "https://wa.me/919541024098",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent("Star Artist Studio, Talwara Khurd, Tehsil Ellenabad, District Sirsa, Haryana, India - 125102."),
  adminEmail: "chanderstudio0@gmail.com",
  hours: "10:00 AM – 8:00 PM (Everyday)",
  socialLinks: {
    instagram: "https://www.instagram.com/starartiststudio",
    facebook: "https://www.facebook.com/starartiststudio",
    linkedin: "https://www.linkedin.com/company/star-artist-studio"
  }
};

export const FIREBASE_PROJECT_DEFAULTS = {
  projectId: "gen-lang-client-0548683163",
  authDomain: "gen-lang-client-0548683163.firebaseapp.com",
  storageBucket: "gen-lang-client-0548683163.firebasestorage.app",
  messagingSenderId: "634443186065",
  databaseId: "ai-studio-android-stararti-4ffde0d6-02fd-4194-8e31-3359a6b9588b"
};

export const STUDIO_SERVICES = [
  {
    id: "pkg_photo_fashion",
    category: "photography",
    imageUrl: "/images/gallery-fashion.jpg",
    titleEn: "High-Fashion Editorial",
    titleHi: "हाई-फैशन एडिटोरियल",
    startingPriceInr: 14999,
    priceFormatted: "₹14,999",
    durationEn: "4-5 Hours Studio Session",
    durationHi: "4-5 घंटे स्टूडियो सत्र",
    tagEn: "SIGNATURE EDITORIAL",
    tagHi: "सिग्नेचर एडिटोरियल",
    summaryEn: "Vogue-caliber fashion stills with professional high-key and rim lighting setups.",
    summaryHi: "पेशेवर हाई-की और रिम लाइटिंग सेटअप के साथ अंतरराष्ट्रीय स्तर के फैशन स्टिल्स।",
    highlightsEn: [
      "Up to 4 custom costume/wardrobe looks",
      "25 master retouched high-resolution deliverables",
      "Complete magazine print-ready deliverables",
      "Full in-house continuous & strobe lighting bay"
    ],
    highlightsHi: [
      "4 कस्टम परिधान / वॉर्डरोब लुक्स",
      "25 मास्टर रीटच हाई-रेज़ोल्यूशन इमेजिस",
      "मैगज़ीन प्रिंट-रेडी डिजिटल डिलीवरी",
      "इन-हाउस निरंतर व स्ट्रोब लाइटिंग बे"
    ],
    recommendedServiceType: "Photography (High-Fashion Editorial)",
    isPopular: true,
    tiers: [
      {
        id: "essential",
        tierNameEn: "Essential",
        tierNameHi: "एसेंशियल",
        priceFormatted: "₹14,999",
        durationEn: "3 Hours Studio",
        durationHi: "3 घंटे स्टूडियो",
        turnaroundEn: "72 Hours",
        turnaroundHi: "72 घंटे",
        deliverablesEn: [
          "2 wardrobe looks & 2 editorial lighting backdrops",
          "15 retouched high-resolution editorial frames",
          "Digital color-calibrated gallery link"
        ],
        deliverablesHi: [
          "2 वॉर्डरोब लुक्स और 2 एडिटोरियल लाइटिंग बैकड्रॉप",
          "15 रीटच हाई-रेज़ोल्यूशन एडिटोरियल फोटो",
          "डिजिटल कलर-कैलिब्रेटेड गैलरी लिंक"
        ]
      },
      {
        id: "pro",
        tierNameEn: "Pro",
        tierNameHi: "प्रो",
        priceFormatted: "₹21,999",
        durationEn: "4-5 Hours Studio",
        durationHi: "4-5 घंटे स्टूडियो",
        turnaroundEn: "48 Hours",
        turnaroundHi: "48 घंटे",
        isRecommended: true,
        deliverablesEn: [
          "4 wardrobe looks with multi-rim strobe setups",
          "25 magazine-grade master retouched stills",
          "1 vertical BTS editorial teaser reel"
        ],
        deliverablesHi: [
          "4 वॉर्डरोब लुक्स और मल्टी-रिम स्ट्रोब सेटअप",
          "25 मैगज़ीन-ग्रेड मास्टर रीटच स्टिल्स",
          "1 वर्टिकल बीटीएस एडिटोरियल टीज़र रील"
        ]
      },
      {
        id: "flagship",
        tierNameEn: "Flagship",
        tierNameHi: "फ्लैगशिप",
        priceFormatted: "₹34,999",
        durationEn: "Full Day Creative",
        durationHi: "पूरा दिन क्रिएटिव",
        turnaroundEn: "24 Hours Priority",
        turnaroundHi: "24 घंटे प्राथमिकता",
        deliverablesEn: [
          "6 designer looks + on-set stylist & makeup bay",
          "45 beauty & skin-retouched print-ready masters",
          "Cinema 4K campaign teaser + raw contact sheet"
        ],
        deliverablesHi: [
          "6 डिज़ाइनर लुक्स + ऑन-सेट स्टाइलिस्ट व मेकअप बे",
          "45 प्रिंट-रेडी मास्टर रीटच इमेजिस",
          "सिनेमा 4K कैंपेन टीज़र + रॉ कॉन्टैक्ट शीट"
        ]
      }
    ]
  },
  {
    id: "pkg_photo_portrait",
    category: "photography",
    imageUrl: "/images/gallery-portrait.jpg",
    titleEn: "Studio Portrait & Glamour",
    titleHi: "स्टूडियो पोर्ट्रेट व ग्लैमर",
    startingPriceInr: 7999,
    priceFormatted: "₹7,999",
    durationEn: "2-3 Hours Session",
    durationHi: "2-3 घंटे सत्र",
    tagEn: "POPULAR CHOICE",
    tagHi: "लोकप्रिय चयन",
    summaryEn: "Crisp, expressive personal and corporate portraiture with artistic shadow gradients.",
    summaryHi: "सटीक प्रकाश व छाया संतुलन के साथ व्यक्तिगत और कॉर्पोरेट पोर्ट्रेट फोटोग्राफी।",
    highlightsEn: [
      "2 distinct lighting setups (Softbox & Hard Rim)",
      "15 expertly retouched beauty portraits",
      "Digital delivery within 48 business hours",
      "High-res color and B&W monochrome editions"
    ],
    highlightsHi: [
      "2 अलग लाइटिंग सेटअप (सॉफ्टबॉक्स व रिम)",
      "15 मास्टर रीटच ब्यूटी पोर्ट्रेट्स",
      "48 घंटों में त्वरित डिजिटल डिलीवरी",
      "कलर और मोनोक्रोम ब्लैक & व्हाइट संस्करण"
    ],
    recommendedServiceType: "Photography (Portrait & Glamour Stills)",
    isPopular: false,
    tiers: [
      {
        id: "essential",
        tierNameEn: "Essential",
        tierNameHi: "एसेंशियल",
        priceFormatted: "₹7,999",
        durationEn: "90 Mins Session",
        durationHi: "90 मिनट सत्र",
        turnaroundEn: "48 Hours",
        turnaroundHi: "48 घंटे",
        deliverablesEn: [
          "1 signature backdrop + softbox beauty dish",
          "10 retouched portraits in color & monochrome",
          "LinkedIn & casting-ready headshot crops"
        ],
        deliverablesHi: [
          "1 सिग्नेचर बैकड्रॉप + सॉफ्टबॉक्स ब्यूटी डिश",
          "10 रीटच पोर्ट्रेट्स (कलर व ब्लैक-एंड-व्हाइट)",
          "लिंक्डइन व कास्टिंग-रेडी हेडशॉट क्रॉप"
        ]
      },
      {
        id: "pro",
        tierNameEn: "Pro",
        tierNameHi: "प्रो",
        priceFormatted: "₹11,999",
        durationEn: "2.5 Hours Session",
        durationHi: "2.5 घंटे सत्र",
        turnaroundEn: "36 Hours",
        turnaroundHi: "36 घंटे",
        isRecommended: true,
        deliverablesEn: [
          "2 lighting setups (Softbox Beauty + Hard Rim)",
          "18 expertly retouched glamour portraits",
          "3 outfit changes with pose coaching"
        ],
        deliverablesHi: [
          "2 लाइटिंग सेटअप (सॉफ्टबॉक्स + हार्ड रिम)",
          "18 मास्टर रीटच ग्लैमर पोर्ट्रेट्स",
          "पोज़ कोचिंग के साथ 3 आउटफिट बदलाव"
        ]
      },
      {
        id: "flagship",
        tierNameEn: "Flagship",
        tierNameHi: "फ्लैगशिप",
        priceFormatted: "₹17,999",
        durationEn: "4 Hours Studio",
        durationHi: "4 घंटे स्टूडियो",
        turnaroundEn: "24 Hours",
        turnaroundHi: "24 घंटे",
        deliverablesEn: [
          "4 bespoke textured studio sets + dramatic gels",
          "30 full-resolution retouched portraits",
          "2 archival framed 12x18 metallic prints"
        ],
        deliverablesHi: [
          "4 कस्टम टेक्सचर्ड स्टूडियो सेट + ड्रामेटिक जेल्स",
          "30 फुल-रेज़ोल्यूशन रीटच पोर्ट्रेट्स",
          "2 फ्रेम्ड 12x18 मैटेलिक प्रिंट्स"
        ]
      }
    ]
  },
  {
    id: "pkg_photo_bridal",
    category: "photography",
    imageUrl: "/images/gallery-bridal.jpg",
    titleEn: "Royal Pre-Wedding & Bridal",
    titleHi: "रॉयल प्री-वेडिंग और ब्राइडल",
    startingPriceInr: 29999,
    priceFormatted: "₹29,999",
    durationEn: "Full Day (Studio + Outdoor)",
    durationHi: "पूरा दिन (स्टूडियो + आउटडोर)",
    tagEn: "ROYAL LUXURY",
    tagHi: "रॉयल लग्जरी",
    summaryEn: "Cinematic storytelling capturing timeless romance with royal sets and scenic outdoor locations.",
    summaryHi: "शाही सेट्स और रमणीय आउटडोर लोकेशन्स पर तैयार किया गया सिनेमाई प्री-वेडिंग शूट।",
    highlightsEn: [
      "Unlimited indoor studio + Sirsa/Ellenabad outdoor sets",
      "50 ultra-high-definition retouched portraits",
      "Luxury velvet-bound printed teaser photo book",
      "High-resolution social media instant preview reel"
    ],
    highlightsHi: [
      "इनडोर स्टूडियो + सिरसा व ऐलनाबाद आउटडोर सेट्स",
      "50 अल्ट्रा हाई-डेफिनिशन रीटच तस्वीरें",
      "प्रीमियम वेलवेट फोटो टीज़र एल्बम",
      "सोशल मीडिया के लिए त्वरित हाई-रेज़ प्रीव्यू"
    ],
    recommendedServiceType: "Photography (Royal Pre-Wedding & Bridal)",
    isPopular: true,
    tiers: [
      {
        id: "essential",
        tierNameEn: "Essential",
        tierNameHi: "एसेंशियल",
        priceFormatted: "₹29,999",
        durationEn: "6 Hours Studio",
        durationHi: "6 घंटे स्टूडियो",
        turnaroundEn: "5 Days",
        turnaroundHi: "5 दिन",
        deliverablesEn: [
          "Indoor royal sets + 3 bridal/couple attire looks",
          "35 retouched high-definition romantic stills",
          "Curated cloud album for family sharing"
        ],
        deliverablesHi: [
          "इनडोर रॉयल सेट्स + 3 ब्राइडल/कपल लुक्स",
          "35 रीटच हाई-डेफिनिशन रोमांटिक तस्वीरें",
          "परिवार के साथ शेयर करने हेतु क्लाउड एल्बम"
        ]
      },
      {
        id: "pro",
        tierNameEn: "Pro",
        tierNameHi: "प्रो",
        priceFormatted: "₹44,999",
        durationEn: "Full Day Hybrid",
        durationHi: "पूरा दिन हाइब्रिड",
        turnaroundEn: "4 Days",
        turnaroundHi: "4 दिन",
        isRecommended: true,
        deliverablesEn: [
          "Studio + Sirsa/Ellenabad heritage outdoor sets",
          "55 retouched frames + velvet teaser photo book",
          "60-sec 4K save-the-date highlight reel"
        ],
        deliverablesHi: [
          "स्टूडियो + सिरसा/ऐलनाबाद आउटडोर हेरिटेज सेट्स",
          "55 रीटच फोटो + वेलवेट टीज़र फोटो बुक",
          "60 सेकंड की 4K सेव-द-डेट हाईलाइट रील"
        ]
      },
      {
        id: "flagship",
        tierNameEn: "Flagship",
        tierNameHi: "फ्लैगशिप",
        priceFormatted: "₹69,999",
        durationEn: "2-Day Destination",
        durationHi: "2-दिवसीय डेस्टिनेशन",
        turnaroundEn: "72 Hours Sneak Peek",
        turnaroundHi: "72 घंटे स्नीक पीक",
        deliverablesEn: [
          "2-day multi-location cinema crew + drone aerials",
          "100 master stills + handcrafted Italian leather album",
          "3-minute 4K cinematic pre-wedding film"
        ],
        deliverablesHi: [
          "2-दिवसीय मल्टी-लोकेशन क्रू + ड्रोन एरियल शॉट्स",
          "100 मास्टर फोटो + इटैलियन लेदर एल्बम",
          "3 मिनट की 4K सिनेमैटिक प्री-वेडिंग फिल्म"
        ]
      }
    ]
  },
  {
    id: "pkg_wedding_collection",
    category: "photography",
    imageUrl: "/images/gallery-bridal.jpg",
    titleEn: "Complete Wedding Photography & Cinema",
    titleHi: "संपूर्ण वेडिंग फोटोग्राफी व सिनेमा",
    startingPriceInr: 45000,
    priceFormatted: "₹45,000",
    durationEn: "1 to 3 Days Full Wedding Coverage",
    durationHi: "1 से 3 दिन संपूर्ण वेडिंग कवरेज",
    tagEn: "WEDDING TIERS",
    tagHi: "वेडिंग पैकेज",
    summaryEn: "End-to-end wedding photography, candid storytelling, drone aerials & 4K cinema films across Basic, Premium, and Luxury wedding tiers.",
    summaryHi: "बेसिक, प्रीमियम और लक्ज़री वेडिंग पैकेज में संपूर्ण वेडिंग फोटोग्राफी, कैंडिड स्टोरीटेलिंग, ड्रोन और 4K सिनेमा फिल्म।",
    highlightsEn: [
      "Traditional + Candid Photography & 4K Wedding Cinema",
      "Drone aerial Baraat coverage & Same-Day Edit options",
      "Handcrafted Karizma & Italian leather Wedding Albums",
      "6 customizable Wedding Add-ons available in booking"
    ],
    highlightsHi: [
      "पारंपरिक व कैंडिड फोटोग्राफी + 4K वेडिंग सिनेमा",
      "ड्रोन एरियल बारात कवरेज और सेम-डे एडिट विकल्प",
      "करिश्मा व इटैलियन लेदर हार्डबाउंड वेडिंग एल्बम",
      "बुकिंग के साथ 6 कस्टम वेडिंग ऐड-ऑन विकल्प"
    ],
    recommendedServiceType: "Wedding Photography & Cinema",
    isWeddingCollection: true,
    isPopular: true,
    tiers: [
      {
        id: "wedding_basic",
        tierNameEn: "Basic Wedding Package",
        tierNameHi: "बेसिक वेडिंग पैकेज",
        priceInr: 45000,
        priceFormatted: "₹45,000",
        durationEn: "1-Day Wedding Ceremony",
        durationHi: "1-दिन विवाह समारोह",
        turnaroundEn: "7 Days Delivery",
        turnaroundHi: "7 दिन में डिलीवरी",
        deliverablesEn: [
          "Full wedding day Traditional Photography + HD Videography",
          "1 Candid Photographer for key rituals & family portraits",
          "150 color-graded high-resolution wedding photographs",
          "30-sheet premium printed matte wedding photo album",
          "Private cloud gallery link for family sharing"
        ],
        deliverablesHi: [
          "पूरे विवाह दिवस की पारंपरिक फोटोग्राफी + HD वीडियोग्राफी",
          "मुख्य रस्मों और पारिवारिक पोर्ट्रेट्स के लिए 1 कैंडिड फोटोग्राफर",
          "150 कलर-ग्रेडेड हाई-रेज़ोल्यूशन शादी की तस्वीरें",
          "30-शीट प्रीमियम प्रिंटेड मैट वेडिंग फोटो एल्बम",
          "परिवार के साथ शेयरिंग के लिए प्राइवेट क्लाउड गैलरी लिंक"
        ]
      },
      {
        id: "wedding_premium",
        tierNameEn: "Premium Wedding Package",
        tierNameHi: "प्रीमियम वेडिंग पैकेज",
        priceInr: 85000,
        priceFormatted: "₹85,000",
        durationEn: "2-Day Events (Haldi, Mehndi & Wedding)",
        durationHi: "2-दिवसीय इवेंट (हल्दी, मेहंदी व शादी)",
        turnaroundEn: "5 Days Priority",
        turnaroundHi: "5 दिन प्राथमिकता",
        isRecommended: true,
        deliverablesEn: [
          "2-day coverage across Haldi, Mehndi, Sangeet & Wedding ceremony",
          "Candid + Traditional Photography & 4K Cinematic Videography",
          "Drone aerial coverage for Baraat & venue establishing shots",
          "50-sheet luxury Karizma hardbound wedding album + couple box",
          "3-minute 4K cinematic wedding highlight film + 2 Instagram reels",
          "350 retouched high-resolution stills + digital cloud backup"
        ],
        deliverablesHi: [
          "हल्दी, मेहंदी, संगीत और शादी की 2-दिवसीय संपूर्ण कवरेज",
          "कैंडिड + पारंपरिक फोटोग्राफी व 4K सिनेमैटिक वीडियोग्राफी",
          "बारात व वेन्यू के लिए ड्रोन एरियल कवरेज",
          "50-शीट लक्ज़री करिश्मा हार्डबाउंड एल्बम + कपल बॉक्स",
          "3 मिनट की 4K वेडिंग हाइलाइट फिल्म + 2 इंस्टाग्राम रील्स",
          "350 रीटच हाई-रेज़ तस्वीरें + डिजिटल क्लाउड बैकअप"
        ]
      },
      {
        id: "wedding_luxury",
        tierNameEn: "Luxury Wedding Package",
        tierNameHi: "लक्ज़री वेडिंग पैकेज",
        priceInr: 145000,
        priceFormatted: "₹1,45,000",
        durationEn: "3-Day Royal Destination Coverage",
        durationHi: "3-दिवसीय रॉयल डेस्टिनेशन कवरेज",
        turnaroundEn: "48 Hours Sneak Peek",
        turnaroundHi: "48 घंटे स्नीक पीक",
        deliverablesEn: [
          "3-day complete royal destination coverage with 6-member cinema crew",
          "Complimentary Pre-Wedding editorial portrait & teaser film shoot",
          "Dual 4K cinema cameras, gimbal rig, drone aerials & LED stage lighting",
          "Same-Day Edit (SDE) highlight film screened live at Reception",
          "2 Handcrafted Italian leather luxury albums + 2 mini parent albums",
          "Full 4K master wedding feature film + 5 vertical social cutdowns",
          "600+ editorial retouched photographs + USB crystal keepsake box"
        ],
        deliverablesHi: [
          "6-सदस्यीय सिनेमा क्रू के साथ 3-दिवसीय रॉयल डेस्टिनेशन कवरेज",
          "प्री-वेडिंग एडिटोरियल पोर्ट्रेट व टीज़र फिल्म शूट शामिल",
          "डुअल 4K सिनेमा कैमरे, गिम्बल, ड्रोन और LED स्टेज लाइटिंग",
          "रिसेप्शन पर लाइव स्क्रीनिंग के लिए सेम-डे एडिट (SDE) फिल्म",
          "2 इटैलियन लेदर लक्ज़री एल्बम + 2 मिनी पेरेंट एल्बम",
          "फुल 4K मास्टर वेडिंग फीचर फिल्म + 5 वर्टिकल सोशल कट्स",
          "600+ एडिटोरियल रीटच फोटो + USB क्रिस्टल कीपसेक बॉक्स"
        ]
      }
    ]
  },
  {
    id: "pkg_photo_commercial",
    category: "photography",
    imageUrl: "/images/gallery-commercial.jpg",
    titleEn: "Commercial Catalog & E-Commerce",
    titleHi: "कमर्शियल कैटलॉग व ई-कॉमर्स",
    startingPriceInr: 11999,
    priceFormatted: "₹11,999",
    durationEn: "Half Day Studio Booking",
    durationHi: "आधा दिन स्टूडियो बुकिंग",
    tagEn: "BRAND ESSENTIAL",
    tagHi: "ब्रांड्स के लिए",
    summaryEn: "Pixel-perfect product, apparel, and footwear catalog shoots calibrated for Amazon and luxury boutiques.",
    summaryHi: "अमेज़ॉन, मिंत्रा और लक्ज़री बुटीक के लिए मानक श्वेत पृष्ठभूमि और लाइफस्टाइल शूट।",
    highlightsEn: [
      "Up to 30 product SKUs / outfit changes",
      "Pure white 255 RGB + styled contextual vignettes",
      "Web & print optimized high-DPI outputs",
      "Fast turnaround with color calibration"
    ],
    highlightsHi: [
      "30 उत्पाद / परिधान परिदृश्य तक",
      "प्योर व्हाइट बैकड्रॉप + लाइफस्टाइल सेट",
      "वेब व प्रिंट के लिए ऑप्टिमाइज़्ड फाइल्स",
      "कलर कैलिब्रेटेड सटीक आउटपुट"
    ],
    recommendedServiceType: "Photography (Commercial Product & Catalog)",
    isPopular: false,
    tiers: [
      {
        id: "essential",
        tierNameEn: "Essential",
        tierNameHi: "एसेंशियल",
        priceFormatted: "₹11,999",
        durationEn: "Half Day (4 Hours)",
        durationHi: "आधा दिन (4 घंटे)",
        turnaroundEn: "48 Hours",
        turnaroundHi: "48 घंटे",
        deliverablesEn: [
          "Up to 15 product SKUs on pure 255 RGB white",
          "3 angles per SKU with color accuracy",
          "Amazon / Flipkart / Shopify size exports"
        ],
        deliverablesHi: [
          "15 प्रोडक्ट SKU प्योर व्हाइट 255 RGB पर",
          "हर प्रोडक्ट के 3 एंगल सटीक कलर के साथ",
          "अमेज़ॉन / फ्लिपकार्ट / शॉपिफाई साइज एक्सपोर्ट"
        ]
      },
      {
        id: "pro",
        tierNameEn: "Pro",
        tierNameHi: "प्रो",
        priceFormatted: "₹19,999",
        durationEn: "Full Day (7 Hours)",
        durationHi: "पूरा दिन (7 घंटे)",
        turnaroundEn: "36 Hours",
        turnaroundHi: "36 घंटे",
        isRecommended: true,
        deliverablesEn: [
          "Up to 30 SKUs + styled lifestyle flat-lay props",
          "Ghost mannequin & reflective jewelry lighting",
          "Web banners + social carousel cutdowns"
        ],
        deliverablesHi: [
          "30 SKU + स्टाइल्ड लाइफस्टाइल प्रॉप्स",
          "घोस्ट मैनिकिन व ज्वेलरी रिफ्लेक्टिव लाइटिंग",
          "वेब बैनर + सोशल मीडिया कैरोसेल कट्स"
        ]
      },
      {
        id: "flagship",
        tierNameEn: "Flagship",
        tierNameHi: "फ्लैगशिप",
        priceFormatted: "₹32,999",
        durationEn: "Full Day + Model",
        durationHi: "पूरा दिन + मॉडल",
        turnaroundEn: "24 Hours",
        turnaroundHi: "24 घंटे",
        deliverablesEn: [
          "50 SKUs + verified Star Artist catalog model",
          "Custom art-directed brand set & lookbook",
          "4K motion product spins for paid ads"
        ],
        deliverablesHi: [
          "50 SKU + सत्यापित स्टार आर्टिस्ट मॉडल",
          "कस्टम ब्रांड सेट व डिजिटल लुकबुक PDF",
          "विज्ञापनों के लिए 4K प्रोडक्ट मोशन शॉट्स"
        ]
      }
    ]
  },
  {
    id: "pkg_model_portfolio",
    category: "modeling",
    imageUrl: "/images/model-portrait.jpg",
    titleEn: "Comp-Card & Agency Portfolio",
    titleHi: "कॉम्प-कार्ड व एजेंसी पोर्टफोलियो",
    startingPriceInr: 12999,
    priceFormatted: "₹12,999",
    durationEn: "3-4 Hours Direction Session",
    durationHi: "3-4 घंटे निर्देशन सत्र",
    tagEn: "CAREER LAUNCHPAD",
    tagHi: "करियर लॉन्चपैड",
    summaryEn: "Complete model audition package including standardized industry comp-cards and expressive posing.",
    summaryHi: "मानक मॉडलिंग उद्योग कॉम्प-कार्ड, क्लोज-अप्स, फुल-लेंथ शॉट्स और पोज़िंग गाइडेंस।",
    highlightsEn: [
      "Digital & printed ready-to-submit 4-look Comp Card",
      "Direction & posture coaching by studio director",
      "Headshots, three-quarter, and full-length editorial frames",
      "Direct inclusion in Star Artist Studio 18+ Model Roster"
    ],
    highlightsHi: [
      "4-लुक डिजिटल व प्रिंटेड एजेंसी कॉम्प-कार्ड",
      "स्टूडियो डायरेक्टर द्वारा पोज़िंग व पोस्चर कोचिंग",
      "हेडशॉट्स, थ्री-क्वार्टर व फुल-बॉडी फ्रेम",
      "स्टार आर्टिस्ट 18+ मॉडल नेटवर्क में सीधी लिस्टिंग"
    ],
    recommendedServiceType: "Modeling (Portfolio & Comp-Card Shoot)",
    isPopular: true,
    tiers: [
      {
        id: "essential",
        tierNameEn: "Essential",
        tierNameHi: "एसेंशियल",
        priceFormatted: "₹12,999",
        durationEn: "3 Hours Studio",
        durationHi: "3 घंटे स्टूडियो",
        turnaroundEn: "72 Hours",
        turnaroundHi: "72 घंटे",
        deliverablesEn: [
          "2-look audition comp-card + clean Polaroids",
          "12 retouched headshots & full-length frames",
          "Studio director posture & camera orientation"
        ],
        deliverablesHi: [
          "2-लुक ऑडिशन कॉम्प-कार्ड + क्लीन पोलरॉइड्स",
          "12 रीटच हेडशॉट्स व फुल-लेंथ फ्रेम",
          "डायरेक्टर द्वारा पोज़िंग व कैमरा ओरिएंटेशन"
        ]
      },
      {
        id: "pro",
        tierNameEn: "Pro",
        tierNameHi: "प्रो",
        priceFormatted: "₹18,999",
        durationEn: "4-5 Hours Studio",
        durationHi: "4-5 घंटे स्टूडियो",
        turnaroundEn: "48 Hours",
        turnaroundHi: "48 घंटे",
        isRecommended: true,
        deliverablesEn: [
          "4-look digital & printed 300gsm agency comp-card",
          "24 editorial, commercial & ethnic portfolio stills",
          "Priority placement on Star Artist 18+ Roster"
        ],
        deliverablesHi: [
          "4-लुक डिजिटल व प्रिंटेड 300gsm एजेंसी कॉम्प-कार्ड",
          "24 एडिटोरियल, कमर्शियल व एथनिक पोर्टफोलियो फोटो",
          "स्टार आर्टिस्ट 18+ रोस्टर में प्राथमिकता लिस्टिंग"
        ]
      },
      {
        id: "flagship",
        tierNameEn: "Flagship",
        tierNameHi: "फ्लैगशिप",
        priceFormatted: "₹27,999",
        durationEn: "Full Day + Reel",
        durationHi: "पूरा दिन + रील",
        turnaroundEn: "36 Hours",
        turnaroundHi: "36 घंटे",
        deliverablesEn: [
          "6 designer looks with HMUA hair & styling team",
          "40 retouched agency & magazine masters",
          "4K audition introduction & ramp walk showreel"
        ],
        deliverablesHi: [
          "6 डिज़ाइनर लुक्स + प्रो हेयर व मेकअप टीम",
          "40 रीटच एजेंसी व मैगज़ीन मास्टर्स",
          "4K ऑडिशन इंट्रोडक्शन व रैंप वॉक शोरिल"
        ]
      }
    ]
  },
  {
    id: "pkg_model_runway",
    category: "modeling",
    imageUrl: "/images/gallery-fashion.jpg",
    titleEn: "Runway & Lookbook Motion",
    titleHi: "रैनवे व लुकबुक मोशन",
    startingPriceInr: 18999,
    priceFormatted: "₹18,999",
    durationEn: "Full Day Production",
    durationHi: "पूरा दिन प्रोडक्शन",
    tagEn: "DESIGNER LOOKBOOK",
    tagHi: "डिज़ाइनर लुकबुक",
    summaryEn: "Dynamic runway walk pacing with continuous lighting and synchronized slow-motion video captures.",
    summaryHi: "कैटवॉक और हाई-फैशन गारमेंट्स के लिए स्लो-मोशन वीडियो और स्टिल्स का सम्मिलित सत्र।",
    highlightsEn: [
      "Synchronized 4K 120fps motion catwalk captures",
      "5 unique designer ensemble transformations",
      "Color-graded cinematic reel for Instagram & agency",
      "35 curated high-fashion still captures"
    ],
    highlightsHi: [
      "4K 120fps स्लो-मोशन कैटवॉक वीडियो शॉट्स",
      "5 डिज़ाइनर परिधान बदलाव",
      "इंस्टाग्राम व एजेंसियों हेतु कलर-ग्रेडेड रील",
      "35 उच्च गुणवत्ता वाले एडिटोरियल स्टिल्स"
    ],
    recommendedServiceType: "Modeling (Runway & Lookbook Session)",
    isPopular: false,
    tiers: [
      {
        id: "essential",
        tierNameEn: "Essential",
        tierNameHi: "एसेंशियल",
        priceFormatted: "₹18,999",
        durationEn: "4 Hours Bay",
        durationHi: "4 घंटे स्टेज",
        turnaroundEn: "4 Days",
        turnaroundHi: "4 दिन",
        deliverablesEn: [
          "3 designer outfit transformations",
          "20 still frames + 30-sec 4K runway walk clip",
          "Standard sound design & color grade"
        ],
        deliverablesHi: [
          "3 डिज़ाइनर परिधान बदलाव",
          "20 स्टिल फ्रेम + 30 सेकंड 4K रैनवे वॉक क्लिप",
          "स्टैंडर्ड साउंड डिज़ाइन व कलर ग्रेडिंग"
        ]
      },
      {
        id: "pro",
        tierNameEn: "Pro",
        tierNameHi: "प्रो",
        priceFormatted: "₹26,999",
        durationEn: "Full Day Studio",
        durationHi: "पूरा दिन स्टूडियो",
        turnaroundEn: "72 Hours",
        turnaroundHi: "72 घंटे",
        isRecommended: true,
        deliverablesEn: [
          "5 ensemble transformations + 4K 120fps slow-mo",
          "35 high-fashion lookbook stills",
          "Color-graded agency showreel + vertical IG reel"
        ],
        deliverablesHi: [
          "5 परिधान बदलाव + 4K 120fps स्लो-मोशन",
          "35 हाई-फैशन लुकबुक स्टिल्स",
          "एजेंसी शोरिल + वर्टिकल इंस्टाग्राम रील"
        ]
      },
      {
        id: "flagship",
        tierNameEn: "Flagship",
        tierNameHi: "फ्लैगशिप",
        priceFormatted: "₹39,999",
        durationEn: "Full Day + Crew",
        durationHi: "पूरा दिन + क्रू",
        turnaroundEn: "48 Hours",
        turnaroundHi: "48 घंटे",
        deliverablesEn: [
          "8 designer garments + motorized runway dolly rig",
          "60 lookbook masters + digital catalog",
          "3 bespoke vertical & widescreen campaign cuts"
        ],
        deliverablesHi: [
          "8 डिज़ाइनर परिधान + मोटराइज्ड डॉली रिग",
          "60 लुकबुक मास्टर्स + डिजिटल कैटलॉग PDF",
          "3 वर्टिकल व वाइडस्क्रीन कैंपेन एडिट्स"
        ]
      }
    ]
  },
  {
    id: "pkg_video_music",
    category: "production",
    imageUrl: "/images/hero-banner.jpg",
    titleEn: "4K Cinema Music Video Direction",
    titleHi: "4K सिनेमा संगीत वीडियो निर्देशन",
    startingPriceInr: 49999,
    priceFormatted: "₹49,999",
    durationEn: "2-Day Multi-Location Shoot",
    durationHi: "2-दिवसीय मल्टी-लोकेशन शूट",
    tagEn: "FLAGSHIP CINEMA",
    tagHi: "फ्लैगशिप सिनेमा",
    summaryEn: "Full cinema-grade music video production from script storyboard to 4K DaVinci color grade.",
    summaryHi: "पटकथा व स्टोरीबोर्ड से लेकर 4K डाविंची कलर ग्रेडिंग तक संपूर्ण संगीत वीडियो निर्माण।",
    highlightsEn: [
      "High-dynamic range 4K cinema camera recording",
      "Motorized gimbal, dolly, and smoke atmosphere rig",
      "Complete narrative storyboard & scene direction",
      "Master export in 4K DCI + vertical social teaser cut"
    ],
    highlightsHi: [
      "हाई-डायनेमिक रेंज 4K सिनेमा कैमरा रिकॉर्डिंग",
      "मोटराइज्ड गिम्बल, डॉली व हेज़/स्मोक एटमॉस्फियर",
      "संपूर्ण पटकथा स्टोरीबोर्ड व सीन डायरेक्शन",
      "मास्टर 4K DCI एक्सपोर्ट + वर्टिकल रील्स टीज़र"
    ],
    recommendedServiceType: "Video (4K Cinema Music Video Direction)",
    isPopular: true,
    tiers: [
      {
        id: "essential",
        tierNameEn: "Essential",
        tierNameHi: "एसेंशियल",
        priceFormatted: "₹49,999",
        durationEn: "1-Day Studio Bay",
        durationHi: "1-दिन स्टूडियो बे",
        turnaroundEn: "7 Days",
        turnaroundHi: "7 दिन",
        deliverablesEn: [
          "4K cinema camera + gimbal lip-sync performance shoot",
          "In-house lighting stage with haze & RGB tube rig",
          "Full YouTube 4K master + 15-sec Reels teaser"
        ],
        deliverablesHi: [
          "4K सिनेमा कैमरा + गिम्बल लिप-सिंक परफॉर्मेंस शूट",
          "इन-हाउस लाइटिंग स्टेज, हेज़ व RGB ट्यूब रिग",
          "यूट्यूब 4K मास्टर + 15 सेकंड रील्स टीज़र"
        ]
      },
      {
        id: "pro",
        tierNameEn: "Pro",
        tierNameHi: "प्रो",
        priceFormatted: "₹74,999",
        durationEn: "2-Day Hybrid",
        durationHi: "2-दिवसीय हाइब्रिड",
        turnaroundEn: "7 Days",
        turnaroundHi: "7 दिन",
        isRecommended: true,
        deliverablesEn: [
          "Narrative storyboard + studio & outdoor Sirsa sets",
          "Motorized dolly, smoke rig & DaVinci Resolve DI grade",
          "4K DCI YouTube master + 3 vertical social promos"
        ],
        deliverablesHi: [
          "पटकथा स्टोरीबोर्ड + स्टूडियो व सिरसा आउटडोर सेट्स",
          "मोटराइज्ड डॉली, स्मोक रिग व डाविंची DI कलर ग्रेड",
          "4K DCI यूट्यूब मास्टर + 3 वर्टिकल प्रोमो कट्स"
        ]
      },
      {
        id: "flagship",
        tierNameEn: "Flagship",
        tierNameHi: "फ्लैगशिप",
        priceFormatted: "₹1,19,999",
        durationEn: "3-Day Cinema Crew",
        durationHi: "3-दिवसीय सिनेमा क्रू",
        turnaroundEn: "10 Days Master",
        turnaroundHi: "10 दिन मास्टर",
        deliverablesEn: [
          "Multi-location unit, drone aerials & verified cast",
          "Anamorphic lens kit + full VFX & sound mastering",
          "YouTube 4K HDR master + poster photoshoot included"
        ],
        deliverablesHi: [
          "मल्टी-लोकेशन यूनिट, ड्रोन एरियल्स व सत्यापित कास्ट",
          "एनामॉर्फिक लेंस किट + VFX व साउंड मास्टरिंग",
          "यूट्यूब 4K HDR मास्टर + पोस्टर फोटोशूट शामिल"
        ]
      }
    ]
  },
  {
    id: "pkg_video_brand_ad",
    category: "production",
    imageUrl: "/images/gallery-commercial.jpg",
    titleEn: "Commercial Brand Ad Film",
    titleHi: "कमर्शियल ब्रांड विज्ञापन फिल्म",
    startingPriceInr: 24999,
    priceFormatted: "₹24,999",
    durationEn: "Full Day Studio Bay",
    durationHi: "पूरा दिन स्टूडियो बे",
    tagEn: "COMMERCIAL PRO",
    tagHi: "कमर्शियल प्रो",
    summaryEn: "High-impact 30-60 second television and digital ad films highlighting products and services.",
    summaryHi: "ब्रांड्स व व्यवसायों के लिए प्रभावशाली 30-60 सेकंड के टीवी और डिजिटल विज्ञापन।",
    highlightsEn: [
      "Broadcast-quality audio capture & licensed music score",
      "Professional lighting grid in Talwara Khurd studio",
      "Motion graphics logo reveal & typography overlay",
      "Landscape 16:9 + Vertical 9:16 optimized exports"
    ],
    highlightsHi: [
      "ब्रॉडकास्ट क्वालिटी ऑडियो व लाइसेंस प्राप्त संगीत",
      "तलवाड़ा खुर्द स्टूडियो में प्रो लाइटिंग ग्रिड",
      "मोशन ग्राफिक्स लोगो रिवील व टाइटल्स",
      "यूट्यूब (16:9) और इंस्टाग्राम (9:16) दोनों फॉर्मेट्स"
    ],
    recommendedServiceType: "Video (Commercial Brand Ad Film)",
    isPopular: false,
    tiers: [
      {
        id: "essential",
        tierNameEn: "Essential",
        tierNameHi: "एसेंशियल",
        priceFormatted: "₹24,999",
        durationEn: "Half Day Studio",
        durationHi: "आधा दिन स्टूडियो",
        turnaroundEn: "4 Days",
        turnaroundHi: "4 दिन",
        deliverablesEn: [
          "30-sec crisp commercial spot shot in 4K UHD",
          "Licensed background track + clean logo sting",
          "16:9 landscape + 9:16 Instagram/WhatsApp cut"
        ],
        deliverablesHi: [
          "4K UHD में शूट किया गया 30 सेकंड का विज्ञापन",
          "लाइसेंस प्राप्त संगीत + क्लीन लोगो एनीमेशन",
          "16:9 वाइड और 9:16 इंस्टाग्राम/व्हाट्सऐप फॉर्मेट"
        ]
      },
      {
        id: "pro",
        tierNameEn: "Pro",
        tierNameHi: "प्रो",
        priceFormatted: "₹39,999",
        durationEn: "Full Day Studio",
        durationHi: "पूरा दिन स्टूडियो",
        turnaroundEn: "5 Days",
        turnaroundHi: "5 दिन",
        isRecommended: true,
        deliverablesEn: [
          "60-sec script-to-screen ad film with voiceover",
          "Motion graphics product callouts & typography",
          "3 A/B tested ad hooks for Meta & YouTube Ads"
        ],
        deliverablesHi: [
          "वॉयसओवर के साथ 60 सेकंड की ब्रांड विज्ञापन फिल्म",
          "मोशन ग्राफिक्स व प्रोडक्ट टाइपोग्राफी कॉलआउट्स",
          "मेटा व यूट्यूब विज्ञापनों के लिए 3 A/B टेस्ट हुक्स"
        ]
      },
      {
        id: "flagship",
        tierNameEn: "Flagship",
        tierNameHi: "फ्लैगशिप",
        priceFormatted: "₹64,999",
        durationEn: "2-Day Production",
        durationHi: "2-दिवसीय प्रोडक्शन",
        turnaroundEn: "7 Days",
        turnaroundHi: "7 दिन",
        deliverablesEn: [
          "Full script, 2 on-camera models & macro product rig",
          "Broadcast loudness mix & cinema DI color grading",
          "90-sec brand film + 15s/30s TV cutdowns"
        ],
        deliverablesHi: [
          "स्क्रिप्ट, 2 ऑन-कैमरा मॉडल व मैक्रो प्रोडक्ट रिग",
          "ब्रॉडकास्ट ऑडियो मिक्स व सिनेमा DI कलर ग्रेडिंग",
          "90 सेकंड ब्रांड फिल्म + 15s/30s टीवी कट्स"
        ]
      }
    ]
  }
];

export const SHOWCASE_GALLERY_SEEDS = [
  {
    id: "seed_fashion",
    title: "Royal Gold Rim Editorial",
    category: "Editorial",
    mediaType: "photo",
    mediaUrl: "/images/gallery-fashion.jpg",
    status: "approved",
    isDemo: true,
    metadata: {
      camera: "Sony α7R V",
      lens: "85mm f/1.4 GM",
      aperture: "f/2.2",
      shutterSpeed: "1/200s",
      iso: "ISO 100",
      dateTaken: "2026-10-14"
    }
  },
  {
    id: "seed_bridal",
    title: "Heritage Bridal Majesty",
    category: "Bridal",
    mediaType: "photo",
    mediaUrl: "/images/gallery-bridal.jpg",
    status: "approved",
    isDemo: true,
    metadata: {
      camera: "Canon EOS R5",
      lens: "50mm f/1.2L",
      aperture: "f/1.8",
      shutterSpeed: "1/250s",
      iso: "ISO 160",
      dateTaken: "2026-10-28"
    }
  },
  {
    id: "seed_portrait",
    title: "Noir Dramatic Studio Portrait",
    category: "Portrait",
    mediaType: "photo",
    mediaUrl: "/images/gallery-portrait.jpg",
    status: "approved",
    isDemo: true,
    metadata: {
      camera: "Sony α7R V",
      lens: "85mm f/1.4 GM",
      aperture: "f/2.8",
      shutterSpeed: "1/160s",
      iso: "ISO 100",
      dateTaken: "2026-11-02"
    }
  },
  {
    id: "seed_commercial",
    title: "Luxury Fragrance & Product",
    category: "Commercial",
    mediaType: "photo",
    mediaUrl: "/images/gallery-commercial.jpg",
    status: "approved",
    isDemo: true,
    metadata: {
      camera: "Canon EOS R5",
      lens: "100mm f/2.8L Macro",
      aperture: "f/8.0",
      shutterSpeed: "1/125s",
      iso: "ISO 100",
      dateTaken: "2026-11-07"
    }
  },
  {
    id: "seed_model",
    title: "Runway Talent Headshot",
    category: "Fashion",
    mediaType: "photo",
    mediaUrl: "/images/model-portrait.jpg",
    status: "approved",
    isDemo: true,
    metadata: {
      camera: "Sony α7 IV",
      lens: "70-200mm f/2.8 GM II",
      aperture: "f/2.8",
      shutterSpeed: "1/250s",
      iso: "ISO 200",
      dateTaken: "2026-11-12"
    }
  }
];
