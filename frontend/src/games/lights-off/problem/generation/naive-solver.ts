import {
  type CellSet,
  countCells,
  emptyCellSet,
  listCells,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  LARGEST_FOOTPRINT_CELL_COUNT,
  type LightsOffReadingBoard,
} from "@/games/lights-off/problem/generation/reading-board";
import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

/**
 * 読まずに、見た目で押すマスの選び方。
 * - `most-lights-off`: 明かりがいちばん多く減るマス。
 * - `fullest-cross`: 押すと変わるマスのうち、点いている割合がいちばん高いマス。
 */
export const lightsOffAppearances = [
  "most-lights-off",
  "fullest-cross",
] as const;

export type LightsOffAppearance = (typeof lightsOffAppearances)[number];

/** 押すと変わるマスの数 3・4・5 の公倍数。割合を整数で比べる。 */
const SHARE_DENOMINATOR = 60;

function measureAppearance(
  { footprints }: LightsOffReadingBoard,
  lights: CellSet,
  cellIndex: number,
  appearance: LightsOffAppearance,
): number {
  const footprint = footprints[cellIndex]!;
  const cellCount = countCells(footprint);
  const litCount = countCells(lights & footprint);
  return appearance === "most-lights-off"
    ? 2 * litCount - cellCount
    : (litCount * SHARE_DENOMINATOR) / cellCount;
}

/** 直前に押したマスを除いて、見た目がいちばん合うマス。 */
function listBestLookingCells(
  board: LightsOffReadingBoard,
  lights: CellSet,
  appearance: LightsOffAppearance,
  lastCell: number | null,
): number[] {
  const cells = listCells(board.pressableCells)
    .filter((cellIndex) => cellIndex !== lastCell)
    .map((cellIndex) => ({
      cellIndex,
      measure: measureAppearance(board, lights, cellIndex, appearance),
    }));
  const best = Math.max(...cells.map(({ measure }) => measure));
  return cells
    .filter(({ measure }) => measure === best)
    .map(({ cellIndex }) => cellIndex);
}

/** 見た目だけで押し続けて、`pressCount` 回までに全部消える確率。見た目が同じマスは、等しい確率で選ぶ。 */
export function measureStraightSolveChance(
  board: LightsOffReadingBoard,
  initialLights: CellSet,
  pressCount: number,
  appearance: LightsOffAppearance,
): number {
  type State = { lights: CellSet; lastCell: number | null; chance: number };
  let states: State[] = [{ lights: initialLights, lastCell: null, chance: 1 }];
  let solvedChance = 0;
  for (let press = 0; press < pressCount; press += 1) {
    const nextStates = new Map<CellSet, State>();
    for (const { lights, lastCell, chance } of states) {
      const cells = listBestLookingCells(board, lights, appearance, lastCell);
      for (const cellIndex of cells) {
        const nextLights = lights ^ board.footprints[cellIndex]!;
        const nextChance = chance / cells.length;
        if (nextLights === emptyCellSet) {
          solvedChance += nextChance;
          continue;
        }
        const key =
          (nextLights << BigInt(board.cellCount)) | (1n << BigInt(cellIndex));
        nextStates.set(key, {
          lights: nextLights,
          lastCell: cellIndex,
          chance: (nextStates.get(key)?.chance ?? 0) + nextChance,
        });
      }
    }
    states = [...nextStates.values()];
  }
  return solvedChance;
}

/**
 * 素朴な解き方。
 * - `random-light`: 点いているマスのどれかを押し続ける。
 * - `most-lights-off`・`fullest-cross`: 見た目がいちばん合うマスを押し続ける。
 * - `trial-and-undo`: 明かりが多く減るマスから試しに押し、最少の数まで押しても消えなければ1つ戻して次を試す。
 */
export const lightsOffNaivePolicies = [
  "random-light",
  ...lightsOffAppearances,
  "trial-and-undo",
] as const;

export type LightsOffNaivePolicy = (typeof lightsOffNaivePolicies)[number];

export type LightsOffNaivePlay = {
  solved: boolean;
  /** 押した順のマス。戻すために押したマスも入る。 */
  pressedCells: readonly number[];
  undoCount: number;
};

type NaivePlayInput = {
  board: LightsOffReadingBoard;
  initialLights: CellSet;
  minimumPressCount: number;
  random: ProblemRandom;
  pressLimit: number;
};

function keepPressing(
  { board, initialLights, pressLimit }: NaivePlayInput,
  chooseCell: (lights: CellSet, lastCell: number | null) => number,
): LightsOffNaivePlay {
  let lights = initialLights;
  let lastCell: number | null = null;
  const pressedCells: number[] = [];
  while (lights !== emptyCellSet && pressedCells.length < pressLimit) {
    lastCell = chooseCell(lights, lastCell);
    lights ^= board.footprints[lastCell]!;
    pressedCells.push(lastCell);
  }
  return { solved: lights === emptyCellSet, pressedCells, undoCount: 0 };
}

function tryAndUndo({
  board,
  initialLights,
  minimumPressCount,
  random,
  pressLimit,
}: NaivePlayInput): LightsOffNaivePlay {
  const tieBreakers = board.footprints.map(() => random());
  const pressedCells: number[] = [];
  let undoCount = 0;

  function visit(
    lights: CellSet,
    remainingPressCount: number,
    markedCells: CellSet,
  ): boolean {
    if (lights === emptyCellSet) {
      return true;
    }
    if (
      countCells(lights) >
      LARGEST_FOOTPRINT_CELL_COUNT * remainingPressCount
    ) {
      return false;
    }
    const usefulCells = listCells(lights).reduce(
      (cells, litCell) => cells | board.footprints[litCell]!,
      emptyCellSet,
    );
    const choices = listCells(usefulCells & ~markedCells)
      .map((cellIndex) => ({
        cellIndex,
        gain: measureAppearance(board, lights, cellIndex, "most-lights-off"),
      }))
      .sort(
        (left, right) =>
          right.gain - left.gain ||
          tieBreakers[left.cellIndex]! - tieBreakers[right.cellIndex]!,
      );
    for (const { cellIndex } of choices) {
      if (pressedCells.length >= pressLimit) {
        return false;
      }
      pressedCells.push(cellIndex);
      if (
        visit(
          lights ^ board.footprints[cellIndex]!,
          remainingPressCount - 1,
          markedCells | (1n << BigInt(cellIndex)),
        )
      ) {
        return true;
      }
      if (pressedCells.length >= pressLimit) {
        return false;
      }
      pressedCells.push(cellIndex);
      undoCount += 1;
    }
    return false;
  }

  const solved = visit(initialLights, minimumPressCount, emptyCellSet);
  return { solved, pressedCells, undoCount };
}

/** 画面に見えるもの（明かり・印・残りの数）だけを使い、読まずに押す。戻す手も1回の押しに数え、`pressLimit` 回で打ち切る。 */
export function playLightsOffNaively(
  policy: LightsOffNaivePolicy,
  input: NaivePlayInput,
): LightsOffNaivePlay {
  const { board, random } = input;
  switch (policy) {
    case "random-light":
      return keepPressing(input, (lights) =>
        pickProblemValue(listCells(lights), random),
      );
    case "trial-and-undo":
      return tryAndUndo(input);
    default:
      return keepPressing(input, (lights, lastCell) =>
        pickProblemValue(
          listBestLookingCells(board, lights, policy, lastCell),
          random,
        ),
      );
  }
}
