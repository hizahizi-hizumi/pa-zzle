import {
  type LoopPuzzleBoard,
  parseLoopPuzzleBoard,
} from "@/games/loop-puzzle/puzzle/board";
import {
  createEmptyLoopPuzzleEdgeStates,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import { createLoopPuzzleEnclosingLines } from "@/games/loop-puzzle/puzzle/loop";
import {
  inspectLoopPuzzleBoard,
  isLoopPuzzleSolved,
} from "@/games/loop-puzzle/puzzle/rules";

function createSample(
  clueRows: readonly string[],
  enclosedRows: readonly string[],
): { board: LoopPuzzleBoard; edgeStates: LoopPuzzleEdgeStates } {
  const board = parseLoopPuzzleBoard(clueRows);
  const enclosedCells = Array.from(enclosedRows.join("")).flatMap(
    (notation, cell) => (notation === "#" ? [cell] : []),
  );
  return {
    board,
    edgeStates: createLoopPuzzleEnclosingLines(board, enclosedCells),
  };
}

/** 難易度の調査で解いた、答えが1つの問題と、その輪が囲むマス。 */
const solvedSamples = [
  [
    "5×6",
    createSample(
      [".332.", "....3", ".3.13", ".32..", ".20.0", "1.0.."],
      [".#.##", "####.", "#..##", "##.#.", "#....", "....."],
    ),
  ],
  [
    "8×10",
    createSample(
      [
        "...3.32.",
        "320.0..1",
        "....0...",
        "..0...12",
        "3...223.",
        "11...2..",
        "....1.13",
        "1.3.2...",
        ".3......",
        "0..1.0.1",
      ],
      [
        "..#.#.##",
        "########",
        "..######",
        "#####.##",
        "#.#.#.#.",
        "....#...",
        ".#######",
        ".#.#..#.",
        ".#.#..##",
        "........",
      ],
    ),
  ],
] as const;

describe("isLoopPuzzleSolved", () => {
  test.each(solvedSamples)("%s の答えの線でクリアになること", (_, sample) => {
    const solved = isLoopPuzzleSolved(sample.board, sample.edgeStates);

    expect(solved).toBe(true);
  });

  test.each(solvedSamples)(
    "%s の答えのどの1辺を変えても、クリアでなくなること",
    (_, { board, edgeStates }) => {
      const solvedEdges = edgeStates.flatMap((state, edge) =>
        isLoopPuzzleSolved(
          board,
          edgeStates.with(edge, state === "line" ? null : "line"),
        )
          ? [edge]
          : [],
      );

      expect(solvedEdges).toEqual([]);
    },
  );

  test.each(solvedSamples)(
    "%s の線の無い辺に×が付いていても、クリアになること",
    (_, { board, edgeStates }) => {
      const solved = isLoopPuzzleSolved(
        board,
        edgeStates.map((state) => state ?? "cross"),
      );

      expect(solved).toBe(true);
    },
  );
});

describe("inspectLoopPuzzleBoard", () => {
  const board = parseLoopPuzzleBoard([".1.", "101", ".1."]);
  const twoLoops = createLoopPuzzleEnclosingLines(board, [0, 8]);

  const unfinishedLoopCases = [
    ["数字は全部合うが、輪が2つある盤", board, twoLoops, true],
    [
      "数字は全部合うが、線が切れている盤",
      board,
      twoLoops.with(0, null),
      false,
    ],
    [
      "輪は1つに閉じているが、線の足りない数字がある盤",
      board,
      createLoopPuzzleEnclosingLines(board, [0]),
      false,
    ],
    [
      "何も引いていない盤",
      board,
      createEmptyLoopPuzzleEdgeStates(board),
      false,
    ],
    [
      "答えの線を引いた盤",
      solvedSamples[0][1].board,
      solvedSamples[0][1].edgeStates,
      false,
    ],
  ] as const;

  test.each(unfinishedLoopCases)(
    "%s で、輪が分かれていることだけが残っているかを判定すること",
    (_, target, edgeStates, expected) => {
      const status = inspectLoopPuzzleBoard(target, edgeStates);

      expect(status.splitIntoLoops).toBe(expected);
    },
  );

  test("数字の状態をマスの順に、枝分かれした点とともに返すこと", () => {
    // 左上の輪の右上の点から、右へ1本延ばす。
    const status = inspectLoopPuzzleBoard(
      board,
      createLoopPuzzleEnclosingLines(board, [0]).with(1, "line"),
    );

    expect(status).toEqual({
      clueStates: [
        null,
        "over",
        null,
        "settled",
        "open",
        "open",
        null,
        "open",
        null,
      ],
      branchingDots: [1],
      splitIntoLoops: false,
    });
  });
});
