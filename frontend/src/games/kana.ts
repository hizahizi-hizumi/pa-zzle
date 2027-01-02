export type Kana = string;

// 1つの組は、元の文字を先頭に、切り替えで巡る順に並べる。巡る順は言葉に多く出る順。
const kanaCycles = [
  "あぁ",
  "いぃ",
  "うぅ",
  "えぇ",
  "おぉ",
  "かが",
  "きぎ",
  "くぐ",
  "けげ",
  "こご",
  "さざ",
  "しじ",
  "すず",
  "せぜ",
  "そぞ",
  "ただ",
  "ちぢ",
  "つっづ",
  "てで",
  "とど",
  "な",
  "に",
  "ぬ",
  "ね",
  "の",
  "はばぱ",
  "ひびぴ",
  "ふぶぷ",
  "へべぺ",
  "ほぼぽ",
  "ま",
  "み",
  "む",
  "め",
  "も",
  "やゃ",
  "ゆゅ",
  "よょ",
  "ら",
  "り",
  "る",
  "れ",
  "ろ",
  "わ",
  "を",
  "ん",
  "ー",
] as const;

const cycleByKana: ReadonlyMap<Kana, readonly Kana[]> = new Map(
  kanaCycles.flatMap((cycle) => {
    const forms = [...cycle];
    return forms.map((kana) => [kana, forms] as const);
  }),
);

export const kanaList: readonly Kana[] = [...cycleByKana.keys()].toSorted();

export function isKana(value: string): boolean {
  return cycleByKana.has(value);
}

export function getKanaForms(kana: Kana): readonly Kana[] {
  return cycleByKana.get(kana) ?? [kana];
}

const smallKana: ReadonlySet<Kana> = new Set("ぁぃぅぇぉっゃゅょ");

export function isSmallKana(kana: Kana): boolean {
  return smallKana.has(kana);
}

export function getNextKanaForm(kana: Kana): Kana {
  const forms = getKanaForms(kana);
  return forms[(forms.indexOf(kana) + 1) % forms.length] ?? kana;
}
