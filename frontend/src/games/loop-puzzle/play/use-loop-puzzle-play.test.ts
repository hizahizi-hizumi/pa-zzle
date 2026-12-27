import { act, cleanup, renderHook } from "@testing-library/react";

import {
  _private,
  useLoopPuzzlePlay,
} from "@/games/loop-puzzle/play/use-loop-puzzle-play";
import type { LoopPuzzlePooledProblem } from "@/games/loop-puzzle/problem/problem-pool";
import { selectLoopPuzzleProblemForDifficulty } from "@/games/loop-puzzle/problem-selection";
import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import { calculateLoopPuzzleSpeedScoreRule } from "@/games/loop-puzzle/score";
import {
  createLoopPuzzleSession,
  cycleLoopPuzzleSessionEdge,
  type LoopPuzzleSession,
} from "@/games/loop-puzzle/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";

type HookResult = { current: ReturnType<typeof useLoopPuzzlePlay> };

const { createPlayState } = _private;

const difficulty = "1";
const startedAt = 1_000;

/** 上の2マスを囲む輪が答えの盤面。横の辺は 0〜5、縦の辺は 6〜11。 */
const pooled: LoopPuzzlePooledProblem = {
  ...selectLoopPuzzleProblemForDifficulty(difficulty, "use-loop-puzzle-play"),
  problem: { board: parseLoopPuzzleBoard(["3.", ".1"]) },
  workload: { lineCount: 6, basicStallCount: 0, lookaheadStallCount: 0 },
};
const solvingEdges = [0, 1, 8, 3, 2, 6] as const;
const lastSolvingEdge = 6;

const initialSession = createLoopPuzzleSession(pooled.problem, startedAt);
const lastLineSession = solvingEdges
  .slice(0, -1)
  .reduce(
    (session, edge) =>
      cycleLoopPuzzleSessionEdge(session, edge, "forward", 2_000),
    initialSession,
  );

function renderRestoredPlay(session: LoopPuzzleSession): HookResult {
  const problemId = createProblemId(pooled.identity);
  savePlayState("loop-puzzle", problemId, {
    ...createPlayState(pooled, session.startedAt),
    session,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() =>
    useLoopPuzzlePlay(difficulty, pooled, undefined, problemId),
  ).result;
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useLoopPuzzlePlay", () => {
  describe("難易度だけを渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => useLoopPuzzlePlay(difficulty)));
    });

    test("問題集の問題の、何も引いていない盤面でプレイを始めること", () => {
      const { edgeStates, progress, operations, canUndo } = result.current;

      expect(edgeStates.every((state) => state === null)).toBe(true);
      expect(progress).toBe("playing");
      expect(operations).toEqual([]);
      expect(canUndo).toBe(false);
    });
  });

  describe("1本引いた盤面を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        cycleLoopPuzzleSessionEdge(initialSession, 0, "forward", 2_000),
      );
    });

    test("同じ辺を押すと、×にしたことを知らせること", () => {
      act(() => result.current.cycleEdge(0, "forward"));
      const { operations } = result.current;

      expect(operations).toEqual([{ type: "cross-marked", edge: 0 }]);
    });

    test("右クリックで空白に戻したことを知らせること", () => {
      act(() => result.current.cycleEdge(0, "backward"));
      const { operations } = result.current;

      expect(operations).toEqual([{ type: "emptied", edge: 0 }]);
    });

    test("1度に続けてなぞった線をすべて知らせ、待ったで1回分をまとめて戻せるようにすること", () => {
      act(() => {
        result.current.beginStroke(1);
        result.current.moveStroke(2);
        result.current.moveStroke(5);
        result.current.endStroke();
      });
      const { operations, edgeStates, session } = result.current;

      expect(operations).toEqual([
        { type: "line-drawn", edge: 1 },
        { type: "line-drawn", edge: 8 },
      ]);
      expect([edgeStates[1], edgeStates[8]]).toEqual(["line", "line"]);
      expect(session.history).toHaveLength(2);
    });

    test("盤面に無い辺の操作では、何も変えず描き直さないこと", () => {
      const before = result.current;
      act(() => result.current.cycleEdge(99, "forward"));

      const after = result.current;

      expect(after).toBe(before);
    });

    test("待ったで線を消し、知らせも消すこと", () => {
      act(() => result.current.undo());
      const { edgeStates, session, operations } = result.current;

      expect(edgeStates[0]).toBeNull();
      expect(session.undoCount).toBe(1);
      expect(operations).toEqual([]);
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
        cycleLoopPuzzleSessionEdge(initialSession, 0, "forward", 2_000),
      );
      act(() => result.current.toggleCrossInput());
    });

    test("空白の辺を押すと、×にしたことを知らせること", () => {
      act(() => result.current.cycleEdge(1, "forward"));
      const { operations } = result.current;

      expect(operations).toEqual([{ type: "cross-marked", edge: 1 }]);
    });

    test("線をまたいでなぞると、空白だけに×を付け、待った1回で全部戻せるようにすること", () => {
      act(() => {
        result.current.beginStroke(0);
        result.current.moveStroke(1);
        result.current.moveStroke(2);
        result.current.moveStroke(5);
        result.current.endStroke();
      });
      const { operations, edgeStates, session } = result.current;

      expect(operations).toEqual([
        { type: "cross-marked", edge: 1 },
        { type: "cross-marked", edge: 8 },
      ]);
      expect(edgeStates[0]).toBe("line");
      expect(session.history).toHaveLength(2);
    });

    test("もう一度切り替えると、押した所に線を引く動きへ戻すこと", () => {
      act(() => result.current.toggleCrossInput());
      act(() => result.current.cycleEdge(1, "forward"));
      const { inputMode, edgeStates } = result.current;

      expect(inputMode).toBe("line");
      expect(edgeStates[1]).toBe("line");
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

        expect(inputMode).toBe("line");
      },
    );

    test("開き直しても、オンのまま続けること", () => {
      const { result: reopened } = renderHook(() =>
        useLoopPuzzlePlay(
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
      result = renderRestoredPlay(initialSession);
      act(() => {
        result.current.beginStroke(0);
        result.current.moveStroke(1);
      });
    });

    test("なぞりをそこまでで1回の操作にし、続く指の動きで盤面を変えないこと", () => {
      act(() => {
        result.current.toggleCrossInput();
        result.current.moveStroke(2);
      });
      const { edgeStates, session } = result.current;

      expect([edgeStates[0], edgeStates[1]]).toEqual(["line", null]);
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
      savePlayState("loop-puzzle", problemId, {
        ...saved,
        session: lastLineSession,
      });
      ({ result } = renderHook(() =>
        useLoopPuzzlePlay(difficulty, pooled, undefined, problemId),
      ));
    });

    test("盤面を捨てずに、オフから続けること", () => {
      const { edgeStates, inputMode } = result.current;

      expect(edgeStates).toEqual(lastLineSession.puzzleState);
      expect(inputMode).toBe("line");
    });
  });

  describe("答えの線が残り1本の盤面を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastLineSession);
    });

    test("最後の線を引くと完成演出へ進み、遊んだ問題の作業の量で結果を作ること", () => {
      act(() => result.current.cycleEdge(lastSolvingEdge, "forward"));
      const { progress, status, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult?.workload).toEqual(pooled.workload);
      expect(playResult?.speedRule).toEqual(
        calculateLoopPuzzleSpeedScoreRule(pooled.workload),
      );
    });
  });

  describe("完成演出の間の盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastLineSession);
      act(() => result.current.cycleEdge(lastSolvingEdge, "forward"));
    });

    test("盤面の操作を受け付けないこと", () => {
      act(() => result.current.cycleEdge(4, "forward"));
      const { edgeStates } = result.current;

      expect(edgeStates[4]).toBeNull();
    });

    test("× を付ける切り替えを受け付けないこと", () => {
      act(() => result.current.toggleCrossInput());
      const { inputMode } = result.current;

      expect(inputMode).toBe("line");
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
