// ============================================================================
//  SACRED SITES — the 12 Jyotirlingas and the 51 Shakti Peethas.
//
//  Sources (all read 2026-12-01):
//  - Jyotirlingas: the "Twelve most sacred sites" table and the Dvadasha
//    Jyotirlinga Stotram on https://en.wikipedia.org/wiki/Jyotirlinga
//    (list per the Shiva Purana, Shatarudra Samhita 42/2-4).
//    Alternative claims: https://en.wikipedia.org/wiki/Shri_Vaijnath_Temple
//    (Parli, Beed), https://en.wikipedia.org/wiki/Bhimeswar_Dham (Dakini hill,
//    Guwahati), and the Nageshwar row of the Jyotirlinga table (Aundha, Jageshwar).
//  - Shakti Peethas: the 51-row table "इक्यावन शक्तिपीठ" on Hindi Wikipedia,
//    https://hi.wikipedia.org/wiki/साँचा:इक्यावन_शक्तिपीठ, shown on
//    https://hi.wikipedia.org/wiki/शक्ति_पीठ, which gives it as the list of the
//    Tantra Chudamani. Place, body part, Shakti and Bhairava come only from that
//    table (English renderings are ours). The modern temple named for Maps, and
//    "also identified with" notes, come from the "List of all Shakti Pith" table
//    on https://en.wikipedia.org/wiki/Shakta_pithas, used only where the match
//    is unambiguous.
//  No coordinates: neither source table gives them, and a named temple is
//  enough for Google Maps to route to.
// ============================================================================

import type { MapsPlace } from "./maps";
import type { SacredStateRef, SacredTempleRef } from "./hidden-sacred";

export type Jyotirlinga = {
  id: string;
  n: number;
  /** the temple as it is known today */
  name: string;
  /** the form of Shiva worshipped there */
  deity: string;
  town: string;
  district: string;
  state: string;
  note: string;
};

export type ShaktiPeetha = {
  id: string;
  n: number;
  /** the pitha's own name in the source, with today's temple where known */
  name: string;
  /** where the source places it */
  place: string;
  /** Indian state or country, used for grouping; UNCERTAIN_REGION when unsettled */
  region: string;
  country: string;
  bodyPart: string;
  devi: string;
  bhairava: string;
  note: string;
  uncertain: boolean;
  /** what Google Maps is asked for; absent when there is no place to route to */
  maps?: MapsPlace;
  /** true when Maps leads to the town, not to a pinpointed shrine */
  approx?: boolean;
};

export const UNCERTAIN_REGION = "Location uncertain";

export const JYOTIRLINGAS: Jyotirlinga[] = [
  { id: "somnath", n: 1, name: "Somnath Temple", deity: "Somanatha", town: "Prabhas Patan, Veraval", district: "Gir Somnath", state: "Gujarat",
    note: "Traditionally the first of the twelve; the temple was destroyed and rebuilt many times." },
  { id: "mallikarjuna", n: 2, name: "Mallikarjuna Temple", deity: "Mallikarjuna", town: "Srisailam", district: "Nandyal", state: "Andhra Pradesh",
    note: "On a hill at Srisailam, beside the shrine of the goddess Bhramaramba." },
  { id: "mahakaleshwar", n: 3, name: "Mahakaleshwar Temple", deity: "Mahakala", town: "Ujjain", district: "Ujjain", state: "Madhya Pradesh",
    note: "The south-facing lingam, held to be svayambhu (self-born)." },
  { id: "omkareshwar", n: 4, name: "Omkareshwar Temple", deity: "Omkareshwara", town: "Omkareshwar", district: "Khandwa", state: "Madhya Pradesh",
    note: "On an island in the Narmada, with the Mamaleshwar temple across the river." },
  { id: "vaidyanath", n: 5, name: "Baidyanath Temple", deity: "Vaidyanatha", town: "Deoghar", district: "Deoghar", state: "Jharkhand",
    note: "Commonly listed at Deoghar. The Vaijnath Temple at Parli, Beed district, Maharashtra, also claims to be this Jyotirlinga." },
  { id: "bhimashankar", n: 6, name: "Bhimashankar Temple", deity: "Bhimashankara", town: "Bhimashankar", district: "Pune", state: "Maharashtra",
    note: "Commonly listed where the Bhima river rises. Bhimeswar Dham on Dakini hill, Guwahati, Assam, is also held by devotees to be this Jyotirlinga." },
  { id: "rameshwaram", n: 7, name: "Ramanathaswamy Temple", deity: "Rameshwara", town: "Rameswaram", district: "Ramanathapuram", state: "Tamil Nadu",
    note: "The southernmost of the twelve, linked to Rama's worship of Shiva." },
  { id: "nageshwar", n: 8, name: "Nageshwar Temple", deity: "Nageshwara", town: "Dwarka", district: "Devbhumi Dwarka", state: "Gujarat",
    note: "Darukavana is most often placed near Dwarka. Aundha Nagnath in Hingoli, Maharashtra, and Jageshwar in Almora, Uttarakhand, also claim it." },
  { id: "kashi-vishwanath", n: 9, name: "Kashi Vishwanath Temple", deity: "Vishwanatha", town: "Varanasi", district: "Varanasi", state: "Uttar Pradesh",
    note: "On the western bank of the Ganga; Shiva as ruler of the universe." },
  { id: "trimbakeshwar", n: 10, name: "Trimbakeshwar Temple", deity: "Tryambakeshwara", town: "Trimbak", district: "Nashik", state: "Maharashtra",
    note: "Near the source of the Godavari." },
  { id: "kedarnath", n: 11, name: "Kedarnath Temple", deity: "Kedarnatha", town: "Kedarnath", district: "Rudraprayag", state: "Uttarakhand",
    note: "The northernmost of the twelve, and one of the Chota Char Dham." },
  { id: "grishneshwar", n: 12, name: "Grishneshwar Temple", deity: "Ghrishneshwara", town: "Verul, near Ellora", district: "Chhatrapati Sambhaji Nagar", state: "Maharashtra",
    note: "In Verul village, close to the Ellora caves." },
];

const IN = "India";
const p = (
  n: number, id: string, name: string, place: string, region: string, country: string,
  bodyPart: string, devi: string, bhairava: string,
  extra: { note?: string; uncertain?: boolean; maps?: MapsPlace; approx?: boolean } = {},
): ShaktiPeetha => ({
  id, n, name, place, region: extra.uncertain ? UNCERTAIN_REGION : region, country,
  bodyPart, devi, bhairava, note: extra.note ?? "", uncertain: !!extra.uncertain, maps: extra.maps, approx: extra.approx,
});

export const SHAKTI_PEETHAS: ShaktiPeetha[] = [
  p(1, "hinglaj", "Hingula (Hinglaj Mata Temple)", "About 125 km north-east of Karachi, Balochistan", "Pakistan", "Pakistan",
    "Brahmarandhra (crown of the head)", "Kottari", "Bhimalochana",
    { maps: { name: "Hinglaj Mata Temple", state: "Balochistan", country: "Pakistan" } }),
  p(2, "sharkarare", "Sharkarare", "Near Sukkur station, Pakistan", "Pakistan", "Pakistan",
    "Eye", "Mahishamardini", "Krodhisha",
    { uncertain: true, note: "The source places it near Sukkur in Pakistan, and also gives Naina Devi Temple, Bilaspur, Himachal Pradesh." }),
  p(3, "sugandha", "Sugandha", "Shikarpur, about 20 km from Barisal, on the Sondha river", "Bangladesh", "Bangladesh",
    "Nose", "Sunanda", "Tryambaka",
    { maps: { name: "Sugandha Shaktipeeth", place: "Shikarpur, Barisal", country: "Bangladesh" } }),
  p(4, "amarnath", "Amarnath", "Pahalgam, Kashmir", "Jammu and Kashmir", IN,
    "Throat", "Mahamaya", "Trisandhyeshwar",
    { maps: { name: "Amarnath Cave", place: "Pahalgam", state: "Jammu and Kashmir", country: IN } }),
  p(5, "jwalamukhi", "Jwala Ji (Jwalamukhi Temple)", "Kangra", "Himachal Pradesh", IN,
    "Tongue", "Siddhida (Ambika)", "Unmatta Bhairava",
    { maps: { name: "Jwalamukhi Temple", place: "Kangra", state: "Himachal Pradesh", country: IN } }),
  p(6, "jalandhar", "Jalandhar (Devi Talab Mandir)", "Devi Talab, near the Cantonment station, Jalandhar", "Punjab", IN,
    "Left breast", "Tripuramalini", "Bhishana",
    { maps: { name: "Devi Talab Mandir", place: "Jalandhar", state: "Punjab", country: IN } }),
  p(7, "ambaji", "Ambaji Temple", "Ambaji", "Gujarat", IN,
    "Heart", "Ambaji", "Batuk Bhairava",
    { maps: { name: "Ambaji Temple", place: "Ambaji", state: "Gujarat", country: IN } }),
  p(8, "guhyeshwari", "Guhyeshwari Temple", "Near Pashupatinath Temple, Kathmandu", "Nepal", "Nepal",
    "Both knees", "Mahashira", "Kapali",
    { note: "Some texts place the knees at a separate Mahamaya shrine in Kathmandu and give Guhyeshwari another part.",
      maps: { name: "Guhyeshwari Temple", place: "Kathmandu", country: "Nepal" } }),
  p(9, "manas", "Manas", "A stone slab near Mount Kailash and Lake Manasarovar", "Tibet (China)", "Tibet (China)",
    "Right hand", "Dakshayani", "Amar",
    { maps: { name: "Lake Manasarovar", place: "Ngari", country: "China" }, approx: true }),
  p(10, "biraja", "Biraja", "Utkal (Jajpur)", "Odisha", IN,
    "Navel", "Vimala", "Jagannath",
    { note: "The source names Biraja; its Shakti and Bhairava match the Vimala shrine in the Jagannath temple, Puri, which some lists use.",
      maps: { name: "Biraja Temple", place: "Jajpur", state: "Odisha", country: IN } }),
  p(11, "muktinath", "Muktinath Temple", "On the Gandaki river, Nepal", "Nepal", "Nepal",
    "Head", "Gandaki Chandi", "Chakrapani",
    { maps: { name: "Muktinath Temple", place: "Mustang", country: "Nepal" } }),
  p(12, "bahula", "Bahula", "Ketugram on the Ajay river, 8 km from Katwa, Purba Bardhaman", "West Bengal", IN,
    "Left arm", "Bahula", "Bhiruka",
    { maps: { name: "Bahula Temple", place: "Ketugram, Purba Bardhaman", state: "West Bengal", country: IN } }),
  p(13, "ujani", "Ujani (Mangal Chandika)", "16 km from Guskara station, Purba Bardhaman", "West Bengal", IN,
    "Right wrist", "Mangal Chandika", "Kapilambar",
    { maps: { name: "Mangal Chandika Temple", place: "Ujani, Purba Bardhaman", state: "West Bengal", country: IN } }),
  p(14, "tripura-sundari", "Tripura Sundari Temple", "Matabari hill near Radhakishorepur, Udaipur", "Tripura", IN,
    "Right foot", "Tripura Sundari", "Tripuresha",
    { maps: { name: "Tripura Sundari Temple", place: "Udaipur", state: "Tripura", country: IN } }),
  p(15, "chattal", "Chattal (Chandranath)", "Chandranath hill near Sitakunda station, Chittagong", "Bangladesh", "Bangladesh",
    "Right arm", "Bhavani", "Chandrashekhar",
    { maps: { name: "Chandranath Temple", place: "Sitakunda, Chittagong", country: "Bangladesh" } }),
  p(16, "trisrota", "Trisrota (Bhramari Devi)", "Salbari village, Jalpaiguri", "West Bengal", IN,
    "Left foot", "Bhramari", "Ambar",
    { maps: { name: "Bhramari Devi Temple", place: "Jalpaiguri", state: "West Bengal", country: IN } }),
  p(17, "kamakhya", "Kamagiri (Kamakhya Temple)", "Nilachal hill, Guwahati", "Assam", IN,
    "Yoni", "Kamakhya", "Umananda",
    { maps: { name: "Kamakhya Temple", place: "Guwahati", state: "Assam", country: IN } }),
  p(18, "jogadya", "Jugadya (Jogadya)", "Khirgram, Purba Bardhaman", "West Bengal", IN,
    "Big toe of the right foot", "Jugadya", "Ksheerkhandak",
    { maps: { name: "Jogadya Temple", place: "Khirgram, Purba Bardhaman", state: "West Bengal", country: IN } }),
  p(19, "kalighat", "Kalipeeth (Kalighat)", "Kalighat, Kolkata", "West Bengal", IN,
    "Toe of the right foot", "Kalika", "Nakulisha",
    { maps: { name: "Kalighat Kali Temple", place: "Kolkata", state: "West Bengal", country: IN } }),
  p(20, "prayag", "Prayag", "The Sangam, Prayagraj", "Uttar Pradesh", IN,
    "Finger", "Lalita", "Bhava",
    { note: "Also identified with Alopi Devi Mandir near the Sangam.",
      maps: { name: "Triveni Sangam", place: "Prayagraj", state: "Uttar Pradesh", country: IN }, approx: true }),
  p(21, "jayanti", "Jayanti", "Kalajor, Bhorbhog village, Jaintia, Sylhet", "Bangladesh", "Bangladesh",
    "Left thigh", "Jayanti", "Kramadishwar",
    { note: "Also identified with the Nartiang Durga Temple, Meghalaya, India.",
      maps: { name: "Jayanti Shaktipeeth", place: "Jaintiapur, Sylhet", country: "Bangladesh" }, approx: true }),
  p(22, "kirit", "Kirit (Kiriteswari)", "Kiritkona village, 3 km from Lalbagh Court Road station, Murshidabad", "West Bengal", IN,
    "Crown", "Vimala", "Samvarta",
    { maps: { name: "Kiriteswari Temple", place: "Murshidabad", state: "West Bengal", country: IN } }),
  p(23, "manikarnika", "Manikarnika (Vishalakshi)", "Manikarnika Ghat, Kashi, Varanasi", "Uttar Pradesh", IN,
    "Earring", "Vishalakshi and Manikarni", "Kala Bhairava",
    { maps: { name: "Vishalakshi Temple", place: "Varanasi", state: "Uttar Pradesh", country: IN } }),
  p(24, "kanyashram", "Kanyashram (Kanyakumari)", "Bhadrakali and Kumari temple, Kanyakumari", "Tamil Nadu", IN,
    "Back", "Shravani", "Nimisha",
    { maps: { name: "Kanyakumari Bhagavathy Amman Temple", place: "Kanyakumari", state: "Tamil Nadu", country: IN } }),
  p(25, "kurukshetra", "Kurukshetra (Bhadrakali)", "Kurukshetra", "Haryana", IN,
    "Heel", "Savitri", "Sthanu",
    { maps: { name: "Bhadrakali Temple", place: "Kurukshetra", state: "Haryana", country: IN } }),
  p(26, "manibandh", "Manibandh", "Gayatri hill near Pushkar, Ajmer", "Rajasthan", IN,
    "Both wrists", "Gayatri", "Sarvananda",
    { maps: { name: "Manibandh Shaktipeeth", place: "Pushkar", state: "Rajasthan", country: IN } }),
  p(27, "shri-shail", "Shri Shail (Mahalakshmi)", "Jainpur village, 3 km north-east of Sylhet town", "Bangladesh", "Bangladesh",
    "Neck", "Mahalakshmi", "Shambharananda",
    { maps: { name: "Mahalakshmi Temple", place: "Jainpur, Sylhet", country: "Bangladesh" } }),
  p(28, "kanchi-kankalitala", "Kanchi (Kankalitala)", "On the Kopai river, 4 km north-east of Bolpur station, Birbhum", "West Bengal", IN,
    "Bone", "Devagarbha", "Ruru",
    { maps: { name: "Kankalitala Temple", place: "Bolpur, Birbhum", state: "West Bengal", country: IN } }),
  p(29, "kalmadhav", "Kalmadhav", "A cave on the Son river, Amarkantak", "Madhya Pradesh", IN,
    "Left buttock", "Kali", "Asitanga",
    { maps: { name: "Amarkantak", state: "Madhya Pradesh", country: IN }, approx: true }),
  p(30, "shondesh", "Shondesh (Narmada)", "At the source of the Narmada, Amarkantak", "Madhya Pradesh", IN,
    "Right buttock", "Narmada", "Bhadrasena",
    { maps: { name: "Narmada Udgam Temple", place: "Amarkantak", state: "Madhya Pradesh", country: IN } }),
  p(31, "ramgiri", "Ramgiri", "Chitrakoot, on the Jhansi to Manikpur railway line", "Uttar Pradesh", IN,
    "Right breast", "Shivani", "Chanda",
    { maps: { name: "Chitrakoot", state: "Uttar Pradesh", country: IN }, approx: true }),
  p(32, "vrindavan", "Vrindavan", "Bhuteshwar Mahadev Temple, near Mathura", "Uttar Pradesh", IN,
    "Locks of hair (chudamani)", "Uma", "Bhutesha",
    { note: "Also identified with the Katyayani Peeth in Vrindavan.",
      maps: { name: "Bhuteshwar Mahadev Temple", place: "Mathura", state: "Uttar Pradesh", country: IN } }),
  p(33, "shuchi", "Shuchi (Suchindram)", "Suchindram, 11 km from Kanyakumari on the Thiruvananthapuram road", "Tamil Nadu", IN,
    "Upper teeth", "Narayani", "Samhara",
    { maps: { name: "Suchindram Temple", place: "Suchindram", state: "Tamil Nadu", country: IN } }),
  p(34, "panchsagar", "Panchsagar", "Not known", "", "Unknown",
    "Lower teeth", "Varahi", "Maharudra",
    { uncertain: true, note: "The source gives no location. Some lists place it at Panchsagar near Champawat, Uttarakhand." }),
  p(35, "karatoya", "Karatoyatat (Bhabanipur)", "Bhabanipur village, 28 km from Sherpur, Bogra", "Bangladesh", "Bangladesh",
    "Left anklet", "Aparna", "Vamana",
    { maps: { name: "Bhabanipur Shaktipeeth", place: "Sherpur, Bogra", country: "Bangladesh" } }),
  p(36, "shri-parvat", "Shri Parvat", "Ladakh, or Srisailam, Andhra Pradesh", "", IN,
    "Right anklet", "Shri Sundari", "Sundarananda",
    { uncertain: true, note: "The source places it in Ladakh, and gives Srisailam, Andhra Pradesh, as another belief." }),
  p(37, "vibhash", "Vibhash (Bargabhima)", "Tamluk, Purba Medinipur", "West Bengal", IN,
    "Left ankle", "Kapalini (Bhimarupa)", "Sharvananda",
    { maps: { name: "Bargabhima Temple", place: "Tamluk", state: "West Bengal", country: IN } }),
  p(38, "prabhas", "Prabhas", "4 km from Veraval station, near the Somnath temple", "Gujarat", IN,
    "Stomach", "Chandrabhaga", "Vakratunda",
    { maps: { name: "Prabhas Patan", place: "Veraval", state: "Gujarat", country: IN }, approx: true }),
  p(39, "bhairav-parvat", "Bhairav Parvat (Avanti)", "Bhairav hill on the Shipra, Ujjain", "Madhya Pradesh", IN,
    "Upper lip", "Avanti", "Lambakarna",
    { maps: { name: "Bhairav Parvat", place: "Ujjain", state: "Madhya Pradesh", country: IN }, approx: true }),
  p(40, "janasthan", "Janasthan", "Godavari valley, Nashik", "Maharashtra", IN,
    "Chin", "Bhramari", "Vikritaksha",
    { note: "Also identified with the Saptashrungi temple near Nashik.",
      maps: { name: "Nashik", state: "Maharashtra", country: IN }, approx: true }),
  p(41, "sarvashail", "Sarvashail (Godavaritir)", "Kotilingeshwar temple on the Godavari, Rajahmundry", "Andhra Pradesh", IN,
    "Cheek", "Rakini or Vishweshwari", "Vatsanabha or Dandapani",
    { maps: { name: "Kotilingeswara Temple", place: "Rajahmundry", state: "Andhra Pradesh", country: IN } }),
  p(42, "birat", "Birat", "Near Bharatpur", "Rajasthan", IN,
    "Toes of the left foot", "Ambika", "Amriteshwar",
    { maps: { name: "Bharatpur", state: "Rajasthan", country: IN }, approx: true }),
  p(43, "ratnavali", "Ratnavali", "On the Ratnakar river, Khanakul, Hooghly", "West Bengal", IN,
    "Right shoulder", "Kumari", "Shiva",
    { maps: { name: "Ratnavali Shaktipeeth", place: "Khanakul, Hooghly", state: "West Bengal", country: IN }, approx: true }),
  p(44, "mithila", "Mithila", "Near Janakpur station, on the India and Nepal border", "Nepal", "Nepal",
    "Left shoulder", "Uma", "Mahodara",
    { maps: { name: "Janakpur", country: "Nepal" }, approx: true }),
  p(45, "nalhati", "Nalhati", "Near Nalhati station, Birbhum", "West Bengal", IN,
    "Bone of the foot", "Kalika", "Yogesha",
    { maps: { name: "Nalateswari Temple", place: "Nalhati", state: "West Bengal", country: IN } }),
  p(46, "karnat", "Karnat", "Not known", "", "Unknown",
    "Both ears", "Jayadurga", "Abhiru",
    { uncertain: true, note: "The source gives no location for this pitha." }),
  p(47, "bakreshwar", "Vakreshwar (Bakreshwar)", "On the Paphara river, 7 km from Dubrajpur station, Birbhum", "West Bengal", IN,
    "Between the eyebrows", "Mahishamardini", "Vakranatha",
    { maps: { name: "Bakreshwar Temple", place: "Birbhum", state: "West Bengal", country: IN } }),
  p(48, "jeshoreshwari", "Yashor (Jeshoreshwari)", "Ishwaripur, in the old Khulna district", "Bangladesh", "Bangladesh",
    "Palms and soles", "Yashoreshwari", "Chanda",
    { maps: { name: "Jeshoreshwari Kali Temple", place: "Ishwaripur", country: "Bangladesh" } }),
  p(49, "attahas", "Attahas", "2 km from Labhpur station, Birbhum", "West Bengal", IN,
    "Lips", "Phullara", "Vishvesha",
    { maps: { name: "Attahas Temple", place: "Labhpur, Birbhum", state: "West Bengal", country: IN } }),
  p(50, "nandipur", "Nandipur (Nandikeshwari)", "A banyan tree in the temple court, Sainthia, Birbhum", "West Bengal", IN,
    "Necklace", "Nandini", "Nandikeshwar",
    { maps: { name: "Nandikeshwari Temple", place: "Sainthia", state: "West Bengal", country: IN } }),
  p(51, "lanka", "Lanka", "Not known; one view places it at Trincomalee", "Sri Lanka", "Sri Lanka",
    "Anklet", "Indrakshi", "Rakshaseshwar",
    { uncertain: true, note: "The source calls the site unknown; one view puts it at Trincomalee, near Koneswaram, where only a pillar remains. Others name Nainativu." }),
];

/** Maps destination for a Jyotirlinga. */
export function jyotirlingaMaps(j: Jyotirlinga): MapsPlace {
  return { name: j.name, place: j.town, state: j.state, country: "India" };
}

/** Maps destination for a Peetha, or null when its site is not settled. */
export function peethaMaps(s: ShaktiPeetha): MapsPlace | null {
  return s.uncertain ? null : s.maps ?? null;
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** True when every word of the query appears somewhere in the fields. */
export function matchesQuery(fields: (string | undefined)[], query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = fold(fields.filter(Boolean).join(" \u0001 "));
  return words.every((w) => hay.includes(w));
}

export function searchJyotirlingas(list: Jyotirlinga[], q: string): Jyotirlinga[] {
  return list.filter((j) => matchesQuery([j.name, j.deity, j.town, j.district, j.state], q));
}

export function searchPeethas(list: ShaktiPeetha[], q: string): ShaktiPeetha[] {
  return list.filter((s) =>
    matchesQuery([s.name, s.place, s.region, s.country, s.devi, s.bhairava, s.bodyPart, s.maps?.name], q));
}

export type PeethaGroup = { region: string; items: ShaktiPeetha[] };

/** Indian states A to Z, then other countries A to Z, then the unsettled ones. */
export function groupPeethas(list: ShaktiPeetha[]): PeethaGroup[] {
  const map = new Map<string, ShaktiPeetha[]>();
  for (const s of list) map.set(s.region, [...(map.get(s.region) ?? []), s]);
  const rank = (g: PeethaGroup) => (g.region === UNCERTAIN_REGION ? 2 : g.items[0].country === "India" ? 0 : 1);
  return [...map.entries()]
    .map(([region, items]) => ({ region, items: [...items].sort((a, b) => a.n - b.n) }))
    .sort((a, b) => rank(a) - rank(b) || a.region.localeCompare(b.region));
}

/* ---------- The Hidden Sacred (lib/hidden-sacred.ts) ---------- */

export type HiddenSacredHit = { state: SacredStateRef; temple: SacredTempleRef };

/** Temples across every state matching the query. That data has no deity
 *  field, so a deity is found through the temple's name and essence. An empty
 *  query returns nothing: the screen shows its state shelf instead. */
export function searchHiddenSacred(states: SacredStateRef[], q: string): HiddenSacredHit[] {
  if (!q.trim()) return [];
  const hits: HiddenSacredHit[] = [];
  for (const state of states)
    for (const temple of state.temples)
      if (matchesQuery([temple.name, temple.place, state.name, temple.essence], q)) hits.push({ state, temple });
  return hits;
}

/** Maps destination for a Hidden Sacred temple; many have no place, so the state carries it. */
export function hiddenTempleMaps(state: SacredStateRef, temple: SacredTempleRef): MapsPlace {
  return { name: temple.name, place: temple.place, state: state.name, country: "India" };
}
