import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import {
  _private,
  type NumberPyramidOperation,
  useNumberPyramidPlay,
} from "@/games/number-pyramid/play/use-number-pyramid-play";
import type { NumberPyramidPooledProblem } from "@/games/number-pyramid/problem/problem-pool";
import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import {
  createNumberPyramidSession,
  inputNumberPyramidSessionDigit,
  type NumberPyramidSession,
  selectNumberPyramidSessionCell,
} from "@/games/number-pyramid/session/session";
import { savePlayState } from "@/games/play-state-persistence";

const clues = parseNumberPyramidBoard([".", "12 .", "8 4 5", "5 3 1 ."]);
const pooledProblem: NumberPyramidPooledProblem = {
  problem: { clues },
  identity: {
    generatorVersion: "1",
    seed: "use-number-pyramid-play",
    conditions: { baseSize: 4, clueCount: 7 },
  },
  workload: {
    readingCount: 1,
    triedCount: 2,
    sumCount: 1,
    keyPressCount: 2,
  },
};
const lastBaseCell = 3;
const upperCell = 8;
const problemId = createProblemId(pooledProblem.identity);
const selectedSession = selectNumberPyramidSessionCell(
  createNumberPyramidSession(pooledProblem.problem, 1_000),
  lastBaseCell,
);
const wrongSession = inputNumberPyramidSessionDigit(
  selectedSession,
  "value",
  7,
  2_000,
);
const clearedSession = inputNumberPyramidSessionDigit(
  selectedSession,
  "value",
  4,
  3_000,
);

const partialSession = inputNumberPyramidSessionDigit(
  selectNumberPyramidSessionCell(selectedSession, upperCell),
  "value",
  1,
  2_000,
);

const { createPlayState } = _private;

type HookResult = { current: ReturnType<typeof useNumberPyramidPlay> };

function renderRestoredPlay(
  session: NumberPyramidSession,
  operation: NumberPyramidOperation | null = null,
): HookResult {
  savePlayState("number-pyramid", problemId, {
    ...createPlayState(pooledProblem, session.startedAt),
    session,
    operation,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() => useNumberPyramidPlay("1", pooledProblem, problemId))
    .result;
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useNumberPyramidPlay", () => {
  describe("始めたばかりの盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useNumberPyramidPlay("1", pooledProblem, problemId),
      ));
    });

    test("最初からある数だけを見せ、数字も戻す操作も押せないこと", () => {
      const { board, inputDigits, canErase, canUndo, canRestart } =
        result.current;

      expect(board).toEqual(clues);
      expect(inputDigits).toEqual([]);
      expect([canErase, canUndo, canRestart]).toEqual([false, false, false]);
    });

    test("マスを選ぶと、数字を押せるようにすること", () => {
      act(() => result.current.selectCell(upperCell));
      const { selectedCellIndex, inputDigits } = result.current;

      expect(selectedCellIndex).toBe(upperCell);
      expect(inputDigits).toContain(1);
    });
  });

  describe("空いたマスを選んだ盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(selectedSession);
    });

    test("数字を押すと、足し算で埋まった数と合わない所を渡すこと", () => {
      act(() => result.current.inputDigit(7));
      const { board, violations, canUndo } = result.current;

      expect(board.cells.slice(lastBaseCell)).toEqual([7, 8, 4, 5, 12, 9, 21]);
      expect(violations.mismatchedSums).toEqual([
        { totalCellIndex: 6, addendCellIndices: [2, 3] },
      ]);
      expect(canUndo).toBe(true);
    });

    test("数字を押すと、入れたことと、足し算で埋まったことを知らせること", () => {
      act(() => result.current.inputDigit(7));

      const { operation } = result.current;

      expect(operation).toMatchObject({ type: "entered", fillsSums: true });
    });

    test("受けない数字を押しても、知らせを出さないこと", () => {
      act(() => result.current.inputDigit(0));

      const { operation } = result.current;

      expect(operation).toBeNull();
    });

    test("メモに切り替えて数字を押すと、数ではなくメモを書くこと", () => {
      act(() => {
        result.current.toggleMemoInput();
        result.current.inputDigit(7);
      });
      const { inputMode, board, memos } = result.current;

      expect(inputMode).toBe("memo");
      expect(board.cells[lastBaseCell]).toBeNull();
      expect(memos[lastBaseCell]?.numbers).toEqual([7]);
    });

    test("最後の数を入れると、完成演出へ進み、問題の作業の量から結果を作ること", () => {
      act(() => result.current.inputDigit(4));
      const { status, progress, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult).toMatchObject({
        correctionCount: 0,
        workload: pooledProblem.workload,
      });
    });
  });

  describe("間違えた数を入れた盤面を読み戻した場合", () => {
    const entered: NumberPyramidOperation = {
      id: 3,
      type: "entered",
      fillsSums: true,
    };
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(wrongSession, entered);
    });

    test("消すと、読み戻す前の知らせと別の番号で、消したことを知らせること", () => {
      act(() => result.current.erase());

      const { operation } = result.current;

      expect(operation).toMatchObject({ type: "erased", fillsSums: false });
      expect(operation?.id).not.toBe(entered.id);
    });

    const withdrawals = [
      ["消す", "erase"],
      ["待った", "undo"],
      ["盤面を戻す", "restart"],
    ] as const;

    test.each(withdrawals)(
      "%sと、足し算で埋まった数ごと消えること",
      (_, operation) => {
        act(() => result.current[operation]());
        const { board } = result.current;

        expect(board).toEqual(clues);
      },
    );
  });

  describe("桁の足りない数を書いた途中で読み戻した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(partialSession);
    });

    test("次の数字を書きかけの数の続きにし、入れ直しに数えないこと", () => {
      act(() => result.current.inputDigit(2));
      const { board, correctionCount } = result.current;

      expect(board.cells[upperCell]).toBe(12);
      expect(correctionCount).toBe(0);
    });
  });

  describe("上の段のマスに、メモを1桁だけ書いた場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(selectedSession);
      act(() => {
        result.current.selectCell(upperCell);
        result.current.toggleMemoInput();
        result.current.inputDigit(1);
      });
    });

    test("メモの入力をやめて入れ直すと、次の数字から新しい数を書くこと", () => {
      act(() => {
        result.current.toggleMemoInput();
        result.current.toggleMemoInput();
        result.current.inputDigit(9);
      });

      const { memos } = result.current;

      expect(memos[upperCell]).toEqual({ numbers: [1, 9], draft: null });
    });
  });

  describe("クリアした盤面を読み戻した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(clearedSession);
    });

    test("同じ問題を新しいプレイとして始め直せること", () => {
      act(() => result.current.replay());
      const { board, progress, selectedCellIndex } = result.current;

      expect(board).toEqual(clues);
      expect(progress).toBe("playing");
      expect(selectedCellIndex).toBeNull();
    });
  });
});
