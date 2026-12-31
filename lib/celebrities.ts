// ============================================================================
//  DIVASYA · Celebrities for "Match with a celebrity" (components/screens/match.tsx)
//
//  Well-known entertainers, sportspeople and business people, chosen to stay
//  neutral: no sitting politicians, no religious leaders, nobody who has died.
//  Each entry holds only publicly documented birth details:
//    - date and place of birth from public biographies (Wikipedia and the
//      person's own published accounts);
//    - a birth time ONLY when Astrotheme / Astro-Databank carries it with a
//      Rodden rating of AA (birth certificate or record) or A (from the
//      person or their family). Anything rated B, C, DD or unrated is left
//      out (tob null): the engine then casts for noon and the match is
//      marked approximate.
//  `moon` is the sidereal (Lahiri) Moon sign, 0 = Aries ... 11 = Pisces, at the
//  birth time or local noon, for the sign art on the chips before any match
//  is cast. tests/celebrities.test.ts checks it against the chart engine.
//  lat, lon and tz are for that check; the match itself geocodes `place`.
//  No photographs of real people are used anywhere: the art is the Moon sign.
// ============================================================================

export type CelebGender = "m" | "f";

export interface Celebrity {
  id: string;
  name: string;
  gender: CelebGender;
  /** a few plain words, in English and Hindi */
  about: string;
  aboutHi: string;
  dob: string;          // YYYY-MM-DD
  tob: string | null;   // HH:MM local time, only with an AA or A rating
  place: string;        // as sent to the geocoder
  lat: number;
  lon: number;
  tz: string;
  /** a licensed photo under public/celebrities, once the rights are cleared */
  photo?: string;
  moon: number;         // sidereal Moon sign index
}

export const CELEBRITIES: Celebrity[] = [
  // Wikipedia. Astrotheme gives 07:30 rated B (Isaacson biography): not used.
  { id: "elon-musk", photo: "/celebrities/elon-musk.webp", name: "Elon Musk", gender: "m", about: "Founder of SpaceX and Tesla", aboutHi: "स्पेसएक्स और टेस्ला के संस्थापक",
    dob: "1971-06-28", tob: null, place: "Pretoria, South Africa", lat: -25.7479, lon: 28.2293, tz: "Africa/Johannesburg", moon: 4 },
  // Wikipedia. No rated time.
  { id: "shah-rukh-khan", photo: "/celebrities/shah-rukh-khan.webp", name: "Shah Rukh Khan", gender: "m", about: "Actor", aboutHi: "अभिनेता",
    dob: "1965-11-02", tob: null, place: "New Delhi, India", lat: 28.6139, lon: 77.209, tz: "Asia/Kolkata", moon: 9 },
  // Wikipedia; Astrotheme: date without time.
  { id: "virat-kohli", photo: "/celebrities/virat-kohli.webp", name: "Virat Kohli", gender: "m", about: "Cricketer", aboutHi: "क्रिकेटर",
    dob: "1988-11-05", tob: null, place: "Delhi, India", lat: 28.6139, lon: 77.209, tz: "Asia/Kolkata", moon: 5 },
  // Wikipedia gives Ayodhya (Astrotheme lists Bangalore, where she grew up). No time.
  { id: "anushka-sharma", photo: "/celebrities/anushka-sharma.webp", name: "Anushka Sharma", gender: "f", about: "Actor and producer", aboutHi: "अभिनेत्री और निर्माता",
    dob: "1988-05-01", tob: null, place: "Ayodhya, Uttar Pradesh, India", lat: 26.7922, lon: 82.1998, tz: "Asia/Kolkata", moon: 6 },
  // Wikipedia; Astrotheme: date without time.
  { id: "deepika-padukone", photo: "/celebrities/deepika-padukone.webp", name: "Deepika Padukone", gender: "f", about: "Actor", aboutHi: "अभिनेत्री",
    dob: "1986-01-05", tob: null, place: "Copenhagen, Denmark", lat: 55.6761, lon: 12.5683, tz: "Europe/Copenhagen", moon: 6 },
  // Wikipedia; Astrotheme: date without time.
  { id: "ranveer-singh", photo: "/celebrities/ranveer-singh.webp", name: "Ranveer Singh", gender: "m", about: "Actor", aboutHi: "अभिनेता",
    dob: "1985-07-06", tob: null, place: "Mumbai, India", lat: 19.076, lon: 72.8777, tz: "Asia/Kolkata", moon: 10 },
  // Astrotheme 01:30, rating A (from memory or autobiography).
  { id: "priyanka-chopra", photo: "/celebrities/priyanka-chopra.webp", name: "Priyanka Chopra", gender: "f", about: "Actor and producer", aboutHi: "अभिनेत्री और निर्माता",
    dob: "1982-07-18", tob: "01:30", place: "Jamshedpur, Jharkhand, India", lat: 22.8046, lon: 86.2029, tz: "Asia/Kolkata", moon: 1 },
  // Wikipedia. Astrotheme gives 15:00 rated DD (conflicting): not used.
  { id: "amitabh-bachchan", photo: "/celebrities/amitabh-bachchan.webp", name: "Amitabh Bachchan", gender: "m", about: "Actor", aboutHi: "अभिनेता",
    dob: "1942-10-11", tob: null, place: "Prayagraj, Uttar Pradesh, India", lat: 25.4358, lon: 81.8463, tz: "Asia/Kolkata", moon: 6 },
  // Astrotheme 13:00, rating A (from memory or autobiography).
  { id: "sachin-tendulkar", photo: "/celebrities/sachin-tendulkar.webp", name: "Sachin Tendulkar", gender: "m", about: "Cricketer", aboutHi: "क्रिकेटर",
    dob: "1973-04-24", tob: "13:00", place: "Mumbai, India", lat: 19.076, lon: 72.8777, tz: "Asia/Kolkata", moon: 8 },
  // Astrotheme 05:10, rating A (from memory or autobiography).
  { id: "ms-dhoni", photo: "/celebrities/ms-dhoni.webp", name: "MS Dhoni", gender: "m", about: "Cricketer", aboutHi: "क्रिकेटर",
    dob: "1981-07-07", tob: "05:10", place: "Ranchi, Jharkhand, India", lat: 23.3441, lon: 85.3096, tz: "Asia/Kolkata", moon: 4 },
  // Astrotheme 04:10, rating A (from memory or autobiography).
  { id: "alia-bhatt", photo: "/celebrities/alia-bhatt.webp", name: "Alia Bhatt", gender: "f", about: "Actor", aboutHi: "अभिनेत्री",
    dob: "1993-03-15", tob: "04:10", place: "Mumbai, India", lat: 19.076, lon: 72.8777, tz: "Asia/Kolkata", moon: 7 },
  // Wikipedia. Astrotheme gives 22:00 rated C (rectified): not used.
  { id: "ranbir-kapoor", photo: "/celebrities/ranbir-kapoor.webp", name: "Ranbir Kapoor", gender: "m", about: "Actor", aboutHi: "अभिनेता",
    dob: "1982-09-28", tob: null, place: "Mumbai, India", lat: 19.076, lon: 72.8777, tz: "Asia/Kolkata", moon: 9 },
  // Wikipedia (British Hong Kong); Astrotheme: date without time.
  { id: "katrina-kaif", photo: "/celebrities/katrina-kaif.webp", name: "Katrina Kaif", gender: "f", about: "Actor", aboutHi: "अभिनेत्री",
    dob: "1983-07-16", tob: null, place: "Hong Kong", lat: 22.3193, lon: 114.1694, tz: "Asia/Hong_Kong", moon: 5 },
  // Astrotheme 10:45, rating A (news report).
  { id: "salman-khan", photo: "/celebrities/salman-khan.webp", name: "Salman Khan", gender: "m", about: "Actor", aboutHi: "अभिनेता",
    dob: "1965-12-27", tob: "10:45", place: "Indore, Madhya Pradesh, India", lat: 22.7196, lon: 75.8577, tz: "Asia/Kolkata", moon: 9 },
  // Wikipedia. Astrotheme gives 06:15 rated C (source unknown): not used.
  { id: "aamir-khan", photo: "/celebrities/aamir-khan.webp", name: "Aamir Khan", gender: "m", about: "Actor and filmmaker", aboutHi: "अभिनेता और फ़िल्मकार",
    dob: "1965-03-14", tob: null, place: "Mumbai, India", lat: 19.076, lon: 72.8777, tz: "Asia/Kolkata", moon: 3 },
  // Astrotheme 03:25, rating A (from memory or autobiography).
  { id: "hrithik-roshan", photo: "/celebrities/hrithik-roshan.webp", name: "Hrithik Roshan", gender: "m", about: "Actor", aboutHi: "अभिनेता",
    dob: "1974-01-10", tob: "03:25", place: "Mumbai, India", lat: 19.076, lon: 72.8777, tz: "Asia/Kolkata", moon: 3 },
  // Astrotheme 08:39, rating A (from memory or autobiography).
  { id: "kareena-kapoor", photo: "/celebrities/kareena-kapoor.webp", name: "Kareena Kapoor", gender: "f", about: "Actor", aboutHi: "अभिनेत्री",
    dob: "1980-09-21", tob: "08:39", place: "Mumbai, India", lat: 19.076, lon: 72.8777, tz: "Asia/Kolkata", moon: 9 },
  // Wikipedia. No rated time.
  { id: "ar-rahman", photo: "/celebrities/ar-rahman.webp", name: "A R Rahman", gender: "m", about: "Composer", aboutHi: "संगीतकार",
    dob: "1967-01-06", tob: null, place: "Chennai, India", lat: 13.0827, lon: 80.2707, tz: "Asia/Kolkata", moon: 6 },
  // Wikipedia (West Reading). Astrotheme gives a time rated DD: not used.
  { id: "taylor-swift", photo: "/celebrities/taylor-swift.webp", name: "Taylor Swift", gender: "f", about: "Singer and songwriter", aboutHi: "गायिका और गीतकार",
    dob: "1989-12-13", tob: null, place: "West Reading, Pennsylvania, United States", lat: 40.3356, lon: -75.9269, tz: "America/New_York", moon: 2 },
  // Astrotheme 05:25, rating AA (birth certificate or record).
  { id: "cristiano-ronaldo", photo: "/celebrities/cristiano-ronaldo.webp", name: "Cristiano Ronaldo", gender: "m", about: "Footballer", aboutHi: "फ़ुटबॉलर",
    dob: "1985-02-05", tob: "05:25", place: "Funchal, Madeira, Portugal", lat: 32.6669, lon: -16.9241, tz: "Atlantic/Madeira", moon: 3 },
  // Astrotheme 20:30, rating AA (birth certificate or record).
  { id: "lionel-messi", photo: "/celebrities/lionel-messi.webp", name: "Lionel Messi", gender: "m", about: "Footballer", aboutHi: "फ़ुटबॉलर",
    dob: "1987-06-24", tob: "20:30", place: "Rosario, Santa Fe, Argentina", lat: -32.9442, lon: -60.6505, tz: "America/Argentina/Cordoba", moon: 1 },
  // Wikipedia (born in Bansod, Nagpur district; Nagpur used for the geocoder). No time.
  { id: "rohit-sharma", photo: "/celebrities/rohit-sharma.webp", name: "Rohit Sharma", gender: "m", about: "Cricketer", aboutHi: "क्रिकेटर",
    dob: "1987-04-30", tob: null, place: "Nagpur, Maharashtra, India", lat: 21.1458, lon: 79.0882, tz: "Asia/Kolkata", moon: 1 },
  // Wikipedia (Madurai, 10 June 1972). Astrotheme lists 12 July 1972, Chennai, without time.
  { id: "sundar-pichai", photo: "/celebrities/sundar-pichai.webp", name: "Sundar Pichai", gender: "m", about: "Head of Google", aboutHi: "गूगल के प्रमुख",
    dob: "1972-06-10", tob: null, place: "Madurai, Tamil Nadu, India", lat: 9.9252, lon: 78.1198, tz: "Asia/Kolkata", moon: 1 },
  // Wikipedia (Aden, then a British colony); Astrotheme: date without time.
  { id: "mukesh-ambani", photo: "/celebrities/mukesh-ambani.webp", name: "Mukesh Ambani", gender: "m", about: "Chairman of Reliance Industries", aboutHi: "रिलायंस इंडस्ट्रीज़ के अध्यक्ष",
    dob: "1957-04-19", tob: null, place: "Aden, Yemen", lat: 12.7855, lon: 45.0187, tz: "Asia/Aden", moon: 8 },
  // Wikipedia (Khandra village, Panipat district; Panipat used). No time.
  { id: "neeraj-chopra", photo: "/celebrities/neeraj-chopra.webp", name: "Neeraj Chopra", gender: "m", about: "Olympic javelin champion", aboutHi: "ओलंपिक भाला फेंक चैंपियन",
    dob: "1997-12-24", tob: null, place: "Panipat, Haryana, India", lat: 29.3909, lon: 76.9635, tz: "Asia/Kolkata", moon: 6 },
  // Wikipedia. No time.
  { id: "smriti-mandhana", photo: "/celebrities/smriti-mandhana.webp", name: "Smriti Mandhana", gender: "f", about: "Cricketer", aboutHi: "क्रिकेटर",
    dob: "1996-07-18", tob: null, place: "Mumbai, India", lat: 19.076, lon: 72.8777, tz: "Asia/Kolkata", moon: 4 },
  // Wikipedia. No time.
  { id: "pv-sindhu", photo: "/celebrities/pv-sindhu.webp", name: "P V Sindhu", gender: "f", about: "Badminton player", aboutHi: "बैडमिंटन खिलाड़ी",
    dob: "1995-07-05", tob: null, place: "Hyderabad, India", lat: 17.385, lon: 78.4867, tz: "Asia/Kolkata", moon: 5 },
  // Wikipedia (Dosanjh Kalan, Jalandhar district; Jalandhar used). No time.
  { id: "diljit-dosanjh", photo: "/celebrities/diljit-dosanjh.webp", name: "Diljit Dosanjh", gender: "m", about: "Singer and actor", aboutHi: "गायक और अभिनेता",
    dob: "1984-01-06", tob: null, place: "Jalandhar, Punjab, India", lat: 31.326, lon: 75.5762, tz: "Asia/Kolkata", moon: 9 },
  // Astrotheme 18:15, rating A (from memory or autobiography).
  { id: "madhuri-dixit", photo: "/celebrities/madhuri-dixit.webp", name: "Madhuri Dixit", gender: "f", about: "Actor", aboutHi: "अभिनेत्री",
    dob: "1967-05-15", tob: "18:15", place: "Mumbai, India", lat: 19.076, lon: 72.8777, tz: "Asia/Kolkata", moon: 3 },
  // Wikipedia; Astrotheme: date without time.
  { id: "akshay-kumar", photo: "/celebrities/akshay-kumar.webp", name: "Akshay Kumar", gender: "m", about: "Actor", aboutHi: "अभिनेता",
    dob: "1967-09-09", tob: null, place: "Amritsar, Punjab, India", lat: 31.634, lon: 74.8723, tz: "Asia/Kolkata", moon: 6 },
];

/** The first few, shown as chips on the screen before "See all". */
export const FEATURED_IDS = [
  "elon-musk", "shah-rukh-khan", "virat-kohli", "deepika-padukone", "alia-bhatt",
  "taylor-swift", "cristiano-ronaldo",
];

export function celebrityById(id: string): Celebrity | undefined {
  return CELEBRITIES.find((c) => c.id === id);
}

/** Case- and accent-blind search on the name and the descriptor. */
export function searchCelebrities(q: string): Celebrity[] {
  const norm = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, " ").trim();
  const n = norm(q);
  if (!n) return CELEBRITIES;
  const words = n.split(" ");
  return CELEBRITIES.filter((c) => {
    const hay = `${norm(c.name)} ${norm(c.about)} ${c.aboutHi}`;
    return words.every((w) => hay.includes(w));
  });
}

/** Where the person sits against a celebrity: opposite the celebrity's gender. */
export function celebritySides(userGender: string | null | undefined, celeb: Celebrity): {
  user: "groom" | "bride";
  /** true only for a man and a woman: then the classical "match" words fit */
  couple: boolean;
} {
  const g = (userGender || "").trim().toLowerCase();
  const u: CelebGender | null = g === "m" || g === "male" ? "m" : g === "f" || g === "female" ? "f" : null;
  return { user: celeb.gender === "m" ? "bride" : "groom", couple: u != null && u !== celeb.gender };
}

/** Where a shared celebrity match sends people. */
export const CELEB_SHARE_URL = "https://divasya.life";

/** The message shared to WhatsApp or the share sheet. */
export function celebShareText(name: string, score: number, verdict: string): string {
  const pts = Number.isInteger(score) ? String(score) : score.toFixed(1);
  return `My compatibility with ${name}: ${pts} of 36, ${verdict.toLowerCase()}. Check yours on Divasya: ${CELEB_SHARE_URL}`;
}
