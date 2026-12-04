// Small writing helpers for the chart reading: lists, capitals and a deterministic choice of
// wording (the same chart always reads the same way, but different charts and planets do not
// all get the same sentence).

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "a", "a and b", "a, b and c" */
export function andList(items: string[]): string {
  const list = items.filter(Boolean);
  return list.length <= 1 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

/** "a", "a or b", "a, b or c" */
export function orList(items: string[]): string {
  const list = items.filter(Boolean);
  return list.length <= 1 ? list.join("") : `${list.slice(0, -1).join(", ")} or ${list[list.length - 1]}`;
}

export const ord = (n: number) => {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const last = n % 10;
  return `${n}${teen ? "th" : last === 1 ? "st" : last === 2 ? "nd" : last === 3 ? "rd" : "th"}`;
};

/** Pick one wording, the same one every time for the same seed. */
export function pick<T>(options: readonly T[], seed: string): T {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return options[Math.abs(h) % options.length];
}

/** Flatten "a and b" phrases into one list: ["money and family", "gains"] -> "money, family and gains". */
export function flatList(phrases: string[]): string {
  const items: string[] = [];
  for (const p of phrases) for (const part of p.split(/,| and /).map((x) => x.trim()).filter(Boolean)) if (!items.includes(part)) items.push(part);
  return andList(items);
}

/** A yoga's name without its bracketed label: "Vasi Yoga (Shubha)" -> "Vasi Yoga". */
export const plainYoga = (name: string) => name.replace(/ \([^)]*\)/g, "");

/** "Pisces'", "Leo's" */
export const possessive = (name: string) => (name.endsWith("s") ? `${name}'` : `${name}'s`);

/** Join sentences into a paragraph, dropping empty ones. */
export const para = (...sentences: Array<string | false | null | undefined>) =>
  sentences.filter((s): s is string => !!s && s.trim().length > 0).map((s) => s.trim()).join(" ");
