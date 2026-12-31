"use client";

import { useEffect, useRef, useState, type ComponentType, type CSSProperties } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight, BookOpenText, CaretLeft, ChatCircleDots, Check, CheckCircle, Circle, FlowerLotus, HandHeart,
  Ear, PencilSimpleLine, Scroll, SunHorizon, Target, type IconProps,
} from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { feel, once, showJourneyComplete, showJourneyDay, showPunya } from "@/lib/feel";
import { localDay } from "@/lib/feel-moments";
import s from "./journeys.module.css";

/* ------------------------------------------------------------------ *
 * Divine Transformation Journeys — structured multi-day sadhana.
 *
 * A journey is a fixed run of days; each day carries a few titled parts
 * whose labels differ by journey (a Hanuman day has a Story, a Gita day
 * a Verse, a Shiva day a Practice). Each part is a step the devotee marks
 * as done; completing the day moves the journey on. Progress and ticked
 * steps are kept on this device.
 *
 * Colour carries meaning only: green = completed, red = today (not done
 * yet), everything else black. Each journey's soft tint is its ground.
 * ------------------------------------------------------------------ */

type Part = { label: string; text: string };
type Journey = {
  id: string;
  title: string;
  name: string; // short name shown on cards and the hero
  mantra: string; // a short sacred line, in English letters
  tint: string; // the journey's soft ground
  line: string; // the progress track on that ground
  deityId: string; // artwork: /spot/deity-<id>.webp
  days: number;
  promise: string; // one-line invitation
  seedDone: number; // days already completed on first open
  dayTitles: string[]; // one real title per day
  details: Record<number, Part[]>; // authored parts, 1-indexed
};

const JOURNEYS: Journey[] = [
  {
    id: "hanuman",
    title: "21-Day Hanuman Courage",
    name: "Hanuman Courage",
    mantra: "Om Ham Hanumate Namah",
    tint: "#FDEEE6",
    line: "#F3CDBE",
    deityId: "hanuman",
    days: 21,
    promise: "Three weeks to trade fear for the fearless heart of Bajrangbali.",
    seedDone: 4,
    dayTitles: [
      "The First Step of Faith",
      "Naming Your Fear",
      "The Strength You Forgot",
      "Rising Before the Sun",
      "Service Without Reward",
      "Crossing the Ocean",
      "Facing the Mountain",
      "The Calm in the Storm",
      "Devotion as Armour",
      "Lifting Others",
      "The Unshaken Mind",
      "Burning Away Doubt",
      "The Patience of the Brave",
      "The Roar Within",
      "Carrying the Whole Mountain",
      "The Humility of the Mighty",
      "When the Path Narrows",
      "The Heart of a Servant",
      "Fear Bows to Faith",
      "The Courage to Begin Again",
      "Ram in Every Breath",
    ],
    details: {
      1: [
        { label: "Story", text: "Before he leapt the ocean, Hanuman had forgotten his own power — until Jambavan reminded him who he was. Courage often begins with remembering." },
        { label: "Reflection", text: "What would you attempt today if you truly believed in your own strength?" },
        { label: "Meditation", text: "Sit five minutes. Breathing in, say 'Ram' within; breathing out, let your shoulders fall." },
        { label: "Action", text: "Do one small thing you have been avoiding out of fear. Only one." },
      ],
      2: [
        { label: "Story", text: "At Lanka's gate stood Lankini, the guardian of doubt. Hanuman did not argue — one steady blow, and the way opened." },
        { label: "Reflection", text: "Name the fear you meet most often. Named aloud, it loses half its size." },
        { label: "Meditation", text: "Picture the fear as a shape before you. Watch it grow smaller with every exhale." },
        { label: "Action", text: "Write one fear on paper. Read it once, then tear it up." },
      ],
      3: [
        { label: "Story", text: "The vanaras despaired at the sea's width. Hanuman alone grew until the ocean looked small — strength is a decision before it is a deed." },
        { label: "Reflection", text: "Where are you shrinking yourself to fit a fear that is smaller than you?" },
        { label: "Meditation", text: "Sit tall. With each breath imagine your chest filling with warm light, steady as a flame in still air." },
        { label: "Action", text: "Say yes to one thing today that your fear would refuse." },
      ],
      4: [
        { label: "Story", text: "Rising in the dark, Hanuman would chant Ram's name before the world awoke. The bravest hours are the quiet ones no one sees." },
        { label: "Reflection", text: "What would change if the first thing you touched each morning was your practice, not your phone?" },
        { label: "Meditation", text: "Before speaking to anyone today, take eleven slow breaths with the name 'Ram'." },
        { label: "Action", text: "Wake fifteen minutes earlier and sit in silence before the day claims you." },
      ],
      5: [
        { label: "Story", text: "Hanuman crossed the ocean, found Sita, and asked for nothing. His strength was never for himself — it was service, offered as worship." },
        { label: "Reflection", text: "Courage grown for your own sake tires quickly. Courage grown to serve never runs dry. Whom does yours serve?" },
        { label: "Meditation", text: "Sit ten minutes. On each breath, silently offer your day's effort: 'This is for you, Lord.'" },
        { label: "Action", text: "Help one person today without letting them know it was you." },
      ],
      6: [
        { label: "Story", text: "Standing on Mount Mahendra, Hanuman bowed to Ram, pressed his feet into the rock and leapt. He did not measure the whole ocean first; he simply began, with Ram's name on his lips." },
        { label: "Reflection", text: "What crossing in your life have you been measuring for so long that you have not yet begun?" },
        { label: "Meditation", text: "Sit seven minutes. With each inhale, gather your strength; with each exhale, picture one steady step forward across calm water." },
        { label: "Action", text: "Take the very first step of something you have been putting off, even if it takes only five minutes." },
      ],
      7: [
        { label: "Story", text: "Midway over the sea, the mountain Mainaka rose from the waves and offered Hanuman a place to rest. He touched it gently in thanks and flew on, for his task was not yet done." },
        { label: "Reflection", text: "Some obstacles do not block us; they invite us to stop. What comfort is quietly keeping you from your purpose?" },
        { label: "Meditation", text: "Sit eight minutes, still as a mountain. Each time you feel the urge to move or quit, breathe once and stay." },
        { label: "Action", text: "Notice one comfortable distraction today and set it aside until your most important task is finished." },
      ],
      8: [
        { label: "Story", text: "Searching Lanka by night, Hanuman went from palace to palace and could not find Sita. For a moment he despaired, then steadied his mind, bowed to Ram, and searched again until he reached the Ashoka grove." },
        { label: "Reflection", text: "When your effort fails the first time, what do you tell yourself? What would Hanuman tell you instead?" },
        { label: "Meditation", text: "Sit ten minutes. Breathe in for four counts and out for six, letting each long out-breath settle the storm inside." },
        { label: "Action", text: "Return to one task you gave up on, and give it one more honest attempt." },
      ],
      9: [
        { label: "Story", text: "Tradition tells that Hanuman once saw Sita apply vermilion for Ram's long life. At once he covered himself in it from head to toe, and Ram, moved by such love, blessed him." },
        { label: "Reflection", text: "Devotion does not make life's arrows vanish, but it changes where they land. What do you lean on when you feel exposed?" },
        { label: "Meditation", text: "Sit ten minutes chanting 'Om Ham Hanumate Namah' softly. Imagine each repetition forming a warm, golden layer around you." },
        { label: "Action", text: "Before a moment that worries you today, pause and say Hanuman's name once, slowly." },
      ],
      10: [
        { label: "Story", text: "When Ram and Lakshman came to Kishkindha, Hanuman greeted them kindly, then carried both brothers on his shoulders to meet Sugriva. His strength became the bridge that brought friends together." },
        { label: "Reflection", text: "Who around you is carrying something too heavy, alone, right now?" },
        { label: "Meditation", text: "Sit eight minutes. Bring one struggling person to mind, and with each breath send them strength and steadiness." },
        { label: "Action", text: "Call or message someone going through a hard time, and offer one practical form of help." },
      ],
      11: [
        { label: "Story", text: "Bound and brought before Ravana's throne, Hanuman stood unafraid. Calmly, he counselled the king of Lanka to return Sita to Ram and save himself." },
        { label: "Reflection", text: "Where do you lose your voice when you feel powerless? What truth would you speak if you were not afraid?" },
        { label: "Meditation", text: "Sit ten minutes with your spine straight and your gaze soft. Whenever a worry arises, silently say 'Ram' and come back to stillness." },
        { label: "Action", text: "Say one honest thing today that you would normally swallow, kindly and calmly." },
      ],
      12: [
        { label: "Story", text: "Ravana ordered Hanuman's tail set on fire to shame him. Sita prayed that the flames be cool for him, and Hanuman leapt across the rooftops, turning that fire on Lanka itself." },
        { label: "Reflection", text: "What was meant to humble you that could become the very fire that frees you?" },
        { label: "Meditation", text: "Light a lamp and gaze at its flame for seven minutes. With each exhale, picture one doubt about yourself burning away." },
        { label: "Action", text: "Write down one doubt that keeps holding you back, and beside it write one fact that proves it wrong." },
      ],
      13: [
        { label: "Story", text: "Hidden in the branches of a tree in the Ashoka grove, Hanuman waited and watched before going down to Sita. Then, so as not to frighten her, he softly told the story of Ram until she trusted him." },
        { label: "Reflection", text: "Courage is not always the leap. Where in your life does bravery mean waiting for the right moment?" },
        { label: "Meditation", text: "Sit twelve minutes without moving. When impatience rises, notice it, breathe, and let it pass like wind through leaves." },
        { label: "Action", text: "In one conversation today, listen fully before you reply, even when you are eager to speak." },
      ],
      14: [
        { label: "Story", text: "Returning from Lanka, Hanuman let out a great roar as he neared the shore. Hearing it, Jambavan and the waiting army knew at once that he had found Sita." },
        { label: "Reflection", text: "Your strength does not need to hide. What joy or victory have you kept too quiet?" },
        { label: "Meditation", text: "Sit five minutes in silence. Then chant 'Om Ham Hanumate Namah' three times aloud, letting your voice grow fuller each time, and rest in the stillness after." },
        { label: "Action", text: "Share one small victory from this journey with someone you trust." },
      ],
      15: [
        { label: "Story", text: "When Lakshman fell in battle, Hanuman flew to the Himalayas for a healing herb. Unable to tell which one it was, he lifted the entire mountain and carried it back before dawn." },
        { label: "Reflection", text: "When you do not have every answer, can you still bring everything you have?" },
        { label: "Meditation", text: "Sit ten minutes. Feel the weight of your body resting on the earth, and let the earth carry you as Hanuman carried the mountain." },
        { label: "Action", text: "Finish one task completely today instead of leaving it half done." },
      ],
      16: [
        { label: "Story", text: "In the Mahabharata, mighty Bhima found an old monkey lying across his path and ordered it to move. He could not lift even its tail, and Hanuman, revealing himself, embraced his younger brother with kindness, not pride." },
        { label: "Reflection", text: "Where has your strength made you impatient with others? What would it look like to be strong and gentle at once?" },
        { label: "Meditation", text: "Sit eight minutes with hands folded at your heart. On each breath silently say, 'All strength is Yours, none of it mine.'" },
        { label: "Action", text: "Let someone else take the credit for something today, and feel no need to correct it." },
      ],
      17: [
        { label: "Story", text: "Surasa, mother of serpents, blocked Hanuman's way over the sea and opened her mouth to swallow him. He grew larger and she grew wider, until he became as small as a thumb, darted in and out, and went on with her blessing." },
        { label: "Reflection", text: "Not every obstacle yields to force. Where would a little wisdom or flexibility open your path?" },
        { label: "Meditation", text: "Sit ten minutes. Breathe in fully, then let each out-breath become thin and slow, as if passing through a narrow gate." },
        { label: "Action", text: "Try a different approach to one problem that has not given way to pushing harder." },
      ],
      18: [
        { label: "Story", text: "Tradition tells that after Ram's coronation, Sita gave Hanuman a pearl necklace, and he broke the pearls open looking for Ram. When the court laughed, he opened his chest, and there were Ram and Sita in his heart." },
        { label: "Reflection", text: "What do you value only for what it holds? Who lives at the centre of your heart?" },
        { label: "Meditation", text: "Sit ten minutes with your attention at the centre of your chest. Breathing in, picture Ram and Sita there; breathing out, rest in that warmth." },
        { label: "Action", text: "Do one task for your family or home today with complete care, as if you were doing it for Ram." },
      ],
      19: [
        { label: "Story", text: "As a child, Hanuman saw the rising sun and, taking it for a ripe fruit, leapt into the sky to reach it. What the whole world feared, he approached with a child's trust." },
        { label: "Reflection", text: "What did you meet freely as a child that you now fear? What would that child say to you today?" },
        { label: "Meditation", text: "Sit facing the morning light for ten minutes, eyes softly closed. Breathe in its warmth, and with each exhale let one fear soften." },
        { label: "Action", text: "Do one thing today that scares you a little, with the openness of a child." },
      ],
      20: [
        { label: "Story", text: "Searching the south for Sita, Angada and his companions found nothing and sat down by the sea, ready to give up. Then the old vulture Sampati told them Sita was in Lanka, and they rose to try again." },
        { label: "Reflection", text: "Where did you give up just before help arrived? Where could you begin again now?" },
        { label: "Meditation", text: "Sit ten minutes counting twenty-one breaths, one for each day of this journey. Whenever you lose count, smile and begin again from one." },
        { label: "Action", text: "Restart one good habit you once dropped, starting small today." },
      ],
      21: [
        { label: "Story", text: "When Ram's time on earth was ending, Hanuman asked for one boon: to remain in the world as long as Ram's story is told. And so, tradition holds, he is present wherever Ram's name is sung." },
        { label: "Reflection", text: "Looking back over these twenty-one days, where have you felt Hanuman's courage rise in you?" },
        { label: "Meditation", text: "Sit fifteen minutes, letting 'Ram' ride every breath in and out. Let the name continue even after you open your eyes." },
        { label: "Action", text: "Choose one practice from this journey to keep every day, and begin it tomorrow morning." },
      ],
    },
  },
  {
    id: "gita",
    title: "28-Day Bhagavad Gita",
    name: "Bhagavad Gita",
    mantra: "Om Namo Bhagavate Vasudevaya",
    tint: "#EAF2F8",
    line: "#C7DCEA",
    deityId: "krishna",
    days: 28,
    promise: "One verse a day — Krishna's counsel on Kurukshetra, walked into your own life.",
    seedDone: 0,
    dayTitles: [
      "Arjuna's Doubt, Your Doubt",
      "The Eternal Self",
      "Action Without Attachment",
      "The Fire of Knowledge",
      "Renunciation and Work",
      "Steadying the Mind",
      "Knowing the Divine",
      "The Imperishable",
      "The Royal Secret",
      "Divine Glories",
      "The Cosmic Vision",
      "The Path of Love",
      "The Field and the Knower",
      "The Three Gunas",
      "The Eternal Tree",
      "Divine and Demonic",
      "Three Kinds of Faith",
      "Steadiness in Loss",
      "Duty as Worship",
      "The Witness Within",
      "Praise and Blame Alike",
      "Mastering Desire",
      "Faith That Steadies",
      "The Mind as Friend",
      "Seeing the One in All",
      "Letting Go of the Fruit",
      "Surrender and Peace",
      "The Song Made Yours",
    ],
    details: {
      1: [
        { label: "Verse", text: "\"Whence has this weakness come upon you at this critical hour?\" (Chapter 2, verse 2) — Krishna meets Arjuna's collapse not with pity but with a question." },
        { label: "Listen within", text: "'When the Bow Slips from Our Hands' (9 min)" },
        { label: "Challenge", text: "Notice the one moment today you want to put your 'bow' down. Stay in it a breath longer." },
        { label: "Journal", text: "What battle am I asking to be excused from? What is it really costing me?" },
      ],
      2: [
        { label: "Verse", text: "\"The wise grieve neither for the living nor the dead. Never was there a time I was not.\" (2.11–12)" },
        { label: "Listen within", text: "'The Part of You Nothing Can Touch' (11 min)" },
        { label: "Challenge", text: "When something rattles you today, ask: does this reach the self, or only the surface?" },
        { label: "Journal", text: "Name one thing I feared losing that, looked at closely, was never truly me." },
      ],
      3: [
        { label: "Verse", text: "\"You have a right to your action, never to its fruits.\" (Chapter 2, verse 47) — the whole Gita folded into a single line." },
        { label: "Listen within", text: "'Nishkaam Karma, in a Traffic Jam' (10 min)" },
        { label: "Challenge", text: "Do one task today fully, then release the outcome the moment it leaves your hands." },
        { label: "Journal", text: "Where does my peace depend on a result I cannot control?" },
      ],
      4: [
        { label: "Verse", text: "\"As a kindled fire reduces wood to ashes, the fire of knowledge burns all karma to ash.\" (Chapter 4, verse 37)" },
        { label: "Listen within", text: "'What Understanding Dissolves' (12 min)" },
        { label: "Challenge", text: "Catch one old story you tell about yourself and question whether it is still true." },
        { label: "Journal", text: "Which belief have I outgrown but still obey out of habit?" },
      ],
      5: [
        { label: "Verse", text: "\"He who works without attachment, offering his deeds to the Divine, is untouched by sin as a lotus leaf by water.\" (Chapter 5, verse 10)" },
        { label: "Listen within", text: "'The Lotus Leaf Mind' (10 min)" },
        { label: "Challenge", text: "Offer your busiest hour today silently to Krishna before you begin it." },
        { label: "Journal", text: "What would my work feel like if each task were a small offering, not a demand?" },
      ],
      6: [
        { label: "Verse", text: "\"The mind is restless, Krishna, as hard to hold as the wind.\" Krishna answers: \"It is held by steady practice and by letting go.\" (Chapter 6, verses 34 and 35)" },
        { label: "Listen within", text: "'Holding the Wind' (10 min)" },
        { label: "Challenge", text: "Each time your mind races today, take three slow breaths before you act on it." },
        { label: "Journal", text: "Where does my mind run most often when I am not watching it?" },
      ],
      7: [
        { label: "Verse", text: "\"There is nothing higher than Me, Arjuna. All this is strung on Me like pearls on a thread.\" (Chapter 7, verse 7)" },
        { label: "Listen within", text: "'The Thread Through Everything' (11 min)" },
        { label: "Challenge", text: "Krishna says He is the taste in water and the light of the sun and moon (Chapter 7, verse 8). Notice both today, and pause at each." },
        { label: "Journal", text: "Where have I been looking for the Divine far away, when it was close at hand?" },
      ],
      8: [
        { label: "Verse", text: "\"Therefore remember Me at all times, and fight.\" (Chapter 8, verse 7) — remembrance is not an escape from duty but the way through it." },
        { label: "Listen within", text: "'Remembering in the Middle of Things' (9 min)" },
        { label: "Challenge", text: "Set three quiet reminders today. Each time one comes, pause and remember Krishna for one breath." },
        { label: "Journal", text: "What in me does not change, even as my days and moods keep changing?" },
      ],
      9: [
        { label: "Verse", text: "\"Whoever offers Me with love a leaf, a flower, a fruit or a little water, that offering of a devoted heart I accept.\" (Chapter 9, verse 26)" },
        { label: "Listen within", text: "'A Leaf, a Flower, a Little Water' (10 min)" },
        { label: "Challenge", text: "Make one simple offering today, a flower or a glass of water, with your whole attention." },
        { label: "Journal", text: "What small thing could I offer each day if I stopped believing it had to be grand?" },
      ],
      10: [
        { label: "Verse", text: "\"Whatever is glorious, beautiful or mighty, know that it springs from a spark of My splendour.\" (Chapter 10, verse 41)" },
        { label: "Listen within", text: "'Sparks of Splendour' (12 min)" },
        { label: "Challenge", text: "Notice one beautiful thing today and silently say: this too is Krishna." },
        { label: "Journal", text: "Which gift in me might be a spark I have never thanked Him for?" },
      ],
      11: [
        { label: "Verse", text: "\"If the light of a thousand suns were to blaze forth at once in the sky, it might resemble the splendour of that mighty One.\" (Chapter 11, verse 12)" },
        { label: "Listen within", text: "'When Arjuna Saw Everything' (13 min)" },
        { label: "Challenge", text: "Step outside tonight and look at the sky for five minutes. Let yourself feel small and held at once." },
        { label: "Journal", text: "When have I felt part of something far larger than myself? What did it ask of me?" },
      ],
      12: [
        { label: "Verse", text: "\"One who hates no being, who is friendly and compassionate to all, free from pride, even in pain and pleasure, and forgiving: that devotee is dear to Me.\" (Chapter 12, verses 13 and 14)" },
        { label: "Listen within", text: "'Dear to Krishna' (11 min)" },
        { label: "Challenge", text: "Be patient and kind today with the one person who tests you most." },
        { label: "Journal", text: "Which of these qualities comes easily to me, and which do I most need to grow?" },
      ],
      13: [
        { label: "Verse", text: "\"This body is called the field, and the one who knows it is called the knower of the field. Know Me as the knower in all fields.\" (Chapter 13, verses 1 and 2)" },
        { label: "Listen within", text: "'The One Who Knows' (12 min)" },
        { label: "Challenge", text: "Three times today, notice a sensation in your body and quietly remember: I am the one who knows this." },
        { label: "Journal", text: "What do I usually mistake for myself that is really only the field?" },
      ],
      14: [
        { label: "Verse", text: "\"Goodness, passion and dullness, the three qualities born of nature, bind the undying self to the body.\" (Chapter 14, verse 5)" },
        { label: "Listen within", text: "'Light, Fire and Fog' (11 min)" },
        { label: "Challenge", text: "Three times today, ask yourself: am I acting from clarity, restlessness or heaviness right now?" },
        { label: "Journal", text: "Which of the three rules most of my day, and which habit feeds it?" },
      ],
      15: [
        { label: "Verse", text: "\"They speak of an eternal tree with roots above and branches below, whose leaves are the sacred hymns.\" (Chapter 15, verse 1) It is cut down, Krishna says, with the strong axe of detachment (verse 3)." },
        { label: "Listen within", text: "'Roots Above, Branches Below' (12 min)" },
        { label: "Challenge", text: "Choose one small attachment today, a habit or a craving, and go without it until evening." },
        { label: "Journal", text: "Which branch of my life am I tending so closely that I have forgotten the root?" },
      ],
      16: [
        { label: "Verse", text: "\"Fearlessness, purity of heart, generosity, self-control, truthfulness, freedom from anger and kindness to all beings\" are the wealth of one born to a divine nature. (Chapter 16, verses 1 to 3)" },
        { label: "Listen within", text: "'The Two Treasuries' (11 min)" },
        { label: "Challenge", text: "Pick one quality from this verse and practise it on purpose all day." },
        { label: "Journal", text: "Which divine quality is already growing in me, and which old habit is ready to be left behind?" },
      ],
      17: [
        { label: "Verse", text: "\"The faith of each person follows their nature. A person is made of faith; as their faith is, so are they.\" (Chapter 17, verse 3)" },
        { label: "Listen within", text: "'You Become What You Trust' (10 min)" },
        { label: "Challenge", text: "Notice where you place your trust today, in people, plans or worries, and whether it lifts you or drains you." },
        { label: "Journal", text: "If I am made of my faith, what am I becoming?" },
      ],
      18: [
        { label: "Verse", text: "\"Heat and cold, pleasure and pain come from the touch of the senses. They come and go and do not last; bear them patiently, Arjuna.\" (Chapter 2, verse 14)" },
        { label: "Listen within", text: "'They Come and They Go' (11 min)" },
        { label: "Challenge", text: "When something disappoints you today, say quietly: this too comes and goes." },
        { label: "Journal", text: "What loss am I still holding? What has stayed with me through it?" },
      ],
      19: [
        { label: "Verse", text: "\"By worshipping Him from whom all beings arise, through one's own work, a person reaches perfection.\" (Chapter 18, verse 46)" },
        { label: "Listen within", text: "'Work as Worship' (10 min)" },
        { label: "Challenge", text: "Before your main work today, fold your hands for a moment and offer it as worship." },
        { label: "Journal", text: "Which part of my daily duty do I resent? How would it change if I offered it instead?" },
      ],
      20: [
        { label: "Verse", text: "\"The one who knows the truth thinks, 'I do nothing at all,' even while seeing, hearing, walking, sleeping and breathing.\" (Chapter 5, verses 8 and 9)" },
        { label: "Listen within", text: "'The Quiet Watcher' (12 min)" },
        { label: "Challenge", text: "For one ordinary task today, eating or walking, watch yourself do it as if from a little distance." },
        { label: "Journal", text: "Who is it in me that notices my thoughts, and is that one ever troubled?" },
      ],
      21: [
        { label: "Verse", text: "\"The same to friend and foe, in honour and dishonour, the same in praise and blame, quiet and content with whatever comes: that one is dear to Me.\" (Chapter 12, verses 18 and 19)" },
        { label: "Listen within", text: "'Neither Lifted nor Crushed' (10 min)" },
        { label: "Challenge", text: "When you are praised or criticised today, say thank you and let it go, unchanged." },
        { label: "Journal", text: "Whose approval do I still chase, and what would I do differently without it?" },
      ],
      22: [
        { label: "Verse", text: "\"As rivers flow into the ocean, which is ever full yet never moved, so the one into whom all desires flow finds peace, not the one who chases them.\" (Chapter 2, verse 70)" },
        { label: "Listen within", text: "'The Full Ocean' (11 min)" },
        { label: "Challenge", text: "When a craving rises today, wait ten minutes before acting on it, and watch what happens." },
        { label: "Journal", text: "Which desire keeps promising me peace and never delivers it?" },
      ],
      23: [
        { label: "Verse", text: "\"To those who worship Me with undivided hearts, ever devoted, I bring what they lack and protect what they have.\" (Chapter 9, verse 22)" },
        { label: "Listen within", text: "'Carried' (9 min)" },
        { label: "Challenge", text: "Hand one worry over to Krishna today, in words, and do not pick it up again until tomorrow." },
        { label: "Journal", text: "When has life carried me through something I was sure I could not survive?" },
      ],
      24: [
        { label: "Verse", text: "\"Lift yourself by yourself; do not let yourself sink. The self alone is your friend, and the self alone is your enemy.\" (Chapter 6, verse 5)" },
        { label: "Listen within", text: "'Your Own Best Friend' (11 min)" },
        { label: "Challenge", text: "Catch one harsh thing you say to yourself today, and say it again the way a friend would." },
        { label: "Journal", text: "Is my mind more often my friend or my enemy? What would make it an ally?" },
      ],
      25: [
        { label: "Verse", text: "\"One who sees Me everywhere and sees all things in Me, I am never lost to them, nor are they ever lost to Me.\" (Chapter 6, verse 30)" },
        { label: "Listen within", text: "'The Same Light in Every Face' (12 min)" },
        { label: "Challenge", text: "Look at three people today, one of them a stranger, and quietly remember that Krishna dwells in them too." },
        { label: "Journal", text: "In whom do I find it hardest to see the Divine, and why?" },
      ],
      26: [
        { label: "Verse", text: "\"Do your work steady in yoga, giving up attachment, the same in success and failure. Evenness of mind is called yoga.\" (Chapter 2, verse 48) — on day 3 the lesson began; now let it settle." },
        { label: "Listen within", text: "'Even in Success, Even in Failure' (10 min)" },
        { label: "Challenge", text: "Finish one piece of work today and do not check how it was received until tomorrow." },
        { label: "Journal", text: "Over these weeks, which result have I finally been able to let go of?" },
      ],
      27: [
        { label: "Verse", text: "\"Setting aside all duties, take refuge in Me alone. I will free you from all sin; do not grieve.\" (Chapter 18, verse 66)" },
        { label: "Listen within", text: "'Do Not Grieve' (12 min)" },
        { label: "Challenge", text: "Sit for five quiet minutes today and say from the heart: 'I am Yours. Let Your will be done.'" },
        { label: "Journal", text: "What am I still trying to carry alone that I could finally lay at His feet?" },
      ],
      28: [
        { label: "Verse", text: "\"My delusion is gone, and by Your grace I have remembered. I stand firm, free from doubt; I will do as You say.\" (Chapter 18, verse 73) — Arjuna rises and takes up his bow." },
        { label: "Listen within", text: "'Picking Up the Bow' (14 min)" },
        { label: "Challenge", text: "Choose the verse from this journey that spoke to you most, and write it where you will see it every morning." },
        { label: "Journal", text: "Arjuna began in doubt and ended in clarity. How has my own battle changed over these twenty-eight days?" },
      ],
    },
  },
  {
    id: "shiva",
    title: "40-Day Shiva Practice",
    name: "Shiva Practice",
    mantra: "Om Namah Shivaya",
    tint: "#EFEEF7",
    line: "#D6D3E8",
    deityId: "shiva",
    days: 40,
    promise: "Forty days of stillness — dissolving, one layer at a time, into the calm of Kailash.",
    seedDone: 0,
    dayTitles: [
      "Stillness", "The Breath", "Letting Go", "The Witness", "Silence",
      "Ash and Impermanence", "The Inner Flame", "Dissolving the Ego", "The Sound of Om", "Emptiness",
      "Detachment", "The Third Eye", "Cool Moonlight", "Acceptance", "The Mountain Mind",
      "Non-Doing", "Between Two Thoughts", "Fearlessness", "The Eternal Now", "Surrender to Shakti",
      "The Dance of Change", "Solitude", "The Poison You Hold", "Grace", "The Formless",
      "Contentment", "The Silent Guru", "Watching Desire Pass", "The Unmoved Centre", "Compassion Unbound",
      "The Night of Shiva", "Dropping the Story", "Pure Presence", "The Sacred Ordinary", "Dissolving Edges",
      "The Light of Awareness", "Wholeness", "The Return to Source", "Boundless Peace", "You Are That",
    ],
    details: {
      1: [
        { label: "Theme", text: "Stillness — before the universe stirred, there was Shiva, unmoving. Everything you seek grows in quiet, not in noise." },
        { label: "Practice", text: "Sit ten minutes without adjusting, without reaching for anything. Let 'Om Namah Shivaya' rise and fall on its own." },
      ],
      2: [
        { label: "Theme", text: "The Breath — Shiva's first gift to a seeker is the breath itself, the bridge between the body and the boundless." },
        { label: "Practice", text: "Follow the breath at the tip of the nose for twelve rounds. When the mind wanders, return without blame." },
      ],
      3: [
        { label: "Theme", text: "Letting Go — Mahadev holds the whole cosmos yet clings to nothing. To carry lightly is its own kind of power." },
        { label: "Practice", text: "On each out-breath, silently set down one thing you are gripping — a worry, a wish, a grudge." },
      ],
      4: [
        { label: "Theme", text: "The Witness — the Mahayogi watches all that arises without being moved by it. You are the sky, not the passing weather." },
        { label: "Practice", text: "For ten minutes, name each thought softly — 'thinking' — and let it drift past like cloud over Kailash." },
      ],
      5: [
        { label: "Theme", text: "Silence — Shiva's deepest teaching was given in stillness, guru to disciple, without a single word." },
        { label: "Practice", text: "Keep five minutes of complete outer and inner silence. Do nothing. Seek nothing. Simply be present." },
      ],
      6: [
        { label: "Theme", text: "Ash and Impermanence — Shiva smears his body with ash, the last form of every living thing. He wears it as a reminder that all forms pass, and what remains is pure." },
        { label: "Practice", text: "Sit ten minutes and recall something in your life that has already ended. Breathe with it gently, and let it become ash." },
      ],
      7: [
        { label: "Theme", text: "The Inner Flame — Shiva once appeared as an endless pillar of fire. Brahma and Vishnu searched for its top and its base and found neither; that same light burns without end in you." },
        { label: "Practice", text: "Gaze at a lamp's flame for five minutes, then close your eyes for five more and watch its glow in the darkness behind them." },
      ],
      8: [
        { label: "Theme", text: "Dissolving the Ego — Daksha held a great fire ceremony and proudly shut Shiva out. His pride brought ruin, and only when he bowed was he restored." },
        { label: "Practice", text: "Sit ten minutes. Each time a thought begins with 'I', notice it, and let it soften back into the breath." },
      ],
      9: [
        { label: "Theme", text: "The Sound of Om — the sacred syllable is said to hold all of creation within it, and Shiva's drum beats out the first rhythm of the world." },
        { label: "Practice", text: "Chant 'Om' aloud eleven times, slowly and fully, then sit five minutes listening to the silence it leaves behind." },
      ],
      10: [
        { label: "Theme", text: "Emptiness — Shiva keeps no palace and no treasure, only open sky and bare rock. A cup is useful because it is empty." },
        { label: "Practice", text: "Sit ten minutes and rest your attention on the space around things rather than the things themselves." },
      ],
      11: [
        { label: "Theme", text: "Detachment — Shiva's home is a bare mountain; he wears snakes and ash, yet lacks nothing. Freedom lies not in having less but in needing less." },
        { label: "Practice", text: "Sit ten minutes with one thing you feel you cannot live without. Breathe with it until its grip loosens a little." },
      ],
      12: [
        { label: "Theme", text: "The Third Eye — when Kama, god of desire, shot his arrow to break Shiva's meditation, Shiva opened his third eye and burned him to ash. Inner sight burns away what the outer eyes chase." },
        { label: "Practice", text: "Sit ten minutes with eyes closed, attention resting softly at the point between your brows. Do not strain; simply notice." },
      ],
      13: [
        { label: "Theme", text: "Cool Moonlight — when the moon was cursed by Daksha to waste away, he took refuge with Shiva. Shiva wore the crescent in his hair, and the moon grows full again ever since." },
        { label: "Practice", text: "Sit by a window or outside at night for ten minutes. Let the cool light settle one heat you are carrying, an anger or a hurry." },
      ],
      14: [
        { label: "Theme", text: "Acceptance — gods and demons, ghosts and outcasts, the wild and the gentle all come to Shiva. No one is turned away from his door." },
        { label: "Practice", text: "Sit ten minutes. Whatever arises, a sound, an ache, a memory, silently say 'welcome' and let it stay as long as it stays." },
      ],
      15: [
        { label: "Theme", text: "The Mountain Mind — Kailash stands through storm and snow, never chasing the clouds that pass over it. Shiva sits upon it, as steady as the mountain itself." },
        { label: "Practice", text: "Sit fifteen minutes and picture yourself as a mountain. Let thoughts and feelings pass like weather over your peak." },
      ],
      16: [
        { label: "Theme", text: "Non-Doing — Shiva sits in meditation on Kailash for ages, and the world goes on. Stillness is not idleness; it is the ground that right action grows from." },
        { label: "Practice", text: "Sit ten minutes with no technique at all. Do not chant, count or guide the breath; let everything happen by itself." },
      ],
      17: [
        { label: "Theme", text: "Between Two Thoughts — in the old text called the Vijnana Bhairava, Shiva teaches Parvati to rest in the pause between one breath and the next. In that small gap, the mind falls quiet." },
        { label: "Practice", text: "For ten minutes, notice the pause after each out-breath. Rest there, without hurrying the next breath in." },
      ],
      18: [
        { label: "Theme", text: "Fearlessness — the boy Markandeya, fated to die at sixteen, clung to Shiva's shrine as Yama, lord of death, came for him. Shiva rose, drove death back, and the boy lived on, forever young." },
        { label: "Practice", text: "Chant 'Om Namah Shivaya' softly for ten minutes, holding one fear in mind and letting the name stand between you and it." },
      ],
      19: [
        { label: "Theme", text: "The Eternal Now — Shiva is called Mahakala, the lord beyond time. Past and future live only in thought; this moment is where he is found." },
        { label: "Practice", text: "Sit ten minutes. Whenever the mind drifts to yesterday or tomorrow, return to one sound you can hear right now." },
      ],
      20: [
        { label: "Theme", text: "Surrender to Shakti — Shiva is stillness and Parvati is the power that moves; it is said that one without the other is incomplete. Stillness and energy are two halves of one whole." },
        { label: "Practice", text: "Sit five minutes in complete stillness, then five minutes letting the breath move freely. Feel the stillness and the movement within you as one." },
      ],
      21: [
        { label: "Theme", text: "The Dance of Change — as Nataraja, lord of the dance, Shiva dances within a ring of fire, creating and dissolving worlds. One foot presses down ignorance; the other is raised to offer freedom." },
        { label: "Practice", text: "Sit ten minutes and notice everything that is changing: breath, sounds, sensations. Let nothing stay fixed, and rest at ease in the flow." },
      ],
      22: [
        { label: "Theme", text: "Solitude — Shiva dwells alone on Kailash, deep in meditation for ages. Being alone is not loneliness when you are at peace with yourself." },
        { label: "Practice", text: "Spend fifteen minutes alone today with no phone, no book and no music. Simply sit, or walk slowly, with yourself." },
      ],
      23: [
        { label: "Theme", text: "The Poison You Hold — when the ocean was churned, a poison rose that could destroy the world. Shiva drank it and held it in his throat, which turned blue; he neither swallowed it nor let it spill." },
        { label: "Practice", text: "Sit ten minutes with one bitterness you carry. On each breath, picture it held quietly at your throat, where it can harm no one, not even you." },
      ],
      24: [
        { label: "Theme", text: "Grace — when the river Ganga came down from heaven at Bhagiratha's prayer, her force would have shattered the earth. Shiva caught her in his matted hair and let her flow down gently." },
        { label: "Practice", text: "Sit ten minutes and recall three times help arrived when you did not expect it. Let gratitude soften each breath." },
      ],
      25: [
        { label: "Theme", text: "The Formless — Shiva is worshipped as a simple rounded stone, with no face and no limbs. It points beyond every shape to the One without shape." },
        { label: "Practice", text: "Sit ten minutes with eyes closed. Let go of every image of the Divine and rest in the open awareness that remains." },
      ],
      26: [
        { label: "Theme", text: "Contentment — Shiva's companions are a bull, a snake and a trident, and his seat is bare rock. Yet he lacks nothing and is pleased by the simplest offering." },
        { label: "Practice", text: "Sit ten minutes and silently name ten things you already have, one for each minute, thanking each in turn." },
      ],
      27: [
        { label: "Theme", text: "The Silent Guru — as Dakshinamurthy, Shiva sits beneath a banyan tree before aged sages. He teaches in silence, and their doubts dissolve." },
        { label: "Practice", text: "Eat one meal today in complete silence, tasting each bite. Afterwards, sit five minutes and listen to what the silence teaches." },
      ],
      28: [
        { label: "Theme", text: "Watching Desire Pass — Parvati did not win Shiva with Kama's arrow but with years of patient penance. Desire that is watched, not obeyed, ripens into devotion." },
        { label: "Practice", text: "When a craving arises today, sit with it for five minutes. Watch it rise, peak and fade, like a wave." },
      ],
      29: [
        { label: "Theme", text: "The Unmoved Centre — Nandi, Shiva's bull, sits before every shrine, facing his lord and waiting patiently. He asks for nothing; he simply remains." },
        { label: "Practice", text: "Sit fifteen minutes facing a lamp or an image of Shiva, as Nandi does. Whatever arises, keep your attention gently turned toward him." },
      ],
      30: [
        { label: "Theme", text: "Compassion Unbound — the hunter Kannappa knew no rituals, only love. Seeing Shiva's image bleed from one eye, he gave his own eye to heal it, and as he reached for his second, Shiva stopped his hand and blessed him." },
        { label: "Practice", text: "Sit ten minutes. Wish freedom from suffering first to someone you love, then to a stranger, then to someone difficult." },
      ],
      31: [
        { label: "Theme", text: "The Night of Shiva — a hunter lost in the forest stayed awake all night in a tree, dropping leaves to keep himself alert. Below him stood Shiva's shrine, and his sleepless night became an offering." },
        { label: "Practice", text: "Tonight, keep the lights low and sit twenty minutes before sleep, chanting 'Om Namah Shivaya' softly." },
      ],
      32: [
        { label: "Theme", text: "Dropping the Story — Shiva wanders as a beggar with a bowl, yet he is lord of the universe. He clings to no single role, and neither need you." },
        { label: "Practice", text: "Sit ten minutes. Each time the mind starts telling a story about who you are, gently say 'not now' and return to the breath." },
      ],
      33: [
        { label: "Theme", text: "Pure Presence — Shiva in meditation is not going anywhere or becoming anything. Presence asks for nothing more than this moment, fully met." },
        { label: "Practice", text: "Sit fifteen minutes. Notice the breath, the body and the sounds around you all at once, without choosing any one." },
      ],
      34: [
        { label: "Theme", text: "The Sacred Ordinary — Shiva is worshipped with a little water, a few leaves and a drop of milk. The simplest things, offered with love, become holy." },
        { label: "Practice", text: "Pour a little water today as an offering, slowly and with full attention, chanting 'Om Namah Shivaya' once." },
      ],
      35: [
        { label: "Theme", text: "Dissolving Edges — the cool moon and the fiery eye, the river and the ash, all rest together on Shiva. In him, the lines between opposites dissolve." },
        { label: "Practice", text: "Sit ten minutes and feel where your body ends and the air begins. Let that edge soften with each breath." },
      ],
      36: [
        { label: "Theme", text: "The Light of Awareness — the pillar of light that Brahma and Vishnu could not measure is the same light by which you know anything at all." },
        { label: "Practice", text: "Sit fifteen minutes. Instead of watching your thoughts, turn gently toward the one who is aware of them, and rest there." },
      ],
      37: [
        { label: "Theme", text: "Wholeness — Shiva and Parvati appear as one form, half man and half woman, joined in a single body. Nothing in you needs to be cut away for you to be whole." },
        { label: "Practice", text: "Sit ten minutes with one hand on your heart and one on your belly. Breathe in, welcoming all of yourself, the strong and the tender." },
      ],
      38: [
        { label: "Theme", text: "The Return to Source — at the end of an age, Shiva draws all creation back into himself, as waves return to the sea. From that rest, the world begins again." },
        { label: "Practice", text: "Sit fifteen minutes. With each out-breath, picture thoughts, body and world gently returning to stillness." },
      ],
      39: [
        { label: "Theme", text: "Boundless Peace — after every dance and every battle, Shiva returns to stillness on Kailash. Peace is not something you reach; it is what remains when the noise falls away." },
        { label: "Practice", text: "Sit twenty minutes in stillness, as on the first day. Notice how the same silence feels different now." },
      ],
      40: [
        { label: "Theme", text: "You Are That — in his song of the Self, Adi Shankara set aside body, mind and every name, and sang, 'I am Shiva, I am Shiva.' What you have sought for forty days was never far from you." },
        { label: "Practice", text: "Sit twenty minutes chanting 'Om Namah Shivaya', then let the chant fall silent and rest as the stillness it came from." },
      ],
    },
  },
];

/* Each part of a day becomes a step with a plain line icon. */
const ICON: Record<string, ComponentType<IconProps>> = {
  Story: BookOpenText, Reflection: ChatCircleDots, Meditation: FlowerLotus, Action: HandHeart,
  Verse: Scroll, "Listen within": Ear, Challenge: Target, Journal: PencilSimpleLine,
  Theme: SunHorizon, Practice: FlowerLotus,
};
const PART_NAME: Record<string, string> = {};

/** Reads as plain English: no dot or dash separators. */
const clean = (t: string) => t.replace(/ · /g, ": ").replace(/ — /g, ", ");

const art = (j: Journey) => `/spot/deity-${j.deityId}.webp`;

/* ---------------- saved progress ---------------- */
type Saved = { done: Record<string, number>; ticked: Record<string, number[]> };
const STORE = "divasya.journeys.v1";
/** Punya for completing one day of a journey (a full mala earns 11 as well). */
const JOURNEY_DAY_PUNYA = 11;
// how the completion card names each journey: "the 21-day Hanuman journey"
const JOURNEY_WHO: Record<string, string> = { hanuman: "Hanuman", gita: "Bhagavad Gita", shiva: "Shiva" };

function loadSaved(): Saved {
  const seed: Saved = { done: Object.fromEntries(JOURNEYS.map((j) => [j.id, j.seedDone])), ticked: {} };
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(STORE) : null;
    if (!raw) return seed;
    const v = JSON.parse(raw) as Partial<Saved>;
    return { done: { ...seed.done, ...(v.done ?? {}) }, ticked: v.ticked ?? {} };
  } catch {
    return seed;
  }
}

/* ---------------- the steps of one day ---------------- */
function Steps({ parts, ticked, onTick }: {
  parts: Part[];
  ticked?: Set<number>;
  onTick?: (i: number) => void;
}) {
  return (
    <ol className={s.steps}>
      {parts.map((p, i) => {
        const Ic = ICON[p.label] ?? Circle;
        const ok = !!ticked?.has(i);
        return (
          <li key={p.label + i} className={ok ? s.ok : undefined}>
            <span className={s.sic}><Ic size={24} /></span>
            <div>
              <b>{PART_NAME[p.label] ?? p.label}</b>
              <p>{clean(p.text)}</p>
              {onTick && (
                <button className={s.tick} onClick={() => onTick(i)}>
                  {ok ? <CheckCircle size={22} weight="fill" className={s.tickOn} /> : <Circle size={22} weight="bold" />}
                  {ok ? "Done" : "Mark as done"}
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function JourneysScreen() {
  const { back, haptic, addPunya } = useApp();
  const [openId, setOpenId] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved>(loadSaved);
  const [sheetDay, setSheetDay] = useState<number | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const todayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { window.localStorage.setItem(STORE, JSON.stringify(saved)); } catch { /* private mode: progress lives for the session */ }
  }, [saved]);

  const journey = openId ? JOURNEYS.find((j) => j.id === openId) ?? null : null;

  /* ---------------- LIST ---------------- */
  if (!journey) {
    return (
      <div className={s.screen}>
        <div className={s.head}>
          <button className={s.ic} onClick={back} aria-label="Back"><CaretLeft size={20} weight="bold" /></button>
          <b>Journeys</b>
          <span className={s.ic} />
        </div>
        <div className={`${s.scroll} no-scrollbar screen-bottom`}>
          <div className={s.cards}>
            {JOURNEYS.map((j) => {
              const d = saved.done[j.id] ?? 0;
              const pct = Math.round((d / j.days) * 100);
              return (
                <button
                  key={j.id}
                  className={s.card}
                  style={{ "--tint": j.tint, "--line": j.line } as CSSProperties}
                  onClick={() => { haptic(8); setOpenId(j.id); }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={art(j)} alt="" />
                  <span className={s.days}>{j.days} days</span>
                  <b>{j.name}</b>
                  <p>{clean(j.promise)}</p>
                  <span className={s.prog}><i style={{ width: `${pct}%` }} /></span>
                  <span className={s.state}>
                    {d ? <span className={s.g}>{d} of {j.days} days completed</span> : <span>Not started yet</span>}
                    <em>{d ? "Continue" : "Begin"}<ArrowRight size={15} weight="bold" /></em>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- ONE JOURNEY ---------------- */
  const j = journey;
  const done = saved.done[j.id] ?? 0;
  const finished = done >= j.days;
  const today = Math.min(done + 1, j.days);
  const pct = Math.round((done / j.days) * 100);
  const key = `${j.id}-${today}`;
  const parts = j.details[today];
  const ticked = new Set(saved.ticked[key] ?? []);
  const ready = finished || !parts || ticked.size >= parts.length;

  const tick = (i: number) => {
    // a step ticked: the selection tick and a soft click (unticking is quiet)
    if (ticked.has(i)) haptic(6); else feel("toggle");
    setSaved((v) => {
      const t = new Set(v.ticked[key] ?? []);
      if (t.has(i)) t.delete(i); else t.add(i);
      return { ...v, ticked: { ...v.ticked, [key]: [...t] } };
    });
  };

  const complete = () => {
    if (!ready) {
      haptic(20);
      const first = bodyRef.current?.querySelector(`.${s.steps} li:not(.${s.ok})`);
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSaved((v) => ({ ...v, done: { ...v.done, [j.id]: Math.min((v.done[j.id] ?? 0) + 1, j.days) } }));
    if (today >= j.days) {
      // the last day: the completion card with the deity, and a share
      if (once("journey-complete", j.id, localDay())) {
        const who = JOURNEY_WHO[j.id] ?? j.name;
        showJourneyComplete({
          days: j.days, deity: who, art: art(j), mantra: j.mantra,
          share: `I completed the ${j.days}-day ${who} journey on Divasya. ${j.mantra}.`,
        });
      }
    } else {
      // a day done: petals drift down
      showJourneyDay();
    }
    // a day of practice earns Punya, like a full mala
    showPunya(JOURNEY_DAY_PUNYA);
    addPunya(JOURNEY_DAY_PUNYA, "journey-day");
    bodyRef.current?.scrollTo({ top: 0 });
  };

  const tapDay = (n: number) => {
    haptic(6);
    if (n === today && !finished) {
      const el = todayRef.current, box = bodyRef.current;
      if (el && box) box.scrollTo({ top: el.offsetTop - 20, behavior: "smooth" });
      return;
    }
    setSheetDay(n);
  };

  const weeks: number[][] = [];
  for (let w = 0; w * 7 < j.days; w++) {
    const row: number[] = [];
    for (let n = w * 7 + 1; n <= Math.min(j.days, w * 7 + 7); n++) row.push(n);
    weeks.push(row);
  }

  const sheetParts = sheetDay ? j.details[sheetDay] : undefined;
  const sheetDone = sheetDay != null && sheetDay <= done;

  return (
    <div className={s.screen}>
      <div ref={bodyRef} className={`${s.scroll} ${s.one} no-scrollbar`} style={{ "--tint": j.tint } as CSSProperties}>
        <div className={s.hero}>
          <button className={`${s.ic} ${s.back}`} onClick={() => { setOpenId(null); setSheetDay(null); }} aria-label="All journeys">
            <CaretLeft size={20} weight="bold" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={art(j)} alt="" />
          <h1>{j.name}</h1>
          <p className={s.mantra}>{j.mantra}</p>
          <div className={s.meter}>
            <span className={`${s.prog} ${s.big}`}><i style={{ width: `${pct}%` }} /></span>
            <p><b>{done} of {j.days}</b> days completed</p>
          </div>
        </div>

        <div ref={todayRef} className={s.todayhead}>
          {finished ? (
            <>
              <h2>Journey complete</h2>
              <p className={s.ttl}>All {j.days} days completed</p>
            </>
          ) : (
            <>
              <h2>Day {today}</h2>
              <p className={s.ttl}>{j.dayTitles[today - 1]}</p>
            </>
          )}
        </div>
        {!finished && (parts
          ? <Steps parts={parts} ticked={ticked} onTick={tick} />
          : <p className={s.soon}>The reading for this day is being written. Sit quietly with today&apos;s title, and come back tomorrow.</p>)}

        {/* the path, week by week: green = completed, red ring = today, plain number = coming up */}
        <h3 className={s.h}>Your path</h3>
        <div className={s.weeks}>
          {weeks.map((row, w) => (
            <div key={w} className={s.week}>
              <span>Week {w + 1}</span>
              <div>
                {row.map((n) => {
                  const st = n <= done ? s.done : n === today && !finished ? s.today : "";
                  return (
                    <button key={n} className={`${s.dot} ${st}`} onClick={() => tapDay(n)} aria-label={`Day ${n}`}>
                      {n <= done ? <Check size={14} weight="bold" /> : n}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className={s.key}>
          <span><i className={s.done} />Done</span>
          <span><i className={s.today} />Today</span>
        </div>
      </div>

      <div className={`${s.foot} above-tabbar`}>
        {finished ? (
          <p className={s.fin}>{j.days} days of practice completed</p>
        ) : (
          <button className={`${s.cta} ${ready ? "" : s.wait}`} onClick={complete}>
            {ready ? `Complete day ${today}` : `Finish the steps to complete day ${today}`}
          </button>
        )}
      </div>

      {/* a past or coming day, read in a sheet */}
      <AnimatePresence>
        {sheetDay != null && (
          <motion.div
            className={s.sheet}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
            onClick={() => setSheetDay(null)}
          >
            <motion.div
              className={s.sheetbox}
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 32, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
            >
              <i className={s.grab} />
              <div className={`${s.sbody} no-scrollbar`}>
                <span className={s.sday}>Day {sheetDay}</span>
                <h2>{j.dayTitles[sheetDay - 1]}</h2>
                {sheetDone ? (
                  <>
                    <p className={`${s.sst} ${s.g}`}>Completed</p>
                    {sheetParts && <Steps parts={sheetParts} />}
                  </>
                ) : (
                  <p className={s.sst}>Opens after day {sheetDay - 1} is completed</p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
