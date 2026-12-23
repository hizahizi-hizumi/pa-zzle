import { act, cleanup, renderHook } from "@testing-library/react";

import {
  _private,
  usePackingPuzzlePlay,
} from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import { createPackingPuzzleSolution } from "@/games/packing-puzzle/problem/problem";
import { selectPackingPuzzleProblemForDifficulty } from "@/games/packing-puzzle/problem-selection";
import {
  createPackingPuzzleSession,
  type PackingPuzzleSession,
} from "@/games/packing-puzzle/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";

const { createPlayState } = _private;

const difficulty = "1";
const pooled = selectPackingPuzzleProblemForDifficulty(difficulty, "play");
const problemId = createProblemId(pooled.identity);
const solution = createPackingPuzzleSolution(pooled.identity);
const lastIndex = solution.length - 1;
const started = createPackingPuzzleSession(pooled.problem, 1_000);
const lastPieceSession: PackingPuzzleSession = {
  ...started,
  puzzleState: solution.with(lastIndex, {
    ...solution[lastIndex]!,
    position: null,
  }),
};

type HookResult = { current: ReturnType<typeof usePackingPuzzlePlay> };

function renderRestoredPlay(session: PackingPuzzleSession): HookResult {
  savePlayState("packing-puzzle", problemId, {
    ...createPlayState(pooled, session.startedAt),
    session,
  });
  return renderHook(() =>
    usePackingPuzzlePlay(difficulty, pooled, undefined, problemId),
  ).result;
}

afterEach(cleanup);

describe("usePackingPuzzlePlay", () => {
  describe("難易度だけを渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => usePackingPuzzlePlay(difficulty)));
    });

    test("問題集の問題を、全部のピースが手元にある状態で始めること", () => {
      const { progress, session, canRestart } = result.current;

      expect(progress).toBe("playing");
      expect(session.puzzleState.every(({ position }) => !position)).toBe(true);
      expect(canRestart).toBe(false);
    });

    test("手元のピースを押すと回り、盤面を戻せるようになること", () => {
      act(() => result.current.tapPiece(0));
      const { session, canRestart } = result.current;

      expect(session.puzzleState[0]?.rotation).toBe(1);
      expect(canRestart).toBe(true);
    });
  });

  describe("操作の知らせの場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => usePackingPuzzlePlay(difficulty)));
      act(() => result.current.tapPiece(0));
    });

    test("続けて同じ操作をしても、番号の違う知らせを出すこと", () => {
      const firstId = result.current.operation?.id;

      act(() => result.current.tapPiece(0));

      expect(result.current.operation).toMatchObject({
        type: "turned",
        pieceIndex: 0,
      });
      expect(result.current.operation?.id).not.toBe(firstId);
    });

    test("置けない所で離しても、盤面を変えずに知らせだけを出すこと", () => {
      const { session } = result.current;

      act(() => result.current.dropPiece(0, { row: -1, column: 0 }));

      expect(result.current.session.puzzleState).toEqual(session.puzzleState);
      expect(result.current.operation?.type).toBe("rejected");
    });

    test("盤面を戻すと、前の操作の知らせを消すこと", () => {
      act(() => result.current.restart());

      expect(result.current.operation).toBeNull();
    });
  });

  describe("最後の1個を残した盤面を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastPieceSession);
    });

    test("最後のピースを入れると完成演出へ進み、遊んだ問題の作業の量で結果を作ること", () => {
      act(() =>
        result.current.dropPiece(lastIndex, solution[lastIndex]!.position!),
      );
      const { status, progress, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult?.workload).toEqual(pooled.workload);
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
      act(() =>
        result.current.dropPiece(lastIndex, solution[lastIndex]!.position!),
      );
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
