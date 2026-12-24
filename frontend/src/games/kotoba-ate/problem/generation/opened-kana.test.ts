import {
  createKotobaAteOpenedIndexRanking,
  listOpenableKotobaAteIndexes,
} from "@/games/kotoba-ate/problem/generation/opened-kana";

describe("listOpenableKotobaAteIndexes", () => {
  test.each([
    ["頭だけを", "かみなり", "head", [0]],
    ["濁点の付く頭を除いて", "だいこん", "head", []],
    ["頭と終わりを除いて", "かみなり", "middle", [1, 2]],
    ["濁点と半濁点と小さい文字を除いて", "もっとぱどる", "middle", [2]],
    ["伸ばす文字を除いて", "らーめん", "middle", [2]],
  ] as const)("%s返すこと", (_, answer, openedPlace, expected) => {
    const indexes = listOpenableKotobaAteIndexes(answer, openedPlace);

    expect(indexes).toEqual(expected);
  });
});

describe("createKotobaAteOpenedIndexRanking", () => {
  // 開けられる文字を持つ言葉の数の中央値は3語。2文字目の「ん」は5語、3文字目の「あ」は3語、「ね」は0語。
  const words = [
    "かんあか",
    "きんあき",
    "くんあく",
    "けんのけ",
    "こんのこ",
    "さらうさ",
  ];
  const rankIndexes = createKotobaAteOpenedIndexRanking(words, "middle");

  test.each([
    ["多すぎる文字より中央に近い文字を", "かんあか", [2, 1]],
    ["無い文字より中央に近い文字を", "さんねさ", [1, 2]],
  ])("%s先に並べること", (_, answer, expected) => {
    const ranking = rankIndexes(answer);

    expect(ranking).toEqual(expected);
  });
});
