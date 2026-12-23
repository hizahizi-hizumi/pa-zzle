import {
  createMake24Card,
  createMake24Cards,
} from "@/games/make-24/puzzle/cards";
import { createMake24Rational } from "@/games/make-24/puzzle/rational";
import {
  combineMake24Cards,
  type Make24Combination,
} from "@/games/make-24/puzzle/transitions";

describe("combineMake24Cards", () => {
  const cards = createMake24Cards([2, 5, 7, 10]);

  test("先に選んだ札から後に選んだ札を引き、できた札を後に選んだ札の場所に置くこと", () => {
    const result = combineMake24Cards(cards, {
      firstIndex: 0,
      operator: "subtract",
      secondIndex: 2,
    });

    expect(result).toEqual({
      status: "combined",
      cards: [
        null,
        cards[1],
        {
          value: createMake24Rational(-5),
          expression: {
            kind: "operation",
            left: { kind: "number", value: 2 },
            operator: "subtract",
            right: { kind: "number", value: 7 },
          },
        },
        cards[3],
      ],
    });
  });

  test("0の札で割る手を、0での割り算として返すこと", () => {
    const result = combineMake24Cards([cards[0] ?? null, createMake24Card(0)], {
      firstIndex: 0,
      operator: "divide",
      secondIndex: 1,
    });

    expect(result).toEqual({ status: "division-by-zero" });
  });

  const ignoredCases = [
    ["同じ札どうし", { firstIndex: 1, operator: "add", secondIndex: 1 }],
    ["札の無い場所から", { firstIndex: 0, operator: "add", secondIndex: 1 }],
    ["札の無い場所へ", { firstIndex: 1, operator: "add", secondIndex: 0 }],
    ["盤面の外へ", { firstIndex: 1, operator: "add", secondIndex: 4 }],
  ] as const satisfies readonly (readonly [string, Make24Combination])[];

  test.each(ignoredCases)("%s の手を受け付けないこと", (_, combination) => {
    const result = combineMake24Cards([null, ...cards.slice(1)], combination);

    expect(result).toEqual({ status: "ignored" });
  });
});
