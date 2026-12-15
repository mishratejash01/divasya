// Every word on the Horoscope (Janma Kundli) screen, one language at a time.

import type { GrahaId } from "./planet3d";
import type { Lang } from "./astro-text";

export const NAKSHATRAS_SA = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
  "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
  "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta",
  "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
];
// English mode names each birth star by its brightest real star or star group.
const NAK_EN = [
  "Sheratan", "Musca", "Pleiades", "Aldebaran", "Meissa", "Betelgeuse",
  "Pollux", "Asellus", "Hydra", "Regulus", "Zosma", "Denebola",
  "Corvus", "Spica", "Arcturus", "Zubenelgenubi", "Dschubba", "Antares",
  "Shaula", "Kaus Media", "Nunki", "Altair", "Delphinus",
  "Sadachbia", "Markab", "Alpheratz", "Zeta Piscium",
];
const NAK_HI = [
  "अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा",
  "पुनर्वसु", "पुष्य", "आश्लेषा", "मघा", "पूर्वा फाल्गुनी", "उत्तरा फाल्गुनी",
  "हस्त", "चित्रा", "स्वाति", "विशाखा", "अनुराधा", "ज्येष्ठा",
  "मूल", "पूर्वाषाढ़ा", "उत्तराषाढ़ा", "श्रवण", "धनिष्ठा",
  "शतभिषा", "पूर्वा भाद्रपद", "उत्तरा भाद्रपद", "रेवती",
];
export function nakName(engineName: string | undefined, lang: Lang): string {
  if (!engineName) return "";
  const i = NAKSHATRAS_SA.indexOf(engineName);
  if (i < 0) return engineName;
  return lang === "hi" ? NAK_HI[i] : NAK_EN[i];
}

const STRENGTH: Record<Lang, Record<string, string>> = {
  en: { exalted: "Very strong", moolatrikona: "Strong", own: "Strong", great_friend: "Good", friend: "Good", neutral: "Average", enemy: "Weak", great_enemy: "Weak", debilitated: "Very weak" },
  hi: { exalted: "अति बलवान", moolatrikona: "बलवान", own: "बलवान", great_friend: "अच्छा", friend: "अच्छा", neutral: "सामान्य", enemy: "कमज़ोर", great_enemy: "कमज़ोर", debilitated: "अति कमज़ोर" },
};
export const strengthName = (dignity: string | undefined, lang: Lang) => (dignity && STRENGTH[lang][dignity]) || STRENGTH[lang].neutral;

// Engine yoga names → plain words.
const YOGA: Record<string, { en: string; hi: string }> = {
  "Ruchaka Yoga": { en: "Courage and drive", hi: "रुचक योग" },
  "Bhadra Yoga": { en: "Sharp mind and speech", hi: "भद्र योग" },
  "Hamsa Yoga": { en: "Wisdom and goodness", hi: "हंस योग" },
  "Malavya Yoga": { en: "Beauty and comfort", hi: "मालव्य योग" },
  "Sasa Yoga": { en: "Power through hard work", hi: "शश योग" },
  "Gaja Kesari Yoga": { en: "Respect and wisdom", hi: "गजकेसरी योग" },
  "Budha-Aditya Yoga": { en: "Bright intellect", hi: "बुधादित्य योग" },
  "Chandra-Mangala Yoga": { en: "Earning power", hi: "चंद्र-मंगल योग" },
  "Sunapha Yoga": { en: "Self-made wealth", hi: "सुनफा योग" },
  "Anapha Yoga": { en: "Good health and character", hi: "अनफा योग" },
  "Durudhura Yoga": { en: "Wealth and comfort", hi: "दुरुधरा योग" },
  "Kemadruma Yoga": { en: "Times of standing alone", hi: "केमद्रुम योग" },
  "Kala Sarpa Yoga": { en: "Ups and downs of fate", hi: "कालसर्प योग" },
  "Raja Yoga": { en: "Royal success", hi: "राज योग" },
};
export const yogaName = (name: string, lang: Lang) => YOGA[name]?.[lang] ?? name;

export const T = {
  en: {
    short: ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"],
    houses: ["", "Self", "Wealth", "Courage", "Home", "Children", "Health", "Marriage", "Long life", "Luck", "Career", "Gains", "Spirituality"],
    kw: { mercury: "Learning|Business|Speech", ketu: "Faith|Letting go|Change", venus: "Love|Comfort|Art", sun: "Career|Respect|Father", moon: "Home|Mother|Peace", mars: "Energy|Courage|Property", rahu: "Ambition|Travel|Sudden rise", jupiter: "Wisdom|Growth|Fortune", saturn: "Hard work|Discipline|Patience" } as Record<GrahaId, string>,
    title: "Your Horoscope", lagna: "Ascendant", rashi: "Moon Sign", nakshatra: "Birth Star", sign: "Sign", house: "House", strength: "Strength",
    maha: "Planet Period", bysign: "Strength by sign", yogas: "Special combinations", retro: "Moving backward", combust: "Too close to the Sun", vargottama: "Same sign in both charts",
    now: "Now", next: "Next", tapbar: "Tap a bar", asc: "Ascendant",
    d1: "Birth chart", d9: "Marriage chart",
    desc: {
      d1: (asc: string) => `This is your birth chart, a map of the sky at the exact moment you were born. The twelve boxes are the twelve areas of life, from self and wealth to marriage, career and spirituality. Each planet sits in the box it occupied at your birth, and that place decides where its influence shows up. Your ascendant, ${asc}, is the top box and sets the order of all the others. Tap any planet or box to see what it holds.`,
      d9: () => "This is your marriage chart, known in astrology as the ninth-division chart. It divides every sign into nine finer parts and shows the true strength behind each planet. Astrologers read it for marriage, partnership and the deeper promise of your birth chart. A planet that sits well here keeps the promise it makes in your birth chart; one that sits poorly gives mixed results. Always read it together with your birth chart, never alone.",
    },
    approx: " Your birth time is not known, so the boxes are drawn for noon and may shift.",
    karaka: "Your key planets",
    kar: [["Soul planet", "What your soul most wants to learn"], ["Career planet", "What drives your work"], ["Spouse planet", "The nature of your life partner"], ["Public image", "How the world sees you"]],
    pdfT: "Keep your full horoscope with you", pdfB: "Download full report", pdfBusy: "Preparing your report…", pdfDone: "Downloaded",
    peek: (n: string) => `See your ${n}`, hint: "Tap here or swipe the chart",
    left: (n: number) => `${n} years left`, done: "Completed", starts: (n: number) => `Starts in ${n} years`, to: "to", pts: "points",
    st: (v: number) => (v >= 28 ? "Strong" : v >= 25 ? "Average" : "Weak"),
    loading: "Casting your chart…",
    needProfile: "Add your birth date in your profile to see your chart.",
    needSignIn: "Sign in and add your birth date to see your own horoscope.",
    failed: "Could not compute the chart.",
    back: "Back", share: "Share",
    shareText: (asc: string, moon: string, star: string) => `My horoscope: Ascendant ${asc}, Moon Sign ${moon}, Birth Star ${star}. Made with Divasya.`,
    report: {
      title: "Horoscope Report", for: (n: string) => `Prepared for ${n}`, born: "Born", place: "Place", planets: "Planets",
      planet: "Planet", notes: "Notes", period: "Planet periods", from: "From", until: "Until",
      method: (ay: number, prec: string) => `Calculated with the Swiss Ephemeris, Lahiri ayanamsa ${ay}°, ${prec}.`,
    },
  },
  hi: {
    short: ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"],
    houses: ["", "स्वयं", "धन", "साहस", "घर", "संतान", "स्वास्थ्य", "विवाह", "आयु", "भाग्य", "करियर", "लाभ", "अध्यात्म"],
    kw: { mercury: "शिक्षा|व्यापार|वाणी", ketu: "आस्था|त्याग|परिवर्तन", venus: "प्रेम|सुख|कला", sun: "करियर|सम्मान|पिता", moon: "घर|माता|शांति", mars: "ऊर्जा|साहस|संपत्ति", rahu: "महत्वाकांक्षा|विदेश|अचानक उन्नति", jupiter: "ज्ञान|विकास|भाग्य", saturn: "परिश्रम|अनुशासन|धैर्य" } as Record<GrahaId, string>,
    title: "जन्म कुंडली", lagna: "लग्न", rashi: "राशि", nakshatra: "नक्षत्र", sign: "राशि", house: "भाव", strength: "बल",
    maha: "महादशा", bysign: "राशि अनुसार बल", yogas: "योग", retro: "वक्री", combust: "अस्त", vargottama: "वर्गोत्तम",
    now: "अभी", next: "अगला", tapbar: "किसी बार पर टैप करें", asc: "लग्न",
    d1: "जन्म कुंडली", d9: "नवांश कुंडली",
    desc: {
      d1: (asc: string) => `यह आपकी जन्म कुंडली है, यानी आपके जन्म के ठीक उस पल के आकाश का नक्शा। इसके बारह खाने जीवन के बारह क्षेत्र हैं, स्वयं और धन से लेकर विवाह, करियर और अध्यात्म तक। हर ग्रह उसी खाने में है जहाँ वह आपके जन्म के समय था, और वही तय करता है कि उसका प्रभाव कहाँ दिखेगा। आपका लग्न, ${asc}, सबसे ऊपर का खाना है और बाकी सभी खानों का क्रम तय करता है। किसी भी ग्रह या खाने पर टैप करके देखें कि उसमें क्या है।`,
      d9: () => "यह आपकी नवांश कुंडली है। यह हर राशि को नौ सूक्ष्म भागों में बाँटकर हर ग्रह के असली बल को दिखाती है। ज्योतिषी इसे विवाह, साझेदारी और जन्म कुंडली के गहरे वादे को समझने के लिए पढ़ते हैं। जो ग्रह यहाँ अच्छी स्थिति में है, वह जन्म कुंडली में किया वादा निभाता है; जो कमज़ोर है, वह मिले-जुले फल देता है। इसे हमेशा जन्म कुंडली के साथ पढ़ें, अकेले नहीं।",
    },
    approx: " आपके जन्म का समय ज्ञात नहीं है, इसलिए खाने दोपहर के समय से बनाए गए हैं और बदल सकते हैं।",
    karaka: "जैमिनी कारक",
    kar: [["आत्मकारक", "आपकी आत्मा सबसे अधिक क्या सीखना चाहती है"], ["अमात्यकारक", "आपके काम को क्या दिशा देता है"], ["दारकारक", "आपके जीवनसाथी का स्वभाव"], ["आरूढ़ लग्न", "दुनिया आपको कैसे देखती है"]],
    pdfT: "अपनी पूरी कुंडली हमेशा साथ रखें", pdfB: "पूरी रिपोर्ट डाउनलोड करें", pdfBusy: "आपकी रिपोर्ट तैयार हो रही है…", pdfDone: "डाउनलोड हो गई",
    peek: (n: string) => `अपनी ${n} देखें`, hint: "यहाँ टैप करें या कुंडली को स्वाइप करें",
    left: (n: number) => `${n} वर्ष शेष`, done: "पूर्ण", starts: (n: number) => `${n} वर्ष बाद`, to: "से", pts: "अंक",
    st: (v: number) => (v >= 28 ? "बलवान" : v >= 25 ? "सामान्य" : "कमज़ोर"),
    loading: "आपकी कुंडली बन रही है…",
    needProfile: "अपनी कुंडली देखने के लिए प्रोफ़ाइल में जन्म तिथि जोड़ें।",
    needSignIn: "अपनी कुंडली देखने के लिए साइन इन करें और जन्म तिथि जोड़ें।",
    failed: "कुंडली नहीं बन सकी।",
    back: "वापस", share: "साझा करें",
    shareText: (asc: string, moon: string, star: string) => `मेरी कुंडली: लग्न ${asc}, राशि ${moon}, नक्षत्र ${star}। दिव्यस्य पर बनी।`,
    report: {
      title: "कुंडली रिपोर्ट", for: (n: string) => `${n} के लिए`, born: "जन्म", place: "स्थान", planets: "ग्रह",
      planet: "ग्रह", notes: "विशेष", period: "महादशा", from: "से", until: "तक",
      method: (ay: number, prec: string) => `स्विस एफ़ेमेरिस से गणना, लाहिड़ी अयनांश ${ay}°, ${prec}।`,
    },
  },
};
export type KT = typeof T.en;

