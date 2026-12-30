/** Brings what people really type to one spelling: Cyrillic, any apostrophe, and small slips. */

const CYRILLIC: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n",
  о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "s", ч: "ch", ш: "sh", щ: "sh", ъ: "'", ы: "i", ь: "",
  э: "e", ю: "yu", я: "ya", ў: "o'", қ: "q", ғ: "g'", ҳ: "h",
};

/** Words that carry meaning. A longer word may have one slip, a very long one two. */
const KNOWN = [
  "shkaf", "metr", "metrli", "santimetr", "millimetr", "kiyim", "tokcha", "tokchali", "tortma", "tortmali", "ilgich", "ilgichli", "shtanga", "yashik", "polka",
  "bo'lim", "bo'limga", "bo'limli", "bo'limni", "eshik", "eshiksiz", "eshikli", "ko'ylak", "kostyum", "palto", "choyshab", "ko'rpa", "sochiq", "futbolka",
  "kengligi", "balandligi", "chuqurligi", "kengroq", "torroq", "balandroq", "pastroq", "chuqurroq", "sayozroq", "qo'sh", "birinchi", "ikkinchi", "uchinchi",
  "to'rtinchi", "beshinchi", "oltinchi", "oxirgi", "devordan", "devorgacha", "taxlangan", "osiladigan", "narxi", "material",
];
/** Real words one letter away from a known one. */
const LEAVE = new Set(["boshqa", "eshit", "metro", "polkan", "martli", "tortish", "eshak", "shifr", "shaft"]);

function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + same);
      // Two letters swapped is one slip.
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j]!, before[j - 2]! + 1);
    }
    before = row;
    row = next;
  }
  return row[b.length]!;
}

const bare = (word: string) => word.replaceAll("'", "");

function correct(word: string): string {
  if (word.length < 4 || KNOWN.includes(word) || LEAVE.has(word)) return word;
  const plain = bare(word);
  const exact = KNOWN.find((known) => bare(known) === plain);
  if (exact) return exact;
  if (plain.length < 5) return word;
  const limit = plain.length >= 9 ? 2 : 1;
  let best: { word: string; off: number } | null = null;
  for (const known of KNOWN) {
    if (known.length < 5 || known[0] !== word[0]) continue;
    const off = distance(plain, bare(known), limit);
    if (off <= limit && off < (best?.off ?? limit + 1)) best = { word: known, off };
  }
  return best?.word ?? word;
}

const LONGEST = 600;

export function plainUzbek(raw: string): string {
  return raw
    .slice(0, LONGEST)
    .toLowerCase()
    .replace(/[\u0400-\u04ff]/g, (letter) => CYRILLIC[letter] ?? letter)
    .replace(/[\u2018\u2019\u201B\u02BB\u02BC\u02B9`\u00B4]/g, "'")
    .replace(/[a-z']+/g, correct)
    .replace(/[\s\u00A0]+/g, " ")
    .trim();
}
