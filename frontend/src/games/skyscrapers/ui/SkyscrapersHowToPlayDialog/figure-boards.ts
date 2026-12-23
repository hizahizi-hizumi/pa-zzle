import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  createEmptySkyscrapersCity,
  parseSkyscrapersBoard,
  type SkyscrapersClue,
  type SkyscrapersHeights,
} from "@/games/skyscrapers/puzzle/board";
import {
  createSkyscrapersCityView,
  type SkyscrapersCityView,
  type SkyscrapersClueView,
  type SkyscrapersLotView,
} from "@/games/skyscrapers/session/city-view";

/**
 * ```text
 *    . 4 . 3
 * 2  3 1 4 2  .
 * .  4 2 1 3  2
 * 3  1 3 2 4  .
 * .  2 4 3 1  3
 *    2 . . .
 * ```
 */
const goalBoard = parseSkyscrapersBoard("2002300302400030");

const goalSolution: SkyscrapersHeights = [
  3, 1, 4, 2, 4, 2, 1, 3, 1, 3, 2, 4, 2, 4, 3, 1,
];

export const GOAL_CITY_SIZE = goalBoard.size;
export const GOAL_BUILDING_COUNT = goalSolution.length;

export function createGoalCityView(builtCount: number): SkyscrapersCityView {
  return createSkyscrapersCityView(goalBoard, {
    ...createEmptySkyscrapersCity(goalBoard.size),
    heights: goalSolution.map((height, order) =>
      order < builtCount ? height : null,
    ),
  });
}

export function createGoalOperation(
  builtCount: number,
): SkyscrapersOperation | null {
  const cellIndex = builtCount - 1;
  const buildingHeight = goalSolution[cellIndex] ?? null;
  return buildingHeight === null
    ? null
    : { id: builtCount, type: "built", cellIndex, buildingHeight };
}

export type SkyscrapersRowExample = {
  heights: readonly number[];
  clue: SkyscrapersClue;
};

type SkyscrapersRowExampleView = {
  lots: readonly SkyscrapersLotView[];
  clue: SkyscrapersClueView | null;
};

/** 左の数字の所から見た1行。 */
export function createRowExample({
  heights,
  clue,
}: SkyscrapersRowExample): SkyscrapersRowExampleView {
  const size = heights.length;
  const noClues = Array.from({ length: size }, () => null);
  const city = createSkyscrapersCityView(
    {
      size,
      clues: {
        left: [clue, ...noClues.slice(1)],
        right: noClues,
        top: noClues,
        bottom: noClues,
      },
    },
    {
      ...createEmptySkyscrapersCity(size),
      heights: Array.from(
        { length: size * size },
        (_, cellIndex) => heights[cellIndex] ?? null,
      ),
    },
    clue === null ? null : { side: "left", index: 0 },
  );
  return { lots: city.lots.slice(0, size), clue: city.clues[0] ?? null };
}

export const viewExamples = {
  allowed: { heights: [2, 1, 4, 3], clue: 2 },
  disallowed: { heights: [1, 2, 4, 3], clue: 2 },
} as const satisfies Record<string, SkyscrapersRowExample>;

export const uniqueExamples = {
  allowed: { heights: [3, 1, 4, 2], clue: null },
  disallowed: { heights: [3, 1, 4, 1], clue: null },
} as const satisfies Record<string, SkyscrapersRowExample>;

export const _private = { goalBoard, goalSolution };
