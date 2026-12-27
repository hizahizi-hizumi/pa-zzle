import { act, cleanup, renderHook } from "@testing-library/react";

import {
  _private,
  usePearlLoopPlay,
} from "@/games/pearl-loop/play/use-pearl-loop-play";
import type { PearlLoopPooledProblem } from "@/games/pearl-loop/problem/problem-pool";
import { selectPearlLoopProblemForDifficulty } from "@/games/pearl-loop/problem-selection";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import { calculatePearlLoopSpeedScoreRule } from "@/games/pearl-loop/score";
import {
  beginPearlLoopSessionStroke,
  createPearlLoopSession,
  cyclePearlLoopSessionEdge,
  endPearlLoopSessionStroke,
  movePearlLoopSessionStroke,
  type PearlLoopSession,
  undoPearlLoopSession,
} from "@/games/pearl-loop/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";

type HookResult = { current: ReturnType<typeof usePearlLoopPlay> };

const { createPlayState } = _private;

const difficulty = "1";
const startedAt = 1_000;

/** 外周をひと回りする輪が答えの盤面。横の辺は 0〜5、縦の辺は 6〜11。 */
const pooled: PearlLoopPooledProblem = {
  ...selectPearlLoopProblemForDifficulty(difficulty, "use-pearl-loop-play"),
  problem: { board: parsePearlLoopBoard(["B..", "..W", "..."]) },
  workload: {
    threadCount: 8,
    pearlCount: 2,
    roundCount: 3,
    stallCount: 0,
    lookaheadCount: 0,
  },
};
const lastEdge = 6;

const initialSession = createPearlLoopSession(pooled.problem, startedAt);
const crossedSession = cyclePearlLoopSessionEdge(
  initialSession,
  3,
  "backward",
  2_000,
);
const strokingSession = movePearlLoopSessionStroke(
  beginPearlLoopSessionStroke(crossedSession, 0),
  1,
  3_000,
);
const strokedSession = endPearlLoopSessionStroke(strokingSession);
const lastThreadSession: PearlLoopSession = {
  ...initialSession,
  puzzleState: parsePearlLoopThreads(["╶─┐", "╷・│", "└─┘"]),
};

function renderRestoredPlay(session: PearlLoopSession): HookResult {
  const problemId = createProblemId(pooled.identity);
  savePlayState("pearl-loop", problemId, {
    ...createPlayState(pooled, session.startedAt),
    session,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() =>
    usePearlLoopPlay(difficulty, pooled, undefined, problemId),
  ).result;
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("usePearlLoopPlay", () => {
  describe("難易度だけを渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => usePearlLoopPlay(difficulty)));
    });

    test("問題集の問題の、何も引いていない盤面でプレイを始めること", () => {
      const { edgeStates, progress, canUndo, canRestart } = result.current;

      expect(edgeStates.every((state) => state === null)).toBe(true);
      expect(progress).toBe("playing");
      expect(canUndo).toBe(false);
      expect(canRestart).toBe(false);
    });
  });

  describe("途中まで遊んだ盤面を開き直した場合", () => {
    test.each([
      ["×を付けた後", crossedSession],
      ["なぞって引いた後", strokedSession],
      ["なぞっている途中", strokingSession],
      ["待ったの後", undoPearlLoopSession(strokedSession)],
    ])("%s の盤面・待ったの履歴・回数・開始時刻を引き継ぐこと", (_, saved) => {
      const { session } = renderRestoredPlay(saved).current;

      expect(session).toEqual(saved);
    });
  });

  describe("待ったの履歴の1手分を読めない盤面を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      const unreadableEntry = {} as PearlLoopSession["puzzleState"];
      result = renderRestoredPlay({
        ...crossedSession,
        history: [unreadableEntry],
      });
    });

    test("保存した内容を使わず、何も引いていない盤面から始めること", () => {
      const { edgeStates, canUndo } = result.current;

      expect(edgeStates).toEqual(initialSession.puzzleState);
      expect(canUndo).toBe(false);
    });
  });

  describe("×を1つ付けた盤面を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(crossedSession);
    });

    test("同じ境目を押すと×を消すこと", () => {
      act(() => result.current.cycleEdge(3, "forward"));
      const { edgeStates } = result.current;

      expect(edgeStates[3]).toBeNull();
    });

    test("なぞって引いた糸を、待った1回分の操作にし、真珠の判定に映すこと", () => {
      act(() => {
        result.current.beginStroke(2);
        result.current.moveStroke(5);
        result.current.moveStroke(8);
        result.current.moveStroke(7);
        result.current.endStroke();
      });
      const { edgeStates, session, boardStatus } = result.current;

      expect([edgeStates[5], edgeStates[8], edgeStates[11]]).toEqual([
        "thread",
        "thread",
        "thread",
      ]);
      expect(session.history).toHaveLength(2);
      expect(boardStatus.pearlStates[5]).toBe("satisfied");
    });

    test("押して変えた盤面を、操作した結果とすること", () => {
      act(() => result.current.cycleEdge(1, "forward"));
      const { boardOrigin } = result.current;

      expect(boardOrigin).toBe("operated");
    });

    test.each([
      ["待った", (play) => play.undo()],
      ["盤面を戻す操作", (play) => play.restart()],
      ["リセット", (play) => play.replay()],
    ] satisfies [string, (play: HookResult["current"]) => void][])(
      "%s の後の盤面を、前の盤面に戻した結果とすること",
      (_, returnBoard) => {
        act(() => result.current.cycleEdge(1, "forward"));
        act(() => returnBoard(result.current));
        const { boardOrigin } = result.current;

        expect(boardOrigin).toBe("returned");
      },
    );

    test("待ったで×を消し、使った回数を数えること", () => {
      act(() => result.current.undo());
      const { edgeStates, session } = result.current;

      expect(edgeStates[3]).toBeNull();
      expect(session.undoCount).toBe(1);
    });

    test("盤面を戻すと何も引いていない盤面にすること", () => {
      act(() => result.current.restart());
      const { edgeStates, canRestart } = result.current;

      expect(edgeStates.every((state) => state === null)).toBe(true);
      expect(canRestart).toBe(false);
    });
  });

  describe("× を付ける切り替えをオンにした場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        cyclePearlLoopSessionEdge(initialSession, 0, "forward", 2_000),
      );
      act(() => result.current.toggleCrossInput());
    });

    test("空白の境目を押すと、×を付けること", () => {
      act(() => result.current.cycleEdge(1, "forward"));
      const { edgeStates } = result.current;

      expect(edgeStates[1]).toBe("cross");
    });

    test("糸をまたいでなぞると、空白だけに×を付け、待った1回で全部戻せるようにすること", () => {
      act(() => {
        result.current.beginStroke(0);
        result.current.moveStroke(1);
        result.current.moveStroke(2);
        result.current.moveStroke(5);
        result.current.endStroke();
      });
      const { edgeStates, session } = result.current;

      expect([edgeStates[0], edgeStates[1], edgeStates[8]]).toEqual([
        "thread",
        "cross",
        "cross",
      ]);
      expect(session.history).toHaveLength(2);
    });

    test("もう一度切り替えると、押した所に糸を引く動きへ戻すこと", () => {
      act(() => result.current.toggleCrossInput());
      act(() => result.current.cycleEdge(1, "forward"));
      const { inputMode, edgeStates } = result.current;

      expect(inputMode).toBe("thread");
      expect(edgeStates[1]).toBe("thread");
    });

    test("待ったではオンのままにすること", () => {
      act(() => result.current.undo());
      const { inputMode } = result.current;

      expect(inputMode).toBe("cross");
    });

    test.each(["restart", "replay", "startNewProblem"] as const)(
      "%s でオフに戻すこと",
      (operation) => {
        act(() => result.current[operation]());
        const { inputMode } = result.current;

        expect(inputMode).toBe("thread");
      },
    );

    test("開き直しても、オンのまま続けること", () => {
      const { result: reopened } = renderHook(() =>
        usePearlLoopPlay(
          difficulty,
          pooled,
          undefined,
          createProblemId(pooled.identity),
        ),
      );
      const { inputMode } = reopened.current;

      expect(inputMode).toBe("cross");
    });
  });

  describe("なぞりの途中で × を付ける切り替えを押した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        movePearlLoopSessionStroke(
          beginPearlLoopSessionStroke(initialSession, 0),
          1,
          2_000,
        ),
      );
    });

    test("なぞりをそこまでで1回の操作にし、続く指の動きで盤面を変えないこと", () => {
      act(() => {
        result.current.toggleCrossInput();
        result.current.moveStroke(2);
      });
      const { edgeStates, session } = result.current;

      expect([edgeStates[0], edgeStates[1]]).toEqual(["thread", null]);
      expect(session.history).toHaveLength(1);
    });
  });

  describe("× を付ける切り替えを持たない保存を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      const problemId = createProblemId(pooled.identity);
      const { inputMode: _inputMode, ...saved } = createPlayState(
        pooled,
        startedAt,
      );
      savePlayState("pearl-loop", problemId, {
        ...saved,
        session: lastThreadSession,
      });
      ({ result } = renderHook(() =>
        usePearlLoopPlay(difficulty, pooled, undefined, problemId),
      ));
    });

    test("盤面を捨てずに、オフから続けること", () => {
      const { edgeStates, inputMode } = result.current;

      expect(edgeStates).toEqual(lastThreadSession.puzzleState);
      expect(inputMode).toBe("thread");
    });
  });

  describe("答えの糸が残り1本の盤面を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastThreadSession);
    });

    test("最後の糸を引くと完成演出へ進み、遊んだ問題の作業の量で結果を作ること", () => {
      act(() => result.current.cycleEdge(lastEdge, "forward"));
      const { progress, status, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult?.workload).toEqual(pooled.workload);
      expect(playResult?.speedRule).toEqual(
        calculatePearlLoopSpeedScoreRule(pooled.workload),
      );
    });
  });

  describe("完成演出の間の盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastThreadSession);
      act(() => result.current.cycleEdge(lastEdge, "forward"));
    });

    test("盤面の操作を受け付けないこと", () => {
      act(() => result.current.cycleEdge(3, "forward"));
      const { edgeStates } = result.current;

      expect(edgeStates[3]).toBeNull();
    });

    test("× を付ける切り替えを受け付けないこと", () => {
      act(() => result.current.toggleCrossInput());
      const { inputMode } = result.current;

      expect(inputMode).toBe("thread");
    });

    test("完成演出を終えると結果へ進むこと", () => {
      act(() => result.current.completeClearAnimation());
      const { progress } = result.current;

      expect(progress).toBe("result");
    });

    test("リセットで同じ問題を何も引いていない盤面から始めること", () => {
      act(() => result.current.replay());
      const { progress, problemIdentity, edgeStates } = result.current;

      expect(progress).toBe("playing");
      expect(problemIdentity).toEqual(pooled.identity);
      expect(edgeStates.every((state) => state === null)).toBe(true);
    });
  });
});
