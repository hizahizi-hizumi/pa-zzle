import type { LoopPuzzleProblem } from "@/games/loop-puzzle/problem/problem";
import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import { createEmptyLoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  beginLoopPuzzleSessionStroke,
  canRestartLoopPuzzleSession,
  canUndoLoopPuzzleSession,
  createLoopPuzzleSession,
  createLoopPuzzleSessionFromEdgeStates,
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

  describe("なぞりを始めていない場合", () => {
    test("session をそのまま返すこと", () => {
      const session = moveLoopPuzzleSessionStroke(initial, 1, operatedAt);

      expect(session).toBe(initial);
    });
  });

  test("指を離す前でも、輪が閉じて数字が合ったらクリアにし、なぞりを1回の操作として数えること", () => {
    const session = trace(initial, loopDots);
    const result = getLoopPuzzleSessionResult(session);

    expect(session.status).toBe("cleared");
    expect(session.activeStroke).toBeNull();
    expect(result).toEqual({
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
    const canUndo = canUndoLoopPuzzleSession(session);

    expect(session.inputCount).toBe(0);
    expect(canUndo).toBe(false);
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

  test.each([
    ["線から×に", "forward"],
    ["×から線に", "backward"],
  ] as const)(
    "同じ辺を続けて押して%sした分を、1回で押し始める前に戻すこと",
    (_, direction) => {
      const pressed = [1, 1].reduce(
        (session, edge) =>
          cycleLoopPuzzleSessionEdge(session, edge, direction, operatedAt),
        tapped,
      );

      const session = undoLoopPuzzleSession(pressed);

      expect(session.puzzleState).toEqual(tapped.puzzleState);
      expect(session.undoCount).toBe(1);
      expect(session.inputCount).toBe(3);
    },
  );

  test("同じ辺を1周押して元の姿に戻ったら、その分を戻すものに残さないこと", () => {
    const circled = tap(tap(tap(tapped, 1), 1), 1);

    const session = undoLoopPuzzleSession(circled);

    expect(circled.puzzleState).toEqual(tapped.puzzleState);
    expect(session.puzzleState).toEqual(empty);
  });

  test("1周した後にもう一度押した分は、新しい操作として戻すこと", () => {
    const pressed = tap(tap(tap(tap(tapped, 1), 1), 1), 1);

    const session = undoLoopPuzzleSession(pressed);

    expect(session.puzzleState).toEqual(tapped.puzzleState);
  });

  test.each([
    [
      "ほかの辺を押した",
      (session: LoopPuzzleSession) => tap(session, 2),
      empty.with(1, "line").with(2, "line"),
    ],
    [
      "なぞった",
      (session: LoopPuzzleSession) =>
        endLoopPuzzleSessionStroke(trace(session, [3, 4])),
      empty.with(1, "line").with(2, "line"),
    ],
    [
      "待ったを押した",
      (session: LoopPuzzleSession) => undoLoopPuzzleSession(tap(session, 2)),
      empty.with(1, "line"),
    ],
    ["盤面を戻した", restartLoopPuzzleSession, empty],
  ])(
    "間に%s後に同じ辺を押した分は、別の操作として戻すこと",
    (_, operate, expected) => {
      const pressed = tap(operate(tap(initial, 1)), 1);

      const session = undoLoopPuzzleSession(pressed);

      expect(session.puzzleState).toEqual(expected);
    },
  );

  test("なぞりの後に、なぞって引いた辺を押した分は、なぞりとは別に戻すこと", () => {
    const pressed = tap(traced, 1);

    const session = undoLoopPuzzleSession(pressed);

    expect(session.puzzleState).toEqual(traced.puzzleState);
  });

  describe("戻す操作が無い場合", () => {
    test("session をそのまま返すこと", () => {
      const session = undoLoopPuzzleSession(initial);

      expect(session).toBe(initial);
    });
  });
});

describe("restartLoopPuzzleSession", () => {
  const played = undoLoopPuzzleSession(tap(tap(initial, 1), 2));

  test("何も引いていない盤面へ戻し、時間と計数を引き継ぐこと", () => {
    const session = restartLoopPuzzleSession(played);
    const canUndo = canUndoLoopPuzzleSession(session);

    expect(session).toMatchObject({
      puzzleState: empty,
      startedAt,
      inputCount: 2,
      undoCount: 1,
      restartCount: 1,
    });
    expect(canUndo).toBe(false);
  });

  describe("何も引いていない盤面の場合", () => {
    test("何もせず、回数も数えないこと", () => {
      const session = restartLoopPuzzleSession(initial);
      const canRestart = canRestartLoopPuzzleSession(initial);

      expect(session).toBe(initial);
      expect(canRestart).toBe(false);
    });
  });
});

describe("なぞりの途中の場合", () => {
  const tapped = tap(initial, 10);
  const tracing = trace(tapped, [0, 1, 2]);
  const tracedStates = tracing.puzzleState;

  test("盤面を戻すと、なぞった線も消し、続く指の動きで線を引かないこと", () => {
    const restarted = restartLoopPuzzleSession(tracing);
    const moved = moveLoopPuzzleSessionStroke(restarted, 5, operatedAt);

    expect(restarted.puzzleState).toEqual(empty);
    expect(moved).toBe(restarted);
  });

  test("待ったでなぞる前の盤面へ戻し、続く指の動きで線を引かないこと", () => {
    const undone = undoLoopPuzzleSession(tracing);
    const moved = moveLoopPuzzleSessionStroke(undone, 5, operatedAt);

    expect(undone.puzzleState).toEqual(tapped.puzzleState);
    expect(moved).toBe(undone);
  });

  test("辺を押すと、なぞりをそこまでで1回の操作にしてから、押した辺を進めること", () => {
    const session = tap(tracing, 5);

    expect(session.puzzleState).toEqual(tracedStates.with(5, "line"));
    expect(session.history).toEqual([empty, tapped.puzzleState, tracedStates]);
    expect(session.inputCount).toBe(3);
  });

  test("別の所からなぞり始めると、前のなぞりをそこまでで1回の操作にすること", () => {
    const session = trace(tracing, [6, 7]);

    expect(session.puzzleState).toEqual(tracedStates.with(4, "line"));
    expect(session.activeStroke?.edgeStatesBefore).toEqual(tracedStates);
    expect(session.history).toEqual([empty, tapped.puzzleState]);
    expect(session.inputCount).toBe(2);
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

describe("createLoopPuzzleSessionFromEdgeStates", () => {
  test("渡した盤面から始め、それより前へは戻せないこと", () => {
    const edgeStates = empty.with(1, "line").with(2, "cross");

    const session = createLoopPuzzleSessionFromEdgeStates(
      problem,
      edgeStates,
      startedAt,
    );
    const canUndo = canUndoLoopPuzzleSession(session);

    expect(session.puzzleState).toEqual(edgeStates);
    expect(session.status).toBe("playing");
    expect(canUndo).toBe(false);
  });
});

describe("解けてもクリアにしない操作の場合", () => {
  const [start, ...rest] = loopDots;
  const closed = rest.reduce(
    (session, dot) => moveLoopPuzzleSessionStroke(session, dot, null),
    beginLoopPuzzleSessionStroke(initial, start),
  );

  test("なぞって解けても、なぞりが続き、来た道を戻ると今引いた線が消えること", () => {
    const returned = moveLoopPuzzleSessionStroke(closed, 3, null);

    expect(closed.status).toBe("playing");
    expect(returned.puzzleState).toEqual(closed.puzzleState.with(6, null));
    expect(returned.activeStroke?.stroke.dots).toEqual(loopDots.slice(0, -1));
  });

  test("押して解けても、続けて押せること", () => {
    const pressed = cycleLoopPuzzleSessionEdge(closed, 6, "forward", null);
    const drawnAgain = cycleLoopPuzzleSessionEdge(pressed, 6, "backward", null);

    expect(pressed.puzzleState[6]).toBe("cross");
    expect(drawnAgain.puzzleState).toEqual(closed.puzzleState);
    expect(drawnAgain.status).toBe("playing");
  });
});

describe("getLoopPuzzleSessionResult", () => {
  test("クリアするまでは null を返すこと", () => {
    const result = getLoopPuzzleSessionResult(initial);

    expect(result).toBeNull();
  });
});
