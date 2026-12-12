import { act, cleanup, renderHook } from "@testing-library/react";

import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import { createProblemSeed } from "@/games/problem-seed";
import {
  _private,
  type TakuzuOperation,
  useTakuzuPlay,
} from "@/games/takuzu/play/use-takuzu-play";
import type { TakuzuPooledProblem } from "@/games/takuzu/problem/problem-pool";
import { selectTakuzuProblemForDifficulty } from "@/games/takuzu/problem-selection";
import {
  createTakuzuSession,
  cycleTakuzuSessionCell,
  placeTakuzuSessionCell,
  type TakuzuSession,
} from "@/games/takuzu/session/session";

vi.mock("@/games/problem-seed", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/problem-seed")>()),
  createProblemSeed: vi.fn(),
}));

type HookResult = { current: ReturnType<typeof useTakuzuPlay> };

const { createPlayState } = _private;

const difficulty = "3";
const initialSeed = "use-takuzu-play-a";
const otherSeed = "use-takuzu-play-b";
const initial = selectTakuzuProblemForDifficulty(difficulty, initialSeed);
const other = selectTakuzuProblemForDifficulty(difficulty, otherSeed);
const firstEmptyCellIndex = initial.problem.givens.cells.indexOf(null);
const givenCellIndex = initial.problem.givens.cells.findIndex(
  (cell) => cell !== null,
);
const startedAt = 1_000;

/** 解のうち `firstEmptyCellIndex` のマスだけを空けた盤面を問題にする。 */
const lastCellProblem: TakuzuPooledProblem = {
  ...initial,
  problem: {
    ...initial.problem,
    givens: {
      ...initial.problem.solution,
      cells: initial.problem.solution.cells.map((cell, cellIndex) =>
        cellIndex === firstEmptyCellIndex ? null : cell,
      ),
    },
  },
};
const lastCellTile = initial.problem.solution.cells[firstEmptyCellIndex] ?? "a";

function listCells(result: HookResult) {
  return result.current.cells.map(({ cell }) => cell);
}
function renderRestoredPlay(
  pooled: TakuzuPooledProblem,
  session: TakuzuSession,
  operation: TakuzuOperation | null = null,
): HookResult {
  const problemId = createProblemId(pooled.identity);
  savePlayState("takuzu", problemId, {
    ...createPlayState(pooled, session.startedAt),
    session,
    operation,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() =>
    useTakuzuPlay(difficulty, pooled, undefined, problemId),
  ).result;
}

afterEach(() => {
  cleanup();
  vi.mocked(createProblemSeed).mockReset();
});

describe("useTakuzuPlay", () => {
  describe("難易度だけを渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      vi.mocked(createProblemSeed).mockReturnValueOnce(initialSeed);
      ({ result } = renderHook(() => useTakuzuPlay(difficulty)));
    });

    test("seed で問題集から選んだ問題の 8×8 盤面でプレイを始めること", () => {
      const {
        difficulty: currentDifficulty,
        size,
        cells,
        progress,
        problemIdentity,
      } = result.current;

      expect(size).toBe(8);
      expect(cells.map(({ cell }) => cell)).toEqual(
        initial.problem.givens.cells,
      );
      expect(progress).toBe("playing");
      expect(currentDifficulty).toBe(difficulty);
      expect(problemIdentity).toEqual(initial.identity);
    });

    test("空きマスを押すと数字を入れること", () => {
      act(() => result.current.cycleCell(firstEmptyCellIndex, "forward"));
      const { cells } = result.current;

      expect(cells[firstEmptyCellIndex]?.cell).toBe("a");
    });

    test("空きマスへ数字を直接入れられること", () => {
      act(() => result.current.placeCell(firstEmptyCellIndex, "b"));
      const { cells } = result.current;

      expect(cells[firstEmptyCellIndex]?.cell).toBe("b");
    });

    describe("空きマスを押した場合", () => {
      let firstId: number | undefined;

      beforeEach(() => {
        act(() => result.current.cycleCell(firstEmptyCellIndex, "forward"));
        firstId = result.current.operation?.id;
      });

      test("同じマスをもう一度押すと、前の知らせと別の id で知らせること", () => {
        act(() => result.current.cycleCell(firstEmptyCellIndex, "forward"));
        const { operation } = result.current;

        expect(operation?.id).not.toBe(firstId);
      });
    });

    test("操作する前は操作を知らせないこと", () => {
      const { operation } = result.current;

      expect(operation).toBeNull();
    });

    const placedTileCases = [
      ["forward", "a"],
      ["backward", "b"],
    ] as const;

    test.each(placedTileCases)(
      "空きマスを %s に巡回すると入れた数字 %s を知らせること",
      (direction, expectedTile) => {
        act(() => result.current.cycleCell(firstEmptyCellIndex, direction));
        const { operation } = result.current;

        expect(operation).toMatchObject({
          type: "placed",
          tile: expectedTile,
        });
      },
    );

    test("固定マスへの巡回を、盤面を変えずに通らない操作として知らせること", () => {
      act(() => result.current.cycleCell(givenCellIndex, "forward"));
      const { operation } = result.current;
      const cells = listCells(result);

      expect(operation).toMatchObject({
        type: "invalid",
        cellIndex: givenCellIndex,
      });
      expect(cells).toEqual(initial.problem.givens.cells);
    });

    test("固定マスへ直接置く操作を通らない操作として知らせること", () => {
      act(() => result.current.placeCell(givenCellIndex, null));
      const { operation } = result.current;

      expect(operation?.type).toBe("invalid");
    });

    test("空きマスを空きにする操作を知らせないこと", () => {
      act(() => result.current.placeCell(firstEmptyCellIndex, null));
      const { operation } = result.current;

      expect(operation).toBeNull();
    });

    describe("新しい seed が別の問題を指す場合", () => {
      beforeEach(() => {
        vi.mocked(createProblemSeed).mockReturnValueOnce(otherSeed);
      });

      test("別の問題でその問題をプレイ中から始めること", () => {
        act(() => result.current.startNewProblem());
        const {
          progress: currentProgress,
          result: playResult,
          problemIdentity,
        } = result.current;
        const cells = listCells(result);

        expect(currentProgress).toBe("playing");
        expect(playResult).toBeNull();
        expect(problemIdentity).toEqual(other.identity);
        expect(cells).toEqual(other.problem.givens.cells);
      });
    });

    describe("最初の新しい seed が今と同じ問題を指す場合", () => {
      beforeEach(() => {
        vi.mocked(createProblemSeed)
          .mockReturnValueOnce(initialSeed)
          .mockReturnValueOnce(otherSeed);
      });

      test("別の問題で seed を引き直して別の問題を始めること", () => {
        act(() => result.current.startNewProblem());
        const { problemIdentity } = result.current;

        expect(problemIdentity).toEqual(other.identity);
      });
    });
  });

  describe("記録から復元した問題を渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => useTakuzuPlay(difficulty, other)));
    });

    test("seed を引かずにその問題でプレイを始めること", () => {
      const { problemIdentity } = result.current;
      const cells = listCells(result);

      expect(createProblemSeed).not.toHaveBeenCalled();
      expect(problemIdentity).toEqual(other.identity);
      expect(cells).toEqual(other.problem.givens.cells);
    });
  });

  describe("空きマスへ数字を入れた盤面の場合", () => {
    const placedSession = cycleTakuzuSessionCell(
      createTakuzuSession(initial.problem, startedAt),
      firstEmptyCellIndex,
      "forward",
      2_000,
    );
    const placed: TakuzuOperation = { id: 0, type: "placed", tile: "a" };
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initial, placedSession, placed);
    });

    test("開き直して最初の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
      act(() => result.current.placeCell(firstEmptyCellIndex, null));
      const { operation } = result.current;

      expect(operation).toMatchObject({ type: "emptied" });
      expect(operation?.id).not.toBe(placed.id);
    });

    test("マスを空きに戻すと空きに戻したことを知らせること", () => {
      act(() => result.current.placeCell(firstEmptyCellIndex, null));
      const { operation } = result.current;

      expect(operation?.type).toBe("emptied");
    });

    test("待ったで入れた数字を取り消し、待った回数を数えて操作の知らせを消すこと", () => {
      act(() => result.current.undo());
      const { cells, undoCount, canUndo, operation } = result.current;

      expect(cells[firstEmptyCellIndex]?.cell).toBeNull();
      expect(undoCount).toBe(1);
      expect(canUndo).toBe(false);
      expect(operation).toBeNull();
    });

    test("盤面を戻すと初期配置へ戻すこと", () => {
      act(() => result.current.restart());
      const { cells } = result.current;

      expect(cells[firstEmptyCellIndex]?.cell).toBeNull();
    });

    test("リセットで同じ問題を初期配置から始めること", () => {
      act(() => result.current.replay());
      const cells = listCells(result);
      const { problemIdentity } = result.current;

      expect(cells).toEqual(initial.problem.givens.cells);
      expect(problemIdentity).toEqual(initial.identity);
    });
  });

  describe("残り1マスの問題を渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useTakuzuPlay(difficulty, lastCellProblem),
      ));
    });

    test("最後のマスを解のとおりに置くと完成演出へ進み、遊んだ問題の作業の量で結果を作ること", () => {
      act(() => result.current.placeCell(firstEmptyCellIndex, lastCellTile));
      const {
        progress: currentProgress,
        completedAt,
        result: playResult,
      } = result.current;

      expect(currentProgress).toBe("clearing");
      expect(completedAt).not.toBeNull();
      expect(playResult).toMatchObject({
        correctionCount: 0,
        restartCount: 0,
        undoCount: 0,
        inputCount: 1,
        workload: lastCellProblem.workload,
      });
    });
  });

  describe("クリアした盤面を読み戻した場合", () => {
    const clearedSession = placeTakuzuSessionCell(
      createTakuzuSession(lastCellProblem.problem, startedAt),
      firstEmptyCellIndex,
      lastCellTile,
      2_000,
    );
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastCellProblem, clearedSession);
    });

    test("同じ問題をもう一度始めると初期配置のプレイ中へ戻ること", () => {
      act(() => result.current.replay());
      const {
        progress: currentProgress,
        cells,
        result: playResult,
        problemIdentity,
      } = result.current;

      expect(currentProgress).toBe("playing");
      expect(cells[firstEmptyCellIndex]?.cell).toBeNull();
      expect(playResult).toBeNull();
      expect(problemIdentity).toEqual(initial.identity);
    });
  });
});
