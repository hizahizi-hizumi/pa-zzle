import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import {
  _private,
  type MatchstickOperation,
  useMatchstickPlay,
} from "@/games/matchstick/play/use-matchstick-play";
import {
  type MatchstickPooledProblem,
  toMatchstickPooledProblem,
} from "@/games/matchstick/problem/problem-pool";
import {
  type MatchstickPlace,
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import {
  createMatchstickSession,
  type MatchstickSession,
  moveMatchstickInSession,
} from "@/games/matchstick/session/session";
import { savePlayState } from "@/games/play-state-persistence";

const pooledProblem: MatchstickPooledProblem = toMatchstickPooledProblem([
  "7+1=2",
  "7-1=6",
  4,
  9,
]);
const problemId = createProblemId(pooledProblem.identity);
const plusVertical: MatchstickPlace = {
  cellIndex: 1,
  slot: matchstickOperatorSlots.indexOf("vertical"),
};
const twoUpperLeft: MatchstickPlace = {
  cellIndex: 4,
  slot: matchstickDigitSlots.indexOf("upper-left"),
};
const twoUpperRight: MatchstickPlace = {
  cellIndex: 4,
  slot: matchstickDigitSlots.indexOf("upper-right"),
};
const twoLowerRight: MatchstickPlace = {
  cellIndex: 4,
  slot: matchstickDigitSlots.indexOf("lower-right"),
};

const initialSession = createMatchstickSession(pooledProblem.problem, 1_000);
const halfMovedSession = moveMatchstickInSession(
  initialSession,
  plusVertical,
  twoUpperLeft,
  2_000,
);
const clearedSession = moveMatchstickInSession(
  halfMovedSession,
  twoUpperRight,
  twoLowerRight,
  3_000,
);

const { createPlayState } = _private;
type PlayState = ReturnType<typeof createPlayState>;
type HookResult = { current: ReturnType<typeof useMatchstickPlay> };

function renderRestoredPlay(
  session: MatchstickSession,
  change: Partial<Pick<PlayState, "liftedStick" | "operation">> = {},
): HookResult {
  savePlayState("matchstick", problemId, {
    ...createPlayState(pooledProblem, session.startedAt),
    session,
    ...change,
  } satisfies PlayState);
  return renderHook(() => useMatchstickPlay("2", pooledProblem, problemId))
    .result;
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useMatchstickPlay", () => {
  describe("始めたばかりの盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useMatchstickPlay("2", pooledProblem, problemId),
      ));
    });

    test("始めの式を渡し、棒を持たず、盤面を戻せないこと", () => {
      const { board, liftedStick, canRestart } = result.current;

      expect(board).toEqual(pooledProblem.problem.startBoard);
      expect(liftedStick).toBeNull();
      expect(canRestart).toBe(false);
    });

    test("棒を持つと、盤面を変えずに、持った棒を知らせること", () => {
      act(() => result.current.liftStick(plusVertical));
      const { board, liftedStick, operation } = result.current;

      expect(liftedStick).toEqual(plusVertical);
      expect(board).toEqual(pooledProblem.problem.startBoard);
      expect(operation).toBeNull();
    });

    test("1つの動きの中で棒を持って置くと、盤面を変え、動かした棒を知らせること", () => {
      act(() => {
        result.current.liftStick(plusVertical);
        result.current.moveStick(plusVertical, twoUpperLeft);
      });
      const { board, liftedStick, operation, canRestart } = result.current;

      expect(board).toEqual(halfMovedSession.puzzleState);
      expect(liftedStick).toBeNull();
      expect(operation).toMatchObject({
        stick: plusVertical,
        destination: twoUpperLeft,
      });
      expect(canRestart).toBe(true);
    });
  });

  describe("棒を持っているときに開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initialSession, {
        liftedStick: plusVertical,
      });
    });

    test("棒を持ったままにすること", () => {
      const { liftedStick } = result.current;

      expect(liftedStick).toEqual(plusVertical);
    });

    test("棒を放すと、盤面を変えずに、持っていない状態に戻すこと", () => {
      act(() => result.current.releaseStick());
      const { board, liftedStick } = result.current;

      expect(liftedStick).toBeNull();
      expect(board).toEqual(initialSession.puzzleState);
    });
  });

  describe("1本動かした盤面の場合", () => {
    const lastOperation: MatchstickOperation = {
      id: 0,
      stick: plusVertical,
      destination: twoUpperLeft,
    };
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(halfMovedSession, {
        liftedStick: twoUpperRight,
        operation: lastOperation,
      });
    });

    test("開き直して最初の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
      act(() => result.current.moveStick(twoUpperLeft, twoLowerRight));
      const { operation } = result.current;

      expect(operation?.stick).toEqual(twoUpperLeft);
      expect(operation?.id).not.toBe(lastOperation.id);
    });

    test("盤面を戻すと、始めの式に戻し、持っている棒と操作の知らせを消すこと", () => {
      act(() => result.current.restart());
      const { board, liftedStick, operation } = result.current;

      expect(board).toEqual(pooledProblem.problem.startBoard);
      expect(liftedStick).toBeNull();
      expect(operation).toBeNull();
    });

    test("正しい式にすると、完成演出へ進み、問題の量で結果を作ること", () => {
      act(() => result.current.moveStick(twoUpperRight, twoLowerRight));
      const { status, progress, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult).toMatchObject({
        missedPlacementCount: 0,
        workload: {
          moveLimit: 2,
          calculationCount: 4,
          unfilteredCalculationCount: 9,
        },
      });
    });
  });

  describe("決められた本数を動かし終えた盤面の場合", () => {
    const usedUpSession = moveMatchstickInSession(
      halfMovedSession,
      twoUpperRight,
      { cellIndex: 0, slot: matchstickDigitSlots.indexOf("lower-left") },
      3_000,
    );
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(usedUpSession);
    });

    const retryCases = [
      ["盤面を戻して", "restart", 1],
      ["リセットして", "replay", 0],
    ] as const;

    test.each(retryCases)(
      "開き直した後に%s直すと、結果の外した回数が合うこと",
      (_, retry, expected) => {
        act(() => result.current[retry]());
        act(() => result.current.moveStick(plusVertical, twoUpperLeft));
        act(() => result.current.moveStick(twoUpperRight, twoLowerRight));
        const { result: playResult } = result.current;

        expect(playResult?.missedPlacementCount).toBe(expected);
      },
    );

    test("まだ動かしていない棒を持とうとすると、持たずに、押すたびに別の番号でその棒を知らせること", () => {
      const stillStick = {
        cellIndex: 0,
        slot: matchstickDigitSlots.indexOf("top"),
      };
      act(() => result.current.liftStick(stillStick));
      const first = result.current;
      act(() => result.current.liftStick(stillStick));
      const second = result.current;

      expect(first.liftedStick).toBeNull();
      expect(first.refusal?.stick).toEqual(stillStick);
      expect(second.refusal?.stick).toEqual(stillStick);
      expect(second.refusal?.id).not.toBe(first.refusal?.id);
    });

    test("動かした棒は、持ち上がらなかった知らせを出さずに持てること", () => {
      act(() => result.current.liftStick(twoUpperLeft));
      const { liftedStick, refusal } = result.current;

      expect(liftedStick).toEqual(twoUpperLeft);
      expect(refusal).toBeNull();
    });
  });

  describe("クリアした盤面を読み戻した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(clearedSession);
    });

    test("棒を持てないこと", () => {
      act(() => result.current.liftStick(twoLowerRight));
      const { liftedStick } = result.current;

      expect(liftedStick).toBeNull();
    });

    test("同じ問題を新しいプレイとして始め直せること", () => {
      act(() => result.current.replay());
      const { board, progress } = result.current;

      expect(board).toEqual(pooledProblem.problem.startBoard);
      expect(progress).toBe("playing");
    });
  });
});
