import type { LoopPuzzleProblem } from "@/games/loop-puzzle/problem/problem";
import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import { createEmptyLoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  beginLoopPuzzleSessionStroke,
  canRestartLoopPuzzleSession,
  canUndoLoopPuzzleSession,
  createLoopPuzzleSession,
  cycleLoopPuzzleSessionEdge,
  endLoopPuzzleSessionStroke,
  getLoopPuzzleSessionResult,
  type LoopPuzzleSession,
  moveLoopPuzzleSessionStroke,
  restartLoopPuzzleSession,
  undoLoopPuzzleSession,
} from "@/games/loop-puzzle/session/session";

/**
 * 答えは左上のマスと右上のマスを囲む輪。
 * ```text
 * 0 -0- 1 -1- 2
 * 6  3  7     8
 * 3 -2- 4 -3- 5
 * 9    10    11
 * 6 -4- 7 -5- 8
 * ```
 */
const problem: LoopPuzzleProblem = {
  board: parseLoopPuzzleBoard(["3.", ".1"]),
};
const empty = createEmptyLoopPuzzleEdgeStates(problem.board);
const loopDots = [0, 1, 2, 5, 4, 3, 0] as const;
const startedAt = 1_000;
const operatedAt = 9_000;
const initial = createLoopPuzzleSession(problem, startedAt);

function trace(
  session: LoopPuzzleSession,
  dots: readonly number[],
): LoopPuzzleSession {
  const [start = 0, ...rest] = dots;
  return rest.reduce(
    (current, dot) => moveLoopPuzzleSessionStroke(current, dot, operatedAt),
    beginLoopPuzzleSessionStroke(session, start),
  );
}

function tap(session: LoopPuzzleSession, edge: number): LoopPuzzleSession {
  return cycleLoopPuzzleSessionEdge(session, edge, "forward", operatedAt);
}

describe("cycleLoopPuzzleSessionEdge", () => {
  test("辺を1つ進め、1回の操作として数えること", () => {
    const session = tap(initial, 1);

    expect(session.puzzleState).toEqual(empty.with(1, "line"));
    expect(session.inputCount).toBe(1);
    expect(session.status).toBe("playing");
  });

  test("backward で空白から×にすること", () => {
    const session = cycleLoopPuzzleSessionEdge(
      initial,
      1,
      "backward",
      operatedAt,
    );

    expect(session.puzzleState).toEqual(empty.with(1, "cross"));
  });

  test("盤に無い辺では session をそのまま返すこと", () => {
    const session = tap(initial, 12);

    expect(session).toBe(initial);
  });

  describe("最後の1本を引く場合", () => {
    const lastLineLeft = endLoopPuzzleSessionStroke(
      trace(initial, loopDots.slice(0, -1)),
    );

    test("操作した時刻でクリアにすること", () => {
      const session = tap(lastLineLeft, 6);

      expect(session.status).toBe("cleared");
      expect(session.clearedAt).toBe(operatedAt);
    });
  });
});

describe("moveLoopPuzzleSessionStroke", () => {
  test("なぞった線を盤面に引くこと", () => {
    const session = trace(initial, [0, 1, 2]);

    expect(session.puzzleState).toEqual(empty.with(0, "line").with(1, "line"));
  });

  test("なぞりを始めていないときは session をそのまま返すこと", () => {
    const session = moveLoopPuzzleSessionStroke(initial, 1, operatedAt);

    expect(session).toBe(initial);
  });

  test("指を離す前でも、輪が閉じて数字が合ったらクリアにし、なぞりを1回の操作として数えること", () => {
    const session = trace(initial, loopDots);

    expect(session.status).toBe("cleared");
    expect(session.activeStroke).toBeNull();
    expect(getLoopPuzzleSessionResult(session)).toEqual({
      elapsedMs: operatedAt - startedAt,
      restartCount: 0,
      undoCount: 0,
      inputCount: 1,
    });
  });
});

describe("endLoopPuzzleSessionStroke", () => {
  test("盤面を変えずに終わったなぞりは、操作に数えず待ったでも戻さないこと", () => {
    const session = endLoopPuzzleSessionStroke(trace(initial, [0, 1, 0]));

    expect(session.inputCount).toBe(0);
    expect(canUndoLoopPuzzleSession(session)).toBe(false);
  });
});

describe("undoLoopPuzzleSession", () => {
  const tapped = tap(initial, 10);
  const traced = endLoopPuzzleSessionStroke(trace(tapped, [0, 1, 2, 5]));

  test("1回のなぞりを1回で戻すこと", () => {
    const session = undoLoopPuzzleSession(traced);

    expect(session.puzzleState).toEqual(tapped.puzzleState);
    expect(session.undoCount).toBe(1);
  });

  test("指を離す前のなぞりも、なぞる前の盤面へ戻すこと", () => {
    const session = undoLoopPuzzleSession(trace(tapped, [0, 1, 2]));

    expect(session.puzzleState).toEqual(tapped.puzzleState);
    expect(session.activeStroke).toBeNull();
  });

  test("戻す操作が無いときは session をそのまま返すこと", () => {
    const session = undoLoopPuzzleSession(initial);

    expect(session).toBe(initial);
  });
});

describe("restartLoopPuzzleSession", () => {
  const played = undoLoopPuzzleSession(tap(tap(initial, 1), 2));

  test("何も引いていない盤面へ戻し、時間と計数を引き継ぐこと", () => {
    const session = restartLoopPuzzleSession(played);

    expect(session).toMatchObject({
      puzzleState: empty,
      startedAt,
      inputCount: 2,
      undoCount: 1,
      restartCount: 1,
    });
    expect(canUndoLoopPuzzleSession(session)).toBe(false);
  });

  test("何も引いていない盤面では何もせず、回数も数えないこと", () => {
    const session = restartLoopPuzzleSession(initial);

    expect(session).toBe(initial);
    expect(canRestartLoopPuzzleSession(initial)).toBe(false);
  });
});

describe("クリアした後の場合", () => {
  const cleared = trace(initial, loopDots);

  test.each([
    ["辺を押す", (session: LoopPuzzleSession) => tap(session, 3)],
    [
      "なぞり始める",
      (session: LoopPuzzleSession) => beginLoopPuzzleSessionStroke(session, 0),
    ],
    ["待った", undoLoopPuzzleSession],
    ["盤面を戻す", restartLoopPuzzleSession],
  ])("%s操作を受け付けないこと", (_, operate) => {
    const session = operate(cleared);

    expect(session).toBe(cleared);
  });
});

describe("getLoopPuzzleSessionResult", () => {
  test("クリアするまでは null を返すこと", () => {
    const result = getLoopPuzzleSessionResult(initial);

    expect(result).toBeNull();
  });
});
