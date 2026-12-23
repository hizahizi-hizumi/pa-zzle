import {
  createMake24Card,
  createMake24Cards,
  type Make24Card,
} from "@/games/make-24/puzzle/cards";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import { combineMake24Cards } from "@/games/make-24/puzzle/transitions";
import { formatMake24CardName } from "@/games/make-24/ui/board/board-names";

function combine(
  first: number,
  operator: Make24Operator,
  second: number,
): Make24Card {
  const result = combineMake24Cards(createMake24Cards([first, second]), {
    firstIndex: 0,
    operator,
    secondIndex: 1,
  });
  const card = result.status === "combined" ? result.cards[1] : null;
  if (!card) {
    throw new Error("2枚を合わせられない");
  }
  return card;
}

describe("formatMake24CardName", () => {
  const cases = [
    ["初めの札", createMake24Card(7), "7"],
    ["マイナスの札", combine(2, "subtract", 7), "マイナス5、2−7"],
    ["分数の札", combine(2, "divide", 3), "3分の2、2÷3"],
  ] as const;

  test.each(cases)(
    "%s を、数とそこまでの式で読み上げること",
    (_, card, expected) => {
      const name = formatMake24CardName(card);

      expect(name).toBe(expected);
    },
  );
});
