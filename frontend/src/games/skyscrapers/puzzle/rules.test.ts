import {
  createProblemSeededRandom,
  type ProblemRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";
import {
  parseSkyscrapersBoard,
  type SkyscrapersBoard,
  type SkyscrapersHeights,
  type SkyscrapersLotHeight,
} from "@/games/skyscrapers/puzzle/board";
import {
  getSkyscrapersClueState,
  isSkyscrapersSolved,
  listDuplicatedSkyscrapers,
  listVisibleSkyscrapers,
} from "@/games/skyscrapers/puzzle/rules";

/** 1文字を1マスとし、`.` は空き地。 */
function parseHeights(rows: readonly string[]): SkyscrapersLotHeight[] {
  return rows.flatMap((row) =>
    Array.from(row, (notation) => (notation === "." ? null : Number(notation))),
  );
}

function transpose(rows: readonly string[]): string[] {
  return rows.map((_, column) => rows.map((row) => row[column]).join(""));
}

/** 難易度の調査の代表の問題と、その答え。 */
const solvedSamples = [
  ["1022002002003000", ["4321", "2413", "1234", "3142"]],
  [
    "023050030400044300000300",
    ["613245", "321564", "234156", "562413", "456321", "145632"],
  ],
  [
    "300050420032020004003004",
    ["346125", "564213", "231456", "125634", "613542", "452361"],
  ],
  [
    "3030001303330323515034401404",
    [
      "4215376",
      "3126457",
      "1437265",
      "7562134",
      "6374512",
      "2653741",
      "5741623",
    ],
  ],
  [
    "5001000404320004206040200204",
    [
      "2314675",
      "6125437",
      "5731246",
      "7246153",
      "4567321",
      "3652714",
      "1473562",
    ],
  ],
] as const;

describe("listVisibleSkyscrapers", () => {
  const rowCases = [
    ["手前より低いビルと同じ高さのビルを隠す", "2142", [0, 2]],
    ["空き地の奥のビルを見せる", ".1.3", [1, 3]],
    ["いちばん高いビルの奥を隠す", "4321", [0]],
  ] as const;
  const cases = rowCases.map(
    ([name, row, expected]) =>
      [name, parseHeights([row, "....", "....", "...."]), expected] as const,
  );

  test.each(cases)("%s こと", (_, heights, expected) => {
    const result = listVisibleSkyscrapers(4, heights, {
      side: "left",
      index: 0,
    });

    expect(result).toEqual(expected);
  });
});

describe("listDuplicatedSkyscrapers", () => {
  const heights = parseHeights(["1.1", ".2.", "2.1"]);

  test("行か列に同じ高さが並ぶビルを全部返し、斜めに並ぶビルは返さないこと", () => {
    const result = listDuplicatedSkyscrapers(3, heights);

    expect(result).toEqual([0, 2, 8]);
  });
});

describe("getSkyscrapersClueState", () => {
  const rowCases = [
    ["空き地が残る行", "200000000000", "13.", "open"],
    ["全部建って見える数が合う行", "200000000000", "132", "matched"],
    ["全部建って見える数が違う行", "300000000000", "132", "unmatched"],
    [
      "全部建って見える数は合うが同じ高さが並ぶ行",
      "200000000000",
      "131",
      "open",
    ],
    ["同じ高さが並んで見える数も違う行", "300000000000", "131", "unmatched"],
    ["数字の無い行", "000000000000", "132", null],
  ] as const;
  const cases = rowCases.map(
    ([name, notation, row, expected]) =>
      [
        name,
        parseSkyscrapersBoard(notation),
        parseHeights([row, "...", "..."]),
        expected,
      ] as const,
  );

  test.each(cases)("%s の状態を返すこと", (_, board, heights, expected) => {
    const result = getSkyscrapersClueState(board, heights, {
      side: "left",
      index: 0,
    });

    expect(result).toBe(expected);
  });
});

function countVisibleNaively(line: readonly SkyscrapersLotHeight[]): number {
  return line.filter(
    (height, order) =>
      height !== null &&
      line
        .slice(0, order)
        .every((nearer) => nearer === null || nearer < height),
  ).length;
}

type NaiveJudgement = {
  duplicated: number[];
  clueStates: Record<string, string>;
  solved: boolean;
};

/** 盤面を行と列の表に開いて、決まりの文のとおりに1つずつ確かめる判定器。 */
function judgeNaively(
  { size, clues }: SkyscrapersBoard,
  heights: SkyscrapersHeights,
): NaiveJudgement {
  const indices = Array.from({ length: size }, (_, index) => index);
  const rows = indices.map((row) =>
    indices.map((column) => heights[row * size + column] ?? null),
  );
  const columns = indices.map((column) =>
    rows.map((row) => row[column] ?? null),
  );
  const duplicated = heights.flatMap((height, cellIndex) => {
    const row = rows[Math.floor(cellIndex / size)] ?? [];
    const column = columns[cellIndex % size] ?? [];
    const repeats = [row, column].some(
      (line) => line.filter((other) => other === height).length > 1,
    );
    return height !== null && repeats ? [cellIndex] : [];
  });
  const lines = {
    left: rows,
    right: rows.map((row) => row.toReversed()),
    top: columns,
    bottom: columns.map((column) => column.toReversed()),
  };
  const clueStates: Record<string, string> = {};
  for (const side of ["left", "right", "top", "bottom"] as const) {
    clues[side].forEach((clue, index) => {
      const line = lines[side][index] ?? [];
      if (clue === null) {
        return;
      }
      const full = line.every((height) => height !== null);
      const visibleMatches = countVisibleNaively(line) === clue;
      const distinct = new Set(line).size === size;
      clueStates[`${side}${index}`] = !full
        ? "open"
        : !visibleMatches
          ? "unmatched"
          : distinct
            ? "matched"
            : "open";
    });
  }
  return {
    duplicated,
    clueStates,
    solved:
      duplicated.length === 0 &&
      heights.every((height) => height !== null) &&
      Object.values(clueStates).every((state) => state === "matched"),
  };
}

function judge(
  board: SkyscrapersBoard,
  heights: SkyscrapersHeights,
): NaiveJudgement {
  const clueStates: Record<string, string> = {};
  for (const side of ["left", "right", "top", "bottom"] as const) {
    for (let index = 0; index < board.size; index += 1) {
      const state = getSkyscrapersClueState(board, heights, { side, index });
      if (state !== null) {
        clueStates[`${side}${index}`] = state;
      }
    }
  }
  return {
    duplicated: listDuplicatedSkyscrapers(board.size, heights),
    clueStates,
    solved: isSkyscrapersSolved(board, heights),
  };
}

/** 答えから、いくつかのマスを空き地か別の高さに変えた途中の街。 */
function createPartialCity(
  size: number,
  solution: SkyscrapersHeights,
  random: ProblemRandom,
): SkyscrapersLotHeight[] {
  const heights = [...solution];
  const changedCount = Math.floor(random() * size);
  const cellIndices = shuffleProblemValues(
    solution.map((_, cellIndex) => cellIndex),
    random,
  );
  for (const cellIndex of cellIndices.slice(0, changedCount)) {
    heights[cellIndex] =
      random() < 0.4 ? null : 1 + Math.floor(random() * size);
  }
  return heights;
}

describe("答えの街の場合", () => {
  test.each(solvedSamples)(
    "%s の答えで、外の数字が全部合い、同じ高さが並ばず、クリアになること",
    (notation, rows) => {
      const board = parseSkyscrapersBoard(notation);

      const result = judge(board, parseHeights(rows));

      expect(result.duplicated).toEqual([]);
      expect(new Set(Object.values(result.clueStates))).toEqual(
        new Set(["matched"]),
      );
      expect(result.solved).toBe(true);
    },
  );
});

describe("外の数字だけが合わない街の場合", () => {
  const [notation, rows] = solvedSamples[0];
  const board = parseSkyscrapersBoard(notation);

  test("同じ高さが並ばなくてもクリアにしないこと", () => {
    const solved = isSkyscrapersSolved(board, parseHeights(transpose(rows)));

    expect(solved).toBe(false);
  });
});

describe("乱数で作った途中の街の場合", () => {
  const random = createProblemSeededRandom("skyscrapers-rules");
  const samples = solvedSamples.flatMap(([notation, rows]) => {
    const board = parseSkyscrapersBoard(notation);
    return Array.from({ length: 60 }, () => ({
      board,
      heights: createPartialCity(board.size, parseHeights(rows), random),
    }));
  });

  test("行と列の表を1つずつ確かめる判定器と、同じ判定になること", () => {
    const results = samples.map(({ board, heights }) => judge(board, heights));

    expect(results).toEqual(
      samples.map(({ board, heights }) => judgeNaively(board, heights)),
    );
  });
});
