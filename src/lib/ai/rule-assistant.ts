import { isWardrobe, type Assistant, type AssistantReply, type FurnitureSpec, type SectionKind, type WardrobeSpec } from "@/lib/contracts";
import { buildFurniture, defaultSpec } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { NOTHING, carryOut, describe, type Proposal } from "./proposal";
import { ruleProvider } from "./rule-provider";
import { plainUzbek } from "./uzbek";

const text = t.konstruktor.assistant;

type Purpose = "hang" | "fold" | "bedding" | "small" | "mixed";
/** Left to right, repeated as far as there are sections. */
const PATTERNS: Record<Purpose, SectionKind[]> = {
  hang: ["rail", "rail", "drawers", "rail", "shelves", "rail"],
  fold: ["shelves", "shelves", "drawers", "rail", "shelves", "shelves"],
  bedding: ["shelves", "shelves", "rail", "shelves", "drawers", "shelves"],
  small: ["drawers", "shelves", "rail", "drawers", "shelves", "drawers"],
  mixed: ["shelves", "rail", "drawers", "rail", "shelves", "drawers"],
};
const PURPOSES: [Purpose, RegExp][] = [
  ["bedding", /choyshab|ko'rpa|yostiq|sochiq/],
  ["fold", /taxla|futbolka|sviter|jinsi|bolalar/],
  ["hang", /osiladi|osish|osib|ko'ylak|kostyum|palto|kurtka|ko'p kiyim|kiyim(?:lar)?(?:im)? ko'p|kiyim uchun/],
  ["small", /ichki kiyim|paypoq|mayda|taqinchoq/],
  ["mixed", /hammasi|aralash|oddiy/],
];
const ORDINALS = ["birinchi", "ikkinchi", "uchinchi", "to'rtinchi", "beshinchi", "oltinchi"];
const WITHOUT = "(?:kerak emas|kerakmas|bo'lmasin|qo'yma|siz(?![a-z]))";

const NUMBER = String.raw`\d+(?:[.,]\d+)?`;
/** "2 metrli", "240 sm", "2,4 m lik": a size without a word for which one it is. */
const LOOSE = new RegExp(String.raw`(?<![\d.,])(${NUMBER})( yarim)? ?(metr|m|santimetr|santi|sm|mm|millimetr)(?:li|lik)?(?![a-z'])(?: (\d{1,3})(?! ?(?:ta|bo'lim|eshik|tortma|tokcha|\d)))?`);
const TIMES = new RegExp(String.raw`(${NUMBER}) ?[x×х*] ?(${NUMBER})(?: ?[x×х*] ?(${NUMBER}))?`);
const DIMENSION = /(?<![a-z'])(?:eni|en|kengligi|kenglik|uzunligi|uzunlik|bo'yi|boyi|balandligi|balandlik|chuqurligi|chuqurlik)(?![a-z])/;

const patternFor = (purpose: Purpose, width: number) =>
  PATTERNS[purpose].slice(0, Math.min(6, Math.max(1, Math.round(width / 600))));

/** The size of a step: "20 santimetr torroq", otherwise one that can be seen. */
function stepOf(input: string): number {
  const amount = input.match(LOOSE);
  if (!amount) return 200;
  const value = Number(amount[1]!.replace(",", "."));
  return Math.round(value * (amount[3]!.startsWith("mm") || amount[3]!.startsWith("mil") ? 1 : amount[3]!.startsWith("s") ? 10 : 1000));
}

function sectionIn(input: string, count: number): number | null {
  if (/oxirgi|o'ngdagi|o'ng tomon/.test(input)) return count;
  if (/chapdagi|chap tomon/.test(input)) return 1;
  if (/o'rtadagi/.test(input)) return Math.ceil(count / 2);
  const word = ORDINALS.findIndex((ordinal) => input.includes(ordinal));
  if (word >= 0) return word + 1;
  const digit = input.match(/(?<!\d)([1-6])(?:-|chi | chi |inchi )(?: ?bo'lim)?/);
  return digit ? Number(digit[1]) : null;
}

interface Understood {
  wish: Proposal;
  /** Set when the answer needs no change, e.g. a question about the price. */
  say?: string;
  question?: AssistantReply["question"];
  found: boolean;
}

async function understand(raw: string, spec: FurnitureSpec, asked: string | null): Promise<Understood> {
  const input = plainUzbek(raw);
  const wish: Proposal = { ...NOTHING, steps: [] };
  const done = (extra: Partial<Understood> = {}): Understood => ({
    wish,
    found: Object.entries(wish).some(([key, value]) => (key === "steps" ? wish.steps.length > 0 : value !== null)),
    ...extra,
  });

  // Relative steps first: "20 sm torroq" is not a width of 20 cm.
  const relative: [RegExp, "width" | "height" | "depth", 1 | -1][] = [
    [/kengroq|kattaroq|uzunroq|enini (?:oshir|kengaytir)/, "width", 1],
    [/torroq|kichikroq|ensizroq|enini (?:kamaytir|qisqartir)/, "width", -1],
    [/balandroq|bo'yini (?:oshir|ko'tar)/, "height", 1],
    [/pastroq|pasaytir|bo'yini (?:kamaytir|qisqartir)/, "height", -1],
    [/chuqurroq/, "depth", 1],
    [/sayozroq|yupqaroq/, "depth", -1],
  ];
  for (const [words, axis, sign] of relative) if (words.test(input)) wish[axis] = spec[axis] + sign * (LOOSE.test(input) ? stepOf(input) : axis === "width" ? 200 : 100);
  const isStep = wish.width !== null || wish.height !== null || wish.depth !== null;

  const wardrobe = isWardrobe(spec) ? spec : null;
  const section = wardrobe ? sectionIn(input, wardrobe.sections.length) : null;
  const kindWord: SectionKind | null = /tortma|yashik/.test(input) ? "drawers" : /ilgich|shtanga/.test(input) ? "rail" : /tokcha|polka/.test(input) ? "shelves" : null;

  if (!isStep) {
    // Three numbers at once, always width, height, depth.
    const times = input.match(TIMES);
    let sized = input;
    if (times) sized = `eni ${times[1]}, bo'yi ${times[2]}${times[3] ? `, chuqurligi ${times[3]}` : ""}`;
    else if (!DIMENSION.test(input)) {
      const loose = input.match(LOOSE);
      const word = asked === text.ask.height ? "bo'yi" : "eni";
      if (loose) sized = `${word} ${loose[1]}${loose[2] ?? ""} ${loose[3]}${loose[4] ? ` ${loose[4]}` : ""}`;
      else if (asked && /^\d+(?:[.,]\d+)?(?: \d{2,3})?$/.test(input)) sized = `${word} ${input}`;
      else sized = "";
    }
    const read = sized ? await ruleProvider.parseRequest({ text: sized, current: wardrobe ?? (defaultSpec("wardrobe") as WardrobeSpec) }) : null;
    for (const axis of ["width", "height", "depth"] as const) if (read?.patch[axis]) wish[axis] = read.patch[axis];
    // "Eni 40 metr": the provider explains the limits better than a silent cut.
    const refused = read && !wish.width && !wish.height && !wish.depth ? read.questions[0] : undefined;
    if (refused && refused !== t.maker.ai.nothingFound) return done({ say: refused });
  }

  if (/devordan devor|ikki devor orasi/.test(input)) wish.mount = "wall-to-wall";
  else if (/alohida tur/.test(input)) wish.mount = "freestanding";

  if (wardrobe) {
    const count = wardrobe.sections.length;
    const add = /qo'sh|yana (?:bitta|bir)/.test(input);
    const drop = /olib tashla|o'chir|kerak emas|kerakmas|kamaytir/.test(input);
    const unwanted = kindWord && new RegExp(`(?:tortma|yashik|ilgich|shtanga|tokcha|polka)[a-z]* ?${WITHOUT}`).test(input);
    if (/bo'lim/.test(input) && add && !kindWord) wish.steps.push({ action: "split", section: section ?? widest(wardrobe) });
    else if (/bo'lim/.test(input) && drop && !kindWord) wish.steps.push({ action: "remove", section: section ?? count });
    else if (kindWord === "shelves" && add) {
      const target = section ?? (wardrobe.sections.indexOf("shelves") + 1 || 1);
      wish.steps.push({ action: "add-shelf", section: target });
    } else if (kindWord && section !== null && !unwanted && !isStep) wish.steps.push({ action: kindWord, section });
    else if (!isStep) {
      const read = await ruleProvider.parseRequest({ text: input, current: wardrobe });
      const purpose = PURPOSES.find(([, words]) => words.test(input))?.[0];
      const explicit = /bo'lim|tortma|yashik|tokcha|polka|ilgich|shtanga/.test(input);
      const width = wish.width ?? wardrobe.width;
      if (read.patch.sections && explicit) wish.sections = read.patch.sections;
      else if (purpose) wish.sections = patternFor(purpose, width);
      else if (wish.width !== null && !buildFurniture({ ...wardrobe, width, interior: undefined }).ok) wish.sections = patternFor("mixed", width);
      if (read.patch.doors !== undefined && /eshi|ochiq/.test(input)) wish.doors = read.patch.doors;
      const many = read.questions.find((question) => /boʻlim sigʻmaydi/.test(question));
      if (many && wish.sections === null) return done({ say: many });
    }
  }

  const out = done();
  if (out.found) return out;
  if (/narx|qancha turadi|necha pul|so'm|arzon|qimmat|chegirma/.test(input)) return { ...out, say: text.price };
  if (/rang|material|mdf|ldsp|shpon|oyna|ko'zgu/.test(input)) return { ...out, say: text.material };
  return out;
}

/** The widest section, 1-based: the one that can best be halved. */
function widest(spec: WardrobeSpec): number {
  const { sectionWidths } = buildFurniture(spec);
  return Math.max(0, sectionWidths.indexOf(Math.max(...sectionWidths))) + 1;
}

const QUESTIONS = {
  width: { text: text.ask.width, answers: [...text.answers.width] },
  height: { text: text.ask.height, answers: [...text.answers.height] },
  purpose: { text: text.ask.purpose, answers: [...text.answers.purpose] },
};

/** Works everywhere and without a key. It understands less than Claude, but never guesses. */
export const ruleAssistant: Assistant = {
  name: "rule",
  async reply({ kind, turns, current }) {
    const spec = current ?? defaultSpec(kind);
    const customer = turns.filter((turn) => turn.role === "customer");
    const last = customer.at(-1)?.text ?? "";
    const before = turns.slice(0, turns.lastIndexOf(customer.at(-1)!)).findLast((turn) => turn.role === "assistant")?.text ?? "";
    const asked = Object.values(text.ask).find((question) => before.includes(question)) ?? null;

    const { wish, say, found } = await understand(last, spec, asked);
    // What has been said so far decides what is still worth asking.
    const everything = plainUzbek(customer.map((turn) => turn.text).join(". "));
    const wasAsked = (question: string) => turns.some((turn) => turn.role === "assistant" && turn.text.includes(question));
    const next = () => {
      if (!isWardrobe(spec)) return undefined;
      const sized = LOOSE.test(everything) || TIMES.test(everything) || DIMENSION.test(everything);
      if (!sized && !wasAsked(text.ask.width)) return QUESTIONS.width;
      const filled = PURPOSES.some(([, words]) => words.test(everything)) || /tortma|yashik|tokcha|polka|ilgich|shtanga|bo'lim/.test(everything);
      if (!filled && !wasAsked(text.ask.purpose)) return QUESTIONS.purpose;
      if (!/bo'yi|baland|x ?\d/.test(everything) && !wasAsked(text.ask.height)) return QUESTIONS.height;
      return undefined;
    };

    if (say) return { text: say };
    if (!found) {
      const wants = /shkaf|mebel|kerak|yasa|yig'|xohla|salom/.test(plainUzbek(last));
      const question = next();
      if (wants && question) return { text: question.text, question };
      return { text: `${text.unclear} ${text.onlyFurniture}` };
    }
    const outcome = carryOut(spec, wish);
    const question = next();
    return {
      text: [describe(spec, outcome), question?.text].filter(Boolean).join(" "),
      ...(outcome.spec !== spec && { spec: outcome.spec }),
      ...(question && { question }),
    };
  },
};
