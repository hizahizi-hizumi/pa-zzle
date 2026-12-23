import {
  assertNumberSnakeProblem,
  type NumberSnakeProblem,
  type NumberSnakeProblemFeatures,
} from "@/games/number-snake/problem/problem";

/**
 * 答えの道と、最初から見せる数字の表記。
 * 1のマス（行×一辺＋列の2桁）に、次の数字のマスへの向き（`a` が上で、時計回りに `h` が左上）を並べ、
 * 最初から見せる数字へ着く向きを大文字にする。1は必ず見せる。
 */
export type EncodedPath = string;

const encodedStartLength = 2;

const steps = [
  { direction: "a", rowOffset: -1, columnOffset: 0 },
  { direction: "b", rowOffset: -1, columnOffset: 1 },
  { direction: "c", rowOffset: 0, columnOffset: 1 },
  { direction: "d", rowOffset: 1, columnOffset: 1 },
  { direction: "e", rowOffset: 1, columnOffset: 0 },
  { direction: "f", rowOffset: 1, columnOffset: -1 },
  { direction: "g", rowOffset: 0, columnOffset: -1 },
  { direction: "h", rowOffset: -1, columnOffset: -1 },
] as const;

const stepByDirection = new Map<string, (typeof steps)[number]>(
  steps.map((step) => [step.direction, step]),
);

type EncodedStep = { direction: string; shown: boolean };

function readEncodedSteps(encodedPath: EncodedPath): EncodedStep[] {
  return Array.from(encodedPath.slice(encodedStartLength), (notation) => {
    const direction = notation.toLowerCase();
    return { direction, shown: notation !== direction };
  });
}

function getStepBoardSize(encodedSteps: readonly EncodedStep[]): number {
  return Math.sqrt(encodedSteps.length + 1);
}

export function encodeNumberSnakePath(
  { board: { size, givens } }: NumberSnakeProblem,
  answerPath: readonly number[],
): EncodedPath {
  const [start = 0, ...rest] = answerPath;
  const directions = rest.map((cellIndex, index) => {
    const previous = answerPath[index] ?? 0;
    const step = steps.find(
      ({ rowOffset, columnOffset }) =>
        Math.floor(cellIndex / size) ===
          Math.floor(previous / size) + rowOffset &&
        cellIndex % size === (previous % size) + columnOffset,
    );
    if (!step) {
      throw new RangeError("Number Snake path must link neighboring cells");
    }
    return givens[cellIndex] === null
      ? step.direction
      : step.direction.toUpperCase();
  });
  return String(start).padStart(encodedStartLength, "0") + directions.join("");
}

/** 順番ごとのマスの番号。全部のマスを1回ずつ通らなければ拒む。 */
export function decodeNumberSnakeAnswerPath(
  encodedPath: EncodedPath,
): number[] {
  const encodedSteps = readEncodedSteps(encodedPath);
  const size = getStepBoardSize(encodedSteps);
  const start = Number(encodedPath.slice(0, encodedStartLength));
  const answerPath = [start];
  let row = Math.floor(start / size);
  let column = start % size;
  for (const { direction } of encodedSteps) {
    const step = stepByDirection.get(direction);
    if (!step) {
      throw new RangeError(`Unknown Number Snake path direction: ${direction}`);
    }
    row += step.rowOffset;
    column += step.columnOffset;
    const cellIndex = row * size + column;
    const inside = row >= 0 && row < size && column >= 0 && column < size;
    if (!inside || answerPath.includes(cellIndex)) {
      throw new RangeError("Number Snake path must visit every cell once");
    }
    answerPath.push(cellIndex);
  }
  return answerPath;
}

export function decodeNumberSnakeProblem(
  encodedPath: EncodedPath,
): NumberSnakeProblem {
  const encodedSteps = readEncodedSteps(encodedPath);
  const givens: (number | null)[] = Array(encodedSteps.length + 1).fill(null);
  decodeNumberSnakeAnswerPath(encodedPath).forEach((cellIndex, order) => {
    if (order === 0 || encodedSteps[order - 1]?.shown) {
      givens[cellIndex] = order + 1;
    }
  });
  const problem = { board: { size: getStepBoardSize(encodedSteps), givens } };
  assertNumberSnakeProblem(problem);
  return problem;
}

/** 図鑑の絞り込みでレベルの全問について求めるので、盤面を作り直さず、道の表記から数える。 */
export function readNumberSnakeEncodedPathFeatures(
  encodedPath: EncodedPath,
): NumberSnakeProblemFeatures {
  const encodedSteps = readEncodedSteps(encodedPath);
  let hiddenRunLength = 0;
  let longestHiddenRunLength = 0;
  for (const { shown } of encodedSteps) {
    hiddenRunLength = shown ? 0 : hiddenRunLength + 1;
    longestHiddenRunLength = Math.max(longestHiddenRunLength, hiddenRunLength);
  }
  return {
    size: getStepBoardSize(encodedSteps),
    givenCount: 1 + encodedSteps.filter(({ shown }) => shown).length,
    longestHiddenRunLength,
  };
}
