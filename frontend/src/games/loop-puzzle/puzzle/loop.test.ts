import type { LoopPuzzleEdgeState } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  countLoopPuzzleEdges,
  getLoopPuzzleDotPosition,
  getLoopPuzzleEdgeDots,
  type LoopPuzzleGrid,
} from "@/games/loop-puzzle/puzzle/grid";
import {
  createLoopPuzzleEnclosingLines,
  getLoopPuzzleLineShape,
  listLoopPuzzleBranchingDots,
  listLoopPuzzleEnclosedCells,
  listLoopPuzzleLoopEdges,
} from "@/games/loop-puzzle/puzzle/loop";
import {
  createProblemSeededRandom,
  type ProblemRandom,
} from "@/games/problem-seed";

const grid = { columns: 3, rows: 3 };

function parseEnclosedCells(rows: readonly string[]): number[] {
  return Array.from(rows.join("")).flatMap((notation, cell) =>
    notation === "#" ? [cell] : [],
  );
}

function drawAround(...rows: readonly string[]) {
  return createLoopPuzzleEnclosingLines(grid, parseEnclosedCells(rows));
}

/** 線を1本ずつ見て、つながった点の組を1つにまとめながら、点ごとの線の数も数える。 */
function isSingleLoopByMergingGroups(
  target: LoopPuzzleGrid,
  edgeStates: readonly LoopPuzzleEdgeState[],
): boolean {
  let groups: Set<string>[] = [];
  const lineCounts = new Map<string, number>();
  edgeStates.forEach(function mergeEnds(state, edge) {
    if (state !== "line") {
      return;
    }
    const ends = getLoopPuzzleEdgeDots(target, edge).map(function getKey(dot) {
      const { row, column } = getLoopPuzzleDotPosition(target, dot);
      return `${row}:${column}`;
    });
    for (const end of ends) {
      lineCounts.set(end, (lineCounts.get(end) ?? 0) + 1);
    }
    const touching = groups.filter((group) =>
      ends.some((end) => group.has(end)),
    );
    groups = [
      ...groups.filter((group) => !touching.includes(group)),
      new Set([...touching.flatMap((group) => [...group]), ...ends]),
    ];
  });
  return (
    groups.length === 1 &&
    [...lineCounts.values()].every((count) => count === 2)
  );
}

function pickInteger(random: ProblemRandom, limit: number): number {
  return Math.floor(random() * limit);
}

/** 無作為に選んだマスのまわりの線に、0〜2か所の書き換えを加える。閉じた輪・複数の輪・切れた線・枝分かれが混ざる。 */
function createRandomLines(random: ProblemRandom) {
  const target = {
    columns: 2 + pickInteger(random, 3),
    rows: 2 + pickInteger(random, 3),
  };
  const enclosedRatio = random();
  const enclosedCells = Array.from(
    { length: target.columns * target.rows },
    (_, cell) => cell,
  ).filter(() => random() < enclosedRatio);
  const edgeStates = [...createLoopPuzzleEnclosingLines(target, enclosedCells)];
  const rewriteCount = pickInteger(random, 3);
  for (let count = 0; count < rewriteCount; count += 1) {
    const edge = pickInteger(random, countLoopPuzzleEdges(target));
    edgeStates[edge] = edgeStates[edge] === "line" ? "cross" : "line";
  }
  return { target, edgeStates };
}

describe("getLoopPuzzleLineShape", () => {
  test.each([
    ["1マスを囲む輪", drawAround("#..", "...", "..."), "one-loop"],
    ["曲がった輪", drawAround("##.", "#..", "###"), "one-loop"],
    ["離れた2つの輪", drawAround("#..", "...", "..#"), "many-loops"],
    ["内側にもう1つ輪がある輪", drawAround("###", "#.#", "###"), "many-loops"],
    ["1つの点で触れる2つの輪", drawAround("#..", ".#.", "..."), "open"],
    ["線の無い盤", drawAround("...", "...", "..."), "none"],
    ["1か所切れた線", drawAround("#..", "...", "...").with(0, "cross"), "open"],
    ["輪から出た線", drawAround("#..", "...", "...").with(1, "line"), "open"],
  ] as const)("%s を判定すること", (_, edgeStates, expected) => {
    const result = getLoopPuzzleLineShape(grid, edgeStates);

    expect(result).toBe(expected);
  });

  describe("無作為の線の場合", () => {
    const random = createProblemSeededRandom("loop-puzzle:single-loop");
    const samples = Array.from({ length: 400 }, () =>
      createRandomLines(random),
    );
    const expected = samples.map(({ target, edgeStates }) =>
      isSingleLoopByMergingGroups(target, edgeStates),
    );

    test("つながった点の組をまとめる別の数え方と、いつも一致すること", () => {
      const results = samples.map(
        ({ target, edgeStates }) =>
          getLoopPuzzleLineShape(target, edgeStates) === "one-loop",
      );

      expect(results).toEqual(expected);
      expect(results.filter(Boolean).length).toBeGreaterThan(40);
      expect(results.filter((result) => !result).length).toBeGreaterThan(40);
    });
  });
});

describe("listLoopPuzzleBranchingDots", () => {
  test.each([
    ["1つの輪", drawAround("#..", "...", "..."), []],
    ["線が3本集まる点", drawAround("#..", "...", "...").with(1, "line"), [1]],
    ["線が4本集まる点", drawAround("#..", ".#.", "..."), [5]],
    [
      "線が2本と×が1つ集まる点",
      drawAround("#..", "...", "...").with(1, "cross"),
      [],
    ],
  ] as const)("%s を判定すること", (_, edgeStates, expected) => {
    const dots = listLoopPuzzleBranchingDots(grid, edgeStates);

    expect(dots).toEqual(expected);
  });
});

describe("listLoopPuzzleLoopEdges", () => {
  test("輪の線を、いちばん上の左の点から右へ回る順に並べること", () => {
    const edges = listLoopPuzzleLoopEdges(
      grid,
      drawAround("...", ".##", "..."),
    );

    // 上の横2本、右の縦、下の横2本、左の縦。
    expect(edges).toEqual([4, 5, 19, 8, 7, 17]);
  });

  test("線の無い盤では空にすること", () => {
    const edges = listLoopPuzzleLoopEdges(
      grid,
      drawAround("...", "...", "..."),
    );

    expect(edges).toEqual([]);
  });
});

describe("listLoopPuzzleEnclosedCells", () => {
  test.each([
    ["1マスだけの輪", [4]],
    ["くぼみのある輪", [0, 2, 3, 4, 5]],
    ["盤の右端まで届く輪", [1, 2, 5, 8]],
  ])("%s が囲むマスを番号の順に並べること", (_, enclosedCells) => {
    const edgeStates = createLoopPuzzleEnclosingLines(grid, enclosedCells);

    const cells = listLoopPuzzleEnclosedCells(grid, edgeStates);

    expect(cells).toEqual(enclosedCells);
  });
});
