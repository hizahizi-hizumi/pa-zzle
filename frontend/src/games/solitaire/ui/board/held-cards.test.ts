import { _private as cardPrivate } from "@/games/solitaire/puzzle/card";
import {
  getSolitaireHeldCardLift,
  getSolitaireHeldRunBox,
} from "@/games/solitaire/ui/board/held-cards";

const { parseSolitaireCard } = cardPrivate;

function parseCards(text: string) {
  return text.split(" ").map((card) => parseSolitaireCard(card)!);
}

describe("getSolitaireHeldRunBox", () => {
  const cases = [
    [
      "奥に並びでない札がある列は、手前から続く並びだけ",
      "5D 9C 8H 7S",
      { runStart: 1, top: 10, height: 220 },
    ],
    ["1枚だけの列は、その札", "KH", { runStart: 0, top: 0, height: 200 }],
  ] as const;

  test.each(cases)("%sの始まりと上端と高さを返すこと", (_, cards, expected) => {
    const box = getSolitaireHeldRunBox({
      column: parseCards(cards),
      offset: 10,
      cardHeight: 200,
    });

    expect(box).toEqual(expected);
  });
});

describe("getSolitaireHeldCardLift", () => {
  const cases = [
    ["列に重なっていない札は、いっぱいまで", null, 5],
    ["広くずらした列の札は、いっぱいまで", 34, 5],
    ["詰めた列の札は、奥の札の数を覆わない所まで", 19.4, 1.47],
    ["隙間が無いほど詰めた列の札は、持ち上げずに", 8, 0],
  ] as const;

  test.each(cases)("%s上げること", (_, columnOffset, expected) => {
    const lift = getSolitaireHeldCardLift(47, columnOffset);

    expect(lift).toBeCloseTo(expected, 1);
  });
});
