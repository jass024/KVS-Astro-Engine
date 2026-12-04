// The reading of one planet, reasoned in eight steps and written as plain paragraphs:
//   1. its responsibilities (natural significations and the houses it rules for this Lagna)
//   2. its environment (house, sign, dignity, dispositor)
//   3. the influences on it (conjunctions, aspects, the Sun's closeness, its nakshatra lord)
//   4. how these support, restrict or contradict one another
//   5. the divisional charts (D9 always; D10 for a planet tied to career)
//   6. the life areas it touches
//   7. what this is likely to mean in lived experience
//   8. when it becomes active (its own period, and the periods of planets in its stars)
// Every sentence is built from the chart facts; the technical factors are returned separately
// as evidence, so the reading itself can stay free of jargon.

import { LIFE_AREAS, SIGNS, type GrahaId } from "../astro/constants";
import type { ChartFacts, PlanetFacts } from "../astro/facts";
import { NAKSHATRA_INFO, SIGN_TEMPERAMENT } from "../astro/interpretation";
import { planetCapacity, isNode } from "../interpret/common";
import type { ReportContext } from "../interpret/planets";
import { HOUSE_WORDS, PLANET_WORDS } from "./lexicon";
import { andList, flatList, ord, para, pick, possessive } from "./prose";

export type Tone = "supportive" | "mixed" | "strained";

export interface Evidence {
  label: string;
  value: string;
}

export interface PlanetReading {
  id: GrahaId;
  /** One line for the heading. */
  headline: string;
  tone: Tone;
  paragraphs: string[];
  /** Life areas it touches (labels from LIFE_AREAS). */
  areas: string[];
  evidence: Evidence[];
}

const KENDRA = [1, 4, 7, 10];
const TRIKONA = [5, 9];
const DUSTHANA = [6, 8, 12];
const UPACHAYA = [3, 6, 10, 11];

/** The first part of a sign's temperament: "compassionate, imaginative and spiritual". */
const signMood = (sign: number) => SIGN_TEMPERAMENT[sign].split(";")[0];

export function toneOf(label: string): Tone {
  return label === "well supported" ? "supportive" : label === "under pressure" ? "strained" : "mixed";
}

/** Plain words for what the houses ruled by a planet are about. */
const ruledShort = (houses: number[]) => flatList(houses.map((h) => HOUSE_WORDS[h].gist));

/** "adds weight" -> "adding weight", for a participle clause. */
const asParticiple = (s: string) => s
  .replace(/^adds/, "adding").replace(/^brings/, "bringing").replace(/^magnifies/, "magnifying")
  .replace(/^detaches and turns/, "detaching and turning").replace(/^softens and harmonises, adding/, "softening and harmonising, and adding");

/** Plain words for how another planet influences this one. */
function influenceSentence(f: ChartFacts, target: PlanetFacts, other: PlanetFacts, how: string): { text: string; support: boolean } {
  const w = PLANET_WORDS[other.id];
  const fn = other.functional.cls;
  const helpful = fn === "benefic" || fn === "yogakaraka";
  if (other.natural === "benefic" && helpful) {
    return { text: `${other.id} ${how} and ${w.influence}; it is also constructive for your chart, so this is real support.`, support: true };
  }
  if (other.natural === "malefic" && helpful) {
    return { text: `${other.id} ${how}. Its style is demanding — it ${w.influence} — but it is constructive for your chart, so the pressure tends to build something.`, support: true };
  }
  if (other.natural === "benefic") {
    return { text: `${other.id} ${how}, ${asParticiple(w.influence)}; for your chart it is not a clear helper, though, because it rules ${ruledShort(other.rules) || "no houses"}, so it also draws ${target.id} into those matters.`, support: true };
  }
  if (other.id === "Mercury") {
    return { text: `Mercury ${how}, but it is itself in the company of malefics here, so it brings nervous restlessness more than clear thinking.`, support: false };
  }
  return { text: `${other.id} ${how} and ${w.influence}.`, support: false };
}

export function planetReading(f: ChartFacts, id: GrahaId, ctx: ReportContext): PlanetReading {
  const p = f.planets[id];
  const w = PLANET_WORDS[id];
  const node = isNode(id);
  const cap1 = planetCapacity(p, f);
  const tone = toneOf(cap1.label);
  const house = p.g.house;
  const hw = HOUSE_WORDS[house];
  const lagnaLord = f.lagna.lord === id;
  const support: string[] = [];
  const strain: string[] = [];

  // ---- 1. Responsibilities ----
  const s1: string[] = [];
  if (node) {
    const d = f.planets[p.dispositor];
    s1.push(`${id} has no sign of its own. It works through the house it occupies, the ${ord(house)} — ${hw.domain} — and takes much of its colour from ${d.id}, the ruler of ${SIGNS[p.g.sign]}.`);
    s1.push(`By nature it acts ${w.style}.`);
  } else {
    const rules = p.rules.map((h) => `${HOUSE_WORDS[h].short} (the ${ord(h)} house)`);
    s1.push(`${id} is ${w.core} by nature and acts ${w.style}. In your chart it governs ${andList(rules)}.`);
    if (lagnaLord) s1.push(`Because it rules your Ascendant, it also stands for you yourself: its condition says a great deal about your vitality and the direction your life takes.`);
    const fn = p.functional.cls;
    if (fn === "yogakaraka") s1.push(`Ruling both an angle and a house of fortune makes it one of the most constructive planets in your chart.`);
    else if (fn === "malefic" && !lagnaLord) {
      const hard = p.rules.filter((h) => [3, 6, 11].includes(h) || (h === 8 && id !== "Sun" && id !== "Moon"));
      const words = andList(hard.map((h) => `the ${ord(h)}`));
      s1.push(`${hard.length > 1 ? `${words} are demanding houses` : `${words} is a demanding house`}, so the matters ${hard.length > 1 ? "they bring tend" : "it brings tend"} to involve effort, testing or change before they settle.`.replace(/^the/, "The"));
    }
    else if (fn === "mixed") s1.push(`It therefore carries both a fortunate responsibility and a testing one.`);
    else if (fn === "benefic" && !lagnaLord) s1.push(`These are fortunate responsibilities, so in principle it works in your favour.`);
  }

  // ---- 2. Environment ----
  const s2: string[] = [];
  if (!node && p.rules.length) {
    s2.push(`It sits in the ${ord(house)} house, the area of ${hw.domain}, so what it governs (${ruledShort(p.rules)}) ${pick(["tends to come", "is pursued", "finds its outlet"], id + "out")} ${hw.outlet}.`);
  }
  if (KENDRA.includes(house)) { s2.push(`This is one of the four angles of the chart, where a planet acts visibly and with force.`); support.push("a prominent house"); }
  else if (TRIKONA.includes(house)) { s2.push(`This is a house of fortune and merit, which favours good results.`); support.push("a fortunate house"); }
  else if (p.natural === "malefic" && UPACHAYA.includes(house)) { s2.push(`This is a house of growth, where a planet of its kind does well and improves with time.`); support.push("a house of growth"); }
  else if (DUSTHANA.includes(house)) {
    s2.push(house === 6 ? `This is a house of obstacles and effort, so its results come through overcoming difficulties.`
      : house === 8 ? `This is a house of upheaval and hidden matters, so its results tend to arrive through sudden changes or behind the scenes.`
      : `This is a house of loss and withdrawal, so its results tend to involve expense, distance or retreat.`);
    strain.push("a difficult house");
  }

  const sign = SIGNS[p.g.sign];
  const st = p.standing;
  if (st === "exalted") { s2.push(`${sign} is where ${id} is at its strongest, so its ${w.core} nature works at full power.`); support.push("its strongest sign"); }
  else if (st === "moolatrikona") { s2.push(`${sign} is its most natural working sign, so it acts with clarity and purpose.`); support.push("its most natural sign"); }
  else if (st === "own") { s2.push(`It is at home in ${sign}, its own sign, so it acts confidently and on its own terms.`); support.push("its own sign"); }
  else if (st === "greatFriend" || st === "friend") { s2.push(`${sign} is a friendly sign for it, so it works comfortably.`); support.push("a friendly sign"); }
  else if (st === "enemy" || st === "greatEnemy") { s2.push(`${sign} is uncongenial for it: its ${w.core} nature has to work in ${possessive(sign)} ${signMood(p.g.sign)} atmosphere, which creates some strain.`); strain.push("an uncongenial sign"); }
  else if (st === "debilitated") { s2.push(`${sign} is the sign where ${id} is weakest: its ${w.core} nature meets ${possessive(sign)} ${signMood(p.g.sign)} quality and loses much of its natural sharpness.`); strain.push("its weakest sign"); }
  else if (st === "neutral") s2.push(`${sign} is neutral ground for it.`);
  if (st === "debilitated" && p.yogas.some((y) => y.id === "neecha-bhanga" && !y.name.endsWith("(D9)") && y.evidence.some((e) => e.startsWith(`${id} is debilitated`)))) {
    s2.push(`The weakness is technically cancelled (Neecha Bhanga), which classically allows a weak start to turn into later achievement.`);
    support.push("a cancelled debilitation");
  }
  if (p.dispositor !== id) {
    const d = f.planets[p.dispositor];
    const dl = planetCapacity(d, f).label;
    if (dl === "well supported") { s2.push(`${d.id}, the ruler of the sign it sits in, is in good shape, which gives it a solid base.`); support.push(`a strong ruler of its sign (${d.id})`); }
    else if (dl === "under pressure") { s2.push(`${d.id}, the ruler of the sign it sits in, is itself under strain, so it lacks a firm base.`); strain.push(`a weak ruler of its sign (${d.id})`); }
  }

  // ---- 3. Influences ----
  const s3: string[] = [];
  for (const c of p.conjunctions) {
    if (c.with === "Sun" && p.condition.combust) continue;
    const o = f.planets[c.with];
    const r = influenceSentence(f, p, o, pick(["shares its sign", "sits with it", "is in the same sign"], id + c.with));
    s3.push(r.text);
    (r.support ? support : strain).push(r.support ? `support from ${o.id}` : `pressure from ${o.id}`);
  }
  for (const a of p.aspectsReceived) {
    const o = f.planets[a.from];
    if (p.conjunctions.some((c) => c.with === o.id)) continue;
    const r = influenceSentence(f, p, o, pick(["looks at it from a distance", "casts its aspect on it", "aspects it"], id + o.id));
    s3.push(r.text);
    (r.support ? support : strain).push(r.support ? `${possessive(o.id)} supportive aspect` : `${possessive(o.id)} aspect`);
  }
  if (p.condition.combust) {
    s3.push(`It is also very close to the Sun (combust), so its own voice is overshadowed: the Sun's authority and ego tend to take over what ${id} would otherwise express.`);
    strain.push("being overshadowed by the Sun");
  }
  if (p.war?.winner) {
    const other = p.war.a.id === id ? p.war.b.id : p.war.a.id;
    if (p.war.winner === id) { s3.push(`It is locked in a close contest with ${other} (a planetary war) and comes out the stronger.`); support.push(`winning its contest with ${other}`); }
    else { s3.push(`It is locked in a close contest with ${other} (a planetary war) and comes out the weaker, which drains some of its strength.`); strain.push(`losing its contest with ${other}`); }
  }
  const star = p.g.nakshatra;
  const info = NAKSHATRA_INFO[star.index];
  if (p.nakshatraLord === id) {
    s3.push(`It sits in its own nakshatra, ${star.name} (${info.keywords}), so it expresses its own nature directly.`);
  } else {
    const nl = f.planets[p.nakshatraLord];
    const nlab = planetCapacity(nl, f).label;
    s3.push(`Its nakshatra, ${star.name}, ruled by ${nl.id}, gives it a ${info.keywords} quality, and routes its results through ${nl.id}, which is ${nlab === "well supported" ? "well placed — a quiet source of support" : nlab === "under pressure" ? "itself under strain — another reason its results can be uneven" : "of mixed strength"}.`);
    if (nlab === "well supported") support.push(`a strong nakshatra lord (${nl.id})`);
    else if (nlab === "under pressure") strain.push(`a weak nakshatra lord (${nl.id})`);
  }
  if (p.shadbala) {
    if (p.shadbala.ratio >= 1.2) support.push("good inner strength");
    else if (p.shadbala.ratio < 1) strain.push("limited inner strength");
  }

  // ---- 4. How it adds up ----
  const s4: string[] = [];
  if (support.length && strain.length) {
    s4.push(`So ${id} has ${andList(support.slice(0, 3))} on its side, against ${andList(strain.slice(0, 3))}.`);
    s4.push(tone === "supportive" ? `On balance the support wins, so it can deliver, though not without some friction.`
      : tone === "strained" ? `On balance the strains weigh more, so its promise is real but harder to collect.`
      : `The two sides are fairly even, so its results are likely to be uneven — good in some phases, harder in others.`);
  } else if (support.length) {
    s4.push(`With ${andList(support.slice(0, 3))} and little against it, ${id} is free to deliver what it promises.`);
  } else if (strain.length) {
    s4.push(`With ${andList(strain.slice(0, 3))} and little to offset them, ${id} has to work hard to deliver.`);
  }
  if (p.shadbala) {
    s4.push(p.shadbala.ratio >= 1 ? `Its measured strength meets what it needs to act.` : `Its measured strength falls short of what it needs, so it relies on the support around it.`);
  }

  // ---- 5. Divisional charts ----
  const s5: string[] = [];
  const d9 = p.vargas.find((v) => v.n === 9)!;
  if (!node) {
    if (p.condition.vargottama) s5.push(`In the Navamsha — the chart that shows a planet's deeper strength — it is in the same sign again, which steadies and confirms it.`);
    else if (d9.standing === "exalted" || d9.standing === "own" || d9.standing === "moolatrikona") s5.push(`In the Navamsha, the chart of a planet's deeper strength, it is well placed (${SIGNS[d9.sign]}), so it has more in reserve than its birth-chart position suggests.`);
    else if (d9.standing === "debilitated") s5.push(`In the Navamsha, the chart of a planet's deeper strength, it is weak (${SIGNS[d9.sign]}), so it has less in reserve than its birth-chart position suggests.`);
    else if (d9.standing === "enemy" || d9.standing === "greatEnemy") s5.push(`In the Navamsha, the chart of a planet's deeper strength, it is in an uncongenial sign, which adds to the strain rather than relieving it.`);
    if (p.rules.includes(10) || f.houses[9].occupants.includes(id)) {
      const d10 = p.vargas.find((v) => v.n === 10)!;
      if (d10.standing === "exalted" || d10.standing === "own") s5.push(`In the chart of career (D10) it is strong, which helps it on the professional side.`);
      else if (d10.standing === "debilitated") s5.push(`In the chart of career (D10) it is weak, which makes the professional side more effortful.`);
    }
  }

  // ---- 6. Life areas ----
  const touched = new Set<number>([...p.rules, house]);
  const areas = LIFE_AREAS.filter((a) => a.primary.some((h) => touched.has(h)) || a.karakas.includes(id)).map((a) => a.label);

  // ---- 7. Lived experience ----
  const subject = node ? hw.short : ruledShort(p.rules) || hw.short;
  const lead = pick(["In practical terms", "In everyday terms", "Put simply"], id + "lead");
  const s7 = tone === "supportive"
    ? `${lead}, ${id} points to ${w.gifts}, and ${subject} are likely to come ${hw.outlet} with relative ease.`
    : tone === "strained"
    ? `${lead}, ${id} can still bring ${w.gifts}, but its strained side — ${w.strain} — is more likely to show, and ${subject} tend to come ${hw.outlet} only after setbacks, revisions or delay.`
    : `${lead}, ${id} can bring ${w.gifts}, but at times also ${w.strain}; ${subject} come ${hw.outlet}, though unevenly.`;

  // ---- 8. Timing ----
  const s8: string[] = [];
  if (p.maha) {
    s8.push(ctx.running[0] === id
      ? `It runs your current main period, until ${ctx.date(p.maha.end)}, so these themes are active now.`
      : ctx.running.includes(id)
      ? `It runs your current sub-period, so these themes are active now; its own main period is ${ctx.date(p.maha.start)} to ${ctx.date(p.maha.end)}.`
      : (() => {
          const now = f.mahas?.find((m) => m.lord === ctx.running[0]);
          return now && p.maha.end <= now.start
            ? `Its own main period ran from ${ctx.date(p.maha.start)} to ${ctx.date(p.maha.end)}, when these themes were most active.`
            : `Its own main period runs from ${ctx.date(p.maha.start)} to ${ctx.date(p.maha.end)}, when these themes come to the front.`;
        })());
  } else if (!f.mahas) {
    s8.push(`The timing of its period needs a birth time.`);
  }
  const inStars = p.inItsNakshatras.filter((x) => x !== id);
  if (inStars.length) s8.push(`Its themes are also stirred whenever ${andList(inStars)} run${inStars.length > 1 ? "" : "s"} a period, because ${inStars.length > 1 ? "they sit" : "it sits"} in its nakshatras.`);

  const paragraphs = [para(...s1, ...s2), para(...s3, ...s4, ...s5), para(s7, ...s8)].filter(Boolean);
  const headline = `${id}: ${tone === "supportive" ? "a source of strength" : tone === "strained" ? "a planet under strain" : "mixed in what it delivers"}${!node && p.rules.length ? `, ruling ${ruledShort(p.rules)}` : `, working through ${hw.short}`}`;

  const evidence: Evidence[] = [
    { label: "Houses ruled", value: node ? "none (a node)" : p.rules.map(ord).join(", ") },
    { label: "Placement", value: `${ord(house)} house, ${sign} ${p.g.deg.toFixed(1)}°${st ? `, ${st}` : ""}` },
    { label: "Functional nature", value: `${p.functional.cls}: ${p.functional.reason}` },
    { label: "Dispositor", value: p.dispositor },
    { label: "Nakshatra", value: `${star.name} pada ${star.pada}, lord ${p.nakshatraLord}` },
    { label: "With / aspected by", value: [...p.conjunctions.map((c) => `${c.with} (with)`), ...p.aspectsReceived.map((a) => `${a.from} (${ord(a.nth)} aspect)`)].join(", ") || "none" },
    { label: "Condition", value: [p.condition.combust ? "combust" : "", p.g.retrograde && !node ? "retrograde" : "", p.condition.vargottama ? "vargottama" : ""].filter(Boolean).join(", ") || "—" },
    { label: "Strength", value: `${cap1.label} (${cap1.score > 0 ? "+" : ""}${cap1.score})${p.shadbala ? `, Shadbala ${p.shadbala.ratio.toFixed(2)}×` : ""}` },
    { label: "D9", value: `${SIGNS[d9.sign]}${d9.standing ? `, ${d9.standing}` : ""}` },
  ];
  return { id, headline, tone, paragraphs, areas, evidence };
}
