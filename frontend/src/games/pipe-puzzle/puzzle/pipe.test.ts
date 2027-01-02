import {
  countPipeTurns,
  getNextPipeTurn,
  listPipeOpenings,
  type PipeKind,
} from "@/games/pipe-puzzle/puzzle/pipe";

/** 始めの形から、右に90度ずつ、同じ形に戻る手前まで回したときの口。 */
const openingsByTurn = [
  ["end", [["up"], ["right"], ["down"], ["left"]]],
  [
    "straight",
    [
      ["up", "down"],
      ["right", "left"],
    ],
  ],
  [
    "curve",
    [
      ["up", "right"],
      ["right", "down"],
      ["down", "left"],
      ["left", "up"],
    ],
  ],
  [
    "tee",
    [
      ["up", "right", "down"],
      ["right", "down", "left"],
      ["down", "left", "up"],
      ["left", "up", "right"],
    ],
  ],
] as const satisfies readonly (readonly [PipeKind, unknown])[];

describe("getNextPipeTurn", () => {
  test.each(openingsByTurn)(
    "%s を回すたびに口が右へ90度ずつ移り、ひと回りすると始めの向きに戻ること",
    (kind, expected) => {
      const turns = [0];
      while (turns.length < expected.length) {
        turns.push(getNextPipeTurn(kind, turns.at(-1)!));
      }
      const openings = turns.map((turn) => listPipeOpenings(kind, turn));
      const returned = getNextPipeTurn(kind, turns.at(-1)!);
      const turnCount = countPipeTurns(kind);

      expect(openings).toEqual(expected);
      expect(returned).toBe(0);
      expect(turnCount).toBe(expected.length);
    },
  );
});
