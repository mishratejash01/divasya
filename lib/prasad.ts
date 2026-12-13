// ============================================================================
//  DIVASYA · Prasad per deity (My Mandir, "Offer Prasad")
//
//  The traditional bhog each deity in the Mandir is offered: two to four items,
//  the ones most sources agree on. Where traditions differ (and they differ by
//  region and family), the most widely cited items were chosen, and nothing
//  that does not belong in a family app is listed (no bhang, no animal
//  offerings, though some sources name them).
//
//  Sources, all read on 1 December 2026:
//  - General lists: vedicfeed.com/naivedhya-favorite-food-offerings-to-gods ;
//    thequint.com/news/india/the-divine-guide-to-the-gods-most-beloved-foods ;
//    boldsky.com/yoga-spirituality/faith-mysticism/2018/gods-and-their-favourite-foods-122385.html
//  - Hanuman: outlookindia.com/brand-studio/traditional-offerings-to-lord-hanuman-prasad-from-boondi-to-vada-mala
//  - Krishna: outlookindia.com/brand-studio/janmashtami-2024-5-must-have-bhog-dishes-for-krishna
//  - Radha-Krishna: slurrp.com/article/radha-ashtami-exploring-the-significance-of-the-festival-and-special-bhog-to-make-at-home-1724855133687
//  - Shiva: slurrp.com/article/mahashivratri-2026-what-to-offer-as-bhog-to-lord-shiva-1770814909234
//  - Durga: republicworld.com/lifestyle/navratri-2025-why-poori-suji-halwa-and-sukhe-kale-chane-are-a-must-on-ashtami
//  - Lakshmi: slurrp.com/article/diwali-2023-why-is-kheel-batasha-considered-auspicious-1699245602922
//  - Vishnu: hindutone.com/spirituality/guruvar-the-sacred-thursday-complete-guide-to-rituals-vishnu-puja-brihaspati-worship-fasting-for-hindus-in-india-and-across-the-world/
//  - Ram: indianhealthyrecipes.com/panakam-chalimidi-vadapappu-sri-rama-navami-recipes/
//  - Saraswati: outlookindia.com/brand-studio/basant-panchami-bhog-five-sacred-offerings-dear-to-goddess-saraswati
//  - Surya: en.wikipedia.org/wiki/Chhath
//  - Shani: hindu-blog.com/2023/01/food-offering-to-shani-bhagavan-saturn.html
//  - Kartikeya: en.wikipedia.org/wiki/Palani_Panchamirtham ;
//    chitrasfoodbook.com/2016/11/thinai-urundaifoxtail-millet-honey.html
//  - Kali: hindu-blog.com/2022/10/main-food-offerings-goddess-kali-bengal.html
//
//  Visuals: an Iconify icon, an illustration from public/, or "laddoo", which
//  the Mandir draws itself (no emoji or illustration of a laddoo exists).
// ============================================================================

export interface PrasadItem {
  /** unique across every deity */
  id: string;
  name: string;
  /** one short line: what it is */
  note: string;
  /** an Iconify icon name, e.g. "fluent-emoji-flat:butter" */
  icon?: string;
  /** a path under public/, e.g. "/illustrations/modak.png" */
  img?: string;
  /** drawn by the Mandir itself; tint is the sweet's colour */
  drawn?: { kind: "laddoo"; tint: string };
}

const LADDOO = {
  motichoor: { kind: "laddoo", tint: "#F08A1C" },
  boondi: { kind: "laddoo", tint: "#F2A33A" },
  besan: { kind: "laddoo", tint: "#D9A042" },
  til: { kind: "laddoo", tint: "#7A5232" },
  rice: { kind: "laddoo", tint: "#E7C27A" },
  millet: { kind: "laddoo", tint: "#D8B25E" },
} as const;

export const PRASAD_BY_DEITY: Record<string, PrasadItem[]> = {
  ganesha: [
    { id: "ganesha-modak", name: "Modak", note: "Rice flour dumpling filled with coconut and jaggery", img: "/illustrations/modak.png" },
    { id: "ganesha-motichoor-laddoo", name: "Motichoor laddoo", note: "Fine boondi pressed into a laddoo", drawn: LADDOO.motichoor },
  ],
  hanuman: [
    { id: "hanuman-boondi-laddoo", name: "Boondi laddoo", note: "Gram flour pearls in sugar syrup", drawn: LADDOO.boondi },
    { id: "hanuman-gur-chana", name: "Jaggery and roasted chana", note: "Simple, strengthening, and offered with love", icon: "fluent-emoji-flat:beans" },
    { id: "hanuman-banana", name: "Bananas", note: "Fresh fruit, among his best loved offerings", icon: "fluent-emoji-flat:banana" },
  ],
  krishna: [
    { id: "krishna-makhan-mishri", name: "Makhan-mishri", note: "Fresh white butter with rock sugar", icon: "fluent-emoji-flat:butter" },
    { id: "krishna-panchamrit", name: "Panchamrit with tulsi", note: "Milk, curd, ghee, honey and sugar, with a tulsi leaf", icon: "fluent-emoji-flat:glass-of-milk" },
    { id: "krishna-dhaniya-panjiri", name: "Dhaniya panjiri", note: "Roasted coriander, ghee, sugar and dry fruits", icon: "fluent-emoji-flat:bowl-with-spoon" },
  ],
  radhakrishna: [
    { id: "radhakrishna-malpua", name: "Malpua", note: "Sweet pancakes soaked in syrup", icon: "fluent-emoji-flat:pancakes" },
    { id: "radhakrishna-kheer", name: "Kheer", note: "Rice slow cooked in milk with cardamom", icon: "fluent-emoji-flat:custard" },
    { id: "radhakrishna-makhan-mishri", name: "Makhan-mishri", note: "Fresh white butter with rock sugar", icon: "fluent-emoji-flat:butter" },
  ],
  shiva: [
    { id: "shiva-panchamrit", name: "Panchamrit", note: "Milk, curd, honey, sugar and ghee", icon: "fluent-emoji-flat:glass-of-milk" },
    { id: "shiva-thandai", name: "Thandai", note: "Cooling milk with almonds and spices", icon: "fluent-emoji-flat:cup-with-straw" },
    { id: "shiva-makhana-kheer", name: "Makhana kheer", note: "Fox nuts simmered in milk", icon: "fluent-emoji-flat:custard" },
  ],
  durga: [
    { id: "durga-sooji-halwa", name: "Sooji halwa", note: "Semolina roasted in ghee, the Ashtami bhog", icon: "fluent-emoji-flat:bowl-with-spoon" },
    { id: "durga-puri-chana", name: "Puri and kala chana", note: "Served with the halwa at Kanya Pujan", icon: "fluent-emoji-flat:flatbread" },
    { id: "durga-kheer", name: "Kheer", note: "Devi payasa, rice cooked in milk", icon: "fluent-emoji-flat:custard" },
    { id: "durga-coconut", name: "Coconut", note: "A whole coconut for the Mother", icon: "fluent-emoji-flat:coconut" },
  ],
  lakshmi: [
    { id: "lakshmi-kheer", name: "Kheer", note: "Rice, milk and sugar with cardamom and saffron", icon: "fluent-emoji-flat:custard" },
    { id: "lakshmi-kheel-batashe", name: "Kheel and batashe", note: "Puffed rice and sugar drops, the Diwali offering", icon: "fluent-emoji-flat:cooked-rice" },
    { id: "lakshmi-shrifal", name: "Shrifal (coconut)", note: "The fruit of Shri, for abundance", icon: "fluent-emoji-flat:coconut" },
  ],
  vishnu: [
    { id: "vishnu-besan-laddoo", name: "Besan laddoo", note: "A yellow sweet, dear to him on Thursdays", drawn: LADDOO.besan },
    { id: "vishnu-banana", name: "Bananas", note: "His favourite fruit on Guruvar", icon: "fluent-emoji-flat:banana" },
    { id: "vishnu-panchamrit", name: "Panchamrit with tulsi", note: "Milk, curd, honey, sugar and ghee, with tulsi", icon: "fluent-emoji-flat:glass-of-milk" },
  ],
  ram: [
    { id: "ram-panakam", name: "Panakam", note: "Cooling jaggery water with pepper and cardamom", icon: "fluent-emoji-flat:teacup-without-handle" },
    { id: "ram-vadapappu", name: "Vadapappu", note: "Soaked moong dal, offered on Rama Navami", icon: "fluent-emoji-flat:beans" },
    { id: "ram-chalimidi", name: "Chalimidi", note: "Rice flour sweetened with jaggery", drawn: LADDOO.rice },
  ],
  saraswati: [
    { id: "saraswati-kesari-halwa", name: "Kesari halwa", note: "Semolina with ghee and saffron", icon: "fluent-emoji-flat:bowl-with-spoon" },
    { id: "saraswati-boondi-laddoo", name: "Boondi laddoo", note: "A yellow sweet for Basant Panchami", drawn: LADDOO.boondi },
    { id: "saraswati-meethe-chawal", name: "Meethe chawal", note: "Sweet yellow rice with saffron", icon: "fluent-emoji-flat:cooked-rice" },
  ],
  surya: [
    { id: "surya-thekua", name: "Thekua", note: "Wheat, jaggery and ghee, the Chhath offering", icon: "fluent-emoji-flat:cookie" },
    { id: "surya-kasar", name: "Kasar laddoo", note: "Rice flour and jaggery", drawn: LADDOO.rice },
    { id: "surya-rasiya", name: "Rasiya", note: "Kheer sweetened with jaggery", icon: "fluent-emoji-flat:custard" },
  ],
  shani: [
    { id: "shani-til-laddoo", name: "Til laddoo", note: "Black sesame with jaggery", drawn: LADDOO.til },
    { id: "shani-urad-khichdi", name: "Urad dal khichdi", note: "Rice with black lentils and ghee", icon: "fluent-emoji-flat:pot-of-food" },
    { id: "shani-til-rice", name: "Sesame rice", note: "Rice mixed with sesame seeds", icon: "fluent-emoji-flat:cooked-rice" },
  ],
  kartikeya: [
    { id: "kartikeya-panchamirtham", name: "Panchamirtham", note: "Banana, jaggery, ghee, honey and cardamom, as at Palani", icon: "fluent-emoji-flat:honey-pot" },
    { id: "kartikeya-thinai-maavu", name: "Thenum thinai maavu", note: "Millet flour and honey, the offering Valli gave him", drawn: LADDOO.millet },
  ],
  kali: [
    { id: "kali-khichuri", name: "Bhoger khichuri", note: "Rice and moong dal, the heart of the bhog", icon: "fluent-emoji-flat:pot-of-food" },
    { id: "kali-labra", name: "Labra", note: "Mixed vegetables of the season", icon: "fluent-emoji-flat:curry-rice" },
    { id: "kali-payesh", name: "Payesh", note: "Rice pudding that closes the bhog", icon: "fluent-emoji-flat:custard" },
  ],
};

/** For a deity the list does not know yet (the catalog is database driven). */
export const DEFAULT_PRASAD: PrasadItem[] = [
  { id: "common-kheer", name: "Kheer", note: "Rice slow cooked in milk", icon: "fluent-emoji-flat:custard" },
  { id: "common-panchamrit", name: "Panchamrit", note: "Milk, curd, ghee, honey and sugar", icon: "fluent-emoji-flat:glass-of-milk" },
  { id: "common-fruit", name: "Seasonal fruit", note: "Fresh fruit, washed and offered whole", icon: "fluent-emoji-flat:banana" },
];

export function prasadFor(deityId: string | null | undefined): PrasadItem[] {
  return (deityId && PRASAD_BY_DEITY[deityId]) || DEFAULT_PRASAD;
}
