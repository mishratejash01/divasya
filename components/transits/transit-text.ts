// Every word on the Transits screen, one language at a time, and the classical
// reading of each planet's transit counted from the natal Moon sign.

import type { GrahaId } from "../kundli/planet3d";
import type { Lang } from "../kundli/astro-text";

export type Fx = "good" | "mixed" | "careful";

// Houses from the Moon where each planet's transit helps (classical gochar).
const GOOD: Record<GrahaId, number[]> = {
  sun: [3, 6, 10, 11], moon: [1, 3, 6, 7, 10, 11], mars: [3, 6, 11], mercury: [2, 4, 6, 8, 10, 11],
  jupiter: [2, 5, 7, 9, 11], venus: [1, 2, 3, 4, 5, 8, 9, 11, 12], saturn: [3, 6, 11], rahu: [3, 6, 11], ketu: [3, 6, 11],
};
// Houses where the transit needs care, beyond the plain "not helpful" ones.
const HARD: Record<GrahaId, number[]> = {
  sun: [8, 12], moon: [8, 12], mars: [1, 7, 8, 12], mercury: [12], jupiter: [8, 12],
  venus: [6, 7], saturn: [1, 4, 8, 12], rahu: [1, 7, 8, 12], ketu: [1, 7, 8, 12],
};
export function effectOf(id: GrahaId, house: number): Fx {
  if (GOOD[id].includes(house)) return "good";
  if (HARD[id].includes(house)) return "careful";
  return "mixed";
}

type Words = {
  title: string; hint: string; moonSign: string; matters: string; back: string; share: string;
  fx: Record<Fx, string>;
  area: string[];        // the part of life each house from the Moon stands for
  areaShort: string[];   // the same, short enough for a card heading
  line: Record<Fx, string>[];
  backwards: string;
  where: (sign: string, until: string | null) => string;
  sentence: (planet: string, sign: string, area: string) => [string, string, string];
  until: { today: string; tomorrow: string; day: (weekday: string) => string; month: (m: string) => string };
  today: string;
  sade: { tag: string; off: string; offLine: (year: string) => string; offLineNone: string; on: string; onLine: Record<"rising" | "peak" | "setting", string>; eighth: string; eighthLine: string; fourth: string; fourthLine: string };
  jup: { good: (a: string) => string; slow: (a: string) => string; line: (a: string, good: boolean) => string };
  node: { good: (a: string) => string; test: (a: string) => string; line: (a: string, good: boolean, until: string) => string };
  needProfile: string; needSignIn: string; loading: string; failed: string;
  shareText: (planet: string, sign: string, fx: string) => string;
};

export const TT: Record<Lang, Words> = {
  en: {
    title: "Transits", hint: "Tap a planet", moonSign: "Your Moon sign", matters: "What matters most", back: "Back", share: "Share",
    fx: { good: "Good for you", mixed: "Mixed", careful: "Go carefully" },
    area: ["", "self and health", "money and family", "courage and siblings", "home and comfort", "love and children", "daily work", "partner and marriage", "sudden changes", "luck and travel", "career", "gains and friends", "rest and spending"],
    areaShort: ["", "health", "money", "courage", "home", "children", "daily work", "partnerships", "peace of mind", "luck", "career", "gains", "spending"],
    line: [
      { good: "", mixed: "", careful: "" },
      { good: "You feel fresh and sure of yourself.", mixed: "Energy comes and goes; keep a steady routine.", careful: "Look after your health and do not rush." },
      { good: "Savings grow and family ties feel warmer.", mixed: "Money moves in and out; plan before you spend.", careful: "Guard your savings and speak gently at home." },
      { good: "Bold steps pay off and siblings stand by you.", mixed: "Push ahead, but do not overreach.", careful: "Choose your fights carefully." },
      { good: "Comfort at home; a good time to buy for the house.", mixed: "Home life needs a little attention.", careful: "Keep calm at home and drive with care." },
      { good: "Ideas come easily and children bring joy.", mixed: "Ideas come easily; keep your temper with children.", careful: "Avoid risky bets and arguments in love." },
      { good: "Work goes smoothly and problems get solved.", mixed: "Routine work needs extra patience.", careful: "Do not overwork; watch small health troubles." },
      { good: "Partnerships feel warm and helpful.", mixed: "Give your partner time and listen well.", careful: "Be patient and clear with your partner." },
      { good: "Hidden help reaches you at the right time.", mixed: "Expect the unexpected and keep some savings aside.", careful: "Go slowly with health, money and travel." },
      { good: "Luck is with you; a good time for travel and prayer.", mixed: "Luck comes slowly, but it comes. Keep your faith.", careful: "Plans may stall; keep your faith and wait." },
      { good: "Work brings respect and progress.", mixed: "Work is busy; keep your head down.", careful: "Stay humble at work and avoid clashes." },
      { good: "Gains come in and friends help.", mixed: "Some gains, some delays; stay patient.", careful: "Gains are slow; do not lend money now." },
      { good: "Good for rest, prayer and quiet spending.", mixed: "Spending rises; sleep well.", careful: "A tired, unsettled time. Rest well." },
    ],
    backwards: "moving backwards",
    where: (sign, until) => (until ? `in ${sign}, ${until}` : `in ${sign}`),
    sentence: (planet, sign, area) => [`${planet} is moving through ${sign}, the part of your chart for `, area, ". "],
    until: { today: "until later today", tomorrow: "until tomorrow", day: (w) => `until ${w}`, month: (m) => `until ${m}` },
    today: "Today",
    sade: {
      tag: "Saturn's 7½ years",
      off: "Not running for you",
      offLine: (y) => `This long, testing stretch is not on you now. The next one begins in ${y}.`,
      offLineNone: "This long, testing stretch is not on you now.",
      on: "Running for you now",
      onLine: {
        rising: "The first stretch has begun. Work steadily and keep your spending in check.",
        peak: "The middle and heaviest stretch. Stay patient; the effort you make now lasts.",
        setting: "The last stretch. The pressure is easing; finish what you started.",
      },
      eighth: "Testing your patience",
      eighthLine: "Saturn sits in the eighth sign from your Moon. Go slowly with health and money.",
      fourth: "Weighing on your home",
      fourthLine: "Saturn sits in the fourth sign from your Moon. Keep calm at home and rest well.",
    },
    jup: {
      good: (a) => `Blessing your ${a}`,
      slow: (a) => `Quiet for your ${a}`,
      line: (a, good) => good ? `Jupiter sits in your ${a} area. A good time to grow it.` : `Jupiter sits in your ${a} area. Its help comes slowly here; keep going.`,
    },
    node: {
      good: (a) => `Helping your ${a}`,
      test: (a) => `Testing your ${a}`,
      line: (a, good, until) => good ? `Sits in your ${a} area ${until}. Sudden openings come; take them.` : `Sits in your ${a} area ${until}. Talk openly and do not rush.`,
    },
    needProfile: "Add your birth date in your profile to see your transits.",
    needSignIn: "Sign in and add your birth date to see your transits.",
    loading: "Reading today's sky…",
    failed: "Could not read today's sky.",
    shareText: (p, s, fx) => `${p} is in ${s} today: ${fx}. Seen on Divasya.`,
  },
  hi: {
    title: "गोचर", hint: "किसी ग्रह पर टैप करें", moonSign: "आपकी राशि", matters: "सबसे ज़रूरी", back: "वापस", share: "साझा करें",
    fx: { good: "आपके लिए शुभ", mixed: "मिला-जुला", careful: "सावधानी रखें" },
    area: ["", "स्वयं और स्वास्थ्य", "धन और परिवार", "साहस और भाई-बहन", "घर और सुख", "प्रेम और संतान", "रोज़ का काम", "जीवनसाथी और विवाह", "अचानक बदलाव", "भाग्य और यात्रा", "करियर", "लाभ और मित्र", "विश्राम और खर्च"],
    areaShort: ["", "स्वास्थ्य", "धन", "साहस", "घर", "संतान", "रोज़ का काम", "साझेदारी", "मन की शांति", "भाग्य", "करियर", "लाभ", "खर्च"],
    line: [
      { good: "", mixed: "", careful: "" },
      { good: "आप ताज़गी और आत्मविश्वास महसूस करेंगे।", mixed: "ऊर्जा घटती-बढ़ती रहेगी; दिनचर्या नियमित रखें।", careful: "स्वास्थ्य का ध्यान रखें और जल्दबाज़ी न करें।" },
      { good: "बचत बढ़ेगी और परिवार में अपनापन रहेगा।", mixed: "पैसा आएगा-जाएगा; खर्च से पहले योजना बनाएँ।", careful: "बचत संभालें और घर में नरमी से बोलें।" },
      { good: "साहसी कदम सफल होंगे और भाई-बहन साथ देंगे।", mixed: "आगे बढ़ें, पर सीमा से आगे नहीं।", careful: "सोच-समझकर ही किसी से उलझें।" },
      { good: "घर में सुख; घर के लिए कुछ खरीदने का अच्छा समय।", mixed: "घर पर थोड़ा ध्यान देना होगा।", careful: "घर में शांत रहें और वाहन सावधानी से चलाएँ।" },
      { good: "नए विचार आएँगे और संतान से खुशी मिलेगी।", mixed: "विचार आसानी से आएँगे; बच्चों पर गुस्सा न करें।", careful: "जोखिम के दाँव और प्रेम में बहस से बचें।" },
      { good: "काम आसानी से होगा और समस्याएँ सुलझेंगी।", mixed: "रोज़ के काम में धैर्य चाहिए।", careful: "ज़्यादा काम न करें; छोटी बीमारियों पर ध्यान दें।" },
      { good: "साझेदारी में अपनापन और सहयोग रहेगा।", mixed: "जीवनसाथी को समय दें और ध्यान से सुनें।", careful: "जीवनसाथी के साथ धैर्य और स्पष्टता रखें।" },
      { good: "सही समय पर छिपी मदद मिलेगी।", mixed: "अचानक बदलाव संभव हैं; कुछ बचत अलग रखें।", careful: "स्वास्थ्य, धन और यात्रा में धीरे चलें।" },
      { good: "भाग्य साथ है; यात्रा और पूजा का अच्छा समय।", mixed: "भाग्य धीरे आएगा, पर आएगा। आस्था रखें।", careful: "योजनाएँ रुक सकती हैं; आस्था रखें और प्रतीक्षा करें।" },
      { good: "काम में सम्मान और उन्नति मिलेगी।", mixed: "काम व्यस्त रहेगा; ध्यान लगाकर करें।", careful: "काम पर विनम्र रहें और टकराव से बचें।" },
      { good: "लाभ होगा और मित्र मदद करेंगे।", mixed: "कुछ लाभ, कुछ देरी; धैर्य रखें।", careful: "लाभ धीमा है; अभी पैसा उधार न दें।" },
      { good: "विश्राम, पूजा और शांत खर्च के लिए अच्छा।", mixed: "खर्च बढ़ेगा; नींद पूरी लें।", careful: "थका हुआ, बेचैन समय। अच्छे से आराम करें।" },
    ],
    backwards: "वक्री",
    where: (sign, until) => (until ? `${sign} में, ${until}` : `${sign} में`),
    sentence: (planet, sign, area) => [`${planet} अभी ${sign} में है, जो आपकी कुंडली में `, area, " का भाग है। "],
    until: { today: "आज तक", tomorrow: "कल तक", day: (w) => `${w} तक`, month: (m) => `${m} तक` },
    today: "आज",
    sade: {
      tag: "शनि की साढ़ेसाती",
      off: "अभी आप पर नहीं",
      offLine: (y) => `शनि की यह लंबी परीक्षा अभी आप पर नहीं है। अगली ${y} में शुरू होगी।`,
      offLineNone: "शनि की यह लंबी परीक्षा अभी आप पर नहीं है।",
      on: "अभी चल रही है",
      onLine: {
        rising: "पहला चरण शुरू हो गया है। लगन से काम करें और खर्च पर नज़र रखें।",
        peak: "बीच का और सबसे भारी चरण। धैर्य रखें; अभी की मेहनत लंबे समय तक फल देगी।",
        setting: "अंतिम चरण। दबाव कम हो रहा है; जो शुरू किया है उसे पूरा करें।",
      },
      eighth: "धैर्य की परीक्षा",
      eighthLine: "शनि आपकी राशि से आठवें भाव में है। स्वास्थ्य और धन में धीरे चलें।",
      fourth: "घर पर भार",
      fourthLine: "शनि आपकी राशि से चौथे भाव में है। घर में शांत रहें और आराम करें।",
    },
    jup: {
      good: (a) => `${a} पर कृपा`,
      slow: (a) => `${a} में धीमी गति`,
      line: (a, good) => good ? `गुरु आपके ${a} भाग में है। इसे बढ़ाने का अच्छा समय है।` : `गुरु आपके ${a} भाग में है। यहाँ इसकी मदद धीरे आती है; लगे रहें।`,
    },
    node: {
      good: (a) => `${a} में मदद`,
      test: (a) => `${a} की परीक्षा`,
      line: (a, good, until) => good ? `${until} आपके ${a} भाग में है। अचानक अवसर आएँगे; उन्हें अपनाएँ।` : `${until} आपके ${a} भाग में है। खुलकर बात करें और जल्दबाज़ी न करें।`,
    },
    needProfile: "अपना गोचर देखने के लिए प्रोफ़ाइल में जन्म तिथि जोड़ें।",
    needSignIn: "अपना गोचर देखने के लिए साइन इन करें और जन्म तिथि जोड़ें।",
    loading: "आज का आकाश पढ़ा जा रहा है…",
    failed: "आज का आकाश नहीं पढ़ा जा सका।",
    shareText: (p, s, fx) => `आज ${p} ${s} में है: ${fx}। दिव्यस्य पर देखें।`,
  },
};
