import {
  countNumberPyramidCells,
  NUMBER_PYRAMID_BASE_VALUES,
} from "@/games/number-pyramid/puzzle/board";

const BITS_PER_WORD = 32;

/** 下の段の並びから、全部のマスの数を、マスの番号順に求める。 */
export function stackNumberPyramidBase(base: readonly number[]): number[] {
  const cells = [...base];
  for (let row = base; row.length > 1; ) {
    row = row.slice(1).map((value, index) => row[index]! + value);
    cells.push(...row);
  }
  return cells;
}

function listArrangements(length: number): number[][] {
  return length === 0
    ? [[]]
    : listArrangements(length - 1).flatMap((arrangement) =>
        NUMBER_PYRAMID_BASE_VALUES.filter(
          (value) => !arrangement.includes(value),
        ).map((value) => [...arrangement, value]),
      );
}

type AnswerIndex = {
  wordCount: number;
  /** マスと数ごとに、その数になる下の段の並びを1ビットで表す。 */
  arrangementsByCellValue: readonly ReadonlyMap<number, Uint32Array>[];
};

function createAnswerIndex(baseSize: number): AnswerIndex {
  const arrangements = listArrangements(baseSize);
  const wordCount = Math.ceil(arrangements.length / BITS_PER_WORD);
  const byCellValue = Array.from(
    { length: countNumberPyramidCells(baseSize) },
    () => new Map<number, Uint32Array>(),
  );
  for (const [order, arrangement] of arrangements.entries()) {
    const word = Math.floor(order / BITS_PER_WORD);
    const bit = 1 << (order % BITS_PER_WORD);
    for (const [cellIndex, value] of stackNumberPyramidBase(
      arrangement,
    ).entries()) {
      const byValue = byCellValue[cellIndex]!;
      let words = byValue.get(value);
      if (words === undefined) {
        words = new Uint32Array(wordCount);
        byValue.set(value, words);
      }
      words[word] = words[word]! | bit;
    }
  }
  return { wordCount, arrangementsByCellValue: byCellValue };
}

const answerIndexes = new Map<number, AnswerIndex>();

function getAnswerIndex(baseSize: number): AnswerIndex {
  const existing = answerIndexes.get(baseSize);
  if (existing) {
    return existing;
  }
  const index = createAnswerIndex(baseSize);
  answerIndexes.set(baseSize, index);
  return index;
}

/** `cells` のうち `clueCellIndices` だけを見せたとき、答えが1つだけか。見せるマスを何百回も入れ替える間に使う。 */
export function hasUniqueNumberPyramidAnswer(
  baseSize: number,
  cells: readonly number[],
  clueCellIndices: Iterable<number>,
): boolean {
  const { wordCount, arrangementsByCellValue } = getAnswerIndex(baseSize);
  const sets = Array.from(
    clueCellIndices,
    (cellIndex) => arrangementsByCellValue[cellIndex]!.get(cells[cellIndex]!)!,
  );
  let found = false;
  for (let word = 0; word < wordCount; word += 1) {
    let common = 0xffffffff;
    for (const words of sets) {
      common &= words[word]!;
    }
    if (common === 0) {
      continue;
    }
    if (found || (common & (common - 1)) !== 0) {
      return false;
    }
    found = true;
  }
  return found;
}
