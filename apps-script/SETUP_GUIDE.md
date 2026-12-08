# STAR ARTIST STUDIO — Spark Free Plan (₹0) Gmail Email Relay Setup Guide

यह गाइड आपको बिना Firebase Blaze Plan के **100% मुफ़्त (₹0)** Gmail Email Alert System को 3 मिनट में सक्रिय करने का तरीका बताती है।
**सुरक्षा गारंटी:** आपका Gmail पासवर्ड या कोई भी Secret कभी भी Website या Android App के कोड में नहीं रखा जाता।

---

## Step 1: Google Apps Script प्रोजेक्ट बनाएं
1. अपने आधिकारिक Studio Admin Gmail (`chanderstudio0@gmail.com`) से लॉगिन करके [https://script.google.com](https://script.google.com) खोलें।
2. **New Project** पर क्लिक करें और प्रोजेक्ट का नाम रखें: `STAR ARTIST STUDIO Email Relay`।
3. डिफ़ॉल्ट `Code.gs` का पूरा कोड हटा दें और इस प्रोजेक्ट की `apps-script/EmailRelay.gs` फ़ाइल का पूरा कोड कॉपी करके पेस्ट करें।

## Step 2: Firebase Web API Key जोड़ें (Script Properties में)
1. बाएँ मेनू में **Project Settings (⚙️)** खोलें।
2. नीचे **Script Properties → Add script property** पर क्लिक करें:
   - **Property:** `FIREBASE_WEB_API_KEY`
   - **Value:** आपकी `web/firebase-config.json` की सार्वजनिक `apiKey` डालें।
3. **Save script properties** पर क्लिक करें।

## Step 3: Web App के रूप में Deploy करें
1. ऊपर दाएँ कोने में **Deploy → New deployment** पर क्लिक करें।
2. **Select type → Web app** चुनें।
3. सेटिंग्स भरें:
   - **Description:** `Star Artist Studio Email Relay v1`
   - **Execute as:** `Me (chanderstudio0@gmail.com)`
   - **Who has access:** `Anyone` *(चिंता न करें — बिना वैध Firebase Auth ID Token और Firestore डॉक्यूमेंट के कोई भी ईमेल नहीं भेज सकता)*
4. **Deploy** पर क्लिक करें और Gmail भेजने की अनुमति (**Authorize access**) स्वीकार करें।
5. आपको एक URL मिलेगा जो इस तरह दिखेगा:
   `https://script.google.com/macros/s/AKfycb.../exec`

## Step 4: Admin Dashboard में URL सेव करें और Test करें
1. Website या Android App में **Admin Dashboard → Email Alerts** खोलें।
2. **Spark-Free Email Relay URL** बॉक्स में वह `https://script.google.com/macros/s/.../exec` लिंक पेस्ट करें।
3. **Save Relay Settings** पर क्लिक करें और फिर **Send Live Test Email** दबाएं।
4. कुछ सेकंड में `chanderstudio0@gmail.com` पर टेस्ट ईमेल और आज का बचा हुआ Gmail Quota दिखाई देगा!

---

## Free Plan सीमाएँ और Email Quotas
- **व्यक्तिगत `@gmail.com` अकाउंट (₹0):** **100 ईमेल / 24 घंटे** (Google `MailApp` की आधिकारिक दैनिक सीमा)।
- **Google Workspace अकाउंट (यदि उपयोग करें):** **1,500 ईमेल / 24 घंटे**।
- **Anti-Spam सुरक्षा:** प्रति यूज़र अधिकतम 6 रिक्वेस्ट/मिनट, 15 ईमेल/घंटा, और 10 मिनट का Duplicate Suppression कैश।
- **Firebase Spark Free Plan (Firestore):** प्रतिदिन 50,000 Reads, 20,000 Writes, 20,000 Deletes, 1 GiB Storage (पूरी तरह मुफ़्त)।
