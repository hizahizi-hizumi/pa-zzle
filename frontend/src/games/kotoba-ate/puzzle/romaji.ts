const vowels = ["a", "i", "u", "e", "o"] as const;

const kanaRows: readonly (readonly [heads: string, kana: string])[] = [
  ["", "あいうえお"],
  ["k", "かきくけこ"],
  ["s", "さしすせそ"],
  ["t", "たちつてと"],
  ["n", "なにぬねの"],
  ["h", "はひふへほ"],
  ["m", "まみむめも"],
  ["r", "らりるれろ"],
  ["g", "がぎぐげご"],
  ["z", "ざじずぜぞ"],
  ["d", "だぢづでど"],
  ["b", "ばびぶべぼ"],
  ["p", "ぱぴぷぺぽ"],
  ["x l", "ぁぃぅぇぉ"],
];

const contractedRows: readonly (readonly [heads: string, kana: string])[] = [
  ["ky", "き"],
  ["sy sh", "し"],
  ["ty ch cy", "ち"],
  ["ny", "に"],
  ["hy", "ひ"],
  ["my", "み"],
  ["ry", "り"],
  ["gy", "ぎ"],
  ["zy j jy", "じ"],
  ["dy", "ぢ"],
  ["by", "び"],
  ["py", "ぴ"],
];

const contractedSmallKana = ["ゃ", "ぃ", "ゅ", "ぇ", "ょ"] as const;

const irregularSpellings: Readonly<Record<string, string>> = {
  ya: "や",
  yu: "ゆ",
  yo: "よ",
  wa: "わ",
  wo: "を",
  nn: "ん",
  "n'": "ん",
  xn: "ん",
  "-": "ー",
  shi: "し",
  chi: "ち",
  tsu: "つ",
  fu: "ふ",
  ji: "じ",
  xya: "ゃ",
  lya: "ゃ",
  xyu: "ゅ",
  lyu: "ゅ",
  xyo: "ょ",
  lyo: "ょ",
  xtu: "っ",
  ltu: "っ",
  xtsu: "っ",
  ltsu: "っ",
  fa: "ふぁ",
  fi: "ふぃ",
  fe: "ふぇ",
  fo: "ふぉ",
  fyu: "ふゅ",
  tsa: "つぁ",
  tsi: "つぃ",
  tse: "つぇ",
  tso: "つぉ",
  thi: "てぃ",
  thu: "てゅ",
  dhi: "でぃ",
  dhu: "でゅ",
  twu: "とぅ",
  dwu: "どぅ",
  wi: "うぃ",
  we: "うぇ",
  who: "うぉ",
  ye: "いぇ",
};

const kanaBySpelling: ReadonlyMap<string, string> = new Map([
  ...contractedRows.flatMap(([heads, kana]) =>
    heads
      .split(" ")
      .flatMap((head) =>
        vowels.map(
          (vowel, index) =>
            [head + vowel, kana + contractedSmallKana[index]] as const,
        ),
      ),
  ),
  ...kanaRows.flatMap(([heads, kana]) =>
    heads
      .split(" ")
      .flatMap((head) =>
        vowels.map((vowel, index) => [head + vowel, kana[index]!] as const),
      ),
  ),
  ...Object.entries(irregularSpellings),
]);

const spellingPrefixes: ReadonlySet<string> = new Set(
  [...kanaBySpelling.keys()].flatMap((spelling) =>
    Array.from({ length: spelling.length - 1 }, (_, index) =>
      spelling.slice(0, index + 1),
    ),
  ),
);

export type KotobaAteRomajiReading = {
  kana: string;
  pending: string;
};

export function readKotobaAteRomaji(
  pending: string,
  letter: string,
): KotobaAteRomajiReading {
  let kana = "";
  let rest = pending + letter;
  while (rest !== "") {
    const spelled = kanaBySpelling.get(rest);
    if (spelled !== undefined) {
      return { kana: kana + spelled, pending: "" };
    }
    if (spellingPrefixes.has(rest)) {
      break;
    }
    if (rest.startsWith("n")) {
      kana += "ん";
    } else if (rest.length > 1 && rest[0] === rest[1]) {
      kana += "っ";
    }
    rest = rest.slice(1);
  }
  return { kana, pending: rest };
}

export function finishKotobaAteRomaji(pending: string): string {
  return pending === "n" ? "ん" : "";
}
