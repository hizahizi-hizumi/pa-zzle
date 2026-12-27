import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import { savePlayState } from "@/games/play-state-persistence";
import {
  _private,
  useShikakuPlay,
} from "@/games/shikaku/play/use-shikaku-play";
import {
  listShikakuPoolProblemIds,
  toShikakuPooledProblem,
} from "@/games/shikaku/problem/problem-pool";
import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";
import {
  createShikakuSession,
  drawShikakuSessionRectangle,
  type ShikakuSession,
} from "@/games/shikaku/session/session";

type HookResult = { current: ReturnType<typeof useShikakuPlay> };

const { createPlayState } = _private;

const difficulty = "1";
const pooled = toShikakuPooledProblem([1000001, "m", "4.2/.../.3.", 0, 0, 0]);
const square: ShikakuRectangle = { top: 0, left: 0, height: 2, width: 2 };
const rightEdge: ShikakuRectangle = { top: 0, left: 2, height: 2, width: 1 };
const bottomRow: ShikakuRectangle = { top: 2, left: 0, height: 1, width: 3 };

const bottomTwoRows: ShikakuRectangle = {
  top: 1,
  left: 0,
  height: 2,
  width: 3,
};

const startedSession = createShikakuSession(pooled.problem, 1_000);
const almostSolvedSession = [square, rightEdge].reduce(
  (session, rectangle) =>
    drawShikakuSessionRectangle(session, rectangle, 2_000),
  startedSession,
);

function renderRestoredPlay(session: ShikakuSession): HookResult {
  const problemId = createProblemId(pooled.identity);
  savePlayState("shikaku", problemId, {
    ...createPlayState(pooled, session.startedAt),
    session,
  });
  return renderHook(() =>
    useShikakuPlay(difficulty, pooled, undefined, problemId),
  ).result;
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useShikakuPlay", () => {
  describe("難易度だけを渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => useShikakuPlay(difficulty)));
    });

    test("その難易度の問題集の、何も引いていない盤面でプレイを始めること", () => {
      const { rectangles, progress, problemIdentity } = result.current;

      expect(rectangles).toEqual([]);
      expect(progress).toBe("playing");
      expect(listShikakuPoolProblemIds(difficulty)).toContain(
        createProblemId(problemIdentity),
      );
    });
  });

  describe("四角を2つ引いた盤面を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(almostSolvedSession);
    });

    test("押したマスの四角を消すこと", () => {
      act(() => result.current.removeRectangle(0));
      const { rectangles, operation } = result.current;

      expect(rectangles).toMatchObject([rightEdge]);
      expect(operation).toMatchObject({ type: "removed", rectangle: square });
    });

    test("待ったで最後の1手を取り消すこと", () => {
      act(() => result.current.undo());
      const { rectangles, canUndo, operation } = result.current;

      expect(rectangles).toMatchObject([square]);
      expect(operation?.type).toBe("undone");
      expect(canUndo).toBe(true);
    });

    test("盤面を戻すと、四角を全部消すこと", () => {
      act(() => result.current.restart());
      const { rectangles, canRestart } = result.current;

      expect(rectangles).toEqual([]);
      expect(canRestart).toBe(false);
    });

    test("重ねて引くと、引いた四角を、前の操作と違う id で知らせること", () => {
      act(() => result.current.drawRectangle(bottomTwoRows));
      const first = result.current.operation;
      act(() => result.current.drawRectangle(bottomRow));
      const second = result.current.operation;

      expect(first).toMatchObject({
        type: "drawn",
        rectangle: { ...bottomTwoRows, isFitting: false },
      });
      expect(second?.id).not.toBe(first?.id);
    });

    test("四角の無いマスを押しても、知らせないこと", () => {
      act(() => result.current.removeRectangle(8));
      const { operation } = result.current;

      expect(operation).toBeNull();
    });

    test("最後の四角を引くと完成演出へ進み、遊んだ問題の作業の量で結果を作ること", () => {
      act(() => result.current.drawRectangle(bottomRow));
      const { progress, status, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult?.workload).toEqual(pooled.workload);
    });
  });

  describe("完成演出の間の盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(almostSolvedSession);
      act(() => result.current.drawRectangle(bottomRow));
    });

    test("盤面の操作を受け付けないこと", () => {
      act(() => result.current.removeRectangle(0));
      const { rectangles } = result.current;

      expect(rectangles).toHaveLength(3);
    });

    test("完成演出を終えると結果へ進むこと", () => {
      act(() => result.current.completeClearAnimation());
      const { progress } = result.current;

      expect(progress).toBe("result");
    });

    test("リセットで同じ問題を何も引いていない盤面から始めること", () => {
      act(() => result.current.replay());
      const { progress, problemIdentity, rectangles } = result.current;

      expect(progress).toBe("playing");
      expect(problemIdentity).toEqual(pooled.identity);
      expect(rectangles).toEqual([]);
    });
  });
});
