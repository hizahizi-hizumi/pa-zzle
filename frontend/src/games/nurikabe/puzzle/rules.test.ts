import {
  listNurikabeBlockCells,
  listNurikabeBlockCorners,
  listNurikabeNeighbors,
  type NurikabeBoard,
  type NurikabeCell,
  type NurikabeClueGrid,
  parseNurikabePosition,
} from "@/games/nurikabe/puzzle/board";
import {
  findNurikabeClosedIslandClueCells,
  findNurikabeRuleViolations,
  isNurikabeSolved,
  listNurikabeViolatingCells,
  type NurikabeRuleViolations,
} from "@/games/nurikabe/puzzle/rules";
import { createProblemSeededRandom } from "@/games/problem-seed";

const answerRows = [
  "1#######",
  "#1#++4+#",
  "########",
  "#++4#+#1",
  "##+#+3##",
  "#1####2#",
  "+##+2#+#",
  "2#1#####",
];

const noViolations: NurikabeRuleViolations = {
  seaBlockCorners: [],
  crowdedIslandCells: [],
  oversizedIslandCells: [],
  undersizedIslandCells: [],
  numberlessIslandCells: [],
  isolatedSeaCells: [],
};

function replaceCells(
  board: NurikabeBoard,
  replace: (cell: NurikabeCell, cellIndex: number) => NurikabeCell,
): NurikabeBoard {
  return { ...board, cells: board.cells.map(replace) };
}

function listClueCells({ clues }: NurikabeClueGrid): number[] {
  return clues.flatMap((clue, cellIndex) => (clue === null ? [] : [cellIndex]));
}

describe("答えの盤面の場合", () => {
  const { clueGrid, board } = parseNurikabePosition(answerRows);
  const unmarkedBoard = replaceCells(board, (cell, cellIndex) =>
    cell === "island" && clueGrid.clues[cellIndex] === null ? "blank" : cell,
  );

  test("クリアになること", () => {
    const solved = isNurikabeSolved(clueGrid, board);

    expect(solved).toBe(true);
  });

  test("庭の印を付けなくても、空白を庭とみなしてクリアになること", () => {
    const solved = isNurikabeSolved(clueGrid, unmarkedBoard);

    expect(solved).toBe(true);
  });

  test("ルールの破れを返さないこと", () => {
    const violations = findNurikabeRuleViolations(clueGrid, board);

    expect(violations).toEqual(noViolations);
  });

  test("すべての数字を、ちょうどの広さで囲んだ庭の数字として返すこと", () => {
    const closed = findNurikabeClosedIslandClueCells(clueGrid, board);

    expect(closed).toEqual(listClueCells(clueGrid));
  });
});

describe("答えへ向かう推理の途中の盤面の場合", () => {
  const random = createProblemSeededRandom("nurikabe-rules-partial");
  const { clueGrid, board } = parseNurikabePosition(answerRows);
  const partialBoard = replaceCells(board, (cell, cellIndex) =>
    clueGrid.clues[cellIndex] !== null || random() < 0.5 ? cell : "blank",
  );

  test("ルールの破れを返さないこと", () => {
    const violations = findNurikabeRuleViolations(clueGrid, partialBoard);

    expect(violations).toEqual(noViolations);
  });
});

describe("findNurikabeRuleViolations", () => {
  describe("壁が2×2で固まった場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["##1", "###", "2.."]);

    test("固まった2×2の左上を返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.seaBlockCorners).toEqual([0]);
    });
  });

  describe("印で数字が2つつながった場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["2+3", "...", "..."]);

    test("その庭のマスを返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.crowdedIslandCells).toEqual([0, 1, 2]);
    });
  });

  describe("印で数字より広くなった場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["2++", "...", "..."]);

    test("その庭のマスを返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.oversizedIslandCells).toEqual([0, 1, 2]);
    });
  });

  describe("壁で閉じた所が数字より狭い場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["3.#", "##.", "..."]);

    test("閉じた所の空白も含めて返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.undersizedIslandCells).toEqual([0, 1]);
    });
  });

  describe("壁で閉じた所に、広さの足りる数字と足りない数字がある場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["6.+.1#."]);

    test("足りる数字の庭のほかを返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.undersizedIslandCells).toEqual([0, 1, 2, 3]);
    });
  });

  describe("壁で閉じた所に数字が無く、庭の印がある場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["+.#", "##.", "..2"]);

    test("その庭の印を返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.numberlessIslandCells).toEqual([0]);
    });
  });

  describe("壁で閉じた所に空白だけがある場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["..#", "##.", "..2"]);

    test("塗り残しを、数字の無い庭として返さないこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result).toEqual(noViolations);
    });
  });

  describe("庭に囲まれて、空白を通ってもほかの壁へ出られない壁がある場合", () => {
    const { clueGrid, board } = parseNurikabePosition([
      "#+..",
      "+3..",
      "..##",
      "..#.",
    ]);

    test("壁のマスが少ない方のまとまりを返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.isolatedSeaCells).toEqual([0]);
    });
  });

  describe("今は分かれていても、空白を通ればつながれる壁の場合", () => {
    const { clueGrid, board } = parseNurikabePosition([
      "#..#",
      "..2.",
      "....",
      "#..#",
    ]);

    test("切れた壁として返さないこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.isolatedSeaCells).toEqual([]);
    });
  });

  describe("ちょうどの広さで囲んだ庭の空白だけが、壁をつなげる場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["#3#", "#.#", "#.#"]);

    test("空白を壁にすると庭が狭くなって直らないので、切れた壁として返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.isolatedSeaCells).toEqual([2, 5, 8]);
    });
  });

  describe("壁のマスが同じ数のまとまりに分かれた場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["#2#"]);

    test("先のマスを含むまとまりを本体とみなし、残りを返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.isolatedSeaCells).toEqual([2]);
    });
  });
});

describe("listNurikabeViolatingCells", () => {
  const boardWidth = 5;
  const violations: NurikabeRuleViolations = {
    ...noViolations,
    seaBlockCorners: [0],
    crowdedIslandCells: [2, 3, 4],
    isolatedSeaCells: [6],
  };

  test("2×2の壁の4マスと、ほかの違反のマスを、重ねずに行優先の順に返すこと", () => {
    const result = listNurikabeViolatingCells(boardWidth, violations);

    expect(result).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe("findNurikabeClosedIslandClueCells", () => {
  // 左から、数字と同じ広さ・数字より狭い・数字より広い・数字が2つある所。
  const { clueGrid, board } = parseNurikabePosition(["1#2#1.#3.1"]);

  test("壁と端で閉じた所のうち、数字が1つで広さが数字と同じ所の数字のマスだけを返すこと", () => {
    const result = findNurikabeClosedIslandClueCells(clueGrid, board);

    expect(result).toEqual([0]);
  });
});

describe("isNurikabeSolved", () => {
  // どの盤面も、挙げたルールだけを破る。
  const cases = (
    [
      ["壁が2×2で固まった", ["1##", "###", "##1"]],
      ["壁が2つに分かれた", ["#1#"]],
      ["数字の無い庭がある", ["1#.", "###"]],
      ["庭が数字より広い", ["1.#", "###"]],
      ["庭が数字より狭い", ["3.#", "###"]],
      ["庭に数字が2つある", ["3.1", "###"]],
    ] as const
  ).map(([name, rows]) => [name, parseNurikabePosition(rows)] as const);

  test.each(cases)("%s盤面をクリアにしないこと", (_, { clueGrid, board }) => {
    const result = isNurikabeSolved(clueGrid, board);

    expect(result).toBe(false);
  });
});

function listCompletions(board: NurikabeBoard): NurikabeBoard[] {
  return board.cells.reduce<NurikabeBoard[]>(
    (boards, cell, cellIndex) =>
      cell !== "blank"
        ? boards
        : boards.flatMap((partial) =>
            (["sea", "island"] as const).map((filled) => ({
              ...partial,
              cells: partial.cells.map((current, index) =>
                index === cellIndex ? filled : current,
              ),
            })),
          ),
    [board],
  );
}

function collectArea(
  board: NurikabeBoard,
  start: number,
  sameKind: (cell: NurikabeCell) => boolean,
): Set<number> {
  const area = new Set([start]);
  const pending = [start];
  for (let cell = pending.pop(); cell !== undefined; cell = pending.pop()) {
    for (const neighbor of listNurikabeNeighbors(
      board.width,
      board.height,
      cell,
    )) {
      const neighborCell = board.cells[neighbor];
      if (
        !area.has(neighbor) &&
        neighborCell !== undefined &&
        sameKind(neighborCell)
      ) {
        area.add(neighbor);
        pending.push(neighbor);
      }
    }
  }
  return area;
}

function listCluesIn(clueGrid: NurikabeClueGrid, area: Set<number>): number[] {
  return [...area].flatMap((cellIndex) => {
    const clue = clueGrid.clues[cellIndex] ?? null;
    return clue === null ? [] : [clue];
  });
}

function collectIsland(board: NurikabeBoard, cellIndex: number): Set<number> {
  return collectArea(board, cellIndex, (cell) => cell === "island");
}

function findCellsBrokenInEveryCompletion(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  completions: readonly NurikabeBoard[],
  isBroken: (
    completedIsland: Set<number>,
    currentIsland: Set<number>,
  ) => boolean,
): number[] {
  return board.cells.flatMap((cell, cellIndex) => {
    if (cell !== "island") {
      return [];
    }
    const knownIsland = collectIsland(board, cellIndex);
    return completions.every((completion) =>
      isBroken(collectIsland(completion, cellIndex), knownIsland),
    )
      ? [cellIndex]
      : [];
  });
}

function findUndersizedPlaceCells(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  brokenIslandCells: readonly number[],
): number[] {
  const broken = new Set(brokenIslandCells);
  return board.cells.flatMap((cell, cellIndex) => {
    if (cell === "sea") {
      return [];
    }
    const place = collectArea(board, cellIndex, (other) => other !== "sea");
    const closesBrokenIsland = [...place].some((other) => broken.has(other));
    const belongsToFittingIsland =
      cell === "island" &&
      !broken.has(cellIndex) &&
      listCluesIn(clueGrid, collectIsland(board, cellIndex)).length > 0;
    return closesBrokenIsland && !belongsToFittingIsland ? [cellIndex] : [];
  });
}

function isSeaSplit(board: NurikabeBoard): boolean {
  const seaCell = board.cells.indexOf("sea");
  if (seaCell < 0) {
    return false;
  }
  const sea = collectArea(board, seaCell, (cell) => cell === "sea");
  return board.cells.some(
    (cell, cellIndex) => cell === "sea" && !sea.has(cellIndex),
  );
}

function keepsSettledIslands(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  completion: NurikabeBoard,
): boolean {
  return board.cells.every((cell, cellIndex) => {
    if (cell === "sea") {
      return true;
    }
    const region = collectArea(board, cellIndex, (other) => other !== "sea");
    const clues = listCluesIn(clueGrid, region);
    const closed = clues.length === 1 && clues[0] === region.size;
    return !closed || completion.cells[cellIndex] === "island";
  });
}

function findBruteForceViolations(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
) {
  const completions = listCompletions(board);
  const { width, height } = board;
  function cluesOf(area: Set<number>) {
    return listCluesIn(clueGrid, area);
  }
  return {
    seaBlockCorners: listNurikabeBlockCorners(width, height).filter((corner) =>
      completions.every((completion) =>
        listNurikabeBlockCells(width, corner).every(
          (cellIndex) => completion.cells[cellIndex] === "sea",
        ),
      ),
    ),
    crowdedIslandCells: findCellsBrokenInEveryCompletion(
      clueGrid,
      board,
      completions,
      (island) => cluesOf(island).length >= 2,
    ),
    oversizedIslandCells: findCellsBrokenInEveryCompletion(
      clueGrid,
      board,
      completions,
      (island, knownIsland) =>
        cluesOf(knownIsland).length === 1 &&
        cluesOf(knownIsland).some((clue) => island.size > clue),
    ),
    undersizedIslandCells: findUndersizedPlaceCells(
      clueGrid,
      board,
      findCellsBrokenInEveryCompletion(
        clueGrid,
        board,
        completions,
        (island, knownIsland) =>
          cluesOf(knownIsland).some((clue) => island.size < clue),
      ),
    ),
    numberlessIslandCells: findCellsBrokenInEveryCompletion(
      clueGrid,
      board,
      completions,
      (island) => cluesOf(island).length === 0,
    ),
    // ちょうどの広さで囲んだ庭の空白を壁にすると、壁はつながっても庭が狭くなって直らない。そうした決め方を除いて、
    // どう決めても壁が切れたままかを見る。
    seaSplitInEveryCompletion: completions
      .filter((completion) => keepsSettledIslands(clueGrid, board, completion))
      .every(isSeaSplit),
  };
}

function createRandomPosition(seed: string): {
  clueGrid: NurikabeClueGrid;
  board: NurikabeBoard;
} {
  const random = createProblemSeededRandom(seed);
  const width = 3 + Math.floor(random() * 2);
  const height = 3 + Math.floor(random() * 2);
  const maximumBlankCount = 8;
  let blankCount = 0;
  const notations = Array.from({ length: width * height }, () => {
    const roll = random();
    if (roll < 0.18) {
      return String(1 + Math.floor(random() * 5));
    }
    if (roll < 0.45 && blankCount < maximumBlankCount) {
      blankCount += 1;
      return ".";
    }
    return roll < 0.75 ? "#" : "+";
  });
  const rows = Array.from({ length: height }, (_, row) =>
    notations.slice(row * width, (row + 1) * width).join(""),
  );
  return parseNurikabePosition(rows);
}

describe("ランダムな小さい盤面の場合", () => {
  // 数字が2つある庭も、広さがどれかの数字と同じなら囲んだ庭とみなす実装が、102個目の盤面で落ちる。ほかの壊し方はそれより前に落ちる。
  const positions = Array.from({ length: 102 }, (_, index) => {
    const { clueGrid, board } = createRandomPosition(
      `nurikabe-rules-brute-force-${index}`,
    );
    return [
      index,
      clueGrid,
      board,
      findBruteForceViolations(clueGrid, board),
    ] as const;
  });

  test.each(positions)(
    "盤面 %i のルールの破れが、空白の決め方を総当たりした判定器と一致すること",
    (_, clueGrid, board, expected) => {
      const { isolatedSeaCells, ...violations } = findNurikabeRuleViolations(
        clueGrid,
        board,
      );

      expect({
        ...violations,
        seaSplitInEveryCompletion: isolatedSeaCells.length > 0,
      }).toEqual(expected);
    },
  );
});
