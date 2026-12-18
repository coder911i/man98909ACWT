import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const resources = {
  en: {
    translation: {
      home: "Home",
      philosophy: "Our Philosophy",
      shop: "The Shoppe",
      consultation: "Consultations Offered",
      blog: "Blog",
      contact: "Contact Us",
      search: "Search Products...",
      track: "Track Your Order",
      healthy: "Healthy • Vedic • Lifestyle",

      // Product page specifications
      "product.specifications": "Product Specifications",
      "product.mukhi": "Mukhi",
      "product.beadSize": "Bead size",
      "product.braceletSize": "Bracelet size",
      "product.material": "Material",
      "product.origin": "Origin",
      "product.certificate": "Certificate",
      "product.certificateView": "View certificate",
      "product.certified": "Certified authentic",
      "product.stock.in": "In stock",
      "product.stock.low": "Only {{count}} left",
      "product.stock.out": "Out of stock",
      "product.stock.unavailable": "Currently unavailable",
      "product.save": "Save",
      "product.saved": "Saved"
    }
  },

  hi: {
    translation: {
      home: "होम",
      philosophy: "हमारा दर्शन",
      shop: "दुकान",
      consultation: "परामर्श",
      blog: "ब्लॉग",
      contact: "संपर्क करें",
      search: "उत्पाद खोजें...",
      track: "ऑर्डर ट्रैक करें",
      healthy: "स्वस्थ • वैदिक • जीवनशैली",

      // उत्पाद पृष्ठ विवरण
      "product.specifications": "उत्पाद विवरण",
      "product.mukhi": "मुखी",
      "product.beadSize": "दाने का आकार",
      "product.braceletSize": "कंगन का आकार",
      "product.material": "सामग्री",
      "product.origin": "उत्पत्ति",
      "product.certificate": "प्रमाण पत्र",
      "product.certificateView": "प्रमाण पत्र देखें",
      "product.certified": "प्रमाणित असली",
      "product.stock.in": "स्टॉक में उपलब्ध",
      "product.stock.low": "केवल {{count}} बचे",
      "product.stock.out": "स्टॉक में नहीं",
      "product.stock.unavailable": "अभी उपलब्ध नहीं",
      "product.save": "सेव करें",
      "product.saved": "सेव किया"
    }
  }
};

i18n.use(initReactI18next).init({
  resources,
  lng: localStorage.getItem("language") || "en",
  fallbackLng: "en",

  interpolation: {
    escapeValue: false,
  },
});

export default i18n;