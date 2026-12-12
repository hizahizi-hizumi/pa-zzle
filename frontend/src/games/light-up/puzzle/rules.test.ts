import {
  type LightUpBoard,
  type LightUpClue,
  type LightUpPlacement,
  type LightUpSquare,
  parseLightUpBoard,
} from "@/games/light-up/puzzle/board";
import {
  findLightUpRuleViolations,
  getLightUpClueState,
  isLightUpSolved,
  type LightUpClueState,
  listLightUpLitCells,
} from "@/games/light-up/puzzle/rules";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";

/** 盤面の記法に、電球 `*` と印 `x` を足した記法。電球と印のマスは白いマス。 */
function parseSample(rows: readonly string[]): {
  board: LightUpBoard;
  placements: LightUpPlacement[];
} {
  const board = parseLightUpBoard(
    rows.map((row) => row.replaceAll("*", ".").replaceAll("x", ".")),
  );
  const placements = rows.flatMap((row) =>
    Array.from(row, (notation): LightUpPlacement => {
      if (notation === "*") {
        return "bulb";
      }
      return notation === "x" ? "mark" : null;
    }),
  );
  return { board, placements };
}

/** 問題集の調査で解いた答え。L1 の 6×6 と L5 の 10×10。 */
const solvedSamples = [
  [".*2*..", "*.#..0", "..*2..", "..3*..", "1.*#*.", "*..0.*"],
  [
    ".*#.*.....",
    "*...12*1.*",
    "1#...*..#.",
    "..*1...*2.",
    ".01.*.1#*.",
    "*1.*##*..#",
    "##*#*2.*..",
    "##.*#*..1*",
    "*.0#1#####",
    ".*#.*.....",
  ],
] as const;

describe("listLightUpLitCells", () => {
  const { board, placements } = parseSample(["*.#.", "x...", "#...", "...."]);

  test("電球のマスと、黒いマスに当たるまでの縦と横の白いマスを照らし、印は照らさないこと", () => {
    const result = listLightUpLitCells(board, placements);

    expect(result).toEqual([
      true,
      true,
      false,
      false,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
  });
});

describe("getLightUpClueState", () => {
  const { board, placements } = parseSample([
    ".*.#.",
    "*2*..",
    ".*..1",
    "..0.*",
    ".1...",
  ]);

  const cases = [
    ["接する電球が数字より多い", 6, "over"],
    ["接する電球が数字とちょうど", 14, "exact"],
    ["接する電球が数字より少ない", 21, "short"],
    ["数字の無い黒いマス", 3, null],
    ["白いマス", 0, null],
  ] as const satisfies readonly (readonly [
    string,
    number,
    LightUpClueState | null,
  ])[];

  test.each(cases)("%s の比べを返すこと", (_, cellIndex, expected) => {
    const result = getLightUpClueState(board, placements, cellIndex);

    expect(result).toBe(expected);
  });
});

describe("findLightUpRuleViolations", () => {
  describe("間に黒いマスの無い電球が同じ行にある場合", () => {
    const { board, placements } = parseSample(["*..*", "....", "....", "...."]);

    test("照らし合う電球を両方返すこと", () => {
      const result = findLightUpRuleViolations(board, placements);

      expect(result.conflictingBulbIndices).toEqual([0, 3]);
    });
  });

  describe("同じ列の電球の間に黒いマスがある場合", () => {
    const { board, placements } = parseSample(["*...", "#...", "*...", "...."]);

    test("照らし合うとしないこと", () => {
      const result = findLightUpRuleViolations(board, placements);

      expect(result.conflictingBulbIndices).toEqual([]);
    });
  });

  describe("数字より多い電球が接する場合", () => {
    const { board, placements } = parseSample(["*1*.", "....", ".2..", "...."]);

    test("多すぎる数字のマスを返し、足りない数字は返さないこと", () => {
      const result = findLightUpRuleViolations(board, placements);

      expect(result.overfilledClueIndices).toEqual([1]);
    });
  });
});

describe("isLightUpSolved", () => {
  const cases = [
    ["L1 の答え", parseSample(solvedSamples[0]), true],
    ["L5 の答え", parseSample(solvedSamples[1]), true],
    ["印が残っていても決まりを満たす盤面", parseSample(["*x", "x#"]), true],
    ["照らされていない白いマスが残る盤面", parseSample(["*#", "#."]), false],
    ["照らし合う電球がある盤面", parseSample(["**", "##"]), false],
    ["数字が足りない盤面", parseSample(["*.", ".2"]), false],
  ] as const;

  test.each(cases)(
    "%s のクリアを判定すること",
    (_, { board, placements }, expected) => {
      const result = isLightUpSolved(board, placements);

      expect(result).toBe(expected);
    },
  );
});

type NaiveJudgement = {
  lit: boolean[];
  conflicting: number[];
  clueStates: (LightUpClueState | null)[];
  solved: boolean;
};

function isWhite(board: LightUpBoard, row: number, column: number): boolean {
  return board.squares[row * board.size + column]?.kind === "white";
}

/** 2つの白いマスが、同じ行か列にあって、間がどれも白いマスか。 */
function seesNaively(board: LightUpBoard, from: number, to: number): boolean {
  const fromRow = Math.floor(from / board.size);
  const fromColumn = from % board.size;
  const toRow = Math.floor(to / board.size);
  const toColumn = to % board.size;
  if (fromRow === toRow) {
    const [left, right] = [fromColumn, toColumn].sort((a, b) => a - b);
    for (let column = (left ?? 0) + 1; column < (right ?? 0); column += 1) {
      if (!isWhite(board, fromRow, column)) {
        return false;
      }
    }
    return true;
  }
  if (fromColumn === toColumn) {
    const [top, bottom] = [fromRow, toRow].sort((a, b) => a - b);
    for (let row = (top ?? 0) + 1; row < (bottom ?? 0); row += 1) {
      if (!isWhite(board, row, fromColumn)) {
        return false;
      }
    }
    return true;
  }
  return false;
}

/** 盤面のすべての組を、定義どおりに1つずつ確かめる判定器。 */
function judgeNaively(
  board: LightUpBoard,
  placements: readonly LightUpPlacement[],
): NaiveJudgement {
  const cellIndices = board.squares.map((_, cellIndex) => cellIndex);
  const bulbs = cellIndices.filter(
    (cellIndex) =>
      placements[cellIndex] === "bulb" &&
      board.squares[cellIndex]?.kind === "white",
  );
  const lit = cellIndices.map(
    (cellIndex) =>
      board.squares[cellIndex]?.kind === "white" &&
      bulbs.some(
        (bulb) => bulb === cellIndex || seesNaively(board, bulb, cellIndex),
      ),
  );
  const conflicting = bulbs.filter((bulb) =>
    bulbs.some((other) => other !== bulb && seesNaively(board, bulb, other)),
  );
  const clueStates = cellIndices.map((cellIndex) => {
    const square = board.squares[cellIndex];
    if (square?.kind !== "black" || square.clue === null) {
      return null;
    }
    const row = Math.floor(cellIndex / board.size);
    const column = cellIndex % board.size;
    const count = bulbs.filter((bulb) => {
      const bulbRow = Math.floor(bulb / board.size);
      const bulbColumn = bulb % board.size;
      return Math.abs(bulbRow - row) + Math.abs(bulbColumn - column) === 1;
    }).length;
    if (count < square.clue) {
      return "short";
    }
    return count === square.clue ? "exact" : "over";
  });
  const solved =
    cellIndices.every(
      (cellIndex) =>
        board.squares[cellIndex]?.kind !== "white" || lit[cellIndex],
    ) &&
    conflicting.length === 0 &&
    clueStates.every((state) => state === null || state === "exact");
  return { lit, conflicting, clueStates, solved };
}

function createRandomBoard(random: ProblemRandom): LightUpBoard {
  const size = 2 + Math.floor(random() * 6);
  const blackRatio = random() * 0.4;
  const squares = Array.from({ length: size * size }, (): LightUpSquare => {
    if (random() >= blackRatio) {
      return { kind: "white" };
    }
    const clue =
      random() < 0.4 ? null : (Math.floor(random() * 5) as LightUpClue);
    return { kind: "black", clue };
  });
  return { size, squares };
}

function createRandomPlacements(
  board: LightUpBoard,
  random: ProblemRandom,
): LightUpPlacement[] {
  const bulbRatio = random() * 0.5;
  return board.squares.map((square): LightUpPlacement => {
    if (square.kind !== "white") {
      return null;
    }
    const value = random();
    if (value < bulbRatio) {
      return "bulb";
    }
    return value < bulbRatio + 0.15 ? "mark" : null;
  });
}

/** 照らし合わずに全部照らす電球の置き方を作り、数字をその置き方にちょうど合わせる。 */
function createRandomSolvedSample(random: ProblemRandom): {
  board: LightUpBoard;
  placements: LightUpPlacement[];
} {
  const shape = createRandomBoard(random);
  const placements: LightUpPlacement[] = shape.squares.map(() => null);
  const whiteCells = shape.squares.flatMap((square, cellIndex) =>
    square.kind === "white" ? [cellIndex] : [],
  );
  for (const cellIndex of shuffleProblemValues(whiteCells, random)) {
    const seesBulb = whiteCells.some(
      (other) =>
        placements[other] === "bulb" && seesNaively(shape, other, cellIndex),
    );
    if (!seesBulb) {
      placements[cellIndex] = "bulb";
    }
  }
  const squares = shape.squares.map((square, cellIndex): LightUpSquare => {
    if (square.kind === "white" || square.clue === null) {
      return square;
    }
    const row = Math.floor(cellIndex / shape.size);
    const column = cellIndex % shape.size;
    const count = whiteCells.filter((bulb) => {
      const bulbRow = Math.floor(bulb / shape.size);
      const bulbColumn = bulb % shape.size;
      return (
        placements[bulb] === "bulb" &&
        Math.abs(bulbRow - row) + Math.abs(bulbColumn - column) === 1
      );
    }).length;
    return { kind: "black", clue: count as LightUpClue };
  });
  return { board: { size: shape.size, squares }, placements };
}

describe("ランダムな盤面と置き方の判定", () => {
  const random = createProblemSeededRandom("light-up-rules");
  const samples = Array.from({ length: 400 }, () => {
    const board = createRandomBoard(random);
    const placements = createRandomPlacements(board, random);
    return { board, placements, naive: judgeNaively(board, placements) };
  });

  test("照らし合う電球のある盤面と、全部の数字の比べを含むこと", () => {
    const kinds = new Set(
      samples.flatMap(({ naive }) => [
        `conflicting:${naive.conflicting.length > 0}`,
        ...naive.clueStates.flatMap((state) => (state === null ? [] : [state])),
      ]),
    );

    expect([...kinds].sort()).toEqual([
      "conflicting:false",
      "conflicting:true",
      "exact",
      "over",
      "short",
    ]);
  });

  test("照らされたマスが素朴な判定器と一致すること", () => {
    const lit = samples.map(({ board, placements }) =>
      listLightUpLitCells(board, placements),
    );

    expect(lit).toEqual(samples.map(({ naive }) => naive.lit));
  });

  test("照らし合う電球と多すぎる数字が素朴な判定器と一致すること", () => {
    const violations = samples.map(({ board, placements }) =>
      findLightUpRuleViolations(board, placements),
    );

    expect(violations).toEqual(
      samples.map(({ naive }) => ({
        conflictingBulbIndices: naive.conflicting,
        overfilledClueIndices: naive.clueStates.flatMap((state, cellIndex) =>
          state === "over" ? [cellIndex] : [],
        ),
      })),
    );
  });

  test("数字ごとの比べが素朴な判定器と一致すること", () => {
    const clueStates = samples.map(({ board, placements }) =>
      board.squares.map((_, cellIndex) =>
        getLightUpClueState(board, placements, cellIndex),
      ),
    );

    expect(clueStates).toEqual(samples.map(({ naive }) => naive.clueStates));
  });

  test("クリアの判定が素朴な判定器と一致すること", () => {
    const solved = samples.map(({ board, placements }) =>
      isLightUpSolved(board, placements),
    );

    expect(solved).toEqual(samples.map(({ naive }) => naive.solved));
  });
});

describe("答えの置き方の判定", () => {
  const random = createProblemSeededRandom("light-up-solved-placements");
  const samples = Array.from({ length: 200 }, () =>
    createRandomSolvedSample(random),
  );

  test("どの答えでも全部照らし、照らし合わず、数字が全部ちょうどになること", () => {
    const judgements = samples.map(({ board, placements }) => {
      const lit = listLightUpLitCells(board, placements);
      return {
        everyWhiteLit: board.squares.every(
          (square, cellIndex) => square.kind !== "white" || lit[cellIndex],
        ),
        violations: findLightUpRuleViolations(board, placements),
        everyClueExact: board.squares.every((_, cellIndex) => {
          const state = getLightUpClueState(board, placements, cellIndex);
          return state === null || state === "exact";
        }),
        solved: isLightUpSolved(board, placements),
      };
    });

    expect(judgements).toEqual(
      samples.map(() => ({
        everyWhiteLit: true,
        violations: { conflictingBulbIndices: [], overfilledClueIndices: [] },
        everyClueExact: true,
        solved: true,
      })),
    );
  });

  test("答えから電球を1つ外すとクリアにならないこと", () => {
    const solved = samples.flatMap(({ board, placements }) => {
      const bulb = placements.indexOf("bulb");
      if (bulb < 0) {
        return [];
      }
      const removed = placements.map((placement, cellIndex) =>
        cellIndex === bulb ? null : placement,
      );
      return [isLightUpSolved(board, removed)];
    });

    expect(solved.length).toBeGreaterThan(150);
    expect(solved.every((value) => !value)).toBe(true);
  });
});
