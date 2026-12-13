// ============================================================================
//  DIVASYA · Gita for Kids
//
//  All 18 chapters retold for a 6 to 10 year old: what each chapter teaches,
//  told only inside the Gita's own frame (Krishna and Arjuna on the chariot at
//  Kurukshetra), warm and never frightening. Each chapter carries one verse to
//  remember; its Sanskrit and meaning come from public/gita.json at runtime, so
//  no Sanskrit is retyped here. `simple` is that verse in a child's words.
//
//  Every string is plain English, one phrase per string, so the app's
//  translator can match it whole.
// ============================================================================

export type KidsChapter = {
  n: number;
  /** the traditional chapter name; shown untranslated */
  name: string;
  /** a title a child can hold on to */
  title: string;
  /** the story, one paragraph per string */
  story: string[];
  /** "What we learn": one line */
  lesson: string;
  /** the verse to remember, "chapter.verse" */
  verse: string;
  /** that verse in simple words */
  simple: string;
};

export const GITA_KIDS: KidsChapter[] = [
  {
    n: 1,
    name: "Arjuna Vishada Yoga",
    title: "Arjuna feels sad",
    story: [
      "Long ago, on a wide field called Kurukshetra, two big armies stood facing each other. Prince Arjuna was the finest archer in the land, and his dear friend Krishna was driving his chariot, pulled by shining white horses.",
      "“Krishna, please take my chariot into the middle,” said Arjuna. “I want to see everyone.” Krishna gently guided the horses forward.",
      "Arjuna looked across the field. There stood his teachers, his grandfather Bhishma, his cousins and his old friends. His heart felt heavy. His hands began to tremble, and his bow slipped from his fingers. “I don't know what is right any more,” he said softly, and he sat down in the chariot, sad and confused.",
      "Krishna did not scold him. He listened with a kind smile. Sometimes even the bravest people feel lost, and that is just when a true friend stays close. And so the Gita begins.",
    ],
    lesson: "It is okay to feel sad or confused. Share your feelings with someone who loves you.",
    verse: "1.1",
    simple: "King Dhritarashtra asks Sanjaya to tell him what happened at Kurukshetra, the field of dharma.",
  },
  {
    n: 2,
    name: "Sankhya Yoga",
    title: "The light that never goes out",
    story: [
      "Arjuna folded his hands. “Krishna, you are my teacher. Please tell me what to do.” Krishna smiled and began to teach.",
      "“Arjuna, deep inside every living being there is a light called the atma, the soul. Our bodies change, from baby to child to grown-up, but this light inside never fades. Nothing can break it, wet it or blow it away.”",
      "Then Krishna told him something very useful. “Do your work as well as you can, with all your heart. But don't worry about the prize. The trying is your job, and the result will come in its own time.”",
      "“Be like a calm lake,” Krishna said. “Happy days and hard days come and go, just like summer and winter. A steady heart stays peaceful through them all, like the ocean that stays still while rivers keep flowing in.”",
      "Arjuna listened carefully, and little by little his heart began to feel lighter.",
    ],
    lesson: "Do your very best, and let go of worrying about the result.",
    verse: "2.47",
    simple: "Your job is to do your work well. The result is not in your hands, so don't worry about it, and never stop trying.",
  },
  {
    n: 3,
    name: "Karma Yoga",
    title: "Helping makes the world go round",
    story: [
      "Arjuna asked, “Krishna, if wisdom is so important, why must I act at all? Can't I just sit and think?”",
      "Krishna said, “Nobody can stay without doing anything, not even for a moment. Even breathing is a kind of work! Look at the world around you. The sun shines every day for everyone. The rain falls on every field. Everything in nature gives, and so everything grows.”",
      "“The best work,” Krishna said, “is work done as a gift, not just for ourselves. When we help at home, share with friends and look after others, the whole world becomes a happier place.”",
      "Then he added, “People watch what good people do, and they copy it. If you are kind, others learn kindness from you. I have nothing left to gain in all the worlds, and still I keep working, to show everyone the way.”",
      "Arjuna nodded. He wanted to be someone others could learn from.",
    ],
    lesson: "Do your work happily and for others too. Your good example teaches the people around you.",
    verse: "3.21",
    simple: "Whatever a good person does, others follow. People copy the example they set.",
  },
  {
    n: 4,
    name: "Jnana Karma Sannyasa Yoga",
    title: "Krishna's promise",
    story: [
      "Krishna said, “Arjuna, long, long ago, I taught this same wisdom to Surya, the Sun.”",
      "Arjuna's eyes went wide. “But Krishna, you were born only a few years before me, and the Sun is so very old! How can that be?”",
      "Krishna laughed gently. “You and I have both lived many, many times before. I remember all of those lives, but you do not.”",
      "Then he made a beautiful promise. “Whenever goodness grows weak in the world and wrong things grow strong, I come again. I come to protect good people and to set things right.”",
      "“And there is something more,” Krishna said. “Wisdom is like a strong boat. Even if your troubles feel as big as an ocean, wisdom can carry you safely across. So ask questions, learn from wise teachers, and listen with a humble heart.”",
      "Arjuna felt comforted. Krishna was not only his friend. He was looking after the whole world.",
    ],
    lesson: "Keep learning and asking good questions. God always looks after goodness in the world.",
    verse: "4.7",
    simple: "Whenever goodness grows weak and wrong things grow strong, I come into the world to help.",
  },
  {
    n: 5,
    name: "Karma Sannyasa Yoga",
    title: "Like a lotus leaf",
    story: [
      "Arjuna was still puzzled. “Krishna, which is better: to stop doing things and sit quietly, or to keep on working?”",
      "Krishna said, “Both paths can lead to God. But doing your work with a peaceful heart is easier, and it is better.”",
      "Then he asked Arjuna to picture a lotus leaf floating on a pond. “The lotus leaf lives right in the water, yet the drops roll off it like little pearls. It never gets soggy. Be like that leaf. Do your work in the world, but don't let greed, anger or worry stick to you. Offer everything you do to God.”",
      "“Wise people look at everyone with the same kind eyes,” Krishna said, “a learned teacher, a gentle cow, a big elephant, even a little puppy. The same light shines in all of them.”",
      "“And remember,” he smiled, “I am the friend of every living being. Whoever knows this finds peace.”",
    ],
    lesson: "Do good work and stay peaceful inside, like a lotus leaf that water cannot wet.",
    verse: "5.10",
    simple: "Someone who offers their work to God and does not cling to it stays pure, just as water rolls off a lotus leaf.",
  },
  {
    n: 6,
    name: "Dhyana Yoga",
    title: "Taming the monkey mind",
    story: [
      "Krishna taught Arjuna how to sit quietly. “Find a clean, peaceful spot. Sit up straight and comfortable. Close your eyes and let your breath grow slow and gentle.”",
      "Arjuna tried, but his thoughts kept jumping about, like a little monkey hopping from branch to branch. “Krishna,” he said, “my mind is as restless as the wind! How can I ever make it still?”",
      "Krishna smiled. “You are right, the mind is restless. But it can be trained, with practice, a little every day. Each time it wanders off, gently bring it back.”",
      "“Don't eat too much or too little, and don't sleep too much or too little,” he added. “A balanced life makes a calm mind. When the mind is still, it is like a lamp in a room where no wind blows. Its flame stands tall and bright.”",
      "“And remember, Arjuna,” said Krishna, “no good effort is ever wasted.”",
    ],
    lesson: "Your mind can learn to be calm. Practise a little every day, and be patient with yourself.",
    verse: "6.35",
    simple: "Yes, the mind is restless and hard to hold still. But with practice and letting go, it can be calmed.",
  },
  {
    n: 7,
    name: "Jnana Vijnana Yoga",
    title: "Pearls on a thread",
    story: [
      "Krishna said, “Arjuna, now I will tell you how I am in everything.”",
      "“Think of a necklace of pearls. You see the shiny pearls, but a thread runs through them all, holding them together. I am like that thread. I run through everything in the world.”",
      "“I am the cool taste in water. I am the light of the sun and the glow of the moon. I am the sweet fragrance of the earth and the warmth in fire. I am the sacred sound Om.”",
      "Krishna explained that earth, water, fire, air and sky, and even our thoughts, all come from him. “People come to me for many reasons,” he said. “Some are in trouble, some are curious, some need help, and some want to know the truth. Each one is good, and I welcome them all.”",
      "Arjuna looked at the world with new eyes. Every bright and lovely thing seemed to whisper Krishna's name.",
    ],
    lesson: "God is in everything around us: in water, in sunlight and in every living being.",
    verse: "7.7",
    simple: "There is nothing higher than me. Everything rests on me, like pearls strung on a thread.",
  },
  {
    n: 8,
    name: "Akshara Brahma Yoga",
    title: "Remember me always",
    story: [
      "Arjuna had many questions, and Krishna answered every one with patience. “What is the greatest truth of all?” Arjuna asked. Krishna said, “It is Brahman, the Supreme, which never ends and never fades.”",
      "Then Krishna shared a secret. “What you think about again and again is what you become. Think of good things, and you grow good. So remember me at all times: while you work, while you play and while you rest. Saying Om and thinking of me keeps your heart pure.”",
      "Krishna told Arjuna about time on a giant scale. “One day of Lord Brahma, the creator, lasts a thousand ages! When his day begins, the whole world wakes up. When his night comes, everything rests. And then it all begins again.”",
      "“But I am beyond even that,” Krishna said. “Whoever remembers me always, with love, finds me very easily.”",
    ],
    lesson: "Keep God in your heart all through the day. What we think of often, we become.",
    verse: "8.14",
    simple: "If someone thinks of me always, with a heart that wanders nowhere else, they find me easily.",
  },
  {
    n: 9,
    name: "Raja Vidya Raja Guhya Yoga",
    title: "A leaf, a flower, a little water",
    story: [
      "Krishna said, “Arjuna, now I will share the king of all secrets. It is simple, and it brings great joy.”",
      "“I am the father and the mother of this whole world. I look after everyone. The whole universe rests in me, the way the wind moves about in the big open sky.”",
      "Then he said something very sweet. “You don't need gold or grand gifts to please me. If anyone offers me even a leaf, a flower, a fruit or a little water, with love, I happily accept it.”",
      "“Whatever you do,” Krishna said, “when you eat, when you give, when you pray, offer it to me. I am the same to everyone. And those who love me live in me, and I live in them.”",
      "Arjuna smiled. Even a small child could please God with a single flower, picked and offered with love. Love is the greatest gift of all.",
    ],
    lesson: "God loves the love in our gifts, not their size. Even one flower offered with love is precious.",
    verse: "9.26",
    simple: "If anyone offers me a leaf, a flower, a fruit or water with love, I gladly accept it.",
  },
  {
    n: 10,
    name: "Vibhuti Yoga",
    title: "Where Krishna shines",
    story: [
      "Arjuna said, “Krishna, how can I think of you all the time? Where should I look for you?”",
      "Krishna smiled. “Look for the best and brightest things, and you will find me there.”",
      "“Among lights, I am the shining sun. Among the lights of the night, I am the moon. Among mountains, I am the tall Himalaya, and among waters, the great ocean. Among rivers, I am the holy Ganga. Among trees, I am the peepal tree, and among animals, the lion. Among birds, I am Garuda, and among seasons, I am spring, full of flowers.”",
      "“And among the Pandava brothers,” Krishna said with a twinkle in his eye, “I am you, Arjuna!”",
      "“Wherever you see something wonderful, strong or beautiful, know that it comes from just a tiny spark of my glory. And I live in the heart of every being.”",
    ],
    lesson: "Every wonderful thing in the world is a spark of God's glory, and God lives in every heart.",
    verse: "10.20",
    simple: "I live in the heart of every living being. I am their beginning, their middle and their end.",
  },
  {
    n: 11,
    name: "Vishvarupa Darshana Yoga",
    title: "The whole universe in Krishna",
    story: [
      "Arjuna said, “Krishna, if I may, please show me your true form, the form that holds everything.”",
      "Krishna said, “Your ordinary eyes cannot see it. I will give you special divine eyes.”",
      "And then Arjuna saw something amazing. Inside Krishna was the whole universe! There were suns and moons and countless stars, rivers and mountains, gods and sages, animals and people, all shining together. The light was brighter than a thousand suns rising in the sky at once.",
      "Arjuna folded his hands and bowed. “Krishna, I used to joke with you and call you just my friend. Please forgive me. I did not know how great you are!”",
      "The vision was so enormous that Arjuna felt a little overwhelmed. “Please show me your gentle form again,” he asked.",
      "So Krishna smiled and became his kind, familiar self once more, the dear friend Arjuna loved.",
    ],
    lesson: "God is bigger than the whole universe, yet comes to us as a gentle, loving friend.",
    verse: "11.12",
    simple: "If a thousand suns rose in the sky all at once, their light might be a little like the glory of that great form.",
  },
  {
    n: 12,
    name: "Bhakti Yoga",
    title: "Who is dear to Krishna",
    story: [
      "Arjuna asked, “Krishna, who loves you in the best way?”",
      "Krishna answered, “Those who keep their hearts on me with love and trust are very dear to me.”",
      "“If you can't keep your mind on me all the time, practise a little each day. If that is hard, do your work as a gift to me. And if even that is hard, simply do good and let go of wanting rewards. There is a path for everyone.”",
      "Then Krishna described the people he loves most. “They don't hate anyone. They are friendly and kind to every creature. They are not proud, and they forgive easily. They stay calm in happy times and in hard times. They never upset others, and they don't get upset easily themselves.”",
      "“Such a person,” Krishna said softly, “is very, very dear to me.”",
      "Arjuna listened closely. These were the qualities he wanted to grow in his own heart.",
    ],
    lesson: "Be kind and friendly to everyone. A loving heart is dear to God.",
    verse: "12.13",
    simple: "One who hates no one, who is friendly and kind to all, who is not proud and who forgives easily, is dear to me.",
  },
  {
    n: 13,
    name: "Kshetra Kshetrajna Vibhaga Yoga",
    title: "The field and the knower",
    story: [
      "Krishna said, “Arjuna, your body is like a field. Just as a farmer sows seeds in a field and watches them grow, everything you do and think grows in the field of your body.”",
      "“But who knows the field? That is you, the soul inside, the one who sees and knows. And I am the knower inside every field, in every living being.”",
      "“Do you want to grow true wisdom? Then be humble. Be gentle and never hurt others. Be patient and honest. Respect your teachers, keep yourself clean, and keep your mind steady.”",
      "Krishna gave him a picture to remember. “Think of the sun. There is only one sun, yet it lights up the whole world. In the same way, the soul lights up the whole body and fills it with life.”",
      "Arjuna understood. He was not only his hands and feet. He was the bright knower inside.",
    ],
    lesson: "Your body is like a field, and you are the bright soul who knows it and looks after it.",
    verse: "13.34",
    simple: "Just as one sun lights up the whole world, the knower inside lights up the whole body.",
  },
  {
    n: 14,
    name: "Gunatraya Vibhaga Yoga",
    title: "Three kinds of moods",
    story: [
      "Krishna said, “Arjuna, inside every one of us there are three kinds of moods, mixing together like three colours.”",
      "“The first is sattva. It is bright and clear, like morning sunshine. It makes us calm, happy and eager to learn.”",
      "“The second is rajas. It is busy and restless, like a spinning top. It makes us want more and more, and we rush about without peace.”",
      "“The third is tamas. It is heavy and sleepy, like a foggy night. It makes us lazy and muddled, so we cannot see clearly.”",
      "“All three come and go,” Krishna said. “Notice which one is strong in you, and lean towards the bright one. But best of all is to love me with a steady heart. Then you rise above all three moods and stay peaceful, whatever happens.”",
      "Arjuna smiled. Now he knew how to notice his moods and choose the light.",
    ],
    lesson: "Notice your moods and lean towards the bright, calm one. Loving God lifts us above them all.",
    verse: "14.26",
    simple: "Whoever loves and serves me with steady devotion rises above all three moods and comes close to the Supreme.",
  },
  {
    n: 15,
    name: "Purushottama Yoga",
    title: "The upside-down tree",
    story: [
      "Krishna described a very unusual tree. “Imagine a giant peepal tree growing upside down! Its roots are high up in the heavens, and its branches spread down here into our world. Its leaves are the holy Vedas.”",
      "“This tree is like our busy world, with branches everywhere. People clamber about in it, chasing one thing after another. The wise learn to let go, and they find their way up to the roots, to me.”",
      "Then Krishna said, “I am the light of the sun that brightens the world. I am the glow of the moon and the brightness of fire. I hold up the earth so it can carry us all. Through the moon I make the plants juicy and good. I even help your tummy digest your food!”",
      "“Most of all, I live in everyone's heart. From me come memory and wisdom. I am the Supreme Person, Purushottama.”",
      "Arjuna marvelled. Krishna was close to him in every single thing.",
    ],
    lesson: "God holds up the whole world and lives in your heart, closer than anything else.",
    verse: "15.15",
    simple: "I live in the heart of everyone. Memory and wisdom come from me.",
  },
  {
    n: 16,
    name: "Daivasura Sampad Vibhaga Yoga",
    title: "A treasure of good qualities",
    story: [
      "Krishna said, “Arjuna, there are two kinds of qualities in the world: the godly ones that lift us up, and the unkind ones that pull us down.”",
      "“The godly qualities are like a treasure chest. Being brave. Having a pure heart. Giving to others. Telling the truth. Not hurting anyone. Staying calm instead of getting angry. Not saying unkind things about people. Being gentle, patient and forgiving, and kind to every animal and person.”",
      "“The unkind qualities are showing off, being proud, getting angry and speaking harshly.”",
      "“There are three doors that lead to trouble,” Krishna said. “They are wanting too much, anger and greed. Keep those doors closed!”",
      "Then he gave Arjuna happy news. “Don't worry, Arjuna. You were born with the godly treasure.”",
      "Arjuna felt glad, and he decided to keep those good qualities shining every day.",
    ],
    lesson: "Truth, kindness, courage and patience are real treasures. Collect a little more of them every day.",
    verse: "16.2",
    simple: "Not hurting anyone, telling the truth, staying free of anger, being peaceful, kind to all and gentle: these are godly qualities.",
  },
  {
    n: 17,
    name: "Shraddhatraya Vibhaga Yoga",
    title: "Food, words and gifts",
    story: [
      "Arjuna asked, “Krishna, people do things in so many different ways. How can we tell which way is best?”",
      "Krishna said, “Everyone has faith of some kind, and it shows in what they choose. Look at three things: food, words and gifts.”",
      "“Good food is fresh, simple and wholesome. It makes us healthy, strong and cheerful. Food that is stale, or much too spicy, can make us feel heavy or unwell.”",
      "“Good words are true, kind and helpful, and they never hurt anyone. Speaking like this is a kind of prayer.”",
      "“A good gift is given at the right time, to someone who needs it, without wanting anything back. That is the happiest kind of giving.”",
      "“And before you begin anything good,” Krishna said, “remember three holy words: Om Tat Sat. They make every good deed shine.”",
      "Arjuna nodded. Even eating, talking and sharing could bring him closer to God.",
    ],
    lesson: "Choose fresh food, true and kind words, and gifts given freely. Small daily choices shape who we become.",
    verse: "17.15",
    simple: "Words that are true, kind, helpful and never hurtful, and the reading of holy books: this is the discipline of speech.",
  },
  {
    n: 18,
    name: "Moksha Sannyasa Yoga",
    title: "Arjuna stands tall",
    story: [
      "Krishna had shared all his wisdom. Now he gathered it together, like flowers woven into a garland.",
      "“Arjuna, do your own work with love, even if it is not perfect. That is better than copying someone else's. Offer everything you do to me. I live in your heart, and I will guide you.”",
      "“Think of me, love me, bow to me, and you will surely come to me. I promise you this, because you are very dear to me. Do not be afraid. I will always take care of you.”",
      "Then Krishna said something wonderful. “I have told you everything. Now think it over carefully, and then choose what you will do.”",
      "Arjuna stood up tall. His eyes were clear and his heart was calm. “Krishna, my confusion is gone. Thanks to you, I remember who I am. I will do as you say.”",
      "And the wise Sanjaya said, “Wherever Krishna and Arjuna are together, there will always be goodness, joy and victory.”",
    ],
    lesson: "With Krishna in your heart, you can face anything bravely and calmly.",
    verse: "18.65",
    simple: "Keep your mind on me, love me, worship me and bow to me, and you will surely come to me. I promise, because you are dear to me.",
  },
];

// ---- the verse, from public/gita.json -------------------------------------

export type GitaSourceVerse = { s: string; t: string; e: string; h: string };
export type KidsVerse = { ref: string; sanskrit: string[]; translit: string[]; meaning: string };

// "धृतराष्ट्र उवाच |", "श्रीभगवानुवाच |" (the vowel joined on) and the like: who is speaking, not
// part of the verse a child learns by heart.
const SPEAKER_DEVA = /(उवाच|ुवाच)\s*\|?\s*$/;
const SPEAKER_IAST = /uvāca\s*\.?\s*$/i;

/** One verse cleaned for a child: Devanagari dandas in place of the source's
 *  pipes, no speaker line, no verse number, meaning in the content language. */
export function kidsVerse(
  verses: Record<string, GitaSourceVerse> | null | undefined,
  ref: string,
  lang: "en" | "hi",
): KidsVerse | null {
  const v = verses?.[ref];
  if (!v) return null;

  const sanskrit = v.s
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !SPEAKER_DEVA.test(l))
    .map((l) => l.replace(/\s*\|\|[^|]*\|\|\s*$/, " ॥").replace(/\s*\|\s*$/, " ।").replace(/\s*\|\s*/g, " । ").trim());

  const translit = v.t
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !SPEAKER_IAST.test(l))
    .map((l) => l.replace(/\s*\|\|[^|]*\|\|\s*$/, "").replace(/\s*\.\s*$/, "").trim())
    // the source writes the avagraha (ऽ) as ".a" inside the word: saṅgo.astu
    // is read saṅgo'stu, the elided a marked by the apostrophe
    .map((l) => l.replace(/(\S)\.a/g, "$1'"));

  let meaning = lang === "hi"
    ? v.h.replace(/^\s*।।[\d.\s]+।।\s*/, "").replace(/\s*।।\s*$/, "।").trim()
    : v.e.replace(/^\s*\d+\.\d+\s*/, "").trim();
  // the English source sometimes opens a quotation it never closes, or the reverse
  if ((meaning.match(/"/g) ?? []).length % 2 === 1) {
    meaning = meaning.startsWith('"') ? meaning.slice(1) : meaning.replace(/"(?=[^"]*$)/, "");
  }

  // a verse that runs on into the next (12.13, 16.2) ends on a comma here
  meaning = meaning.replace(/[,;:]\s*$/, ".");
  meaning = meaning.charAt(0).toUpperCase() + meaning.slice(1);

  return { ref, sanskrit, translit, meaning: meaning.trim() };
}

let source: Promise<Record<string, GitaSourceVerse> | null> | null = null;

/** The full verse text, fetched once per session (about 650 KB, so only when
 *  a chapter is opened). A failed fetch is retried on the next call. */
export function loadGitaVerses(): Promise<Record<string, GitaSourceVerse> | null> {
  if (!source) {
    source = fetch("/gita.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { verses?: Record<string, GitaSourceVerse> } | null) => d?.verses ?? null)
      .catch(() => null)
      .then((v) => { if (!v) source = null; return v; });
  }
  return source;
}
