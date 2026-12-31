import { _private as cardPrivate } from "@/games/solitaire/puzzle/card";
import {
  emptySolitaireFoundations,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import { getSolitaireBoardGeometry } from "@/games/solitaire/ui/board/board-geometry";
import {
  getSolitaireBump,
  getSolitaireCardMotionKey,
  listSolitaireHeldCardKeys,
} from "@/games/solitaire/ui/board/card-motion";

const { parseSolitaireCard } = cardPrivate;

function parseCards(text: string) {
  return text === ""
    ? []
    : text.split(" ").map((card) => parseSolitaireCard(card)!);
}

const before: SolitaireState = {
  columns: [
    parseCards("5D 9C 8H 7S"),
    parseCards("10H"),
    [],
    parseCards("3C"),
    parseCards("4D"),
    parseCards("6S"),
    parseCards("JD"),
  ],
  stock: parseCards("QS KS"),
  waste: parseCards("AH"),
  foundations: emptySolitaireFoundations,
};

const geometry = getSolitaireBoardGeometry({
  width: 372,
  height: 900,
  columnLengths: before.columns.map((column) => column.length),
});

describe("listSolitaireHeldCardKeys", () => {
  test("列では、手前から続く並びの札をまとめて返すこと", () => {
    const keys = listSolitaireHeldCardKeys(before, {
      pile: "column",
      columnIndex: 0,
    });

    expect(keys).toEqual(parseCards("9C 8H 7S").map(getSolitaireCardMotionKey));
  });
});

describe("getSolitaireBump", () => {
  const cases = [
    ["右の列へは、右へ進める", { pile: "column", columnIndex: 6 }, 1],
    ["左の列へは、左へ進める", { pile: "column", columnIndex: 1 }, -1],
  ] as const;

  test.each(cases)("%sこと", (_, target, x) => {
    const bump = getSolitaireBump(
      before,
      geometry,
      { pile: "column", columnIndex: 3 },
      target,
    );

    expect(bump?.direction.x).toBeCloseTo(x);
    expect(bump?.direction.y).toBeCloseTo(0);
  });

  test("並びのすぐ奥の札を、全体が見える札として返すこと", () => {
    const bump = getSolitaireBump(
      before,
      geometry,
      { pile: "column", columnIndex: 0 },
      { pile: "column", columnIndex: 3 },
    );

    expect(bump?.uncoveredKey).toBe(
      getSolitaireCardMotionKey(parseSolitaireCard("5D")!),
    );
  });
});
