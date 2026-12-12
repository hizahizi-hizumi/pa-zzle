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
  findNurikabeRuleViolations,
  findNurikabeSettledClueCells,
  isNurikabeSolved,
  listNurikabeViolatingCells,
  type NurikabeRuleViolations,
} from "@/games/nurikabe/puzzle/rules";
import { createProblemSeededRandom } from "@/games/problem-seed";

/** 調査コードの生成器（`make_variant(seed, "polishkeep")`）の、L1〜L5 の代表の答え。 */
const answerRows = [
  ["#######", "#++5#2#", "###+#+#", "#1#+###", "####1#+", "1#+2#3+", "#######"],
  [
    "1#######",
    "#1#++4+#",
    "########",
    "#++4#+#1",
    "##+#+3##",
    "#1####2#",
    "+##+2#+#",
    "2#1#####",
  ],
  [
    "###+2####",
    "#1####+2#",
    "+#++3####",
    "2#####4#1",
    "#2+#4#+##",
    "####+#++#",
    "+++#+####",
    "4###+#2+#",
    "##2+####1",
  ],
  [
    "#1#+####1#",
    "###2#3+###",
    "2+###+##+#",
    "###1##6++#",
    "#+2#4+#++#",
    "####++####",
    "3+#3##1#+#",
    "#+#+#+##+#",
    "###+#2#+4#",
    "#1#######1",
  ],
  [
    "####4+++#1",
    "#+#1######",
    "#2###+#+++",
    "##+#+4###4",
    "+#+4#+#1##",
    "2#+###1##1",
    "###4+##2+#",
    "#+##++####",
    "#+3####++#",
    "####+2#4+#",
  ],
] as const;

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
  const answers = answerRows.map((rows) => parseNurikabePosition(rows));
  const unmarkedAnswers = answers.map(
    ({ clueGrid, board }, index) =>
      [
        index + 1,
        clueGrid,
        replaceCells(board, (cell, cellIndex) =>
          cell === "island" && clueGrid.clues[cellIndex] === null
            ? "blank"
            : cell,
        ),
      ] as const,
  );

  test.each(answers.map((answer, index) => [index + 1, answer] as const))(
    "L%i の代表の答えでクリアになり、知らせが出ず、数字がすべてちょうどで閉じること",
    (_, { clueGrid, board }) => {
      const solved = isNurikabeSolved(clueGrid, board);
      const violations = findNurikabeRuleViolations(clueGrid, board);
      const settled = findNurikabeSettledClueCells(clueGrid, board);

      expect(solved).toBe(true);
      expect(violations).toEqual(noViolations);
      expect(settled).toEqual(listClueCells(clueGrid));
    },
  );

  test.each(unmarkedAnswers)(
    "L%i の代表の答えから島の印を外しても、空白を島とみなしてクリアになること",
    (_, clueGrid, unmarked) => {
      const solved = isNurikabeSolved(clueGrid, unmarked);

      expect(solved).toBe(true);
    },
  );
});

describe("答えへ向かう推理の途中の盤面の場合", () => {
  const random = createProblemSeededRandom("nurikabe-rules-partial");
  const partials = answerRows.flatMap((rows, answerIndex) => {
    const { clueGrid, board } = parseNurikabePosition(rows);
    return Array.from({ length: 40 }, (_, partialIndex) => {
      const keptRatio = random();
      const partial = replaceCells(board, (cell, cellIndex) =>
        clueGrid.clues[cellIndex] !== null || random() < keptRatio
          ? cell
          : "blank",
      );
      return [answerIndex + 1, partialIndex, clueGrid, partial] as const;
    });
  });

  test.each(partials)(
    "L%i の答えの海と印の一部だけを置いた盤面（%i）で、知らせが出ないこと",
    (_, __, clueGrid, partial) => {
      const violations = findNurikabeRuleViolations(clueGrid, partial);

      expect(violations).toEqual(noViolations);
    },
  );
});

describe("findNurikabeRuleViolations", () => {
  describe("海が2×2で固まった場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["##1", "###", "2.."]);

    test("固まった2×2の左上を返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.seaBlockCorners).toEqual([0]);
    });
  });

  describe("印で数字が2つつながった場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["2+3", "...", "..."]);

    test("その島のマスを返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.crowdedIslandCells).toEqual([0, 1, 2]);
    });
  });

  describe("印で数字より広くなった場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["2++", "...", "..."]);

    test("その島のマスを返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.oversizedIslandCells).toEqual([0, 1, 2]);
    });
  });

  describe("海で閉じた所が数字より狭い場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["3.#", "##.", "..."]);

    test("その数字の島のマスを返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.undersizedIslandCells).toEqual([0]);
    });
  });

  describe("海で閉じた所に数字が無く、島の印がある場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["+.#", "##.", "..2"]);

    test("その島の印を返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.numberlessIslandCells).toEqual([0]);
    });
  });

  describe("海で閉じた所に空白だけがある場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["..#", "##.", "..2"]);

    test("塗り残しを、数字の無い島として返さないこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result).toEqual(noViolations);
    });
  });

  describe("島に囲まれて、空白を通ってもほかの海へ出られない海がある場合", () => {
    const { clueGrid, board } = parseNurikabePosition([
      "#+..",
      "+3..",
      "..##",
      "..#.",
    ]);

    test("海のマスが少ない方のまとまりを返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.isolatedSeaCells).toEqual([0]);
    });
  });

  describe("今は分かれていても、空白を通ればつながれる海の場合", () => {
    const { clueGrid, board } = parseNurikabePosition([
      "#..#",
      "..2.",
      "....",
      "#..#",
    ]);

    test("切れた海として返さないこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.isolatedSeaCells).toEqual([]);
    });
  });

  describe("ちょうどの広さで閉じた島の空白だけが、海をつなげる場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["#3#", "#.#", "#.#"]);

    test("空白を海にすると島が狭くなって直らないので、切れた海として返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.isolatedSeaCells).toEqual([2, 5, 8]);
    });
  });

  describe("海のマスが同じ数のまとまりに分かれた場合", () => {
    const { clueGrid, board } = parseNurikabePosition(["#2#"]);

    test("先のマスを含むまとまりを本体とみなし、残りを返すこと", () => {
      const result = findNurikabeRuleViolations(clueGrid, board);

      expect(result.isolatedSeaCells).toEqual([2]);
    });
  });
});

describe("listNurikabeViolatingCells", () => {
  const { clueGrid, board } = parseNurikabePosition([
    "##2+3",
    "##...",
    ".....",
  ]);
  const violations = findNurikabeRuleViolations(clueGrid, board);

  test("2×2の海の4マスと、ほかの違反のマスを行優先の順に返すこと", () => {
    const result = listNurikabeViolatingCells(board.width, violations);

    expect(result).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe("findNurikabeSettledClueCells", () => {
  const { clueGrid, board } = parseNurikabePosition(["3.#1", "#.##", "2#.#"]);

  test("海と端で閉じた所の広さが数字と同じ数字のマスだけを返すこと", () => {
    const result = findNurikabeSettledClueCells(clueGrid, board);

    expect(result).toEqual([0, 3]);
  });
});

describe("isNurikabeSolved", () => {
  const cases = (
    [
      ["海が2×2で固まった", ["1###", "####", "#.#1"]],
      ["海が2つに分かれた", ["#1#", "1#1"]],
      ["数字の無い島がある", ["2.#", "##.", "1#."]],
      ["島が数字より広い", ["2..", "###", "1#."]],
      ["島に数字が2つある", ["2.1", "###", "1#."]],
    ] as const
  ).map(([name, rows]) => [name, parseNurikabePosition(rows)] as const);

  test.each(cases)("%s盤面をクリアにしないこと", (_, { clueGrid, board }) => {
    const result = isNurikabeSolved(clueGrid, board);

    expect(result).toBe(false);
  });
});

/**
 * 空白を海か島に決めたすべての盤面。総当たりの判定器が、どう決めても破れが直らないかを確かめるのに使う。
 */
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

/** 空白の無い盤面で、マスを含む縦横のまとまり。 */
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

/**
 * 総当たりの判定器。今の盤面の島のマス（数字と印）のうち、空白をどう決めても `isBroken` に当たるマスを返す。
 * `isBroken` は、決めた後の盤面でそのマスを含む島と、今の盤面でそのマスを含む島（数字と印のまとまり）を受け取る。
 */
function findCellsBrokenInEveryCompletion(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  completions: readonly NurikabeBoard[],
  isBroken: (island: Set<number>, knownIsland: Set<number>) => boolean,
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

/** 今の盤面でちょうどの広さで閉じた島（海と端で閉じ、数字が1つで広さが数字と同じまとまり）を、決めた後も島のまま残すか。 */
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
    const settled = clues.length === 1 && clues[0] === region.size;
    return !settled || completion.cells[cellIndex] === "island";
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
    undersizedIslandCells: findCellsBrokenInEveryCompletion(
      clueGrid,
      board,
      completions,
      (island, knownIsland) =>
        cluesOf(knownIsland).some((clue) => island.size < clue),
    ),
    numberlessIslandCells: findCellsBrokenInEveryCompletion(
      clueGrid,
      board,
      completions,
      (island) => cluesOf(island).length === 0,
    ),
    // ちょうどの広さで閉じた島の空白を海にすると、海はつながっても島が狭くなって直らない。そうした決め方を除いて、
    // どう決めても海が切れたままかを見る。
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
  const positions = Array.from({ length: 400 }, (_, index) => {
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
    "盤面 %i の知らせが、空白の決め方を総当たりした判定器と一致すること",
    (_, clueGrid, board, expected) => {
      const violations = findNurikabeRuleViolations(clueGrid, board);

      expect({
        seaBlockCorners: violations.seaBlockCorners,
        crowdedIslandCells: violations.crowdedIslandCells,
        oversizedIslandCells: violations.oversizedIslandCells,
        undersizedIslandCells: violations.undersizedIslandCells,
        numberlessIslandCells: violations.numberlessIslandCells,
        seaSplitInEveryCompletion: violations.isolatedSeaCells.length > 0,
      }).toEqual(expected);
    },
  );
});

describe("ちょうどの広さで閉じた島が海を隔てうる盤面の場合", () => {
  const positions = [
    ["#3#", "#.#", "#.#"],
    ["#3#.", "#.#.", "#.#.", "...."],
    ["#2#", "#.#", "###"],
    ["#.3", "#..", "###"],
    ["#1#", "...", "#2#"],
    ["#4##", "#.+#", "#.##", "#..."],
  ].map((rows) => {
    const { clueGrid, board } = parseNurikabePosition(rows);
    return [rows.join("/"), clueGrid, board] as const;
  });

  test.each(positions)(
    "盤面 %s の知らせが、空白の決め方を総当たりした判定器と一致すること",
    (_, clueGrid, board) => {
      const violations = findNurikabeRuleViolations(clueGrid, board);

      expect({
        seaBlockCorners: violations.seaBlockCorners,
        crowdedIslandCells: violations.crowdedIslandCells,
        oversizedIslandCells: violations.oversizedIslandCells,
        undersizedIslandCells: violations.undersizedIslandCells,
        numberlessIslandCells: violations.numberlessIslandCells,
        seaSplitInEveryCompletion: violations.isolatedSeaCells.length > 0,
      }).toEqual(findBruteForceViolations(clueGrid, board));
    },
  );
});
