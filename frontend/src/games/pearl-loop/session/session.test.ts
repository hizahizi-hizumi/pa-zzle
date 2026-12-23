import type { PearlLoopProblem } from "@/games/pearl-loop/problem/problem";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import { createEmptyPearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import {
  beginPearlLoopSessionStroke,
  cancelPearlLoopSessionStroke,
  canRestartPearlLoopSession,
  canUndoPearlLoopSession,
  createPearlLoopSession,
  cyclePearlLoopSessionEdge,
  endPearlLoopSessionStroke,
  getPearlLoopSessionResult,
  listPearlLoopErasingEdges,
  movePearlLoopSessionStroke,
  type PearlLoopSession,
  restartPearlLoopSession,
  tapPearlLoopSessionEdge,
  undoPearlLoopSession,
} from "@/games/pearl-loop/session/session";

/**
 * 答えは、外周をひと回りする輪。
 * ```text
 * 0 -0- 1 -1- 2
 * 6     7     8
 * 3 -2- 4 -3- 5
 * 9    10    11
 * 6 -4- 7 -5- 8
 * ```
 */
const problem: PearlLoopProblem = {
  board: parsePearlLoopBoard(["B..", "..W", "..."]),
};
const empty = createEmptyPearlLoopEdgeStates(problem.board);
const loopCells = [0, 1, 2, 5, 8, 7, 6, 3, 0] as const;
const lastEdge = 6;
const startedAt = 1_000;
const operatedAt = 9_000;
const initial = createPearlLoopSession(problem, startedAt);

function trace(
  session: PearlLoopSession,
  cells: readonly number[],
): PearlLoopSession {
  const [start = 0, ...rest] = cells;
  return rest.reduce(
    (current, cell) => movePearlLoopSessionStroke(current, cell, operatedAt),
    beginPearlLoopSessionStroke(session, start),
  );
}

function tap(session: PearlLoopSession, edge: number): PearlLoopSession {
  return tapPearlLoopSessionEdge(session, edge, operatedAt);
}

describe("tapPearlLoopSessionEdge", () => {
  test("空白の境目に×を付け、待ったで戻せるようにすること", () => {
    const session = tap(initial, 1);
    const canUndo = canUndoPearlLoopSession(session);

    expect(session.puzzleState).toEqual(empty.with(1, "cross"));
    expect(canUndo).toBe(true);
  });

  test("盤に無い境目では session をそのまま返すこと", () => {
    const session = tap(initial, 12);

    expect(session).toBe(initial);
  });

  describe("答えの輪に、余った糸が1本ある場合", () => {
    const drawn = {
      ...initial,
      puzzleState: parsePearlLoopThreads(["┌─┐", "│╶┤", "└─┘"]),
    };

    test("余った糸を押して消すと、操作した時刻でクリアにすること", () => {
      const session = tap(drawn, 3);

      expect(session.status).toBe("cleared");
      expect(session.clearedAt).toBe(operatedAt);
    });
  });
});

describe("cyclePearlLoopSessionEdge", () => {
  test("空白の境目に糸を引くこと", () => {
    const session = cyclePearlLoopSessionEdge(initial, 1, operatedAt);

    expect(session.puzzleState).toEqual(empty.with(1, "thread"));
  });

  describe("答えの輪が残り1本の場合", () => {
    const lastThreadLeft = endPearlLoopSessionStroke(
      trace(initial, loopCells.slice(0, -1)),
    );

    test("最後の1本を引くとクリアにすること", () => {
      const session = cyclePearlLoopSessionEdge(
        lastThreadLeft,
        lastEdge,
        operatedAt,
      );

      expect(session.status).toBe("cleared");
    });
  });
});

describe("movePearlLoopSessionStroke", () => {
  test("指を離す前から、なぞった糸を盤面に出すこと", () => {
    const session = trace(initial, [0, 1, 2]);

    expect(session.puzzleState).toEqual(
      empty.with(0, "thread").with(1, "thread"),
    );
  });

  test("引いた糸の上から新しい所へ出ると、消しかけた糸を戻して続きを引くこと", () => {
    const drawn = endPearlLoopSessionStroke(trace(initial, [0, 1, 2]));

    const states = [
      trace(drawn, [1, 2]).puzzleState,
      trace(drawn, [1, 2, 5]).puzzleState,
    ];

    expect(states).toEqual([
      empty.with(0, "thread"),
      empty.with(0, "thread").with(1, "thread").with(8, "thread"),
    ]);
  });

  test("行き過ぎて新しい所へ出ても、1マス戻れば、また消すなぞりになること", () => {
    const drawn = endPearlLoopSessionStroke(trace(initial, [0, 1, 2]));

    const states = [
      trace(drawn, [0, 1, 2, 5]).puzzleState,
      trace(drawn, [0, 1, 2, 5, 2]).puzzleState,
    ];

    expect(states).toEqual([
      empty.with(0, "thread").with(1, "thread").with(8, "thread"),
      empty,
    ]);
  });

  test("消すなぞりの間だけ、消している糸を求めること", () => {
    const drawn = endPearlLoopSessionStroke(trace(initial, [0, 1, 2]));

    const erasingEdges = [
      trace(drawn, [0, 1]),
      trace(drawn, [0, 1, 2, 5]),
      endPearlLoopSessionStroke(trace(drawn, [0, 1])),
    ].map(listPearlLoopErasingEdges);

    expect(erasingEdges).toEqual([[0], [], []]);
  });

  test("なぞりを始めていないときは session をそのまま返すこと", () => {
    const session = movePearlLoopSessionStroke(initial, 1, operatedAt);

    expect(session).toBe(initial);
  });

  test("隣でないマスでは session をそのまま返すこと", () => {
    const begun = beginPearlLoopSessionStroke(initial, 0);

    const session = movePearlLoopSessionStroke(begun, 8, operatedAt);

    expect(session).toBe(begun);
  });

  test("指を離す前でも、輪が仕上がったらクリアにすること", () => {
    const session = trace(initial, loopCells);
    const result = getPearlLoopSessionResult(session);

    expect(session.status).toBe("cleared");
    expect(session.activeStroke).toBeNull();
    expect(result).toEqual({
      elapsedMs: operatedAt - startedAt,
      restartCount: 0,
      undoCount: 0,
    });
  });
});

describe("endPearlLoopSessionStroke", () => {
  test("盤面を変えずに終わったなぞりを、待ったの対象にしないこと", () => {
    const session = endPearlLoopSessionStroke(trace(initial, [0, 1, 0]));
    const canUndo = canUndoPearlLoopSession(session);

    expect(canUndo).toBe(false);
  });
});

describe("cancelPearlLoopSessionStroke", () => {
  const tapped = tap(initial, 10);

  test("なぞる前の盤面へ戻し、待ったの対象にしないこと", () => {
    const session = cancelPearlLoopSessionStroke(trace(tapped, [0, 1, 2]));

    expect(session).toEqual(tapped);
  });

  test("なぞっていないときは session をそのまま返すこと", () => {
    const session = cancelPearlLoopSessionStroke(tapped);

    expect(session).toBe(tapped);
  });
});

describe("undoPearlLoopSession", () => {
  const tapped = tap(initial, 10);
  const traced = endPearlLoopSessionStroke(trace(tapped, [0, 1, 2, 5]));

  test("1回のなぞりを1回で戻すこと", () => {
    const session = undoPearlLoopSession(traced);

    expect(session.puzzleState).toEqual(tapped.puzzleState);
    expect(session.undoCount).toBe(1);
  });

  test("指を離す前のなぞりも、なぞる前の盤面へ戻すこと", () => {
    const session = undoPearlLoopSession(trace(tapped, [0, 1, 2]));

    expect(session.puzzleState).toEqual(tapped.puzzleState);
    expect(session.activeStroke).toBeNull();
  });

  test("戻す操作が無いときは session をそのまま返すこと", () => {
    const session = undoPearlLoopSession(initial);

    expect(session).toBe(initial);
  });
});

describe("restartPearlLoopSession", () => {
  const played = undoPearlLoopSession(tap(tap(initial, 1), 2));

  test("何も引いていない盤面へ戻し、時間と計数を引き継ぐこと", () => {
    const session = restartPearlLoopSession(played);
    const canUndo = canUndoPearlLoopSession(session);

    expect(session).toMatchObject({
      puzzleState: empty,
      startedAt,
      undoCount: 1,
      restartCount: 1,
    });
    expect(canUndo).toBe(false);
  });

  test("何も引いていない盤面では何もせず、回数も数えないこと", () => {
    const session = restartPearlLoopSession(initial);
    const canRestart = canRestartPearlLoopSession(initial);

    expect(session).toBe(initial);
    expect(canRestart).toBe(false);
  });
});

describe("クリアした後の場合", () => {
  const cleared = trace(initial, loopCells);

  test.each([
    ["境目を押す", (session: PearlLoopSession) => tap(session, 3)],
    [
      "なぞり始める",
      (session: PearlLoopSession) => beginPearlLoopSessionStroke(session, 0),
    ],
    [
      "なぞり続ける",
      (session: PearlLoopSession) =>
        movePearlLoopSessionStroke(session, 1, operatedAt),
    ],
    ["なぞりを打ち切る", cancelPearlLoopSessionStroke],
    ["待った", undoPearlLoopSession],
    ["盤面を戻す", restartPearlLoopSession],
  ])("%s操作を受け付けないこと", (_, operate) => {
    const session = operate(cleared);

    expect(session).toBe(cleared);
  });
});

describe("getPearlLoopSessionResult", () => {
  test("クリアするまでは null を返すこと", () => {
    const result = getPearlLoopSessionResult(initial);

    expect(result).toBeNull();
  });
});
