// Plain-English vocabulary for the chart reading. These tables turn astrological factors into
// everyday language; they hold no rules of their own. The meanings are the commonly taught
// natural significations of planets and houses (see PLANET_KARAKATVA and HOUSE_MEANING for
// the technical versions), written for a reader who does not know astrology. Edit freely.

import type { GrahaId } from "../astro/constants";

export interface PlanetWords {
  /** Its basic nature, as an adjective phrase: "logical and precise". */
  core: string;
  /** How it works: "through communication, analysis and trade". */
  style: string;
  /** What it gives when well placed. */
  gifts: string;
  /** What it tends to produce under strain. */
  strain: string;
  /** What its influence does to another planet or a house (aspect or conjunction). */
  influence: string;
}

export const PLANET_WORDS: Record<GrahaId, PlanetWords> = {
  Sun: {
    core: "self-assertive and authoritative",
    style: "through authority, visibility and a clear sense of self",
    gifts: "confidence, leadership and a sense of purpose",
    strain: "pride, friction with authority figures and an unmet need for recognition",
    influence: "adds authority and visibility, along with some ego pressure",
  },
  Moon: {
    core: "receptive and emotional",
    style: "through feeling, care and responsiveness to people",
    gifts: "empathy, adaptability and an easy connection with the public",
    strain: "moodiness, restlessness and emotional dependence",
    influence: "adds emotional sensitivity and changeability",
  },
  Mars: {
    core: "energetic and combative",
    style: "through drive, courage and decisive action",
    gifts: "initiative, courage and practical or technical skill",
    strain: "impatience, conflict and haste",
    influence: "adds energy and drive, but also friction and haste",
  },
  Mercury: {
    core: "logical, precise and communicative",
    style: "through intelligence, communication, trade and analysis",
    gifts: "a quick intelligence, skill with words and numbers, and adaptability",
    strain: "nervous overthinking, indecision and scattered effort",
    influence: "adds intelligence, communication and adaptability",
  },
  Jupiter: {
    core: "expansive and wise",
    style: "through knowledge, guidance, ethics and good counsel",
    gifts: "wisdom, optimism, protection and good fortune",
    strain: "over-confidence, excess and complacency",
    influence: "brings protection, guidance and room to grow",
  },
  Venus: {
    core: "harmonious and pleasure-loving",
    style: "through relationships, beauty, comfort and diplomacy",
    gifts: "charm, artistic taste and harmony with others",
    strain: "indulgence, reliance on comfort and entanglements in relationships",
    influence: "softens and harmonises, adding pleasure and refinement",
  },
  Saturn: {
    core: "disciplined, slow and serious",
    style: "through patience, structure, hard work and endurance",
    gifts: "perseverance, responsibility and results that last",
    strain: "delay, heaviness, fear and a sense of restriction",
    influence: "adds weight, delay and seriousness, but also staying power",
  },
  Rahu: {
    core: "ambitious and unconventional",
    style: "through ambition, unconventional paths and things foreign or new",
    gifts: "boldness, innovation and worldly drive",
    strain: "restlessness, obsession and confusion",
    influence: "magnifies and unsettles, adding ambition and unconventional turns",
  },
  Ketu: {
    core: "detached and inward-looking",
    style: "through detachment, research and inner focus",
    gifts: "insight, spiritual depth and precision",
    strain: "disinterest, sudden breaks and isolation",
    influence: "detaches and turns things inward, sometimes bringing sudden breaks",
  },
};

export interface HouseWords {
  /** One to three words, for compact sentences: "gains". */
  gist: string;
  /** What the house is about, in everyday words. */
  domain: string;
  /** A short name: "income and networks". */
  short: string;
  /** How a planet placed here expresses itself: "through study, creativity or children". */
  outlet: string;
}

export const HOUSE_WORDS: Record<number, HouseWords> = {
  1: { gist: "your personal direction", domain: "your self, your body and health, and the way you approach life", short: "self and health", outlet: "through your own personality and initiative" },
  2: { gist: "money and family", domain: "family, savings, speech and food habits", short: "family and savings", outlet: "through family resources, savings and the way you speak" },
  3: { gist: "your own efforts", domain: "courage, effort, siblings, communication and short journeys", short: "effort and siblings", outlet: "through your own effort, communication and siblings" },
  4: { gist: "home life", domain: "home, mother, emotional security, property and vehicles", short: "home and mother", outlet: "through home, property and the mother" },
  5: { gist: "creativity and learning", domain: "intelligence, creativity, children, learning and past merit", short: "intellect and children", outlet: "through study, creativity, speculation or children" },
  6: { gist: "work and health battles", domain: "daily work, service, health problems, debts and competition", short: "work, health and rivals", outlet: "through service, daily work and competition" },
  7: { gist: "partnerships", domain: "marriage, partnerships, contracts and dealings with the public", short: "marriage and partnership", outlet: "through partners, agreements and the public" },
  8: { gist: "sudden changes", domain: "sudden changes, longevity, research, inheritance and hidden matters", short: "change and hidden matters", outlet: "through research, other people's resources and times of upheaval" },
  9: { gist: "fortune", domain: "fortune, the father, teachers, higher learning and your principles", short: "fortune and father", outlet: "through teachers, higher learning, long journeys and principles" },
  10: { gist: "career", domain: "career, status, authority and public action", short: "career and status", outlet: "through your work and public role" },
  11: { gist: "gains", domain: "income, gains, ambitions, friends and elder siblings", short: "income and networks", outlet: "through networks, friends and fulfilled ambitions" },
  12: { gist: "expenses and distant places", domain: "expenses, foreign lands, rest, retreat and spiritual release", short: "expenses, foreign lands and retreat", outlet: "through foreign places, retreat, expenditure or spiritual pursuits" },
};

/** What life looks like when a life area is well supported, mixed or under pressure (plain words). */
export const AREA_OUTCOMES: Record<string, { strong: string; mixed: string; weak: string }> = {
  career: {
    strong: "work that brings recognition and steady progress",
    mixed: "a career that develops in stages, with good phases and slower ones",
    weak: "a career that is built through persistence and changes of direction rather than a smooth climb",
  },
  marriage: {
    strong: "partnerships that are supportive and stable on the whole",
    mixed: "relationships that need conscious effort, with real rewards when that effort is made",
    weak: "relationships that test patience and may involve delays or adjustments",
  },
  finance: {
    strong: "a good capacity to earn and to keep what is earned",
    mixed: "income that comes in waves, rewarding planning more than chance",
    weak: "money that requires careful management, with gains coming slowly",
  },
  education: {
    strong: "learning that comes naturally and leads somewhere",
    mixed: "studies with uneven phases, where interest and discipline matter more than circumstance",
    weak: "an education that may be interrupted or redirected before it settles",
  },
  family: {
    strong: "supportive family ties and a stable home background",
    mixed: "family bonds that are real but carry their share of duty and adjustment",
    weak: "family circumstances that ask for patience and independence early on",
  },
  children: {
    strong: "joy and support through children and creative work",
    mixed: "matters of children that unfold with some waiting or extra care",
    weak: "matters of children that may involve delay, worry or extra responsibility",
  },
  health: {
    strong: "a sound constitution and good recovery",
    mixed: "generally reasonable health that benefits from routine and moderation",
    weak: "a constitution that needs consistent care and attention to early signs",
  },
  spirituality: {
    strong: "a natural pull towards meaning, principle and inner practice",
    mixed: "a spiritual side that grows in phases, often after life experience",
    weak: "a search for meaning that tends to come through difficulty rather than ease",
  },
  foreign: {
    strong: "openings abroad or through distant places",
    mixed: "travel and foreign links that come with both gains and costs",
    weak: "foreign moves that bring more expense or upheaval than benefit",
  },
  property: {
    strong: "a good capacity to acquire and keep property and comforts",
    mixed: "property and comforts that come, but with effort or delay",
    weak: "property matters that need caution and may change hands more than once",
  },
};

/** The everyday name of the significator role a planet plays in a life area. */
export const AREA_KARAKA_ROLE: Record<string, string> = {
  career: "a natural significator of work and status",
  marriage: "a natural significator of the partner",
  finance: "the natural significator of wealth",
  education: "a natural significator of learning",
  family: "the natural significator of a parent",
  children: "the natural significator of children",
  health: "a natural significator of vitality",
  spirituality: "a natural significator of spiritual life",
  foreign: "the natural significator of the foreign",
  property: "a natural significator of property and comforts",
};

/** What a yoga is generally taught to promise, in plain words (used only for formed yogas). */
export const YOGA_GLOSS: Record<string, string> = {
  raja: "a combination for rise in status",
  dhana: "a combination for wealth",
  gajakesari: "a combination for reputation and sound judgement",
  ruchaka: "a combination for courage and command",
  bhadra: "a combination for intellect and eloquence",
  hamsa: "a combination for wisdom and respect",
  malavya: "a combination for comfort, charm and refinement",
  sasa: "a combination for authority through discipline",
  amala: "a combination for a good name through one's actions",
  sunapha: "a combination for self-made resources",
  anapha: "a combination for health and good character",
  durudhura: "a combination for wealth and comforts",
  adhi: "a combination for leadership and comfort",
  vesi: "a combination for balance and capability",
  vasi: "a combination for skill and generosity",
  ubhayachari: "a combination for capability and standing",
  budhaditya: "a combination for intelligence",
  "chandra-mangala": "a combination for enterprise and earning",
  parivartana: "an exchange that ties two houses closely together",
  "neecha-bhanga": "a combination for rising after a difficult start",
  harsha: "a combination for gaining through adversity",
  sarala: "a combination for gaining through adversity",
  vimala: "a combination for gaining through adversity",
};
