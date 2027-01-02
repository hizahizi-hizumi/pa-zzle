import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import { savePlayState } from "@/games/play-state-persistence";
import {
  _private,
  useTangramPlay,
} from "@/games/tangram/play/use-tangram-play";
import type { TangramPooledProblem } from "@/games/tangram/problem/problem-pool";
import { toTangramPooledProblem } from "@/games/tangram/problem/problem-pool";
import {
  liftPiece,
  solvedBoards,
} from "@/games/tangram/puzzle/board.test-support";
import {
  createTangramSession,
  type TangramSession,
} from "@/games/tangram/session/session";

const { createPlayState } = _private;

const difficulty = "4";
const pooled: TangramPooledProblem = toTangramPooledProblem([
  "0,0 4,0 4,4 0,4",
  "0 6 3 2f 0 4 1",
  12,
]);
const problemId = createProblemId(pooled.identity);
const { solution } = solvedBoards.square;
const [largeIndex, parallelogramIndex] = [0, 3] as const;
const largeCenter = { x: 2, y: 10 / 3 };
/** 大きい三角形のもう1枚が置いてある所の真ん中。 */
const occupiedCenter = { x: 2 / 3, y: 2 };
const started = createTangramSession(pooled.problem, 1_000);
const lastPieceSession: TangramSession = {
  ...started,
  puzzleState: liftPiece(solution, largeIndex),
};

type HookResult = { current: ReturnType<typeof useTangramPlay> };

function renderRestoredPlay(session: TangramSession): HookResult {
  savePlayState("tangram", problemId, {
    ...createPlayState(pooled, session.startedAt),
    session,
  });
  return renderHook(() => useTangramPlay(difficulty, pooled, problemId)).result;
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useTangramPlay", () => {
  describe("問題を渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useTangramPlay(difficulty, pooled, problemId),
      ));
    });

    test("渡した問題を、全部のピースが始めの向きで手元にある状態で始めること", () => {
      const { progress, session, canRestart } = result.current;

      expect(progress).toBe("playing");
      expect(session.puzzleState).toEqual(started.puzzleState);
      expect(canRestart).toBe(false);
    });

    test("手元のピースを押すと回り、盤面を戻せるようになること", () => {
      act(() => result.current.tapPiece(largeIndex));
      const { session, canRestart } = result.current;

      expect(session.puzzleState[largeIndex]?.turn).toBe(1);
      expect(canRestart).toBe(true);
    });

    test("平行四辺形を裏返し、裏返したことを知らせること", () => {
      act(() => result.current.flipPiece(parallelogramIndex));
      const { session, operation } = result.current;

      expect(session.puzzleState[parallelogramIndex]?.flipped).toBe(false);
      expect(operation).toMatchObject({ type: "flipped" });
    });
  });

  describe("操作の知らせの場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useTangramPlay(difficulty, pooled, problemId),
      ));
      act(() => result.current.tapPiece(largeIndex));
    });

    test("続けて同じ操作をしても、番号の違う知らせを出すこと", () => {
      const firstId = result.current.operation?.id;

      act(() => result.current.tapPiece(largeIndex));

      expect(result.current.operation).toMatchObject({
        type: "turned",
        pieceIndex: largeIndex,
      });
      expect(result.current.operation?.id).not.toBe(firstId);
    });

    test("盤面を戻すと、前の操作の知らせを消すこと", () => {
      act(() => result.current.restart());

      expect(result.current.operation).toBeNull();
    });
  });

  describe("最後の1枚を残した盤面を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastPieceSession);
    });

    test("最後のピースを入れると完成演出へ進み、遊んだ問題の作業の量で結果を作ること", () => {
      act(() => result.current.dropPiece(largeIndex, largeCenter));
      const { status, progress, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult?.workload).toEqual(pooled.workload);
    });

    test("置いてあるピースに重ねて離しても、盤面を変えずに知らせだけを出すこと", () => {
      const { session } = result.current;

      act(() => result.current.dropPiece(largeIndex, occupiedCenter));

      expect(result.current.session).toBe(session);
      expect(result.current.operation).toMatchObject({
        type: "rejected",
        obstacle: "piece",
      });
    });

    test("盤面を戻すと、時間を引き継いで始めの盤面にすること", () => {
      act(() => result.current.restart());
      const { session, startedAt } = result.current;

      expect(session.puzzleState).toEqual(started.puzzleState);
      expect(startedAt).toBe(1_000);
    });
  });

  describe("完成演出の間の盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastPieceSession);
      act(() => result.current.dropPiece(largeIndex, largeCenter));
    });

    test("完成演出を終えると結果へ進むこと", () => {
      act(() => result.current.completeClearAnimation());
      const { progress } = result.current;

      expect(progress).toBe("result");
    });

    test("リセットで、同じ問題を新しいプレイとして始めること", () => {
      act(() => result.current.replay());
      const { progress, problemIdentity, session, startedAt } = result.current;

      expect(progress).toBe("playing");
      expect(problemIdentity).toEqual(pooled.identity);
      expect(session.puzzleState).toEqual(started.puzzleState);
      expect(startedAt).toBeGreaterThan(1_000);
    });
  });
});
