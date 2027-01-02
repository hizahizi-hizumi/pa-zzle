import {
  getNumberPyramidCellIndex,
  NUMBER_PYRAMID_BASE_VALUES,
  type NumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";

/**
 * 下の段を左から順に全部試し、最初からある数と合う並びを、`limit` 個まで返す。
 * 1マス置くごとに、そのマスを右端とする斜めの列が決まるので、合わない並びをそこで打ち切る。
 */
export function listNumberPyramidAnswers(
  { baseSize, cells }: NumberPyramidBoard,
  limit: number,
): (readonly number[])[] {
  const answers: (readonly number[])[] = [];

  function visit(
    base: readonly number[],
    previousDiagonal: readonly number[],
  ): void {
    if (base.length === baseSize) {
      answers.push(base);
      return;
    }
    for (const value of NUMBER_PYRAMID_BASE_VALUES) {
      if (answers.length >= limit) {
        return;
      }
      if (base.includes(value)) {
        continue;
      }
      const diagonal: number[] = [value];
      for (const neighbor of previousDiagonal) {
        diagonal.push(diagonal.at(-1)! + neighbor);
      }
      const matches = diagonal.every((total, row) => {
        const clue =
          cells[
            getNumberPyramidCellIndex(baseSize, {
              row,
              column: base.length - row,
            })
          ] ?? null;
        return clue === null || clue === total;
      });
      if (matches) {
        visit([...base, value], diagonal);
      }
    }
  }

  visit([], []);
  return answers;
}
