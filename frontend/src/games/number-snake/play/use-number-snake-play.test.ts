import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import {
  _private,
  useNumberSnakePlay,
} from "@/games/number-snake/play/use-number-snake-play";
import type { NumberSnakePooledProblem } from "@/games/number-snake/problem/problem-pool";
import { selectNumberSnakeProblemForDifficulty } from "@/games/number-snake/problem-selection";
import {
  parseNumberSnakeBoard,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import { calculateNumberSnakeSpeedScoreRule } from "@/games/number-snake/score";
import {
  createNumberSnakeSession,
  type NumberSnakeSession,
} from "@/games/number-snake/session/session";
import { savePlayState } from "@/games/play-state-persistence";

type HookResult = { current: ReturnType<typeof useNumberSnakePlay> };

const { createPlayState } = _private;

const difficulty = "1";
const selected = selectNumberSnakeProblemForDifficulty(difficulty, "seed");
const pooled: NumberSnakePooledProblem = {
  ...selected,
  problem: { board: parseNumberSnakeBoard(["1 . 4", ". . .", "9 . ."]) },
};
const problemId = createProblemId(pooled.identity);
const startSession = createNumberSnakeSession(pooled.problem, 1_000);

function renderRestoredPlay(session: NumberSnakeSession): HookResult {
  savePlayState("number-snake", problemId, {
    ...createPlayState(pooled, session.startedAt),
    session,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() => useNumberSnakePlay(difficulty, pooled, problemId))
    .result;
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useNumberSnakePlay", () => {
  describe("問題集の問題を渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useNumberSnakePlay(
          difficulty,
          selected,
          createProblemId(selected.identity),
        ),
      ));
    });

    test("渡した問題を、見えている数字だけの盤面で始めること", () => {
      const { board, numbers, progress, canUndo, canRestart } = result.current;

      expect(board.size).toBe(5);
      expect(numbers).toEqual(board.givens);
      expect(progress).toBe("playing");
      expect(canUndo).toBe(false);
      expect(canRestart).toBe(false);
    });
  });

  describe("始めたばかりの盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(startSession);
    });

    test("空いているマスを押すと、選んでいる数字を置くこと", () => {
      act(() => result.current.pressCell(4));
      const { numbers, selectedNumber } = result.current;

      expect(numbers[4]).toBe(2);
      expect(selectedNumber).toBe(3);
    });

    test("置いた操作を、つながった組の数とともに知らせること", () => {
      act(() => result.current.pressCell(4));
      const { operation } = result.current;

      expect(operation).toEqual({ id: 0, type: "placed", connectionCount: 1 });
    });

    test("1回の動きでなぞって続けて置いた数字を、つながった組を合わせて1つの操作として知らせること", () => {
      act(() => result.current.beginTrace([0, 4, 1]));
      const { numbers, operation } = result.current;

      expect(numbers).toEqual(
        parseNumberSnakeNumbers(["1 3 4", ". 2 .", "9 . ."]),
      );
      expect(operation).toEqual({ id: 0, type: "placed", connectionCount: 3 });
    });

    test("1回の動きで置いて引き戻し、盤面が変わらなければ、操作を知らせないこと", () => {
      act(() => result.current.beginTrace([0, 4, 0]));
      const { operation } = result.current;

      expect(operation).toBeNull();
    });

    test("並んだ数字から選ぶこと", () => {
      act(() => result.current.selectNumber(7));
      const { selectedNumber } = result.current;

      expect(selectedNumber).toBe(7);
    });
  });

  describe("数字を置いた直後の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(startSession);
      act(() => result.current.pressCell(4));
    });

    test("数字を選んでも、新しい操作としては知らせないこと", () => {
      act(() => result.current.selectNumber(7));
      const { operation } = result.current;

      expect(operation?.id).toBe(0);
    });

    test("外した操作を知らせること", () => {
      act(() => result.current.pressCell(4));
      const { operation } = result.current;

      expect(operation).toEqual({ id: 1, type: "removed" });
    });

    test("待ったの後は、何も知らせないこと", () => {
      act(() => result.current.undo());
      const { operation } = result.current;

      expect(operation).toBeNull();
    });
  });

  describe("数字を置いた盤面を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay({
        ...startSession,
        puzzleState: parseNumberSnakeNumbers(["1 . 4", ". 2 .", "9 . ."]),
        selectedNumber: 3,
        inputCount: 1,
        history: [{ puzzleState: startSession.puzzleState, selectedNumber: 2 }],
      });
    });

    test("待ったで置いた数字を取り消すこと", () => {
      act(() => result.current.undo());
      const { numbers, selectedNumber } = result.current;

      expect(numbers[4]).toBeNull();
      expect(selectedNumber).toBe(2);
    });

    test("盤面を戻すと、見えている数字だけにすること", () => {
      act(() => result.current.restart());
      const { numbers, canRestart } = result.current;

      expect(numbers).toEqual(pooled.problem.board.givens);
      expect(canRestart).toBe(false);
    });
  });

  describe("残り1つの盤面を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay({
        ...startSession,
        puzzleState: parseNumberSnakeNumbers(["1 3 4", ". 2 5", "9 7 6"]),
        selectedNumber: 8,
      });
    });

    test("最後の数字を置くと完成演出へ進み、遊んだ問題の作業の量で結果を作ること", () => {
      act(() => result.current.pressCell(3));
      const { status, progress, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult?.workload).toEqual(pooled.workload);
      expect(playResult?.speedRule).toEqual(
        calculateNumberSnakeSpeedScoreRule(pooled.workload),
      );
    });
  });

  describe("完成演出の間の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay({
        ...startSession,
        puzzleState: parseNumberSnakeNumbers(["1 3 4", ". 2 5", "9 7 6"]),
        selectedNumber: 8,
      });
      act(() => result.current.pressCell(3));
    });

    test("完成演出を終えると結果へ進むこと", () => {
      act(() => result.current.completeClearAnimation());
      const { progress } = result.current;

      expect(progress).toBe("result");
    });

    test("リセットで同じ問題を始めの盤面から始めること", () => {
      act(() => result.current.replay());
      const { progress, numbers, problemIdentity } = result.current;

      expect(progress).toBe("playing");
      expect(numbers).toEqual(pooled.problem.board.givens);
      expect(problemIdentity).toEqual(pooled.identity);
    });
  });
});
