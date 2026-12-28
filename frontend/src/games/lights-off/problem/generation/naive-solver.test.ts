import {
  listCells,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  lightsOffNaivePolicies,
  measureStraightSolveChance,
  playLightsOffNaively,
} from "@/games/lights-off/problem/generation/naive-solver";
import {
  createLightsOffReadingBoard,
  getLightsMadeByPresses,
} from "@/games/lights-off/problem/generation/reading-board";
import { createProblemSeededRandom } from "@/games/problem-seed";

const board = createLightsOffReadingBoard({ size: 5, holeCellIndices: [6] });
const singleCross = getLightsMadeByPresses(board, toCellSet([13]));
const crossesWithoutHint = getLightsMadeByPresses(
  board,
  toCellSet([2, 7, 8, 12, 16, 17]),
);

describe("measureStraightSolveChance", () => {
  test("十字が1つだけ見える盤は、見た目どおりに押せば必ず消えると答えること", () => {
    const chance = measureStraightSolveChance(
      board,
      singleCross,
      1,
      "most-lights-off",
    );

    expect(chance).toBe(1);
  });

  test("押す回数が足りなければ、消えないと答えること", () => {
    const chance = measureStraightSolveChance(
      board,
      getLightsMadeByPresses(board, toCellSet([0, 24])),
      1,
      "fullest-cross",
    );

    expect(chance).toBe(0);
  });
});

describe("playLightsOffNaively", () => {
  function createInput(initialLights: bigint, minimumPressCount: number) {
    return {
      board,
      initialLights,
      minimumPressCount,
      random: createProblemSeededRandom("naive"),
      pressLimit: 12,
    };
  }

  test.each(lightsOffNaivePolicies)(
    "%s で、上限の回数を超えて押さないこと",
    (policy) => {
      const { pressedCells } = playLightsOffNaively(
        policy,
        createInput(crossesWithoutHint, listCells(crossesWithoutHint).length),
      );

      expect(pressedCells.length).toBeLessThanOrEqual(12);
    },
  );

  const immediatePolicies = [
    "most-lights-off",
    "fullest-cross",
    "trial-and-undo",
  ] as const;

  test.each(immediatePolicies)(
    "%s で、十字が1つだけ見える盤を1回で消すこと",
    (policy) => {
      const play = playLightsOffNaively(policy, createInput(singleCross, 1));

      expect(play).toEqual({ solved: true, pressedCells: [13], undoCount: 0 });
    },
  );
});
