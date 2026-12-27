import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";
import {
  countShikakuSolutions,
  type ShikakuSolutionCount,
} from "@/games/shikaku/problem/generation/exact-solver";
import { traceShikakuHumanSolve } from "@/games/shikaku/problem/generation/human-solver";
import { partitionShikakuBoard } from "@/games/shikaku/problem/generation/partition";
import { createShikakuReadingBoard } from "@/games/shikaku/problem/generation/reading-board";
import {
  SHIKAKU_GENERATOR_VERSION,
  type ShikakuGenerationConditions,
  type ShikakuProblem,
  type ShikakuProblemIdentity,
} from "@/games/shikaku/problem/problem";
import {
  getShikakuRectangleArea,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";

const maximumRepairCount = 25;

const cluesPerRepair = 2;

/**
 * 候補を作れなかった理由。
 * - `no-partition`: 盤面を四角で敷き詰められない。
 * - `ambiguous`: 数字を置き直しても答えが2つ以上ある。
 * - `uncounted`: 答えを数える探索が上限に達し、答えが1つか決まらない。
 * - `unreadable`: 答えは1つだが、3手先まで読んでも決まらない。
 */
export type ShikakuRejectionReason =
  | "no-partition"
  | "ambiguous"
  | "uncounted"
  | "unreadable";

export type ShikakuGenerationResult =
  | { status: "generated"; problem: ShikakuProblem }
  | { status: "rejected"; reason: ShikakuRejectionReason };

function pickClueCell(
  { columns }: ShikakuGenerationConditions,
  rectangle: ShikakuRectangle,
  random: ProblemRandom,
): number {
  return pickProblemValue(
    listShikakuRectangleCellIndices({ columns }, rectangle),
    random,
  );
}

function createBoard(
  { rows, columns }: ShikakuGenerationConditions,
  rectangles: readonly ShikakuRectangle[],
  clueCells: readonly number[],
): ShikakuBoard {
  const clues: (number | null)[] = Array(rows * columns).fill(null);
  rectangles.forEach((rectangle, index) => {
    const cellIndex = clueCells[index];
    if (cellIndex !== undefined) {
      clues[cellIndex] = getShikakuRectangleArea(rectangle);
    }
  });
  return { rows, columns, clues };
}

function readRejectionReason({
  solutionCount,
  exceededNodeLimit,
}: Pick<
  ShikakuSolutionCount,
  "solutionCount" | "exceededNodeLimit"
>): ShikakuRejectionReason {
  if (solutionCount >= 2) {
    return "ambiguous";
  }
  return exceededNodeLimit ? "uncounted" : "unreadable";
}

/** 盤面を四角で敷き詰め、数字を四角の中に無作為に置き、読んで決まらなかった数字の場所だけを置き直す。 */
export function generateShikakuProblem({
  generatorVersion,
  seed,
  conditions,
}: ShikakuProblemIdentity): ShikakuGenerationResult {
  if (generatorVersion !== SHIKAKU_GENERATOR_VERSION) {
    throw new RangeError(
      `Unknown Shikaku generator version: ${generatorVersion}`,
    );
  }

  const random = createProblemSeededRandom(
    `shikaku:${generatorVersion}:${conditions.rows}x${conditions.columns}:${conditions.areaProfile}:${seed}`,
  );
  const rectangles = partitionShikakuBoard(conditions, random);
  if (!rectangles) {
    return { status: "rejected", reason: "no-partition" };
  }

  const clueCells = rectangles.map((rectangle) =>
    pickClueCell(conditions, rectangle, random),
  );
  for (let repairCount = 0; ; repairCount += 1) {
    const board = createBoard(conditions, rectangles, clueCells);
    const readingBoard = createShikakuReadingBoard(board);
    const { status, state } = traceShikakuHumanSolve(readingBoard);
    if (status === "solved") {
      return { status: "generated", problem: { board } };
    }
    if (repairCount === maximumRepairCount) {
      return {
        status: "rejected",
        reason: readRejectionReason(countShikakuSolutions(readingBoard)),
      };
    }

    // 読むモデルの数字はマスの番号の順なので、同じ順に並べて四角と対応させる。
    const rectangleIndicesByCell = clueCells
      .map((cellIndex, rectangleIndex) => ({ cellIndex, rectangleIndex }))
      .sort((left, right) => left.cellIndex - right.cellIndex);
    const openRectangleIndices = rectangleIndicesByCell
      .filter((_, clueIndex) => state[clueIndex]?.length !== 1)
      .map(({ rectangleIndex }) => rectangleIndex);
    for (const rectangleIndex of shuffleProblemValues(
      openRectangleIndices,
      random,
    ).slice(0, cluesPerRepair)) {
      const rectangle = rectangles[rectangleIndex];
      if (rectangle) {
        clueCells[rectangleIndex] = pickClueCell(conditions, rectangle, random);
      }
    }
  }
}

export const _private = { readRejectionReason };
