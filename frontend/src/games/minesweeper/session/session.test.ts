import type { MinesweeperProblem } from "@/games/minesweeper/problem/problem";
import {
  chordMinesweeperSessionCell,
  createMinesweeperSession,
  getMinesweeperSessionResult,
  getMinesweeperSessionVisibleCells,
  getMinesweeperVisibleCells,
  revealMinesweeperSessionCell,
  toggleMinesweeperSessionFlag,
} from "@/games/minesweeper/session/session";

describe("createMinesweeperSession", () => {
  const problem: MinesweeperProblem = {
    board: {
      rows: 2,
      columns: 3,
      mineCellIndices: [0],
    },
    initialRevealedCellIndices: [1],
  };

  test("問題の初期開示状態からプレイを開始すること", () => {
    const result = createMinesweeperSession(problem, 100);

    expect(result.status).toBe("playing");
    expect(result.puzzleState.revealedCellIndices).toEqual([1]);
    expect(result.startedAt).toBe(100);
    expect(result.mistakeCount).toBe(0);
  });
});

describe("MinesweeperSession operations", () => {
  const problem: MinesweeperProblem = {
    board: {
      rows: 2,
      columns: 3,
      mineCellIndices: [0],
    },
    initialRevealedCellIndices: [1],
  };
  const initialSession = createMinesweeperSession(problem, 100);

  test("旗付きマスを通常開示しないこと", () => {
    const flagged = toggleMinesweeperSessionFlag(initialSession, 0);
    const result = revealMinesweeperSessionCell(flagged, 0, 200);

    expect(result).toBe(flagged);
  });

  test("地雷を開示してもプレイを続け、ミスとして数えること", () => {
    const result = revealMinesweeperSessionCell(initialSession, 0, 200);

    expect(result.status).toBe("playing");
    expect(result.clearedAt).toBeNull();
    expect(result.mistakeCount).toBe(1);
    expect(getMinesweeperSessionVisibleCells(result)[0]).toEqual({
      state: "steppedMine",
    });
  });

  test("踏んだ地雷以外の地雷配置を示さないこと", () => {
    const twoMineSession = createMinesweeperSession(
      {
        board: { rows: 2, columns: 3, mineCellIndices: [0, 2] },
        initialRevealedCellIndices: [1],
      },
      100,
    );
    const result = revealMinesweeperSessionCell(twoMineSession, 0, 200);

    expect(getMinesweeperSessionVisibleCells(result)[2]).toEqual({
      state: "hidden",
    });
  });

  test("地雷を踏んだ後も全安全マスを開けばクリアすること", () => {
    const stepped = revealMinesweeperSessionCell(initialSession, 0, 200);
    const result = chordMinesweeperSessionCell(stepped, 1, 300);

    expect(result.status).toBe("cleared");
    expect(result.clearedAt).toBe(300);
    expect(result.mistakeCount).toBe(1);
  });

  test("chordで複数の地雷を踏むと踏んだ数だけミスを数えること", () => {
    const twoMineSession = createMinesweeperSession(
      {
        board: { rows: 2, columns: 3, mineCellIndices: [0, 2] },
        initialRevealedCellIndices: [1],
      },
      100,
    );
    const flagged = toggleMinesweeperSessionFlag(
      toggleMinesweeperSessionFlag(twoMineSession, 3),
      5,
    );
    const result = chordMinesweeperSessionCell(flagged, 1, 200);

    expect(result.mistakeCount).toBe(2);
    expect(result.status).toBe("playing");
  });

  test("正しい旗からchordして全安全マスを開くとクリアすること", () => {
    const flagged = toggleMinesweeperSessionFlag(initialSession, 0);
    const result = chordMinesweeperSessionCell(flagged, 1, 300);

    expect(result.status).toBe("cleared");
    expect(result.clearedAt).toBe(300);
  });

  test.each([
    ["旗を置いた", [0], true],
    ["旗を置いていない", [], false],
  ])(
    "クリア後は、%s地雷を結果として表示できること",
    (_, flaggedCellIndices, flagged) => {
      const cleared = chordMinesweeperSessionCell(
        toggleMinesweeperSessionFlag(initialSession, 0),
        1,
        300,
      );
      const result = getMinesweeperSessionVisibleCells({
        ...cleared,
        puzzleState: { ...cleared.puzzleState, flaggedCellIndices },
      });

      expect(result[0]).toEqual({ state: "mine", flagged });
    },
  );
});

describe("getMinesweeperVisibleCells", () => {
  const board = { rows: 1, columns: 3, mineCellIndices: [0] };

  test.each([
    {
      condition: "周りに閉じたマスが残っている数字",
      flagged: [0],
      stepped: [],
      revealed: [1],
      cleared: false,
      expected: false,
    },
    {
      condition: "旗と開いたマスだけに囲まれ、旗の数が合う数字",
      flagged: [0],
      stepped: [],
      revealed: [1, 2],
      cleared: false,
      expected: true,
    },
    {
      condition: "踏んだ地雷だけで数が合う数字",
      flagged: [],
      stepped: [0],
      revealed: [1, 2],
      cleared: false,
      expected: true,
    },
    {
      condition: "旗の数が多すぎる数字",
      flagged: [0, 2],
      stepped: [],
      revealed: [1],
      cleared: false,
      expected: false,
    },
    {
      condition: "旗の数が合っていて、解き終えた後の数字",
      flagged: [0],
      stepped: [],
      revealed: [1, 2],
      cleared: true,
      expected: true,
    },
  ])(
    "$conditionについて、決め終えたかを $expected と答えること",
    ({ flagged, stepped, revealed, cleared, expected }) => {
      const cells = getMinesweeperVisibleCells(
        board,
        {
          flaggedCellIndices: flagged,
          steppedMineCellIndices: stepped,
          revealedCellIndices: revealed,
        },
        cleared,
      );

      expect(cells[1]).toEqual({
        state: "revealed",
        adjacentMineCount: 1,
        settled: expected,
      });
    },
  );
});

describe("getMinesweeperSessionResult", () => {
  const problem: MinesweeperProblem = {
    board: { rows: 1, columns: 5, mineCellIndices: [2] },
    initialRevealedCellIndices: [0, 1],
  };

  test("クリア前は結果を返さないこと", () => {
    const session = createMinesweeperSession(problem, 1_000);

    expect(getMinesweeperSessionResult(session)).toBeNull();
  });

  test("クリアしたプレイの経過時間・ミス数を返すこと", () => {
    const stepped = revealMinesweeperSessionCell(
      createMinesweeperSession(problem, 1_000),
      2,
      2_000,
    );
    const cleared = revealMinesweeperSessionCell(stepped, 4, 4_000);

    expect(getMinesweeperSessionResult(cleared)).toEqual({
      elapsedMs: 3_000,
      mistakeCount: 1,
    });
  });
});
