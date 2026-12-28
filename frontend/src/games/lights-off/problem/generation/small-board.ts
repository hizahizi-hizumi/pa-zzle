import {
  type LightsOffDifficulty,
  lightsOffLevelCombinations,
} from "@/games/lights-off/difficulty";
import {
  type CellSet,
  countCells,
  emptyCellSet,
  listCells,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  findLightsOffPressRejection,
  screenLightsOffCandidate,
} from "@/games/lights-off/problem/generation/level-screening";
import { listLightsOffProcedures } from "@/games/lights-off/problem/generation/procedure";
import { createLightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";
import {
  getOrientationKey,
  listOrientations,
} from "@/games/lights-off/problem/generation/symmetry";
import type { LightsOffReadingWorkload } from "@/games/lights-off/problem/problem";
import type { LightsOffBoard } from "@/games/lights-off/puzzle/board";
import { type ProblemRandom, shuffleProblemValues } from "@/games/problem-seed";

const SMALL_BOARD_SIZE = 5;

/** 押し方が少なく、全部を数え上げられる盤。 */
export const lightsOffSmallBoard: LightsOffBoard = {
  size: SMALL_BOARD_SIZE,
  holeCellIndices: [],
};

const smallBoardCellCount = SMALL_BOARD_SIZE * SMALL_BOARD_SIZE;

/** 近くない問題を選ぶときに、同じ数だけ近い問題の順を変えて試す回数。 */
const SELECTION_ROUND_COUNT = 20;

export type LightsOffSmallBoardProblem = {
  solution: CellSet;
  pressCount: number;
  workload: LightsOffReadingWorkload;
  lightCount: number;
};

function* generatePressSets(
  pressCount: number,
  start = 0,
  presses = emptyCellSet,
): Generator<CellSet> {
  if (pressCount === 0) {
    yield presses;
    return;
  }
  for (
    let cellIndex = start;
    cellIndex <= smallBoardCellCount - pressCount;
    cellIndex += 1
  ) {
    yield* generatePressSets(
      pressCount - 1,
      cellIndex + 1,
      presses | (1n << BigInt(cellIndex)),
    );
  }
}

/** 5×5 で、そのレベルの問題集に採れる問題の全部。回転・裏返しで重なるものは1つにまとめる。 */
export function listLightsOffSmallBoardProblems(
  difficulty: LightsOffDifficulty,
): LightsOffSmallBoardProblem[] {
  const board = createLightsOffReadingBoard(lightsOffSmallBoard);
  const procedures = listLightsOffProcedures(board);
  const { minimum, maximum } =
    lightsOffLevelCombinations[difficulty].minimumPressCount;
  const problems: LightsOffSmallBoardProblem[] = [];
  for (let pressCount = minimum; pressCount <= maximum; pressCount += 1) {
    for (const solution of generatePressSets(pressCount)) {
      if (
        findLightsOffPressRejection(difficulty, board, procedures, solution) !==
          null ||
        getOrientationKey(SMALL_BOARD_SIZE, solution) !== solution
      ) {
        continue;
      }
      const screening = screenLightsOffCandidate(
        difficulty,
        board,
        solution,
        procedures,
      );
      if (screening.status === "accepted") {
        const { workload, lightCount } = screening;
        problems.push({ solution, pressCount, workload, lightCount });
      }
    }
  }
  return problems;
}

/** 押すマスを1つ足し引きするか、1つを隣へずらした答え。 */
function listCloseSolutions(solution: CellSet): CellSet[] {
  const cellIndices = Array.from(
    { length: smallBoardCellCount },
    (_, index) => index,
  );
  const added = cellIndices.map(
    (cellIndex) => solution ^ (1n << BigInt(cellIndex)),
  );
  const shifted = listCells(solution).flatMap((from) =>
    cellIndices
      .filter(
        (to) =>
          (solution & (1n << BigInt(to))) === emptyCellSet &&
          Math.abs((to % SMALL_BOARD_SIZE) - (from % SMALL_BOARD_SIZE)) <= 1 &&
          Math.abs(
            Math.floor(to / SMALL_BOARD_SIZE) -
              Math.floor(from / SMALL_BOARD_SIZE),
          ) <= 1,
      )
      .map((to) => solution ^ (1n << BigInt(from)) ^ (1n << BigInt(to))),
  );
  return [...added, ...shifted];
}

/** 互いに近くない問題の、大きい集まりを探す。残りの中で、近い問題がいちばん少ないものから採る。 */
function pickDistantProblems(
  solutions: readonly CellSet[],
  closeSolutions: ReadonlyMap<CellSet, ReadonlySet<CellSet>>,
  random: ProblemRandom,
): CellSet[] {
  const closeCounts = new Map(
    shuffleProblemValues(solutions, random).map((solution) => [solution, 0]),
  );
  for (const solution of closeCounts.keys()) {
    let count = 0;
    for (const other of closeSolutions.get(solution)!) {
      count += closeCounts.has(other) ? 1 : 0;
    }
    closeCounts.set(solution, count);
  }
  const picked: CellSet[] = [];
  while (closeCounts.size > 0) {
    let next: CellSet | null = null;
    let fewest = Number.POSITIVE_INFINITY;
    for (const [solution, count] of closeCounts) {
      if (count < fewest) {
        next = solution;
        fewest = count;
      }
    }
    picked.push(next!);
    const removed = [next!, ...closeSolutions.get(next!)!].filter((solution) =>
      closeCounts.delete(solution),
    );
    for (const solution of removed) {
      for (const other of closeSolutions.get(solution)!) {
        const count = closeCounts.get(other);
        if (count !== undefined) {
          closeCounts.set(other, count - 1);
        }
      }
    }
  }
  return picked;
}

/**
 * 押す数の少ない順に、互いに近くない問題を、押す数ごとの `limits` の数まで採る。
 * 短い問題は数が少ないので、先に採れるだけ採る。
 */
export function pickLightsOffSmallBoardProblems(
  problems: readonly LightsOffSmallBoardProblem[],
  limits: ReadonlyMap<number, number>,
  random: ProblemRandom,
): LightsOffSmallBoardProblem[] {
  const problemBySolution = new Map(
    problems.map((problem) => [problem.solution, problem]),
  );
  const closeSolutions = new Map(
    problems.map(({ solution }) => [
      solution,
      new Set(
        listCloseSolutions(solution)
          .map((close) => getOrientationKey(SMALL_BOARD_SIZE, close))
          .filter(
            (close) => close !== solution && problemBySolution.has(close),
          ),
      ),
    ]),
  );
  // 向きをそろえた一方からだけ近く見えることがあるので、両方から結ぶ。
  for (const [solution, others] of closeSolutions) {
    for (const other of others) {
      closeSolutions.get(other)!.add(solution);
    }
  }
  const picked: CellSet[] = [];
  const blocked = new Set<CellSet>();
  for (const [pressCount, limit] of [...limits].sort(
    ([left], [right]) => left - right,
  )) {
    const available = problems
      .filter(
        (problem) =>
          problem.pressCount === pressCount && !blocked.has(problem.solution),
      )
      .map(({ solution }) => solution);
    const largest = Array.from({ length: SELECTION_ROUND_COUNT }, () =>
      pickDistantProblems(available, closeSolutions, random),
    ).reduce((best, other) => (other.length > best.length ? other : best));
    for (const solution of largest.slice(0, limit)) {
      picked.push(solution);
      for (const close of closeSolutions.get(solution)!) {
        blocked.add(close);
      }
    }
  }
  return picked.map((solution) => problemBySolution.get(solution)!);
}

/**
 * 穴の無い盤の答えの向きを、順に選ぶ。
 * 同じ向きのままだと押すマスの1つしか違わない問題が、いちばん少なくなる向きにする。向きが1つに偏ることも無くなる。
 */
export function turnLightsOffSolutionsApart(
  solutions: readonly { size: number; solution: CellSet }[],
  random: ProblemRandom,
): CellSet[] {
  const turnedBySize = new Map<number, CellSet[]>();
  return solutions.map(({ size, solution }) => {
    const turned = turnedBySize.get(size) ?? [];
    turnedBySize.set(size, turned);
    const orientations = shuffleProblemValues(
      listOrientations(size, solution),
      random,
    ).map((orientation) => ({
      orientation,
      lookalikeCount: turned.filter(
        (other) => countCells(orientation ^ other) <= 2,
      ).length,
    }));
    const { orientation } = orientations.reduce((best, other) =>
      other.lookalikeCount < best.lookalikeCount ? other : best,
    );
    turned.push(orientation);
    return orientation;
  });
}
