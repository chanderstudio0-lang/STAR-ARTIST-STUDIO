import { STUDIO_CONTACT } from "./data.js";

function defaultEscapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function normalizeLang(lang) {
  return lang === "hi" ? "hi" : "en";
}

/**
 * Bilingual Privacy Policy content for STAR ARTIST STUDIO.
 * Grounded strictly in verified studio practices and official STUDIO_CONTACT details
 * already configured in the application (zero invented rules, fees, or contacts).
 */
export const PRIVACY_POLICY_CONTENT = {
  en: {
    intro:
      "STAR ARTIST STUDIO respects your privacy and safeguards every customer, model, and company record submitted through our web application. This Privacy Policy explains how your information is collected, protected, and controlled across our studio services.",
    sections: [
      {
        id: "privacy-data-protection",
        number: "01",
        title: "Information We Collect & Data Protection",
        paragraphs: [
          "When you register an account, submit a shoot booking, apply for 18+ modeling or Pro Network onboarding, or submit a UPI UTR reference, we collect only the information you actively provide (such as your name, email address, contact details, booking preferences, and submitted portfolio information).",
          "Your personal information, contact details, and booking records are safeguarded in Cloud Firestore with account-scoped access controls. Guest and anonymous access to member records is disabled."
        ]
      },
      {
        id: "privacy-account-isolation",
        number: "02",
        title: "Customer Portal & Private Chat Isolation",
        paragraphs: [
          "Only records belonging to your verified account UID are visible inside My Portal. Other customers' bookings, time slots, private catalogs, payment history, and Studio Admin details remain strictly hidden.",
          "Private Chat conversations are isolated strictly between you and the authorized STAR ARTIST STUDIO Admin. Other customers, models, and professionals can never read your messages."
        ]
      },
      {
        id: "privacy-18-plus-directory",
        number: "03",
        title: "18+ Modeling, Casting & Pro Network Directory Privacy",
        paragraphs: [
          "Participation in modeling, casting, and agency representation is strictly restricted to legal adults aged 18 years or older with explicit consent and manual Admin review before any profile is published.",
          "Public model portfolios and the approved Pro Network directory display only approved professional details and skills. Personal phone numbers, email addresses, residential addresses, dates of birth, and private Admin notes are never exposed publicly—all booking coordination is managed through STAR ARTIST STUDIO Admin."
        ]
      },
      {
        id: "privacy-camera-qr",
        number: "04",
        title: "Camera & QR Code Scanner Usage",
        paragraphs: [
          "Camera access in My Portal is requested only when you choose to use the 'Scan QR to Pay' option. It is used strictly for scanning the official STAR ARTIST STUDIO UPI QR code (9812890081@ybl) to verify the recipient UPI ID and pre-fill payment details.",
          "The studio does not record background video or upload camera frames from the QR scanner."
        ]
      },
      {
        id: "privacy-upi-payments",
        number: "05",
        title: "UPI Payment Data & Security",
        paragraphs: [
          "Actual UPI transfers take place inside your chosen UPI application (such as PhonePe, Google Pay, or Paytm). STAR ARTIST STUDIO never asks for and never stores your UPI PIN, OTP, debit/credit card numbers, CVV, or banking passwords.",
          "Only the 12-digit UTR / transaction reference number, payment amount, and Admin verification status that you submit for booking reconciliation are recorded in your private account history."
        ]
      },
      {
        id: "privacy-user-control",
        number: "06",
        title: "Your Data Rights & Studio Contact",
        paragraphs: [
          "You retain the right to review, update, or request removal of your profile and account records through the studio desk. For any privacy inquiry or data removal request, contact STAR ARTIST STUDIO directly using the official contact details below."
        ]
      }
    ]
  },
  hi: {
    intro:
      "स्टार आर्टिस्ट स्टूडियो (STAR ARTIST STUDIO) आपकी गोपनीयता का पूरा सम्मान करता है और हमारी वेब एप्लिकेशन के माध्यम से साझा किए गए हर ग्राहक, मॉडल और कंपनी रिकॉर्ड की सुरक्षा करता है। यह गोपनीयता नीति बताती है कि आपकी जानकारी कैसे एकत्र, सुरक्षित और नियंत्रित की जाती है।",
    sections: [
      {
        id: "privacy-data-protection",
        number: "01",
        title: "डेटा संग्रह और सुरक्षा",
        paragraphs: [
          "जब आप अकाउंट बनाते हैं, शूट बुक करते हैं, 18+ मॉडलिंग या प्रो नेटवर्क के लिए आवेदन करते हैं, या UPI UTR रेफरेंस सबमिट करते हैं, तो हम केवल वही जानकारी एकत्र करते हैं जो आप स्वयं प्रदान करते हैं (जैसे आपका नाम, ईमेल पता, संपर्क विवरण, बुकिंग विवरण और पोर्टफोलियो जानकारी)।",
          "आपकी व्यक्तिगत जानकारी, संपर्क विवरण और बुकिंग रिकॉर्ड सुरक्षित क्लाउड डेटाबेस (Cloud Firestore) में अकाउंट-आधारित एक्सेस नियंत्रण के साथ सुरक्षित रखे जाते हैं। गेस्ट या अनाम (Anonymous) एक्सेस बंद है।"
        ]
      },
      {
        id: "privacy-account-isolation",
        number: "02",
        title: "कस्टमर पोर्टल और प्राइवेट चैट गोपनीयता",
        paragraphs: [
          "माई पोर्टल (My Portal) में केवल आपके सत्यापित अकाउंट (UID) से जुड़े रिकॉर्ड ही दिखाई देते हैं। अन्य ग्राहकों की बुकिंग, स्लॉट, निजी कैटलॉग, पेमेंट हिस्ट्री और एडमिन विवरण पूरी तरह छिपे रहते हैं।",
          "प्राइवेट चैट की बातचीत केवल आपके और अधिकृत स्टार आर्टिस्ट स्टूडियो एडमिन के बीच सीमित रहती है। अन्य ग्राहक, मॉडल या प्रोफेशनल कभी भी आपके संदेश नहीं पढ़ सकते।"
        ]
      },
      {
        id: "privacy-18-plus-directory",
        number: "03",
        title: "18+ मॉडलिंग, कास्टिंग और प्रो नेटवर्क डायरेक्टरी गोपनीयता",
        paragraphs: [
          "स्टार आर्टिस्ट स्टूडियो में केवल 18 वर्ष या उससे अधिक आयु के वयस्क ही लिखित सहमति और एडमिन सत्यापन के बाद मॉडलिंग व कास्टिंग के लिए पंजीकरण करा सकते हैं।",
          "सार्वजनिक मॉडल पोर्टफोलियो और स्वीकृत प्रो नेटवर्क डायरेक्टरी में केवल स्वीकृत प्रोफेशनल विवरण और कौशल दिखाए जाते हैं। व्यक्तिगत मोबाइल नंबर, ईमेल, घर का पता, जन्मतिथि और निजी एडमिन नोट्स कभी भी सार्वजनिक नहीं किए जाते—सभी बुकिंग समन्वय स्टूडियो एडमिन के माध्यम से किया जाता है।"
        ]
      },
      {
        id: "privacy-camera-qr",
        number: "04",
        title: "कैमरा और QR कोड स्कैनर का उपयोग",
        paragraphs: [
          "माई पोर्टल में कैमरे की अनुमति केवल तभी माँगी जाती है जब आप 'Scan QR to Pay' सुविधा चुनते हैं। इसका उपयोग केवल आधिकारिक स्टार आर्टिस्ट स्टूडियो UPI QR कोड (9812890081@ybl) को स्कैन करके UPI ID सत्यापित करने और भुगतान विवरण भरने के लिए किया जाता है।",
          "QR स्कैनर से कोई बैकग्राउंड वीडियो रिकॉर्डिंग या छिपा हुआ इमेज अपलोड नहीं किया जाता।"
        ]
      },
      {
        id: "privacy-upi-payments",
        number: "05",
        title: "UPI भुगतान डेटा और सुरक्षा",
        paragraphs: [
          "वास्तविक UPI भुगतान आपके अपने UPI ऐप (जैसे PhonePe, Google Pay या Paytm) में होता है। स्टार आर्टिस्ट स्टूडियो कभी भी आपका UPI PIN, OTP, कार्ड नंबर, CVV या बैंकिंग पासवर्ड नहीं माँगता और न ही स्टोर करता है।",
          "बुकिंग सत्यापन के लिए केवल आपके द्वारा सबमिट किया गया 12-अंकीय UTR / ट्रांज़ैक्शन रेफरेंस नंबर, राशि और एडमिन सत्यापन स्थिति आपके निजी अकाउंट रिकॉर्ड में सहेजी जाती है।"
        ]
      },
      {
        id: "privacy-user-control",
        number: "06",
        title: "डेटा नियंत्रण और स्टूडियो संपर्क",
        paragraphs: [
          "आपको अपनी जानकारी देखने, अपडेट करने और प्रोफ़ाइल या डेटा हटाने का अनुरोध करने का पूर्ण अधिकार है। किसी भी गोपनीयता प्रश्न या डेटा हटाने के अनुरोध के लिए नीचे दिए गए आधिकारिक स्टूडियो संपर्क विवरण पर संपर्क करें।"
        ]
      }
    ]
  }
};

/**
 * General Terms & Conditions clauses (Section A of #view-terms).
 * Grounded strictly in verified studio rules already enforced in the app.
 */
export const TERMS_GENERAL_CONTENT = {
  en: {
    badge: "GENERAL TERMS",
    heading: "Terms & Conditions",
    intro:
      "By creating an account, booking a shoot, submitting a UPI payment reference, or applying as a model or studio professional with STAR ARTIST STUDIO, you agree to the studio guidelines outlined below.",
    clauses: [
      {
        id: "terms-account-access",
        number: "01",
        title: "Registered Account & Accurate Information",
        paragraphs: [
          "Access to shoot bookings, My Portal, 18+ model onboarding, company casting inquiries, and studio gallery services requires a registered member account. Guest or anonymous access is disabled.",
          "Users are responsible for providing accurate contact details, event dates, and authentic profile information when submitting bookings or applications."
        ]
      },
      {
        id: "terms-booking-confirmation",
        number: "02",
        title: "Shoot Bookings & Slot Availability",
        paragraphs: [
          "Studio photography sessions, 4K cinema shoots, and wedding packages are booked against available studio dates and time slots to prevent double-booking.",
          "All submitted booking requests, package customizations, and add-ons are reviewed and confirmed by the STAR ARTIST STUDIO desk."
        ]
      },
      {
        id: "terms-upi-payments",
        number: "03",
        title: "Official UPI Payments & UTR Verification",
        paragraphs: [
          "All UPI payments to STAR ARTIST STUDIO must be made exclusively to the official Studio UPI ID (9812890081@ybl) displayed in your Customer Portal.",
          "After completing payment in your UPI app, you must submit your unique 12-digit UTR / transaction reference number. Submitted UTRs remain in 'Submitted for Verification' status until manually verified by the Studio Admin, and duplicate or reused UTR numbers are automatically rejected."
        ]
      },
      {
        id: "terms-18-plus-casting",
        number: "04",
        title: "18+ Modeling, Casting & Pro Network Conduct",
        paragraphs: [
          "Modeling and talent registration is strictly limited to individuals aged 18 years or older with confirmed written consent. All model and Pro Network profiles remain Pending until manually reviewed and approved by Studio Admin.",
          "All demo photography, studio showcase media, and brand assets displayed on the platform remain the intellectual property and copyright of STAR ARTIST STUDIO."
        ]
      }
    ]
  },
  hi: {
    badge: "सामान्य नियम व शर्तें",
    heading: "नियम और शर्तें (Terms & Conditions)",
    intro:
      "स्टार आर्टिस्ट स्टूडियो (STAR ARTIST STUDIO) पर अकाउंट बनाने, शूट बुक करने, UPI भुगतान रेफरेंस सबमिट करने, या मॉडल/प्रोफेशनल आवेदन करने पर आप नीचे दिए गए स्टूडियो नियमों से सहमत होते हैं।",
    clauses: [
      {
        id: "terms-account-access",
        number: "01",
        title: "पंजीकृत अकाउंट और सही जानकारी",
        paragraphs: [
          "शूट बुकिंग, माई पोर्टल, 18+ मॉडल पंजीकरण, कंपनी कास्टिंग और स्टूडियो गैलरी सेवाओं के लिए पंजीकृत सदस्य अकाउंट अनिवार्य है। गेस्ट या अनाम (Anonymous) एक्सेस बंद है।",
          "बुकिंग या आवेदन सबमिट करते समय सही संपर्क विवरण, इवेंट की तारीख और प्रामाणिक जानकारी देना उपयोगकर्ता की ज़िम्मेदारी है।"
        ]
      },
      {
        id: "terms-booking-confirmation",
        number: "02",
        title: "शूट बुकिंग और स्लॉट उपलब्धता",
        paragraphs: [
          "डबल-बुकिंग रोकने के लिए स्टूडियो फोटोग्राफी सेशन, 4K सिनेमा शूट और वेडिंग पैकेज उपलब्ध तारीखों और टाइम स्लॉट्स के आधार पर बुक किए जाते हैं।",
          "सभी बुकिंग अनुरोध, पैकेज विवरण और ऐड-ऑन सेवाओं की अंतिम पुष्टि स्टार आर्टिस्ट स्टूडियो डेस्क द्वारा की जाती है।"
        ]
      },
      {
        id: "terms-upi-payments",
        number: "03",
        title: "आधिकारिक UPI भुगतान और UTR सत्यापन",
        paragraphs: [
          "स्टार आर्टिस्ट स्टूडियो को किए जाने वाले सभी UPI भुगतान केवल आपके कस्टमर पोर्टल में दिखाए गए आधिकारिक स्टूडियो UPI ID (9812890081@ybl) पर ही किए जाने चाहिए।",
          "अपने UPI ऐप में भुगतान पूरा करने के बाद आपको अपना अद्वितीय 12-अंकीय UTR / ट्रांज़ैक्शन रेफरेंस नंबर सबमिट करना होगा। सबमिट किए गए UTR तब तक सत्यापन के लिए लंबित रहते हैं जब तक स्टूडियो एडमिन उन्हें मैन्युअल रूप से सत्यापित नहीं कर देते, और डुप्लिकेट या पहले उपयोग किए गए UTR नंबर स्वतः अस्वीकार कर दिए जाते हैं।"
        ]
      },
      {
        id: "terms-18-plus-casting",
        number: "04",
        title: "18+ मॉडलिंग, कास्टिंग और प्रो नेटवर्क आचरण",
        paragraphs: [
          "मॉडलिंग और टैलेंट पंजीकरण केवल 18 वर्ष या उससे अधिक आयु के वयस्कों के लिए स्पष्ट सहमति के साथ सीमित है। सभी मॉडल और प्रो नेटवर्क प्रोफ़ाइल स्टूडियो एडमिन द्वारा सत्यापन और स्वीकृति होने तक लंबित (Pending) रहते हैं।",
          "प्लेटफ़ॉर्म पर प्रदर्शित सभी डेमो फोटोग्राफी, स्टूडियो शोकेस मीडिया और ब्रांड सामग्री स्टार आर्टिस्ट स्टूडियो के कॉपीराइट के अधीन हैं।"
        ]
      }
    ]
  }
};

/**
 * Dedicated Separate Section inside Terms & Conditions: Wedding Data Storage Policy.
 * Structured cleanly in both English & Hindi without inventing unconfirmed retention day counts or extra fees.
 */
export const WEDDING_DATA_STORAGE_POLICY = {
  en: {
    badge: "SEPARATE SECTION • WEDDING DATA STORAGE",
    heading: "Wedding Data Storage Policy",
    intro:
      "This separate section governs how wedding photography, 4K cinema video footage, edited deliverables, and digital gallery backups from STAR ARTIST STUDIO wedding packages are handled and delivered.",
    clauses: [
      {
        id: "wedding-storage-deliverables",
        number: "01",
        title: "Wedding Deliverables & Digital Backup Handover",
        paragraphs: [
          "Final wedding deliverables—such as color-graded photographs, printed wedding albums, 4K highlight films, master wedding videos, private digital gallery links, or USB keepsake media—are delivered strictly according to the selected Wedding Package (Basic, Premium, or Luxury) and confirmed add-ons.",
          "Customers are advised to download, copy, and maintain their own personal backup of all delivered photos and video files promptly upon receipt."
        ]
      },
      {
        id: "wedding-storage-raw-archive",
        number: "02",
        title: "Raw Footage, Studio Archival & Storage Coordination",
        paragraphs: [
          "Wedding photography and 4K cinema raw footage require substantial studio storage capacity. Any request for raw data copies, extended archival storage, or external hard-drive transfer must be coordinated directly with the STAR ARTIST STUDIO desk prior to or at the time of booking confirmation.",
          "Once final edited deliverables and requested media have been handed over and confirmed with the client, long-term archival availability is subject to direct studio confirmation and storage availability."
        ]
      },
      {
        id: "wedding-storage-privacy",
        number: "03",
        title: "Family Privacy & Media Security",
        paragraphs: [
          "Client wedding files and private gallery links are handled with strict respect for family privacy. For any wedding data handover, backup verification, or archival inquiry, please contact STAR ARTIST STUDIO directly at +91 9812890081 or chanderstudio0@gmail.com."
        ]
      }
    ]
  },
  hi: {
    badge: "अलग अनुभाग • वेडिंग डेटा स्टोरेज नीति",
    heading: "वेडिंग डेटा स्टोरेज नीति (Wedding Data Storage Policy)",
    intro:
      "यह अलग अनुभाग बताता है कि स्टार आर्टिस्ट स्टूडियो के वेडिंग पैकेज से जुड़े वेडिंग फोटोग्राफी, 4K सिनेमा वीडियो फुटेज, एडिटेड डिलीवरेबल्स और डिजिटल गैलरी बैकअप को कैसे संभाला और डिलीवर किया जाता है।",
    clauses: [
      {
        id: "wedding-storage-deliverables",
        number: "01",
        title: "वेडिंग डिलीवरेबल्स और डिजिटल बैकअप हैंडओवर",
        paragraphs: [
          "अंतिम वेडिंग डिलीवरेबल्स—जैसे कलर-ग्रेडेड फोटो, प्रिंटेड वेडिंग एल्बम, 4K हाइलाइट फिल्म, मास्टर वेडिंग वीडियो, प्राइवेट डिजिटल गैलरी लिंक या USB मीडिया—आपके चुने हुए वेडिंग पैकेज (Basic, Premium या Luxury) और पुष्ट ऐड-ऑन के अनुसार प्रदान किए जाते हैं।",
          "ग्राहकों को सलाह दी जाती है कि सभी डिलीवर की गई फोटो और वीडियो फ़ाइलें प्राप्त होते ही तुरंत उन्हें डाउनलोड कर लें और अपना निजी बैकअप सुरक्षित रखें।"
        ]
      },
      {
        id: "wedding-storage-raw-archive",
        number: "02",
        title: "रॉ फुटेज (Raw Data), स्टूडियो आर्काइव और स्टोरेज समन्वय",
        paragraphs: [
          "वेडिंग फोटोग्राफी और 4K सिनेमा रॉ फुटेज के लिए अधिक स्टूडियो स्टोरेज क्षमता की आवश्यकता होती है। रॉ डेटा कॉपी, अतिरिक्त समय तक स्टोरेज या एक्सटर्नल हार्ड-ड्राइव ट्रांसफर के किसी भी अनुरोध के लिए बुकिंग की पुष्टि के समय या उससे पहले स्टार आर्टिस्ट स्टूडियो डेस्क से सीधे समन्वय करना आवश्यक है।",
          "अंतिम एडिटेड डिलीवरेबल्स और अनुरोधित मीडिया क्लाइंट को सौंपे जाने के बाद, दीर्घकालिक आर्काइव उपलब्धता स्टूडियो की प्रत्यक्ष पुष्टि और स्टोरेज उपलब्धता पर निर्भर करती है।"
        ]
      },
      {
        id: "wedding-storage-privacy",
        number: "03",
        title: "पारिवारिक गोपनीयता और मीडिया सुरक्षा",
        paragraphs: [
          "क्लाइंट की वेडिंग फ़ाइलों और प्राइवेट गैलरी लिंक्स को पारिवारिक गोपनीयता के पूरे सम्मान के साथ संभाला जाता है। वेडिंग डेटा हैंडओवर, बैकअप या स्टोरेज से जुड़े किसी भी प्रश्न के लिए कृपया सीधे +91 9812890081 या chanderstudio0@gmail.com पर स्टार आर्टिस्ट स्टूडियो से संपर्क करें।"
        ]
      }
    ]
  }
};

/**
 * Dedicated Section inside Terms & Conditions: Cancellation & Refund Policy.
 * Grounded strictly in verified studio booking cancellation & Admin refund processing flows
 * without inventing unconfirmed fee percentages or cutoff day numbers.
 */
export const CANCELLATION_REFUND_POLICY = {
  en: {
    badge: "CANCELLATION & REFUNDS",
    heading: "Cancellation & Refund Policy",
    intro:
      "This section explains how shoot or wedding booking cancellations, date rescheduling requests, and eligible UPI payment refund reviews are handled at STAR ARTIST STUDIO.",
    clauses: [
      {
        id: "cancel-request-process",
        number: "01",
        title: "Booking Cancellation & Rescheduling Requests",
        paragraphs: [
          "Clients may request to cancel or reschedule a studio shoot or wedding booking by contacting the STAR ARTIST STUDIO desk directly via phone (+91 9812890081), WhatsApp (+91 9541024098), Private Chat, or official email (chanderstudio0@gmail.com).",
          "Rescheduling to an alternate date is subject to studio slot and crew availability on the newly requested date."
        ]
      },
      {
        id: "refund-review-process",
        number: "02",
        title: "Refund Requests & Admin Verification",
        paragraphs: [
          "Eligible refund requests for verified UPI advance payments recorded in your Customer Portal are reviewed and processed manually by the authorized STAR ARTIST STUDIO Admin after checking booking status, payment verification records, and any already-incurred production arrangements.",
          "Once reviewed, updated payment or refund statuses are reflected directly in your private Customer Portal payment history."
        ]
      },
      {
        id: "cancel-contact-support",
        number: "03",
        title: "Direct Resolution Desk",
        paragraphs: [
          "To confirm cancellation eligibility, date adjustments, or refund status for your specific shoot or wedding package, please reach out to STAR ARTIST STUDIO during studio hours (10:00 AM – 8:00 PM, Everyday)."
        ]
      }
    ]
  },
  hi: {
    badge: "रद्दीकरण और रिफंड नीति",
    heading: "रद्दीकरण और रिफंड नीति (Cancellation & Refund Policy)",
    intro:
      "यह अनुभाग बताता है कि स्टार आर्टिस्ट स्टूडियो में शूट या वेडिंग बुकिंग रद्द करने, तारीख बदलने (रीशेड्यूल) और सत्यापित UPI भुगतान के रिफंड अनुरोधों की प्रक्रिया कैसे संचालित होती है।",
    clauses: [
      {
        id: "cancel-request-process",
        number: "01",
        title: "बुकिंग रद्दीकरण और रीशेड्यूलिंग अनुरोध",
        paragraphs: [
          "ग्राहक किसी भी स्टूडियो शूट या वेडिंग बुकिंग को रद्द करने या तारीख बदलने के लिए फोन (+91 9812890081), व्हाट्सएप (+91 9541024098), प्राइवेट चैट या आधिकारिक ईमेल (chanderstudio0@gmail.com) के माध्यम से सीधे स्टार आर्टिस्ट स्टूडियो डेस्क से संपर्क कर सकते हैं।",
          "किसी अन्य तारीख पर रीशेड्यूल करना नई तारीख पर स्टूडियो स्लॉट और क्रू की उपलब्धता पर निर्भर करता है।"
        ]
      },
      {
        id: "refund-review-process",
        number: "02",
        title: "रिफंड अनुरोध और एडमिन समीक्षा",
        paragraphs: [
          "आपके कस्टमर पोर्टल में दर्ज सत्यापित UPI एडवांस भुगतानों के लिए पात्र रिफंड अनुरोधों की समीक्षा और प्रोसेसिंग अधिकृत स्टार आर्टिस्ट स्टूडियो एडमिन द्वारा बुकिंग स्थिति, भुगतान सत्यापन रिकॉर्ड और की गई प्रोडक्शन तैयारियों की जाँच के बाद मैन्युअल रूप से की जाती है।",
          "समीक्षा पूरी होने के बाद अद्यतन भुगतान या रिफंड स्थिति सीधे आपके निजी कस्टमर पोर्टल की पेमेंट हिस्ट्री में दिखाई देती है।"
        ]
      },
      {
        id: "cancel-contact-support",
        number: "03",
        title: "सीधा सहायता डेस्क",
        paragraphs: [
          "अपने विशिष्ट शूट या वेडिंग पैकेज की रद्दीकरण पात्रता, तारीख बदलाव या रिफंड स्थिति की पुष्टि के लिए कृपया स्टूडियो समय (सुबह 10:00 – रात 8:00, प्रतिदिन) के दौरान स्टार आर्टिस्ट स्टूडियो से संपर्क करें।"
        ]
      }
    ]
  }
};

function renderContactFooterCardHtml(lang, escapeHtml) {
  const hi = lang === "hi";
  const title = hi ? "आधिकारिक स्टूडियो संपर्क" : "Official Studio Contact";
  const addressText = hi
    ? "स्टार आर्टिस्ट स्टूडियो, तलवाड़ा खुर्द, तहसील ऐलनाबाद, जिला सिरसा, हरियाणा, भारत - 125102।"
    : STUDIO_CONTACT.address;
  const hoursText = hi ? "सुबह 10:00 – रात 8:00 (प्रतिदिन)" : STUDIO_CONTACT.hours;
  const phoneLabel = hi ? "कॉल करें" : "Phone";
  const whatsappLabel = hi ? "व्हाट्सएप" : "WhatsApp";
  const emailLabel = hi ? "ईमेल" : "Email";

  return `
    <article class="studio-card legal-contact-card">
      <h3 class="legal-contact-title">${escapeHtml(title)}</h3>
      <p class="legal-contact-address">${escapeHtml(addressText)}</p>
      <p class="legal-contact-hours">${escapeHtml(hoursText)}</p>
      <div class="legal-contact-links">
        <a href="${escapeHtml(STUDIO_CONTACT.callUri)}" class="about-contact-link">${escapeHtml(phoneLabel)}: ${escapeHtml(STUDIO_CONTACT.formattedMobile)}</a>
        <a href="https://wa.me/919541024098" target="_blank" rel="noopener noreferrer" class="about-contact-link">${escapeHtml(whatsappLabel)}: ${escapeHtml(STUDIO_CONTACT.formattedWhatsapp)}</a>
        <a href="mailto:${escapeHtml(STUDIO_CONTACT.adminEmail)}" class="about-contact-link">${escapeHtml(emailLabel)}: ${escapeHtml(STUDIO_CONTACT.adminEmail)}</a>
      </div>
    </article>`;
}

function renderClauseCardsHtml(clauses, escapeHtml) {
  return clauses
    .map(
      (clause) => `
      <article class="studio-card legal-clause-card" id="${escapeHtml(clause.id)}">
        <div class="legal-clause-head">
          <span class="legal-clause-num" aria-hidden="true">${escapeHtml(clause.number)}</span>
          <h4 class="legal-clause-title">${escapeHtml(clause.title)}</h4>
        </div>
        <div class="legal-clause-body">
          ${clause.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("")}
        </div>
      </article>`
    )
    .join("");
}

/**
 * Renders the complete bilingual Privacy Policy body HTML for #privacyPolicyBody.
 */
export function renderPrivacyPolicyHtml(lang = "en", { escapeHtml = defaultEscapeHtml } = {}) {
  const safeLang = normalizeLang(lang);
  const copy = PRIVACY_POLICY_CONTENT[safeLang];

  return `
    <div class="legal-doc-stack" data-legal-doc="privacy" data-legal-lang="${escapeHtml(safeLang)}">
      <article class="studio-card legal-intro-card">
        <p class="legal-intro-copy">${escapeHtml(copy.intro)}</p>
      </article>
      <div class="legal-clauses-grid">
        ${renderClauseCardsHtml(copy.sections, escapeHtml)}
      </div>
      ${renderContactFooterCardHtml(safeLang, escapeHtml)}
    </div>`;
}

/**
 * Renders the complete bilingual Terms & Conditions body HTML for #termsConditionsBody,
 * preserving three clearly separated sections:
 *  1. #termsSectionGeneral (General Terms & Conditions)
 *  2. #termsSectionWeddingStorage (Separate Wedding Data Storage Policy section)
 *  3. #termsSectionCancellationRefund (Dedicated Cancellation & Refund Policy section)
 */
export function renderTermsConditionsHtml(lang = "en", { escapeHtml = defaultEscapeHtml } = {}) {
  const safeLang = normalizeLang(lang);
  const general = TERMS_GENERAL_CONTENT[safeLang];
  const weddingStorage = WEDDING_DATA_STORAGE_POLICY[safeLang];
  const cancelRefund = CANCELLATION_REFUND_POLICY[safeLang];

  return `
    <div class="legal-doc-stack" data-legal-doc="terms" data-legal-lang="${escapeHtml(safeLang)}">
      <!-- SECTION A: GENERAL TERMS & CONDITIONS -->
      <section id="termsSectionGeneral" class="legal-section-group" aria-labelledby="termsGeneralHeading">
        <div class="studio-card legal-section-banner">
          <span class="eyebrow">${escapeHtml(general.badge)}</span>
          <h3 id="termsGeneralHeading" class="legal-section-heading">${escapeHtml(general.heading)}</h3>
          <p class="legal-intro-copy">${escapeHtml(general.intro)}</p>
        </div>
        <div class="legal-clauses-grid">
          ${renderClauseCardsHtml(general.clauses, escapeHtml)}
        </div>
      </section>

      <!-- SECTION B: SEPARATE WEDDING DATA STORAGE POLICY -->
      <section id="termsSectionWeddingStorage" class="legal-section-group legal-section-wedding-storage" aria-labelledby="termsWeddingStorageHeading">
        <div class="studio-card legal-section-banner legal-section-banner-accent">
          <span class="eyebrow">${escapeHtml(weddingStorage.badge)}</span>
          <h3 id="termsWeddingStorageHeading" class="legal-section-heading">${escapeHtml(weddingStorage.heading)}</h3>
          <p class="legal-intro-copy">${escapeHtml(weddingStorage.intro)}</p>
        </div>
        <div class="legal-clauses-grid">
          ${renderClauseCardsHtml(weddingStorage.clauses, escapeHtml)}
        </div>
      </section>

      <!-- SECTION C: CANCELLATION & REFUND POLICY -->
      <section id="termsSectionCancellationRefund" class="legal-section-group legal-section-cancellation-refund" aria-labelledby="termsCancellationRefundHeading">
        <div class="studio-card legal-section-banner legal-section-banner-accent">
          <span class="eyebrow">${escapeHtml(cancelRefund.badge)}</span>
          <h3 id="termsCancellationRefundHeading" class="legal-section-heading">${escapeHtml(cancelRefund.heading)}</h3>
          <p class="legal-intro-copy">${escapeHtml(cancelRefund.intro)}</p>
        </div>
        <div class="legal-clauses-grid">
          ${renderClauseCardsHtml(cancelRefund.clauses, escapeHtml)}
        </div>
      </section>

      ${renderContactFooterCardHtml(safeLang, escapeHtml)}
    </div>`;
}
