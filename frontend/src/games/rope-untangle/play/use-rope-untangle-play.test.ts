import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import { savePlayState } from "@/games/play-state-persistence";
import {
  _private,
  useRopeUntanglePlay,
} from "@/games/rope-untangle/play/use-rope-untangle-play";
import type { RopeUntanglePooledProblem } from "@/games/rope-untangle/problem/problem-pool";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import {
  createRopeUntangleSession,
  moveRopeUntangleSessionEnd,
  undoRopeUntangleSession,
} from "@/games/rope-untangle/session/session";

const { createPlayState } = _private;

// 下から 0-4・2-6。2-6 の端を 2 から 5 へ動かすとほどける。6 は留めてある。
const { board, ropes } = parseRopeUntangleArrangement("8:04-26:6");
const pooledProblem: RopeUntanglePooledProblem = {
  problem: { board, initialRopes: ropes },
  identity: {
    generatorVersion: "1",
    seed: "8:04-26:6",
    conditions: { holeCount: 8, ropeCount: 2, pinnedEndCount: 1 },
  },
  workload: {
    minimumMoveCount: 1,
    lookaheadMoveCount: 1,
    setAsideMoveCount: 0,
  },
};
const problemId = createProblemId(pooledProblem.identity);
const initialSession = createRopeUntangleSession(pooledProblem.problem, 1_000);
const movedSession = moveRopeUntangleSessionEnd(initialSession, 2, 1, 2_000);

type PlayState = ReturnType<typeof createPlayState>;

const initialPlay = createPlayState(pooledProblem, 1_000);

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useRopeUntanglePlay", () => {
  type HookResult = { current: ReturnType<typeof useRopeUntanglePlay> };

  function renderRestoredPlay(state: Partial<PlayState>): HookResult {
    savePlayState("rope-untangle", problemId, {
      ...initialPlay,
      ...state,
    } satisfies PlayState);
    return renderHook(() => useRopeUntanglePlay("1", pooledProblem, problemId))
      .result;
  }

  let result: HookResult;

  describe("1手を取り消し、もう1手動かして端を選んだまま離れた場合", () => {
    const leftSession = moveRopeUntangleSessionEnd(
      undoRopeUntangleSession(movedSession),
      2,
      3,
      4_000,
    );

    beforeEach(() => {
      result = renderRestoredPlay({
        session: leftSession,
        selectedHole: 3,
        notice: {
          type: "blocked",
          id: 0,
          hole: 6,
          block: { reason: "pinned" },
        },
      });
    });

    test("取り消した手も入った手数と、待ったの履歴と、選んでいた端を引き継ぐこと", () => {
      const { ropes: shownRopes, moveCount, selectedHole } = result.current;
      const { session, canUndo } = result.current;

      expect(shownRopes).toEqual(leftSession.puzzleState);
      expect(moveCount).toBe(2);
      expect(session.undoCount).toBe(1);
      expect(canUndo).toBe(true);
      expect(selectedHole).toBe(3);
    });

    test("同じ端をもう一度押すと、離れる前とは別の知らせにすること", () => {
      act(() => result.current.pressHole(6));
      const { notice } = result.current;

      expect(notice).toMatchObject({ hole: 6 });
      expect(notice?.id).not.toBe(0);
    });

    test("選びを外すと、盤と手数は変えないこと", () => {
      act(() => result.current.releaseSelection());
      const { ropes: shownRopes, moveCount, selectedHole } = result.current;

      expect(shownRopes).toEqual(leftSession.puzzleState);
      expect(moveCount).toBe(2);
      expect(selectedHole).toBeNull();
    });

    test("待ったで、離れる前の手を取り消し、選びを外すこと", () => {
      act(() => result.current.undo());
      const { ropes: shownRopes, moveCount, selectedHole } = result.current;

      expect(shownRopes).toEqual(ropes);
      expect(moveCount).toBe(2);
      expect(selectedHole).toBeNull();
    });
  });

  describe("始めたばかりの盤の場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({});
    });

    test("動かせない端を続けて押すと、押すたびに別の知らせにすること", () => {
      act(() => result.current.pressHole(6));
      const first = result.current.notice;
      act(() => result.current.pressHole(6));
      const second = result.current.notice;

      expect(first).toMatchObject({ hole: 6 });
      expect(second?.id).not.toBe(first?.id);
    });

    test("最後の重なりをほどくと、完成演出へ進み、最短手数と比べた結果を作ること", () => {
      act(() => result.current.dropEnd(2, 5));
      const { progress, result: playResult } = result.current;

      expect(progress).toBe("clearing");
      expect(playResult).toMatchObject({
        moveCount: 1,
        workload: pooledProblem.workload,
        moveDelta: 0,
      });
    });
  });

  describe("1手動かした盤の場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({ session: movedSession });
    });

    test("盤面を戻すと、始めの盤に戻し、手数は残すこと", () => {
      act(() => result.current.restart());
      const { ropes: shownRopes, moveCount, canRestart } = result.current;

      expect(shownRopes).toEqual(ropes);
      expect(moveCount).toBe(1);
      expect(canRestart).toBe(false);
    });

    test("リセットすると、手数を0にして始め直すこと", () => {
      act(() => result.current.replay());
      const { ropes: shownRopes, moveCount, canUndo } = result.current;

      expect(shownRopes).toEqual(ropes);
      expect(moveCount).toBe(0);
      expect(canUndo).toBe(false);
    });
  });
});
