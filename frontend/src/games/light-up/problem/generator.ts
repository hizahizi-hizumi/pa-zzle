import {
  analyzeLightUpDifficulty,
  type LightUpDifficultyAnalysis,
} from "@/games/light-up/problem/difficulty-analysis";
import { countLightUpSolutions } from "@/games/light-up/problem/generation/exact-solver";
import {
  LIGHT_UP_MAXIMUM_CHAIN_DEPTH,
  traceLightUpHumanSolve,
} from "@/games/light-up/problem/generation/human-solver";
import { createLightUpReadingBoard } from "@/games/light-up/problem/generation/reading-board";
import {
  LIGHT_UP_GENERATOR_VERSION,
  type LightUpClueRemovalCheck,
  type LightUpIdentifiedProblem,
  type LightUpProblemIdentity,
} from "@/games/light-up/problem/problem";
import { parseLightUpBoard } from "@/games/light-up/puzzle/board";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";

/**
 * 1つの identity から作った結果。
 * - `no-white-square`: 黒いマスで埋まった。
 * - `ambiguous-with-all-clues`: 黒いマスすべてに数字を付けても、数字を外す確かめ方を満たさない。
 */
export type LightUpGenerationResult =
  | (LightUpIdentifiedProblem & {
      status: "generated";
      difficultyAnalysis: LightUpDifficultyAnalysis;
    })
  | {
      status: "rejected";
      reason: "no-white-square" | "ambiguous-with-all-clues";
    };

const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

type Notation = string[][];

function toRows(notation: Notation): string[] {
  return notation.map((row) => row.join(""));
}

function placeBlacks(
  size: number,
  blackDensity: number,
  pointSymmetric: boolean,
  random: ProblemRandom,
): Notation {
  const notation = Array.from({ length: size }, () =>
    new Array<string>(size).fill("."),
  );
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (random() < blackDensity) {
        notation[row]![column] = "#";
        if (pointSymmetric) {
          notation[size - 1 - row]![size - 1 - column] = "#";
        }
      }
    }
  }
  return notation;
}

/** 白いマスを無作為の順に見て、照らされていなければ電球にした解から、黒いマスすべてに数字を付ける。 */
function numberBlacks(notation: Notation, random: ProblemRandom): void {
  const board = createLightUpReadingBoard(toRows(notation));
  const bulbPositions = new Set<string>();
  const lit = new Uint8Array(board.cellCount);
  const order = shuffleProblemValues(
    Array.from({ length: board.cellCount }, (_, cellIndex) => cellIndex),
    random,
  );
  for (const cellIndex of order) {
    if (lit[cellIndex] === 1) {
      continue;
    }
    bulbPositions.add(
      `${board.cellRows[cellIndex]},${board.cellColumns[cellIndex]}`,
    );
    for (const seen of board.sights[cellIndex] ?? []) {
      lit[seen] = 1;
    }
  }
  notation.forEach((cells, row) => {
    cells.forEach((cell, column) => {
      if (cell !== "#") {
        return;
      }
      const bulbCount = directions.filter(([rowStep, columnStep]) =>
        bulbPositions.has(`${row + rowStep},${column + columnStep}`),
      ).length;
      cells[column] = String(bulbCount);
    });
  });
}

function createClueRemovalCheck(
  check: LightUpClueRemovalCheck,
): (rows: readonly string[]) => boolean {
  switch (check) {
    case "reading":
      return (rows) =>
        traceLightUpHumanSolve(
          createLightUpReadingBoard(rows),
          LIGHT_UP_MAXIMUM_CHAIN_DEPTH,
        ).status === "solved";
    case "single-lookahead":
      return (rows) =>
        traceLightUpHumanSolve(createLightUpReadingBoard(rows), 0).status ===
        "solved";
    case "uniqueness":
      return (rows) => {
        const { solutionCount, exceededNodeLimit } = countLightUpSolutions(
          createLightUpReadingBoard(rows),
        );
        return solutionCount === 1 && !exceededNodeLimit;
      };
  }
}

/** 数字を無作為の順に外し、外した後も確かめ方を満たすときだけ外したままにする。目安の割合まで減ったら止める。 */
function removeClues(
  notation: Notation,
  canRemain: (rows: readonly string[]) => boolean,
  clueKeepRatio: number,
  random: ProblemRandom,
): void {
  const cluePositions = shuffleProblemValues(
    notation.flatMap((cells, row) =>
      cells.flatMap((cell, column) =>
        /[0-4]/.test(cell) ? [[row, column] as const] : [],
      ),
    ),
    random,
  );
  let keptCount = cluePositions.length;
  for (const [row, column] of cluePositions) {
    if (keptCount <= clueKeepRatio * cluePositions.length) {
      break;
    }
    const cells = notation[row]!;
    const clue = cells[column]!;
    cells[column] = "#";
    if (canRemain(toRows(notation))) {
      keptCount -= 1;
    } else {
      cells[column] = clue;
    }
  }
}

/**
 * 同じ identity からは同じ問題を作る。難易度を指定して作る機能は持たず、
 * 問題集の生成スクリプトが、できた問題を分類して各難易度へ振り分ける。
 */
export function generateLightUpProblem(
  identity: LightUpProblemIdentity,
): LightUpGenerationResult {
  if (identity.generatorVersion !== LIGHT_UP_GENERATOR_VERSION) {
    throw new Error(
      `Unsupported Light Up generator version: ${identity.generatorVersion}`,
    );
  }
  const {
    size,
    blackDensity,
    pointSymmetric,
    clueRemovalCheck,
    clueKeepRatio,
  } = identity.conditions;
  const random = createProblemSeededRandom(`light-up:${identity.seed}`);
  const notation = placeBlacks(size, blackDensity, pointSymmetric, random);
  if (notation.every((cells) => cells.every((cell) => cell !== "."))) {
    return { status: "rejected", reason: "no-white-square" };
  }
  numberBlacks(notation, random);
  const canRemain = createClueRemovalCheck(clueRemovalCheck);
  if (!canRemain(toRows(notation))) {
    return { status: "rejected", reason: "ambiguous-with-all-clues" };
  }
  removeClues(notation, canRemain, clueKeepRatio, random);
  const problem = { board: parseLightUpBoard(toRows(notation)) };
  return {
    status: "generated",
    problem,
    identity,
    difficultyAnalysis: analyzeLightUpDifficulty(problem),
  };
}
