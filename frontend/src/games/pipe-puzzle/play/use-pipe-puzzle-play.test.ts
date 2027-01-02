import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { PipePuzzleInputMode } from "@/games/pipe-puzzle/play/input-mode";
import {
  _private,
  usePipePuzzlePlay,
} from "@/games/pipe-puzzle/play/use-pipe-puzzle-play";
import { PIPE_PUZZLE_GENERATOR_VERSION } from "@/games/pipe-puzzle/problem/problem";
import type { PipePuzzlePooledProblem } from "@/games/pipe-puzzle/problem/problem-pool";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  createPipePuzzleSession,
  type PipePuzzleSession,
  togglePipePuzzleSessionLock,
  turnPipePuzzleSessionPipe,
} from "@/games/pipe-puzzle/session/session";
import { savePlayState } from "@/games/play-state-persistence";

/** 右上と左下を1回ずつ回すと、全部に水が届く。 */
const { board, turns: initialTurns } = parsePipePuzzleGrid(["┌┬╷", "╴└╴"]);
const pooledProblem: PipePuzzlePooledProblem = {
  problem: { board, initialTurns },
  identity: {
    generatorVersion: PIPE_PUZZLE_GENERATOR_VERSION,
    seed: "use-pipe-puzzle-play",
    conditions: { difficulty: "1", columns: 5, rows: 5 },
  },
  workload: { requiredTurnCount: 2, trialPipeCount: 0 },
};
const problemId = createProblemId(pooledProblem.identity);
const initialSession = createPipePuzzleSession(pooledProblem.problem, 1_000);
const turnedSession = turnPipePuzzleSessionPipe(initialSession, 2, 2_000);
const lockedSession = togglePipePuzzleSessionLock(turnedSession, 2);
const clearedSession = turnPipePuzzleSessionPipe(turnedSession, 3, 3_000);

const { createPlayState } = _private;

type HookResult = { current: ReturnType<typeof usePipePuzzlePlay> };

function renderRestoredPlay(
  session: PipePuzzleSession,
  inputMode: PipePuzzleInputMode = "turn",
): HookResult {
  savePlayState("pipe-puzzle", problemId, {
    ...createPlayState(pooledProblem, session.startedAt),
    session,
    inputMode,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() => usePipePuzzlePlay("1", pooledProblem, problemId))
    .result;
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("usePipePuzzlePlay", () => {
  describe("始めたばかりの盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() =>
        usePipePuzzlePlay("1", pooledProblem, problemId),
      ));
    });

    test("最初の向きを渡し、回す側から始め、盤面を戻せないこと", () => {
      const { boardState, inputMode, canRestart } = result.current;

      expect(boardState).toEqual(initialSession.puzzleState);
      expect(inputMode).toBe("turn");
      expect(canRestart).toBe(false);
    });

    test("続けて2回押すと、2回とも受けて回すこと", () => {
      act(() => {
        result.current.pressCell(0);
        result.current.pressCell(0);
      });
      const { boardState, session, canRestart } = result.current;

      expect(boardState.turns[0]).toBe(3);
      expect(session.turnCount).toBe(2);
      expect(canRestart).toBe(true);
    });

    test("固定に切り替えて続けて押すと、回さずに固定すること", () => {
      act(() => {
        result.current.changeInputMode("lock");
        result.current.pressCell(0);
      });
      const { boardState, inputMode, operation } = result.current;

      expect(inputMode).toBe("lock");
      expect(boardState.turns).toEqual(initialTurns);
      expect(boardState.locks[0]).toBe(true);
      expect(operation).toMatchObject({ kind: "locked", cellIndex: 0 });
    });

    test("回す側のままでも、固定を付け外しできること", () => {
      act(() => result.current.toggleLock(0));
      const { boardState, inputMode } = result.current;

      expect(inputMode).toBe("turn");
      expect(boardState.locks[0]).toBe(true);
    });
  });

  describe("回したパイプを固定した盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lockedSession, "lock");
    });

    test("固定に切り替えたままで読み戻すこと", () => {
      const { boardState, inputMode } = result.current;

      expect(boardState).toEqual(lockedSession.puzzleState);
      expect(inputMode).toBe("lock");
    });

    test("固定したパイプを回そうとするたびに、盤面を変えずに別の番号で知らせること", () => {
      act(() => result.current.changeInputMode("turn"));
      act(() => result.current.pressCell(2));
      const first = result.current.operation;
      act(() => result.current.pressCell(2));
      const { boardState, operation } = result.current;

      expect(boardState).toEqual(lockedSession.puzzleState);
      expect(operation).toMatchObject({ kind: "blocked", cellIndex: 2 });
      expect(operation?.id).not.toBe(first?.id);
    });

    test("盤面を戻すと、最初の向きにして固定を外し、回す側に戻すこと", () => {
      act(() => result.current.restart());
      const { boardState, inputMode, operation, session } = result.current;

      expect(boardState).toEqual(initialSession.puzzleState);
      expect(operation).toBeNull();
      expect(inputMode).toBe("turn");
      expect(session).toMatchObject({ turnCount: 1, restartCount: 1 });
    });
  });

  describe("あと1回で解ける盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(turnedSession);
    });

    test("最後のパイプを回すと、完成演出へ進み、問題の作業量で結果を作ること", () => {
      act(() => result.current.pressCell(3));
      const { status, progress, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult).toMatchObject({
        turnCount: 2,
        workload: pooledProblem.workload,
      });
    });

    test("完成演出の間は、切り替えを受け付けないこと", () => {
      act(() => result.current.pressCell(3));
      act(() => result.current.changeInputMode("lock"));
      const { inputMode } = result.current;

      expect(inputMode).toBe("turn");
    });
  });

  describe("固定に切り替えた途中の盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lockedSession, "lock");
    });

    test("同じ問題を始め直すと、回す側に戻すこと", () => {
      act(() => result.current.replay());
      const { boardState, inputMode } = result.current;

      expect(boardState).toEqual(initialSession.puzzleState);
      expect(inputMode).toBe("turn");
    });
  });

  describe("クリアした盤面を読み戻した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(clearedSession);
    });

    test("押しても盤面を変えないこと", () => {
      act(() => result.current.pressCell(0));
      const { boardState } = result.current;

      expect(boardState).toEqual(clearedSession.puzzleState);
    });

    test("同じ問題を、同じ最初の向きの新しいプレイとして始め直せること", () => {
      act(() => result.current.replay());
      const { boardState, progress, session } = result.current;

      expect(boardState).toEqual(initialSession.puzzleState);
      expect(progress).toBe("playing");
      expect(session.turnCount).toBe(0);
    });
  });
});
