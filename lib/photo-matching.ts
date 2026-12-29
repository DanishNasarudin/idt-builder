/**
 * Links price-list names to Stocklist items. Both are typed by hand, and
 * Stocklist cuts names off at 30 characters:
 *   Corsair iCUE LINK H100i LCD Liquid CPU Cooler
 *   CORSAIR H100I LCD AIO-BLACK
 *
 * A wrong photo is worse than none. A part number in the price-list name
 * decides by itself. Otherwise every word that isn't known to be harmless must
 * be on both sides, and colour, size, Wi-Fi, memory type and efficiency rating
 * must not contradict each other. When two photos fit equally well, neither is used.
 *
 * Add spellings to the tables below. Don't loosen the comparison itself.
 */
export type StockPhoto = {
  itemNumber: string;
  name: string;
  category: string;
  brand: string;
  key: string;
};

export type PhotoMatch =
  | { status: "matched"; by: "part-number" | "name"; photo: StockPhoto }
  | { status: "unsure"; candidates: StockPhoto[] }
  | { status: "none" };

/** Which Stocklist categories to search, by words in the price-list category. */
const CATEGORIES: [RegExp, string[]][] = [
  [/processor/i, ["CPU"]],
  [/cooler/i, ["COOLER", "AIO", "ACCESSORIES"]],
  [/motherboard/i, ["MOBO"]],
  [/\bram\b/i, ["RAM"]],
  [/graphic/i, ["GPU"]],
  [/psu|power ?supply/i, ["PSU"]],
  [/\bcase\b/i, ["CASING", "ACCESSORIES"]],
  [/\bssd\b/i, ["SSD", "ACCESSORIES"]],
  [/\bhdd\b/i, ["HDD"]],
  [/monitor/i, ["MONITOR"]],
  [/mousepad/i, ["PERIPHERAL", "ACCESSORIES"]],
  [/keyboard|mouse|headset|speaker/i, ["PERIPHERAL"]],
  [/\bfans\b/i, ["FAN", "ACCESSORIES"]],
  [/networking/i, ["NETWORKING"]],
  [/software/i, ["SOFTWARE"]],
];

/** The same thing written in different ways. Applied in this order. */
const SPELLINGS: [RegExp, string][] = [
  [/LIAN[ -]LI/g, "LIANLI"],
  [/BE QUIET!?/g, "BEQUIET"],
  [/G\.?SKILL/g, "GSKILL"],
  [/COOLER ?MASTER/g, "COOLERMASTER"],
  [/SUPER FLOWER/g, "SUPERFLOWER"],
  [/PC COOLER/g, "PCCOOLER"],
  [/ID-CPU-/g, "ID-COOLING "],
  [/ID[ -]?COOLING/g, "IDCOOLING"],
  [/TP-LINK/g, "TPLINK"],
  [/D-LINK/g, "DLINK"],
  [/COLORFUL IGAME|IGAME COLORFUL|\bIGAME\b/g, "COLORFUL"],
  [/G\.T\b/g, "GAMING TRIO"],
  [/\bDEATHADDER\b/g, "DA"],
  [/WINDFORCE/g, "WF"],
  [/\bWF ?(\d)(?!E)\b/g, "WF$1"],
  [/\bWI-?FI\b/g, "WIFI"],
  [/\b(WIFI|WF|W) ?([67])(E?)\b(?!\d)/g, "WIFI$2$3"],
  [/\bNON[ -]?A?-?RGB\b/g, " "],
  [/\bDRGB\b|\bA-RGB\b/g, "ARGB"],
  [/\bAROUS\b/g, "AORUS"],
  [/\bNX SNOW\b/g, "NXSNOW"],
  [/ARGB(BLACK|WHITE)/g, "ARGB $1"],
  [/80 ?\+|80 PLUS/g, "80 "],
  [/1GGB/g, "16GB"],
  [/X870A ELITE W7/g, "X870 AORUS ELITE WIFI7"],
  [/X870E A (MASTER|PRO) X\b/g, "X870E AORUS $1 X3D"],
  [/\bPF\b/g, "PULSEFIRE"],
  [/TENKEYLESS/g, "TKL"],
  [/\bWINDOWS\b/g, "WIN"],
  [/64 ?BIT/g, "64BIT"],
  [/\b3 ?IN ?1\b|\bX3\b|(?<=12025.*)TRIO\b/g, "PACK3"],
  [/\bX1\b/g, "PACK1"],
  [/GK600 TKL W\b/g, "GK600 TKL WIRELESS"],
  [/GM340 W\b/g, "GM340 WIRELESS"],
  [/SPEAKERS/g, "SPEAKER"],
  [/MOUSE PAD/g, "MOUSEPAD"],
  [/MASTERBOX /g, ""],
  [/TYPE ?C/g, "USBC"],
  [/AURAFLOW X /g, "AURAFLOW X"],
  // "3PK", "3-P": a pack. "850P" and "1200P" are power supplies.
  [/(?<![\d.+])\b([1-6])[ -]?(?:PCS?|PK|PACK|P)\b/g, "PACK$1"],
  [/TRIPLE (FAN KIT|PACK)|TRI-?PACK/g, "PACK3"],
  [/\bSINGLE (FAN|PACK)\b|\bSINGLE?\b/g, "PACK1"],
  [/\b(\d+) ?(G|T)B?\b/g, "$1$2B"],
  [/\bO(\d+)G\b/g, "OC $1GB"],
];

const SHORT_FORMS: Record<string, string> = {
  BK: "BLACK",
  BLAC: "BLACK",
  BLK: "BLACK",
  BW: "BLACKWIDOW",
  CM: "COOLERMASTER",
  D3: "DDR3",
  D4: "DDR4",
  D5: "DDR5",
  FD: "FRACTAL",
  GREY: "GRAY",
  GS: "GSKILL",
  HS: "HEADSET",
  KB: "KEYBOARD",
  MP: "MOUSEPAD",
  REV: "REVERSE",
  RV: "REVERSE",
  SF: "SUPERFLOWER",
  SNOW: "WHITE",
  TG: "GRIZZLY",
  TR: "THERMALRIGHT",
  TT: "THERMALTAKE",
  WH: "WHITE",
  WHIT: "WHITE",
  WHT: "WHITE",
  WIRELES: "WIRELESS",
  WL: "WIRELESS",
  WLESS: "WIRELESS",
};

const wordSet = (text: string) => new Set(text.trim().split(/\s+/));

/** Never tell two products apart. */
const HARMLESS = wordSet(`
  GEFORCE RADEON NVIDIA AMD INTEL GDDR5 GDDR6 GDDR6X GDDR7 DDR6 DDR7 CPU
  COOLER LIQUID AIO COOLING CASE CASING CHASSIS MID TOWER MIDTOWER FAN FANS
  PWM PSU POWER SUPPLY GOLD BRONZE PLATINUM TITANIUM 80 FULL MODULAR FULLY ATX
  MATX ITX KEYBOARD MOUSE HEADSET MOUSEPAD PAD WIRED MECHANICAL SSD HDD NVME
  M.2 PCIE SATA 2.5 3.5 NEW LIMITED PROMO THE WITH AND FOR DRAGON EDITION
  PROCESSOR TRAY BOX MOTHERBOARD CSM COMBO SPEAKER WEBCAM MONITOR ROG MAG MPG
  MEG ESPORT ESPORTS GRAPHIC GRAPHICS CARD 120MM 140MM VIDEO DESK CHAIR
  SERIES 3.1 5.1 5.0 4.0 3X ICUE LINK MATTE DESIGN TINT COLOR WITHOUT IGPU
  YEARS USB STEREO`);

/** Harmless when only the price list says it, by Stocklist category. */
const EXTRA_IN_PRICE_LIST: Record<string, Set<string>> = {
  ACCESSORIES: wordSet("THERMAL UNIVERSAL MOUNT GAMING"),
  AIO: wordSet("FANLESS"),
  CASING: wordSet("FRAME RS MODULAR 1X F120Q"),
  COOLER: wordSet("AIR"),
  CPU: wordSet("CORE"),
  FAN: wordSet("CABLE SPLITTER SWAP PACK1"),
  NETWORKING: wordSet("ARCHER WIRELESS"),
  PERIPHERAL: wordSet(`
    GAMING TONE CLOUDY CLOUD SWITCH SW TRI MODE LIGHTWEIGHT AP MMO METALLIC
    HALL EFFECT MAGNETIC CHARGING CHERRY REAPER RAINDROP 1K 8K CONTROL COMPACT
    SOUNDBAR 2.1 LINEAR REFINED CHROMA SET MX WIRELESS`),
  SOFTWARE: wordSet("OFFICE FAMILY"),
  SSD: wordSet("YMTC GEN3X4"),
};

/** Harmless when only Stocklist says it, by Stocklist category. */
const EXTRA_IN_STOCKLIST: Record<string, RegExp> = {
  CASING: /^(\d?X?A?R?G?B?FANS?|\d+X|GLASS|FRAME|RS|NON)$/,
  COOLER: /^AIR$/,
  CPU: /^10$/,
  FAN: /^PACK1$/,
  NETWORKING: /^(TL|AC\d+|WIFI)$/,
  PERIPHERAL: /^(MEDIA|PACK3|4IN1|M)$/,
  PSU: /^GB$/,
};

/** Names this long may have lost their last letters in Stocklist. */
const CUT_OFF_LENGTH = 29;

type StockEntry = { photo: StockPhoto; words: string[]; cutOff: boolean };
type ProductName = { raw: string; core: string[]; spec: string[] };

const isColour = (word: string) => word === "BLACK" || word === "WHITE";
const isCapacity = (word: string) => /^\d+(GB|TB)$/.test(word);

/** Harmless when left out, but two different ones are two products. */
const EITHER_OR = [
  wordSet("BRONZE SILVER GOLD PLATINUM TITANIUM"),
  wordSet("120MM 140MM"),
];

function eitherOrContradicts(product: string[], stock: string[]): boolean {
  return EITHER_OR.some((group) => {
    const ours = product.filter((word) => group.has(word));
    const theirs = stock.filter((word) => group.has(word));
    return (
      ours.length > 0 &&
      theirs.length > 0 &&
      !theirs.some((word) => ours.includes(word))
    );
  });
}

const isHarmless = (word: string) =>
  HARMLESS.has(word) ||
  isCapacity(word) ||
  /^(\d+BITS?|PCIE?\d.*|ATX\d.*|GEN\d)$/.test(word);

function toWords(text: string): string[] {
  let result = text.toUpperCase();
  for (const [pattern, replacement] of SPELLINGS) {
    result = result.replace(pattern, replacement);
  }
  return result
    .replace(/[^A-Z0-9.+]+/g, " ")
    .replace(/\.(?!\d)|(?<!\d)\./g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => SHORT_FORMS[word] ?? word);
}

function withoutTags(name: string): string {
  return (
    name
      .replace(/^(\s*(\[[^\]]*\]|\([^)]*\)))+/, "")
      .replace(/^NEW!?\s*/i, "")
      // A price typed without its comma: "...(ATX/DDR5) 759".
      .replace(/([)\s])\s*\d{3,4}$/, "$1")
  );
}

/** Splits off the long specs in brackets; short ones can hold the colour. */
function parseProduct(raw: string): ProductName {
  const specs: string[] = [];
  let core = withoutTags(raw)
    .replace(/\*.*WARRANTY.*$/i, "")
    .replace(/[-–]\s*\d+ ?YEARS?.*$/i, "");
  for (let depth = 0; depth < 3; depth++) {
    core = core.replace(/[[(]([^\][()]*)[\])]/g, (_, inside: string) => {
      const isSpec =
        inside.length > 26 ||
        /WARRANTY|N\/P|PRICE|SUPPORT|OEM|EXCHANGE|\b[TQ]LC\b|\bMODES?\b|HEATSINK|\/|\u0000/i.test(
          inside
        );
      if (!isSpec) return ` ${inside} `;
      specs.push(inside);
      // Marks the outer bracket as specs too.
      return " \u0000 ";
    });
  }
  // A bracket that is never closed.
  core = core.replace(/[[(]([^\])]*)$/, (_, inside: string) => {
    specs.push(inside);
    return " ";
  });
  return { raw, core: toWords(core), spec: toWords(specs.join(" ")) };
}

/** The name without specs, warranty or price, which change more often. */
export const productCore = (productName: string): string =>
  parseProduct(productName).core.join(" ");

const VARIANT = wordSet(`
  BLACK WHITE GRAY SILVER GOLD PINK RED ORANGE YELLOW GREEN BLUE PURPLE BROWN
  BRONZE PLATINUM TITANIUM RGB ARGB WIRED WIRELESS DDR3 DDR4 DDR5`);

/** Colour, capacity and such, also from the specs: they mean another product. */
export function productVariant(productName: string): string {
  const { core, spec } = parseProduct(productName);
  const words = [...core, ...spec].filter(
    (word) => VARIANT.has(word) || isCapacity(word) || /^WIFI/.test(word)
  );
  return Array.from(new Set(words)).sort().join(" ");
}

const compact = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

function codesIn(text: string): string[] {
  const found =
    text.toUpperCase().match(/[A-Z0-9][A-Z0-9.\-/#]{4,}[A-Z0-9]/g) ?? [];
  return found.map(compact);
}

const RAM_CODE = /^(F[45]\d|CM[HKV]\d|K[FV]R?\d|CT|KD5)/;

/** The ways a price list may write this item's part number. */
function partNumbers({ itemNumber, name }: StockPhoto): string[] {
  const codes = codesIn(name).filter((code) => RAM_CODE.test(code));
  const number = itemNumber.replace(/^'/, "").trim();
  const isCode =
    !/\s/.test(number) &&
    number.length >= 5 &&
    /\d/.test(number) &&
    // Barcodes.
    !/^\d{11,}$/.test(number);
  if (!isCode) return codes;

  const code = compact(number);
  if (
    (/[A-Z]/.test(code) && code.length >= 6) ||
    /^\d{3}-\d{6}$/.test(number)
  ) {
    codes.push(code);
  }
  const steelSeries = /-SS-(\d{5})$/.exec(number);
  if (steelSeries) codes.push(`SS${steelSeries[1]}`);
  if (/^LOG-/.test(number)) codes.push(code.slice(3));
  // Keychron: KEY-Q1M-M1
  if (/^KEY-/.test(number)) codes.push(code.slice(3));
  // Lian Li: G99.V100RMIX.00
  if (/^(PH|G\d\w)[.-]/.test(number)) {
    codes.push(
      compact(number.replace(/^G\d\w\./i, "").replace(/\.00(\.UK)?$/i, ""))
    );
  }
  return codes;
}

/** Pairs up words, also when split or joined: "360 X" and "360X". */
function pairWords(core: string[], { words, cutOff }: StockEntry) {
  const used = new Set<number>();
  const missing: string[] = [];
  let at = 0;
  while (at < words.length) {
    const word = words[at];
    const next = words[at + 1];
    const isFree = (i: number) => !used.has(i);
    let hit = core.findIndex((own, i) => isFree(i) && own === word);
    let ownWords = 1;
    let stockWords = 1;
    for (let i = 0; hit < 0 && i < core.length - 1; i++) {
      const two = core[i] + core[i + 1];
      if (two === word) {
        hit = i;
        ownWords = 2;
      } else if (core[i + 2] && two + core[i + 2] === word) {
        hit = i;
        ownWords = 3;
      }
    }
    if (hit < 0 && next) {
      hit = core.findIndex((own, i) => isFree(i) && own === word + next);
      if (hit >= 0) stockWords = 2;
    }
    if (hit < 0 && cutOff && !next) {
      hit = core.findIndex((own, i) => isFree(i) && own.startsWith(word));
    }
    if (hit < 0) {
      missing.push(word);
      at += 1;
    } else {
      for (let i = 0; i < ownWords; i++) used.add(hit + i);
      at += stockWords;
    }
  }
  return {
    used: used.size,
    missing,
    left: core.filter((_, i) => !used.has(i)),
  };
}

const memoryIn = (words: string[]) => words.find((w) => /^DDR[345]$/.test(w));
const wifiIn = (words: string[]) => words.find((w) => /^WIFI\d?E?$/.test(w));

function cableIn(words: string[]): "wireless" | "wired" | null {
  if (words.includes("WIRELESS")) return "wireless";
  return words.some((word) => /^WIRED?$/.test(word)) ? "wired" : null;
}

const gramsIn = (text: string) =>
  Array.from(text.matchAll(/(\d+(?:\.\d+)?) ?G(?:RAM)?\b/gi), (m) => +m[1]);

const hasLights = (text: string) =>
  !/NON.?A?RGB/i.test(text) && /A?RGB/i.test(text);

/** Boards: with and without Wi-Fi differ, and so do WIFI and WIFI6E. */
function wifiContradicts(product: ProductName, stock: string[]): boolean {
  const ours = wifiIn(product.core);
  const theirs = wifiIn(stock);
  if (!ours || !theirs) return Boolean(ours) !== Boolean(theirs);
  if (theirs === "WIFI") return ours !== "WIFI";
  const detail = ours === "WIFI" ? wifiIn(product.spec) ?? ours : ours;
  return detail !== theirs;
}

type Score = {
  photo: StockPhoto;
  /** Lower is better: colour not stated, then smaller gaps, then detail. */
  rank: [number, number, number];
};

/** null unless the two names describe the same product. */
function compare(product: ProductName, entry: StockEntry): Score | null {
  const { photo, words } = entry;
  const { category } = photo;
  const brand = photo.brand.toUpperCase();
  const { core, spec, raw } = product;

  const paired = pairWords(core, entry);
  if (paired.used < 2) return null;
  let { missing, left } = paired;
  let gaps = 0;

  // Colour: white must be stated on both sides; black is often left out.
  const ownColour =
    core.find(isColour) ??
    // Boards list the heatsink colour, which Stocklist leaves out.
    (category === "MOBO" ? undefined : spec.find(isColour));
  let stockColour = words.find(isColour);
  if (!stockColour && entry.cutOff && missing[missing.length - 1] === "W") {
    stockColour = "WHITE";
    missing = missing.slice(0, -1);
  }
  if (
    ownColour !== stockColour &&
    (ownColour === "WHITE" || stockColour === "WHITE")
  ) {
    return null;
  }

  const ownSizes = core.filter(isCapacity);
  const stockSizes = words.filter(isCapacity);
  if (
    ownSizes.length > 0 &&
    stockSizes.length > 0 &&
    !stockSizes.some((size) => ownSizes.includes(size))
  ) {
    return null;
  }

  if (eitherOrContradicts([...core, ...spec], words)) return null;

  const ownMemory = memoryIn(core) ?? memoryIn(spec);
  const stockMemory = memoryIn(words);
  if (ownMemory && stockMemory) {
    if (ownMemory !== stockMemory) return null;
    missing = missing.filter((word) => word !== stockMemory);
    left = left.filter((word) => word !== ownMemory);
  }

  missing = missing.filter(
    (word) =>
      !isColour(word) &&
      !isHarmless(word) &&
      !spec.includes(word) &&
      word !== brand &&
      word !== "GAMIN" &&
      !EXTRA_IN_STOCKLIST[category]?.test(word)
  );
  left = left.filter((word) => {
    if (isColour(word) || isHarmless(word) || word === brand) return false;
    if (!EXTRA_IN_PRICE_LIST[category]?.has(word)) return true;
    if (word === "WIRELESS") gaps += 1;
    return false;
  });

  if (brand === "ASUS") {
    left = left.filter((word) => word !== "GAMING");
    missing = missing.filter((word) => word !== "GAMING");
  }
  // HyperX sells the same mouse with and without a cable.
  if (brand === "HYPERX" && gaps > 0) return null;
  if (brand === "LIANLI") {
    // The part number is in the name, and it wasn't this item's.
    const code = /\[([A-Z0-9-]{3,})\]/.exec(raw)?.[1];
    if (code && !/\s/.test(photo.itemNumber.trim())) return null;
    left = left.filter((word) => word !== code);
  }

  if (category === "MOBO") {
    if (wifiContradicts(product, words)) return null;
    const isOther = (word: string) =>
      !word.startsWith("WIFI") && !(brand === "MSI" && word === "PRO");
    left = left.filter(isOther);
    missing = missing.filter(isOther);
  } else if (category === "PERIPHERAL") {
    const ours = cableIn(core) ?? cableIn(spec);
    const theirs = cableIn(words);
    if (ours && theirs && ours !== theirs) return null;
    missing = missing.filter((word) => word !== "WIRE");
  } else if (category === "FAN" && brand === "JONSBO") {
    missing = missing.filter((word) => word !== "ARGB");
  } else if (category === "ACCESSORIES") {
    const ours = gramsIn(raw);
    const theirs = gramsIn(photo.name);
    if (
      ours.length > 0 &&
      theirs.length > 0 &&
      !ours.some((grams) => theirs.includes(grams))
    ) {
      return null;
    }
  } else if (category === "CASING") {
    if (brand !== "CORSAIR") {
      if (/ARGB/i.test(raw)) missing = missing.filter((w) => w !== "ARGB");
    } else if (hasLights(raw) !== hasLights(photo.name)) {
      return null;
    }
  } else if (category === "GPU") {
    // Factory overclocked cards look the same.
    const before = left.length + missing.length;
    left = left.filter((word) => word !== "OC");
    missing = missing.filter((word) => word !== "OC");
    gaps += before - left.length - missing.length;
    // WINDFORCE without the number of fans.
    const isWindforce = (word: string) => /^WF\d$/.test(word);
    if (left.includes("WF") && missing.some(isWindforce)) {
      left = left.filter((word) => word !== "WF");
      missing = missing.filter((word) => !isWindforce(word));
    }
    if (brand === "ZOTAC" || brand === "SAPPHIRE") {
      left = left.filter((word) => word !== "GAMING");
    } else if (brand === "GIGABYTE") {
      left = left.filter((word) => word !== "AORUS");
    } else if (brand === "COLORFUL" || brand === "INNO3D") {
      left = left.filter((word) => word !== "V" && word !== "V2");
      missing = missing.filter((word) => word !== "V");
    }
  }

  if (missing.length > 0 || left.length > 0) return null;
  const colourGap = ownColour === stockColour ? 0 : 1;
  return { photo, rank: [colourGap, gaps, -words.length] };
}

const byRank = (a: Score, b: Score) =>
  a.rank[0] - b.rank[0] || a.rank[1] - b.rank[1] || a.rank[2] - b.rank[2];

export function createPhotoMatcher(photos: StockPhoto[]) {
  const byPartNumber = new Map<string, StockPhoto>();
  const entries: StockEntry[] = [];
  for (const photo of photos) {
    for (const code of partNumbers(photo)) {
      if (!byPartNumber.has(code)) byPartNumber.set(code, photo);
    }
    entries.push({
      photo,
      words: toWords(photo.name),
      cutOff: photo.name.length >= CUT_OFF_LENGTH,
    });
  }

  function findPartNumber(productName: string): StockPhoto | undefined {
    const codes = codesIn(withoutTags(productName));
    if (/STEELSERIES/i.test(productName)) {
      for (const code of productName.match(/\b6\d{4}\b/g) ?? []) {
        codes.unshift(`SS${code}`);
      }
    }
    codes.push(...codes.map((code) => code.replace(/^PC(?=O11)/, "")));
    const known = codes.find((code) => byPartNumber.has(code));
    return known ? byPartNumber.get(known) : undefined;
  }

  return (productName: string, categoryName: string): PhotoMatch => {
    const photo = findPartNumber(productName);
    if (photo) return { status: "matched", by: "part-number", photo };

    const categories = CATEGORIES.find(([name]) => name.test(categoryName));
    const product = parseProduct(productName);
    const letters = product.core.join("");
    const scores: Score[] = [];
    for (const entry of entries) {
      if (categories && !categories[1].includes(entry.photo.category)) continue;
      // Skips most items cheaply; the real comparison is much slower.
      let shared = 0;
      for (const word of entry.words) if (letters.includes(word)) shared += 1;
      if (shared < 2 && !(shared === 1 && entry.words.length <= 2)) continue;
      const score = compare(product, entry);
      if (score) scores.push(score);
    }
    if (scores.length === 0) return { status: "none" };

    scores.sort(byRank);
    const best = scores.filter((score) => byRank(score, scores[0]) === 0);
    if (new Set(best.map((score) => score.photo.key)).size > 1) {
      return { status: "unsure", candidates: best.map((s) => s.photo) };
    }
    return { status: "matched", by: "name", photo: best[0].photo };
  };
}

/** B760M, X870E, RTX5070TI, RX9070XT */
const CHIP = /^([ABHWXZ]\d{3}[A-Z]{0,2}|(RTX|RX|GTX|GT)\d{3,4}[A-Z]*)$/;

export type PhotoSuggestion = { product: string; photo: StockPhoto };

/**
 * Pairs worth a look by a person: same category, brand, colour and size, and
 * most of the other words. Never shown to customers, so a wrong one only costs
 * a glance. Best pairs first.
 */
export function suggestPhotos(
  photos: StockPhoto[],
  products: { name: string; category: string }[]
): PhotoSuggestion[] {
  const entries = photos.map((photo) => {
    const words = toWords(photo.name);
    // Some items have no brand; their name starts with it.
    const brand = toWords(photo.brand).filter((word) => words.includes(word));
    return {
      photo,
      words,
      brand: brand.length > 0 ? brand : words.slice(0, 1),
      cutOff: photo.name.length >= CUT_OFF_LENGTH,
    };
  });
  const seenIn = new Map<string, number>();
  for (const { words } of entries) {
    for (const word of Array.from(new Set(words))) {
      seenIn.set(word, (seenIn.get(word) ?? 0) + 1);
    }
  }
  const isModel = (word: string) =>
    word.length >= 4 &&
    /\d/.test(word) &&
    !isHarmless(word) &&
    !/^(DDR|WIFI|PACK)/.test(word) &&
    (seenIn.get(word) ?? 0) <= 3;

  const found: (PhotoSuggestion & { score: number })[] = [];
  for (const { name, category } of products) {
    const categories = CATEGORIES.find(([pattern]) => pattern.test(category));
    const { core, spec } = parseProduct(name);
    const own = [...core, ...spec];
    const sizes = core.filter(isCapacity);
    let best: { photo: StockPhoto; score: number } | null = null;
    for (const entry of entries) {
      const { photo, words, brand } = entry;
      if (categories && !categories[1].includes(photo.category)) continue;
      if (!brand.every((word) => own.includes(word))) continue;
      if (own.includes("WHITE") !== words.includes("WHITE")) continue;
      const stockSizes = words.filter(isCapacity);
      if (
        sizes.length > 0 &&
        stockSizes.length > 0 &&
        !stockSizes.some((size) => sizes.includes(size))
      ) {
        continue;
      }
      const { missing } = pairWords(own, entry);
      // Another chipset or graphics chip is another product.
      if (missing.some((word) => CHIP.test(word))) continue;
      const isUseful = (word: string) =>
        !isHarmless(word) && !isColour(word) && !brand.includes(word);
      const useful = words.filter(isUseful);
      const shared = useful.length - missing.filter(isUseful).length;
      if (shared < 1) continue;
      const score = shared / useful.length;
      const sharesModel = useful.some(
        (word) => isModel(word) && !missing.includes(word)
      );
      if (score < (sharesModel ? 0.6 : 0.75)) continue;
      if (score > (best?.score ?? 0)) best = { photo, score };
    }
    if (best) found.push({ product: name, ...best });
  }
  return found
    .sort((a, b) => b.score - a.score)
    .map(({ product, photo }) => ({ product, photo }));
}
