export type KotobaAteKana = string;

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

const cycleByKana: ReadonlyMap<KotobaAteKana, readonly KotobaAteKana[]> =
  new Map(
    kanaCycles.flatMap((cycle) => {
      const forms = [...cycle];
      return forms.map((kana) => [kana, forms] as const);
    }),
  );

export const kotobaAteKanaList: readonly KotobaAteKana[] = [
  ...cycleByKana.keys(),
].toSorted();

export function isKotobaAteKana(value: string): boolean {
  return cycleByKana.has(value);
}

export function getKotobaAteKanaForms(
  kana: KotobaAteKana,
): readonly KotobaAteKana[] {
  return cycleByKana.get(kana) ?? [kana];
}

const smallKana: ReadonlySet<KotobaAteKana> = new Set("ぁぃぅぇぉっゃゅょ");

export function isSmallKotobaAteKana(kana: KotobaAteKana): boolean {
  return smallKana.has(kana);
}

export function getNextKotobaAteKanaForm(kana: KotobaAteKana): KotobaAteKana {
  const forms = getKotobaAteKanaForms(kana);
  return forms[(forms.indexOf(kana) + 1) % forms.length] ?? kana;
}
