import { listWadoKaichinNearMisses } from "@/games/wado-kaichin/problem/generation/near-miss-words";
import { createWadoKaichinWordLinks } from "@/games/wado-kaichin/problem/generation/word-links";

describe("listWadoKaichinNearMisses", () => {
  const surroundings = { left: "決", top: "限", right: "住", bottom: "着" };
  const answerWords = ["決定", "限定", "定住", "定着"];

  test.each([
    [
      "後の漢字とだけ熟語にならない字の、その言葉を返すこと",
      ["決在", "限在", "在住"],
      [{ kanji: "在", word: "在着" }],
    ],
    [
      "前の漢字とだけ熟語にならない字の、その言葉を返すこと",
      ["限在", "在住", "在着"],
      [{ kanji: "在", word: "決在" }],
    ],
    ["2つの漢字と熟語にならない字を数えないこと", ["決在", "在住"], []],
    [
      "残り1つの漢字と同じ字なら、字を重ねた言葉を返すこと",
      ["決住", "限住", "住着"],
      [{ kanji: "住", word: "住住" }],
    ],
  ])("%s", (_, words, expected) => {
    const nearMisses = listWadoKaichinNearMisses(
      surroundings,
      createWadoKaichinWordLinks([...answerWords, ...words]),
    );

    expect(nearMisses).toEqual(expected);
  });
});
