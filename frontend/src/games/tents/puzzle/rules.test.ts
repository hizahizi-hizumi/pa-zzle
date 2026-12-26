import {
  createProblemSeededRandom,
  type ProblemRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";
import {
  countTentsByLine,
  getTentsCellPosition,
  type TentsBoard,
  type TentsPlacement,
  type TentsPlacements,
  type TentsSquare,
} from "@/games/tents/puzzle/board";
import {
  findTentsRuleViolations,
  getTentsLineStates,
  hasTentsRuleViolation,
  isTentsSolved,
  listTentsPairs,
  type TentsLineState,
  type TentsPair,
  type TentsRuleViolations,
} from "@/games/tents/puzzle/rules";

type Position = { board: TentsBoard; placements: TentsPlacements };

const placementByNotation: Readonly<Record<string, TentsPlacement>> = {
  A: "tent",
  g: "grass",
};

/** `T` は木、`A` はテント、`g` は張らない印、`.` は空き地。 */
function readPosition(
  rows: readonly string[],
  lineCounts?: Pick<TentsBoard, "rowTentCounts" | "columnTentCounts">,
): Position {
  const notations = Array.from(rows.join(""));
  const placements = notations.map(
    (notation) => placementByNotation[notation] ?? null,
  );
  return {
    board: {
      size: rows.length,
      squares: notations.map((notation) =>
        notation === "T" ? "tree" : "ground",
      ),
      ...(lineCounts ?? countTentsByLine(rows.length, placements)),
    },
    placements,
  };
}

const noViolations: TentsRuleViolations = {
  touchingTentIndices: [],
  treelessTentIndices: [],
  sameTreeTentIndices: [],
  blockedTreeIndices: [],
  unpairableTreeIndices: [],
  overfilledRows: [],
  overfilledColumns: [],
};

/** 0 と 2 の木が 1 のテントを取り合い、21 の木の左右にテントが2つある。どの木の隣にもテントがあり、テントと木は同じ数。 */
const rivalTreeRows = ["TAT..", ".....", ".....", ".....", "ATA.."] as const;

describe("findTentsRuleViolations", () => {
  const cases: [string, readonly string[], Partial<TentsRuleViolations>][] = [
    ["どの決まりも守った盤面", ["TA.", "...", "AT."], {}],
    [
      "斜めにくっついたテント",
      ["TA.", "..A", "..T"],
      { touchingTentIndices: [1, 5] },
    ],
    [
      "上下左右に木の無いテント",
      ["T..", "..A", "T.."],
      { treelessTentIndices: [5] },
    ],
    [
      "張らない印と木と盤の端でふさがった木",
      ["TTg", "g..", "..."],
      { blockedTreeIndices: [0] },
    ],
    [
      "張らない印とほかのテントのまわりだけが隣に残る木",
      ["T.A", "g.T", "..."],
      {},
    ],
    [
      "テントの数が木の数に達しても、1つのテントを取り合う木",
      rivalTreeRows,
      { sameTreeTentIndices: [20, 22], unpairableTreeIndices: [0, 2] },
    ],
    [
      "その木にしか接しないテントが2つある木",
      ["T....", ".....", "T....", ".....", "ATA.."],
      { sameTreeTentIndices: [20, 22] },
    ],
    [
      "2つのテントの片方が、ほかの木にも接する木",
      ["ATAT.", ".....", "T....", ".....", "....."],
      {},
    ],
    [
      "テントの数が木の数に達する前に、1つのテントを取り合う木",
      ["TAT..", ".....", ".....", ".....", "AT..."],
      {},
    ],
  ];

  test.each(cases)(
    "%s から、当たる知らせだけを返すこと",
    (_, rows, expected) => {
      const { board, placements } = readPosition(rows);

      const result = findTentsRuleViolations(board, placements);

      expect(result).toEqual({ ...noViolations, ...expected });
    },
  );
});

describe("getTentsLineStates", () => {
  const { board, placements } = readPosition(["T.A", "...", "AT."], {
    rowTentCounts: [1, 1, 0],
    columnTentCounts: [1, 1, 0],
  });

  test("外の数字に足りない・ちょうど・多すぎる行と列を返すこと", () => {
    const result = getTentsLineStates(board, placements);

    expect(result).toEqual({
      rows: ["exact", "short", "over"],
      columns: ["exact", "short", "over"],
    });
  });
});

describe("listTentsPairs", () => {
  const { board, placements } = readPosition([
    "TAT..",
    "..A..",
    ".....",
    ".....",
    ".....",
  ]);

  test("先に組にできるテントを、ほかに組になれるテントの無い木へ譲ること", () => {
    const result = listTentsPairs(board, placements);

    expect(result).toEqual([
      { treeIndex: 0, tentIndex: 1 },
      { treeIndex: 2, tentIndex: 7 },
    ]);
  });
});

describe("isTentsSolved", () => {
  const cases = [
    ["どの木にもテントが付いた", ["TA.", "...", "AT."], true],
    ["張らない印が残った", ["TAg", "g..", "AT."], true],
    ["1つのテントを2本の木が取り合う", rivalTreeRows, false],
    ["テントがくっついた", ["TA.", "..A", "..T"], false],
  ] as const;

  test.each(cases)(
    "外の数字がちょうどで、%s 盤面を判定すること",
    (_, rows, expected) => {
      const { board, placements } = readPosition(rows);

      const result = isTentsSolved(board, placements);

      expect(result).toBe(expected);
    },
  );
});

type NaiveJudgement = {
  violations: TentsRuleViolations;
  rows: readonly TentsLineState[];
  columns: readonly TentsLineState[];
  solved: boolean;
  pairCount: number;
};

/** 木を1本ずつ、組にしないか、空いている隣のテントのどれかと組にするかを全部試す。 */
function countPairsNaively(
  trees: readonly number[],
  tents: readonly number[],
  isAdjacent: (left: number, right: number) => boolean,
): number {
  const [tree, ...restTrees] = trees;
  if (tree === undefined) {
    return 0;
  }
  return Math.max(
    countPairsNaively(restTrees, tents, isAdjacent),
    ...tents
      .filter((tent) => isAdjacent(tree, tent))
      .map(
        (tent) =>
          1 +
          countPairsNaively(
            restTrees,
            tents.filter((other) => other !== tent),
            isAdjacent,
          ),
      ),
  );
}

function judgeNaively({ board, placements }: Position): NaiveJudgement {
  const { size } = board;
  const cellIndices = board.squares.map((_, cellIndex) => cellIndex);
  function measure(left: number, right: number) {
    return {
      rows: Math.abs(Math.floor(left / size) - Math.floor(right / size)),
      columns: Math.abs((left % size) - (right % size)),
    };
  }
  function isAdjacent(left: number, right: number) {
    const { rows, columns } = measure(left, right);
    return rows + columns === 1;
  }
  function isSurrounding(left: number, right: number) {
    const { rows, columns } = measure(left, right);
    return Math.max(rows, columns) === 1;
  }
  function compare(expected: number, isInLine: (cellIndex: number) => boolean) {
    const count = tents.filter(isInLine).length;
    if (count === expected) {
      return "exact";
    }
    return count < expected ? "short" : "over";
  }

  const trees = cellIndices.filter(
    (cellIndex) => board.squares[cellIndex] === "tree",
  );
  const tents = cellIndices.filter(
    (cellIndex) => placements[cellIndex] === "tent",
  );
  function isOnlyTree(tent: number, tree: number) {
    return trees.every((other) => isAdjacent(tent, other) === (other === tree));
  }
  const pairCount = countPairsNaively(trees, tents, isAdjacent);
  const rows = board.rowTentCounts.map((expected, row) =>
    compare(expected, (cellIndex) => Math.floor(cellIndex / size) === row),
  );
  const columns = board.columnTentCounts.map((expected, column) =>
    compare(expected, (cellIndex) => cellIndex % size === column),
  );
  const touchingTentIndices = tents.filter((tent) =>
    tents.some((other) => isSurrounding(tent, other)),
  );

  return {
    violations: {
      touchingTentIndices,
      treelessTentIndices: tents.filter(
        (tent) => !trees.some((tree) => isAdjacent(tent, tree)),
      ),
      sameTreeTentIndices: tents.filter((tent) =>
        trees.some(
          (tree) =>
            isOnlyTree(tent, tree) &&
            tents.some((other) => other !== tent && isOnlyTree(other, tree)),
        ),
      ),
      blockedTreeIndices: trees.filter((tree) =>
        cellIndices
          .filter((cellIndex) => isAdjacent(tree, cellIndex))
          .every(
            (cellIndex) =>
              board.squares[cellIndex] === "tree" ||
              placements[cellIndex] === "grass",
          ),
      ),
      // その木を除いても組の数が減らなければ、その木を余らせて組にできる。
      unpairableTreeIndices:
        tents.length < trees.length
          ? []
          : trees.filter(
              (tree) =>
                countPairsNaively(
                  trees.filter((other) => other !== tree),
                  tents,
                  isAdjacent,
                ) === pairCount,
            ),
      overfilledRows: rows.flatMap((state, row) =>
        state === "over" ? [row] : [],
      ),
      overfilledColumns: columns.flatMap((state, column) =>
        state === "over" ? [column] : [],
      ),
    },
    rows,
    columns,
    solved:
      [...rows, ...columns].every((state) => state === "exact") &&
      touchingTentIndices.length === 0 &&
      tents.length === trees.length &&
      pairCount === trees.length,
    pairCount,
  };
}

function createRandomPosition(random: ProblemRandom): Position {
  const size = 3 + Math.floor(random() * 3);
  const treeRatio = 0.15 + random() * 0.25;
  const tentRatio = 0.1 + random() * 0.4;
  const squares = Array.from(
    { length: size * size },
    (): TentsSquare => (random() < treeRatio ? "tree" : "ground"),
  );
  const placements = squares.map((square): TentsPlacement => {
    if (square === "tree") {
      return null;
    }
    const value = random();
    if (value < tentRatio) {
      return "tent";
    }
    return value < tentRatio + 0.35 ? "grass" : null;
  });
  function createCounts() {
    return Array.from({ length: size }, () => Math.floor(random() * 3));
  }
  return {
    board: {
      size,
      squares,
      rowTentCounts: createCounts(),
      columnTentCounts: createCounts(),
    },
    placements,
  };
}

/** くっつかないテントを無作為に張り、テントごとに空いている隣へ木を1本ずつ置く。 */
function createRandomSolvedPosition(random: ProblemRandom): Position {
  const size = 6;
  const notations = Array<string>(size * size).fill(".");
  const cellIndices = notations.map((_, cellIndex) => cellIndex);
  function listNear(cellIndex: number, distance: number) {
    return cellIndices.filter((other) => {
      const rows = Math.abs(
        Math.floor(other / size) - Math.floor(cellIndex / size),
      );
      const columns = Math.abs((other % size) - (cellIndex % size));
      return (
        other !== cellIndex &&
        Math.max(rows, columns) === 1 &&
        rows + columns <= distance
      );
    });
  }
  for (const cellIndex of shuffleProblemValues(cellIndices, random)) {
    const spaced = listNear(cellIndex, 2).every(
      (other) => notations[other] !== "A",
    );
    const [treeIndex] = shuffleProblemValues(
      listNear(cellIndex, 1).filter((other) => notations[other] === "."),
      random,
    );
    if (notations[cellIndex] === "." && spaced && treeIndex !== undefined) {
      notations[cellIndex] = "A";
      notations[treeIndex] = "T";
    }
  }
  return readPosition(
    Array.from({ length: size }, (_, row) =>
      notations.slice(row * size, (row + 1) * size).join(""),
    ),
  );
}

describe("ランダムな盤面と置き方の判定", () => {
  const random = createProblemSeededRandom("tents-rules");
  const samples = Array.from({ length: 30 }, () => {
    const position = createRandomPosition(random);
    return { ...position, naive: judgeNaively(position) };
  });

  test("どの種類の知らせも、出る盤面と出ない盤面を含むこと", () => {
    const kinds = new Set(
      samples.flatMap(({ naive }) =>
        Object.entries(naive.violations).map(
          ([kind, indices]) => `${kind}:${indices.length > 0}`,
        ),
      ),
    );

    expect([...kinds].sort()).toEqual(
      Object.keys(noViolations)
        .flatMap((kind) => [`${kind}:false`, `${kind}:true`])
        .sort(),
    );
  });

  test("破った決まりが素朴な判定器と一致すること", () => {
    const violations = samples.map(({ board, placements }) =>
      findTentsRuleViolations(board, placements),
    );

    expect(violations).toEqual(samples.map(({ naive }) => naive.violations));
  });

  test("外の数字との比べが素朴な判定器と一致すること", () => {
    const lineStates = samples.map(({ board, placements }) =>
      getTentsLineStates(board, placements),
    );

    expect(lineStates).toEqual(
      samples.map(({ naive: { rows, columns } }) => ({ rows, columns })),
    );
  });

  test("組の数が、組の作り方を全部試したときの最大と一致すること", () => {
    const pairCounts = samples.map(
      ({ board, placements }) => listTentsPairs(board, placements).length,
    );

    expect(pairCounts).toEqual(samples.map(({ naive }) => naive.pairCount));
  });
});

describe("答えの置き方の判定", () => {
  const random = createProblemSeededRandom("tents-solved-placements");
  const solvedPositions = Array.from({ length: 5 }, () =>
    createRandomSolvedPosition(random),
  );
  /** 答えからテントを1つ、空いているマスへ移した盤面。 */
  const movedPositions = solvedPositions.flatMap(({ board, placements }) => {
    const tentIndex = placements.indexOf("tent");
    return board.squares.flatMap((square, cellIndex): Position[] => {
      if (square === "tree" || placements[cellIndex] === "tent") {
        return [];
      }
      const moved = [...placements];
      moved[tentIndex] = null;
      moved[cellIndex] = "tent";
      return [{ board, placements: moved }];
    });
  });

  test("どの答えも、破った決まりが無くクリアになること", () => {
    const judgements = solvedPositions.map(({ board, placements }) => ({
      violated: hasTentsRuleViolation(
        findTentsRuleViolations(board, placements),
      ),
      solved: isTentsSolved(board, placements),
    }));

    expect(judgements).toEqual(
      solvedPositions.map(() => ({ violated: false, solved: true })),
    );
  });

  test("どの答えも、全部の木とテントを隣どうしの1つずつの組にすること", () => {
    const pairLists = solvedPositions.map(({ board, placements }) =>
      listTentsPairs(board, placements),
    );

    function isAdjacentPair({ treeIndex, tentIndex }: TentsPair) {
      const tree = getTentsCellPosition(6, treeIndex);
      const tent = getTentsCellPosition(6, tentIndex);
      return (
        Math.abs(tree.row - tent.row) + Math.abs(tree.column - tent.column) ===
        1
      );
    }
    expect(pairLists.flat().every(isAdjacentPair)).toBe(true);
    expect(
      pairLists.map((pairs) => [
        new Set(pairs.map(({ treeIndex }) => treeIndex)).size,
        new Set(pairs.map(({ tentIndex }) => tentIndex)).size,
      ]),
    ).toEqual(
      solvedPositions.map(({ board, placements }) => [
        board.squares.filter((square) => square === "tree").length,
        placements.filter((placement) => placement === "tent").length,
      ]),
    );
  });

  test("答えのテントを1つ移した盤面の判定が、素朴な判定器と一致すること", () => {
    const solved = movedPositions.map(({ board, placements }) =>
      isTentsSolved(board, placements),
    );

    expect(solved).toEqual(
      movedPositions.map((position) => judgeNaively(position).solved),
    );
  });
});
