import {
  countNumberPyramidCells,
  NUMBER_PYRAMID_BASE_VALUES,
  type NumberPyramidBoard,
  type NumberPyramidCell,
  parseNumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";
import {
  fillNumberPyramidSums,
  findNumberPyramidViolations,
  isNumberPyramidSolved,
  listNumberPyramidViolatingCells,
} from "@/games/number-pyramid/puzzle/rules";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";

const baseSizes = [4, 5, 6];

function pickBase(baseSize: number, random: ProblemRandom): number[] {
  return shuffleProblemValues(NUMBER_PYRAMID_BASE_VALUES, random).slice(
    0,
    baseSize,
  );
}

/** 答えの段を、下から順の入れ子の配列で作る。 */
function buildAnswerRows(base: readonly number[]): number[][] {
  const rows = [[...base]];
  while (rows.at(-1)!.length > 1) {
    const below = rows.at(-1)!;
    rows.push(below.slice(1).map((value, index) => below[index]! + value));
  }
  return rows;
}

/** 1〜9 を重ねずに並べた全部の並びから、段ごとに入りうる最小と最大の数を数え上げる。 */
function enumerateRowRanges(): [minimum: number, maximum: number][] {
  const ranges = Array.from({ length: 6 }, (): [number, number] => [
    Number.POSITIVE_INFINITY,
    0,
  ]);
  function visit(base: number[]) {
    if (base.length > 0) {
      const top = buildAnswerRows(base).at(-1)![0]!;
      const range = ranges[base.length - 1]!;
      range[0] = Math.min(range[0], top);
      range[1] = Math.max(range[1], top);
    }
    if (base.length === ranges.length) {
      return;
    }
    for (let value = 1; value <= 9; value += 1) {
      if (!base.includes(value)) {
        visit([...base, value]);
      }
    }
  }
  visit([]);
  return ranges;
}

function toBoard(rows: readonly NumberPyramidCell[][]): NumberPyramidBoard {
  return { baseSize: rows.length, cells: rows.flat() };
}

/** 段の配列と文字の一致だけで、決まりに反したマスを `段:列` で書き出す別の判定。 */
function judgeByDefinition(
  rows: readonly NumberPyramidCell[][],
  ranges: readonly [number, number][],
  writing: string | null,
): string[] {
  function isUnfinished(row: number, value: number): boolean {
    const [minimum, maximum] = ranges[row]!;
    for (let candidate = minimum; candidate <= maximum; candidate += 1) {
      const text = String(candidate);
      if (text !== String(value) && text.startsWith(String(value))) {
        return true;
      }
    }
    return false;
  }
  function read(row: number, column: number): number | null {
    const value = rows[row]![column]!;
    return value !== null &&
      writing === `${row}:${column}` &&
      isUnfinished(row, value)
      ? null
      : value;
  }
  const violating = new Set<string>();
  for (let row = 1; row < rows.length; row += 1) {
    for (let column = 0; column < rows[row]!.length; column += 1) {
      const total = read(row, column);
      const left = read(row - 1, column);
      const right = read(row - 1, column + 1);
      if (
        total !== null &&
        left !== null &&
        right !== null &&
        total - left !== right
      ) {
        violating.add(`${row}:${column}`);
        violating.add(`${row - 1}:${column}`);
        violating.add(`${row - 1}:${column + 1}`);
      }
    }
  }
  const columnsByValue = Map.groupBy(
    rows[0]!.keys(),
    (column) => rows[0]![column],
  );
  for (const [value, columns] of columnsByValue) {
    if (value !== null && columns.length > 1) {
      for (const column of columns) violating.add(`0:${column}`);
    }
  }
  return [...violating].sort();
}

describe("正しい答えの配置の場合", () => {
  const random = createProblemSeededRandom("number-pyramid-answers");
  const boards = baseSizes.flatMap((baseSize) =>
    Array.from({ length: 30 }, () =>
      toBoard(buildAnswerRows(pickBase(baseSize, random))),
    ),
  );

  test("決まりに反した所が無く、クリアになること", () => {
    const judged = boards.map((board) => ({
      violatingCount: listNumberPyramidViolatingCells(
        findNumberPyramidViolations(board, null),
      ).size,
      solved: isNumberPyramidSolved(board),
    }));

    expect(judged).toEqual(
      boards.map(() => ({ violatingCount: 0, solved: true })),
    );
  });
});

describe("ランダムな途中の盤面の場合", () => {
  const ranges = enumerateRowRanges();
  const random = createProblemSeededRandom("number-pyramid-partial-boards");

  function pickCell(answer: number): NumberPyramidCell {
    const roll = random();
    if (roll < 0.25) return null;
    if (roll < 0.7) return answer;
    if (roll < 0.85) return Number(String(answer)[0]);
    return 1 + Math.floor(random() * (answer + 2));
  }

  const samples = baseSizes.flatMap((baseSize) =>
    Array.from({ length: 300 }, () => {
      const rows = buildAnswerRows(pickBase(baseSize, random)).map(
        (row, rowIndex) =>
          row.map((answer) =>
            rowIndex === 0 && random() < 0.2
              ? 1 + Math.floor(random() * 9)
              : pickCell(answer),
          ),
      );
      const writingCellIndex =
        random() < 0.3
          ? null
          : Math.floor(random() * countNumberPyramidCells(baseSize));
      return { rows, writingCellIndex };
    }),
  );

  test("赤くするマスが、決まりをそのまま書いた別の判定と一致すること", () => {
    const names = samples.map(({ rows }) =>
      rows.flatMap((row, rowIndex) =>
        row.map((_, column) => `${rowIndex}:${column}`),
      ),
    );
    const found = samples.map(({ rows, writingCellIndex }, index) =>
      [
        ...listNumberPyramidViolatingCells(
          findNumberPyramidViolations(toBoard(rows), writingCellIndex),
        ),
      ]
        .map((cellIndex) => names[index]![cellIndex]!)
        .sort(),
    );

    const expected = samples.map(({ rows, writingCellIndex }, index) =>
      judgeByDefinition(
        rows,
        ranges,
        writingCellIndex === null ? null : names[index]![writingCellIndex]!,
      ),
    );
    expect(found).toEqual(expected);
    expect(expected.some((cells) => cells.length > 0)).toBe(true);
    expect(expected.some((cells) => cells.length === 0)).toBe(true);
  });
});

describe("findNumberPyramidViolations", () => {
  const unfinished = parseNumberPyramidBoard([".", "1 .", "5 9 ."]);

  test("桁の足りない数を、書いている間は調べないこと", () => {
    const { mismatchedSums } = findNumberPyramidViolations(unfinished, 3);

    expect(mismatchedSums).toEqual([]);
  });

  test.each([
    ["ほかのマスを選んだ", 0],
    ["どのマスも選んでいない", null],
  ])("桁の足りない数を、%sときは調べること", (_, writingCellIndex) => {
    const { mismatchedSums } = findNumberPyramidViolations(
      unfinished,
      writingCellIndex,
    );

    expect(mismatchedSums).toEqual([
      { totalCellIndex: 3, addendCellIndices: [0, 1] },
    ]);
  });

  test("桁がそろった数は、書いているマスでも調べること", () => {
    const { mismatchedSums } = findNumberPyramidViolations(
      parseNumberPyramidBoard([".", "13 .", "5 9 ."]),
      3,
    );

    expect(mismatchedSums).toHaveLength(1);
  });
});

describe("isNumberPyramidSolved", () => {
  test.each([
    ["空きが残る", ["12", "8 4", "5 3 ."]],
    ["足し算が合わない", ["13", "8 4", "5 3 1"]],
    ["足し算は合うがいちばん下の段で重なる", ["10", "5 5", "4 1 4"]],
  ])("%s盤面をクリアにしないこと", (_, rows) => {
    const solved = isNumberPyramidSolved(parseNumberPyramidBoard(rows));

    expect(solved).toBe(false);
  });
});

describe("fillNumberPyramidSums", () => {
  const cases = [
    [
      "下の段が全部入ると、上の空きを下から順に足して埋める",
      [".", ". .", "5 3 1"],
      ["12", "8 4", "5 3 1"],
    ],
    [
      "下の段に空きがあれば、何も埋めない",
      [".", ". .", "5 3 ."],
      [".", ". .", "5 3 ."],
    ],
    [
      "もう入っている数は変えず、その数から上を足す",
      [".", "9 .", "5 3 1"],
      ["13", "9 4", "5 3 1"],
    ],
    [
      "下の段が重なっていても埋める",
      [".", ". .", "4 1 4"],
      ["10", "5 5", "4 1 4"],
    ],
    [
      "桁の足りない数の上は埋めない",
      [".", "1 .", "5 9 2"],
      [".", "1 11", "5 9 2"],
    ],
  ] as const;

  test.each(cases)("%sこと", (_, rows, expected) => {
    const filled = fillNumberPyramidSums(parseNumberPyramidBoard(rows));

    expect(filled).toEqual(parseNumberPyramidBoard(expected));
  });
});
