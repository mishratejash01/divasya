// ============================================================================
//  DIVASYA · Panchang vocabulary, for the interface dictionaries
//
//  The panchang, calendar and muhurta engines and their APIs return names as
//  data ("Shukla Chaturdashi", "Rohini", "Udveg"), so no screen spells them
//  out as text. They are listed here, exactly as they are displayed, so
//  scripts/i18n-extract.mjs turns each into a dictionary key and the
//  interface translator (components/i18n-dom.tsx) can swap them — whole, or
//  inside a line such as "{0} until {1}" (lib/i18n/translate.ts translates a
//  template's values when they are entries of their own).
//
//  Sources: lib/panchang.ts, lib/panchang/catalog.ts and the Supabase
//  reference tables behind it, lib/panchang/muhurta.ts, lib/calendar/
//  (regional.ts, rules.ts, types.ts), app/api/panchang, app/api/muhurta.
//  Keep the spellings identical to what those return.
// ============================================================================

export const PAKSHAS = ["Shukla", "Krishna", "Shukla Paksha", "Krishna Paksha"];

/** The fifteen tithi names; the 15th is Purnima in Shukla, Amavasya in Krishna. */
export const TITHIS = [
  "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami",
  "Ashtami", "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi",
  "Purnima", "Amavasya",
];

/** "Paksha Tithi" as app/api/panchang (home.tithiDisplay), lib/panchang.ts and
 *  app/api/muhurta build them. */
export const TITHI_DISPLAY = [
  "Shukla Pratipada", "Shukla Dwitiya", "Shukla Tritiya", "Shukla Chaturthi", "Shukla Panchami",
  "Shukla Shashthi", "Shukla Saptami", "Shukla Ashtami", "Shukla Navami", "Shukla Dashami",
  "Shukla Ekadashi", "Shukla Dwadashi", "Shukla Trayodashi", "Shukla Chaturdashi", "Shukla Purnima",
  "Krishna Pratipada", "Krishna Dwitiya", "Krishna Tritiya", "Krishna Chaturthi", "Krishna Panchami",
  "Krishna Shashthi", "Krishna Saptami", "Krishna Ashtami", "Krishna Navami", "Krishna Dashami",
  "Krishna Ekadashi", "Krishna Dwadashi", "Krishna Trayodashi", "Krishna Chaturdashi", "Krishna Amavasya",
];

/** The plain-English lunar day of components/panchang/core.ts (tithiShort,
 *  tithiLong, tithiNext), built there from an ordinal, so listed in full. */
export const LUNAR_DAY_SHORT = [
  "1st waxing", "2nd waxing", "3rd waxing", "4th waxing", "5th waxing", "6th waxing", "7th waxing",
  "8th waxing", "9th waxing", "10th waxing", "11th waxing", "12th waxing", "13th waxing", "14th waxing",
  "1st waning", "2nd waning", "3rd waning", "4th waning", "5th waning", "6th waning", "7th waning",
  "8th waning", "9th waning", "10th waning", "11th waning", "12th waning", "13th waning", "14th waning",
  "Full moon", "New moon",
];
export const LUNAR_DAY_LONG = [
  "1st day of the waxing moon", "2nd day of the waxing moon", "3rd day of the waxing moon",
  "4th day of the waxing moon", "5th day of the waxing moon", "6th day of the waxing moon",
  "7th day of the waxing moon", "8th day of the waxing moon", "9th day of the waxing moon",
  "10th day of the waxing moon", "11th day of the waxing moon", "12th day of the waxing moon",
  "13th day of the waxing moon", "14th day of the waxing moon",
  "1st day of the waning moon", "2nd day of the waning moon", "3rd day of the waning moon",
  "4th day of the waning moon", "5th day of the waning moon", "6th day of the waning moon",
  "7th day of the waning moon", "8th day of the waning moon", "9th day of the waning moon",
  "10th day of the waning moon", "11th day of the waning moon", "12th day of the waning moon",
  "13th day of the waning moon", "14th day of the waning moon",
  "Full moon day", "New moon day",
];
export const LUNAR_DAY_NEXT = [
  "the 2nd day", "the 3rd day", "the 4th day", "the 5th day", "the 6th day", "the 7th day",
  "the 8th day", "the 9th day", "the 10th day", "the 11th day", "the 12th day", "the 13th day",
  "the 14th day", "the 1st day of the waxing moon", "the 1st day of the waning moon",
  "the full moon", "the new moon",
];

/** "Udveg until 12:14 AM": the current period as Home, Panchang and Calendar
 *  print it (the last two join "until" from their own word table, so the line
 *  only becomes a key here). */
export const untilLine = (name: string, time: string) => `${name} until ${time}`;

export const NAKSHATRA_LIST = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya",
  "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati",
  "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana",
  "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
];

export const YOGA_LIST = [
  "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda", "Sukarma", "Dhriti",
  "Shula", "Ganda", "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra", "Siddhi", "Vyatipata",
  "Variyana", "Parigha", "Shiva", "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma", "Indra", "Vaidhriti",
];

export const KARANA_LIST = [
  "Bava", "Balava", "Kaulava", "Taitila", "Garaja", "Vanija", "Vishti",
  "Shakuni", "Chatushpada", "Naga", "Kimstughna",
];

/** Choghadiya periods (lib/panchang.ts, lib/panchang/muhurta.ts). */
export const CHOGHADIYA_LIST = ["Udveg", "Char", "Labh", "Amrit", "Kaal", "Shubh", "Rog"];

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Vaara names: the Supabase vaaras table and the lib/panchang.ts spellings. */
export const VAARAS = [
  "Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara",
  "Ravivaar", "Somvaar", "Mangalvaar", "Budhvaar", "Guruvaar", "Shukravaar", "Shanivaar",
];

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
/** Short months as en-IN prints them ("Sept", not "Sep") and as en-GB does. */
export const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Sept", "Oct", "Nov", "Dec"];

/** Lunar months: catalog (hindu_months), lib/panchang.ts and every regional system. */
export const HINDU_MONTHS = [
  "Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada",
  "Ashwina", "Kartika", "Margashirsha", "Pausha", "Magha", "Phalguna",
  "Ashwin", "Kartik",
  // gujarati
  "Vaishakh", "Jeth", "Ashadh", "Shravan", "Bhadarvo", "Aso", "Kartak", "Magshar", "Posh", "Maha", "Fagan",
  // marathi
  "Bhadrapad", "Paush", "Magh", "Phalgun",
  // telugu
  "Chaitram", "Vaisakham", "Jyeshtam", "Ashadham", "Sravanam", "Bhadrapadam", "Aswayujam",
  "Karthikam", "Margasiram", "Pushyam", "Magham", "Phalgunam",
  // kannada
  "Ashwayuja", "Karthika", "Margashira", "Pushya",
  // tamil (solar)
  "Chithirai", "Vaikasi", "Aani", "Aadi", "Avani", "Purattasi", "Aippasi", "Karthigai",
  "Margazhi", "Thai", "Maasi", "Panguni",
  // malayalam (solar)
  "Medam", "Edavam", "Mithunam", "Karkidakam", "Chingam", "Kanni", "Thulam", "Vrischikam",
  "Dhanu", "Makaram", "Kumbham", "Meenam",
];

/** An adhika (extra) lunar month, as lib/calendar/regional.ts and the Panchang screen show it. */
export const adhikaMonth = (m: string) => `Adhika ${m}`;
export const adhikaSuffix = (m: string) => `${m} (Adhika)`;

export const ERAS = ["Vikram Samvat", "Shalivahana Shaka", "Shaka", "Kollam"];
export const vikramYear = (y: number) => `Vikram Samvat ${y}`;
export const shalivahanaYear = (y: number) => `Shalivahana Shaka ${y}`;
export const shakaYear = (y: number) => `Shaka ${y}`;
export const kollamYear = (y: number) => `Kollam ${y}`;

/** The 60 samvatsaras, lib/calendar/regional.ts spellings (the catalog's are in source-db.json). */
export const SAMVATSARA_LIST = [
  "Prabhava", "Vibhava", "Shukla", "Pramoda", "Prajapati", "Angirasa", "Shrimukha", "Bhava", "Yuva", "Dhatri",
  "Ishvara", "Bahudhanya", "Pramathi", "Vikrama", "Vrisha", "Chitrabhanu", "Svabhanu", "Tarana", "Parthiva", "Vyaya",
  "Sarvajit", "Sarvadhari", "Virodhi", "Vikriti", "Khara", "Nandana", "Vijaya", "Jaya", "Manmatha", "Durmukhi",
  "Hevilambi", "Vilambi", "Vikari", "Sharvari", "Plava", "Shubhakrit", "Shobhakrit", "Krodhi", "Vishvavasu", "Parabhava",
  "Plavanga", "Kilaka", "Saumya", "Sadharana", "Virodhikrit", "Paridhavi", "Pramadi", "Ananda", "Rakshasa", "Nala",
  "Pingala", "Kalayukti", "Siddharthi", "Raudra", "Durmati", "Dundubhi", "Rudhirodgari", "Raktakshi", "Krodhana", "Akshaya",
];

/** Observances as lib/calendar/rules.ts names them, and the home vrat line (app/api/panchang). */
export const OBSERVANCES = [
  "Ekadashi", "Pradosh Vrat", "Purnima", "Amavasya", "Sankashti Chaturthi", "Vinayaka Chaturthi",
  "Masik Shivaratri", "Kalashtami", "Purnima Vrat", "Somvati Amavasya", "Shani Amavasya",
  "Ravi Pradosh", "Soma Pradosh", "Bhauma Pradosh", "Budha Pradosh", "Guru Pradosh", "Shukra Pradosh", "Shani Pradosh",
  "Kamada Ekadashi", "Mohini Ekadashi", "Nirjala Ekadashi", "Devshayani Ekadashi", "Shravana Putrada Ekadashi",
  "Parsva Ekadashi", "Papankusha Ekadashi", "Devutthana Ekadashi", "Mokshada Ekadashi", "Pausha Putrada Ekadashi",
  "Jaya Ekadashi", "Amalaki Ekadashi", "Papamochani Ekadashi", "Varuthini Ekadashi", "Apara Ekadashi",
  "Yogini Ekadashi", "Kamika Ekadashi", "Aja Ekadashi", "Indira Ekadashi", "Rama Ekadashi", "Utpanna Ekadashi",
  "Saphala Ekadashi", "Shattila Ekadashi", "Vijaya Ekadashi", "Padmini Ekadashi", "Parama Ekadashi",
];

/** Calendar alternate-day notes (lib/calendar/rules.ts). */
export const OBSERVANCE_NOTES = [
  "Second day, kept by Vaishnavas and those who fast both days",
  "Gauna and Vaishnava Ekadashi",
];
