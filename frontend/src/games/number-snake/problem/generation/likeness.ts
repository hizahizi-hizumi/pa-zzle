import type { AnswerPath } from "@/games/number-snake/problem/generation/answer-path";
import type { NumberSnakeBoard } from "@/games/number-snake/puzzle/board";

/** 答えの道のつながりの違いがこの数以下なら、同じ道をたどるのとほとんど変わらない。 */
const CLOSE_LINK_DIFFERENCE = 2;

/** 同じマスに同じ数字が見える割合がこれ以上なら、始めの見た目が近い。 */
const CLOSE_GIVEN_RATIO = 0.5;

/** 回転・裏返しで重ねる8通りの、マスの番号の写し先。 */
function listCellTransforms(size: number): number[][] {
  const last = size - 1;
  return [false, true].flatMap((transposed) =>
    [false, true].flatMap((rowsReversed) =>
      [false, true].map((columnsReversed) =>
        Array.from({ length: size * size }, (_, cellIndex) => {
          const position = [
            Math.floor(cellIndex / size),
            cellIndex % size,
          ] as const;
          const [row, column] = transposed ? position.toReversed() : position;
          return (
            (rowsReversed ? last - (row ?? 0) : (row ?? 0)) * size +
            (columnsReversed ? last - (column ?? 0) : (column ?? 0))
          );
        }),
      ),
    ),
  );
}

type GivenMark = string;

function listGivenMarks(
  { givens }: NumberSnakeBoard,
  transform: readonly number[],
  numbersReversed: boolean,
): GivenMark[] {
  return givens.flatMap((number, cellIndex) =>
    number === null
      ? []
      : [
          `${transform[cellIndex]}:${numbersReversed ? givens.length + 1 - number : number}`,
        ],
  );
}

/** 回転・裏返しと番号の反転（合わせて16通り）でそろえた盤面。同じ問題なら同じ文字列になる。 */
export function createNumberSnakeSymmetryKey(board: NumberSnakeBoard): string {
  const keys = listCellTransforms(board.size).flatMap((transform) =>
    [false, true].map((numbersReversed) =>
      listGivenMarks(board, transform, numbersReversed).sort().join(),
    ),
  );
  return `${board.size}|${keys.sort()[0]}`;
}

export type NumberSnakeLikeness = {
  size: number;
  givenCount: number;
  linkSets: readonly ReadonlySet<number>[];
  givenMarkSets: readonly ReadonlySet<GivenMark>[];
};

function listLinkKeys(
  answerPath: AnswerPath,
  transform: readonly number[],
): number[] {
  return answerPath.slice(1).map((cellIndex, index) => {
    const ends = [answerPath[index] ?? 0, cellIndex].map(
      (end) => transform[end] ?? 0,
    );
    return Math.min(...ends) * transform.length + Math.max(...ends);
  });
}

/** 重ねて比べるための形。先頭は、向きを変えない形にする。 */
export function createNumberSnakeLikeness(
  board: NumberSnakeBoard,
  answerPath: AnswerPath,
): NumberSnakeLikeness {
  const transforms = listCellTransforms(board.size);
  return {
    size: board.size,
    givenCount: board.givens.filter((number) => number !== null).length,
    linkSets: transforms.map(
      (transform) => new Set(listLinkKeys(answerPath, transform)),
    ),
    givenMarkSets: transforms.flatMap((transform) =>
      [false, true].map(
        (numbersReversed) =>
          new Set(listGivenMarks(board, transform, numbersReversed)),
      ),
    ),
  };
}

function countMostShared<T>(
  base: ReadonlySet<T> | undefined,
  others: readonly ReadonlySet<T>[],
): number {
  const values = [...(base ?? [])];
  return Math.max(
    ...others.map((other) => values.filter((value) => other.has(value)).length),
  );
}

/** 向きと番号の並びをそろえて重ねたとき、道か始めの見た目がほとんど同じか。 */
export function isCloseNumberSnakeProblem(
  left: NumberSnakeLikeness,
  right: NumberSnakeLikeness,
): boolean {
  if (left.size !== right.size) {
    return false;
  }
  const linkCount = left.size * left.size - 1;
  const sharedLinkCount = countMostShared(left.linkSets[0], right.linkSets);
  if (linkCount - sharedLinkCount <= CLOSE_LINK_DIFFERENCE) {
    return true;
  }
  const sharedGivenCount = countMostShared(
    left.givenMarkSets[0],
    right.givenMarkSets,
  );
  return (
    sharedGivenCount >=
    CLOSE_GIVEN_RATIO * Math.max(left.givenCount, right.givenCount)
  );
}
