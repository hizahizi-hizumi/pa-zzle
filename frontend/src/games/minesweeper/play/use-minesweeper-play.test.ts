import { createProblemId } from "@pa-zzle/shared/problem-id";
import {
  act,
  cleanup,
  type RenderHookResult,
  renderHook,
} from "@testing-library/react";
import { isInMinesweeperDifficultyBoardRange } from "@/games/minesweeper/difficulty";
import {
  _private,
  type MinesweeperOperation,
  useMinesweeperPlay,
} from "@/games/minesweeper/play/use-minesweeper-play";
import { restoreMinesweeperProblemWithoutAnalysis } from "@/games/minesweeper/problem/generator";
import {
  listMinesweeperPoolEntries,
  toMinesweeperPoolIdentity,
} from "@/games/minesweeper/problem/problem-pool";
import {
  createMinesweeperSession,
  getMinesweeperSessionVisibleCells,
  type MinesweeperSession,
  revealMinesweeperSessionCell,
  toggleMinesweeperSessionFlag,
} from "@/games/minesweeper/session/session";
import { savePlayState } from "@/games/play-state-persistence";

afterEach(cleanup);

type MinesweeperPlayHook = RenderHookResult<
  ReturnType<typeof useMinesweeperPlay>,
  unknown
>;

const { createPlayState } = _private;

describe("useMinesweeperPlay", () => {
  describe("難易度だけを渡した場合", () => {
    let hook: MinesweeperPlayHook;

    beforeEach(() => {
      hook = renderHook(() => useMinesweeperPlay("3"));
    });

    test("seedを生成してその難易度の問題集から選んだ問題を始めること", () => {
      const play = hook.result.current;

      expect(play.problemIdentity.seed).not.toBe("");
      expect(
        isInMinesweeperDifficultyBoardRange(
          "3",
          play.problemIdentity.conditions,
        ),
      ).toBe(true);
      expect([play.rows, play.columns, play.mineCount]).toEqual([
        play.problemIdentity.conditions.rows,
        play.problemIdentity.conditions.columns,
        play.problemIdentity.conditions.mineCount,
      ]);
      expect(play.status).toBe("playing");
    });
  });

  describe("復元した問題を渡した場合", () => {
    const identity = toMinesweeperPoolIdentity(
      "5",
      listMinesweeperPoolEntries("5")[0]!,
    );
    const restored = restoreMinesweeperProblemWithoutAnalysis(identity);
    const { problem } = restored;
    const problemId = createProblemId(identity);
    const initialRevealedCellIndices = [
      ...problem.initialRevealedCellIndices,
    ].sort((left, right) => left - right);
    const hiddenSafeCellIndices = Array.from(
      { length: problem.board.rows * problem.board.columns },
      (_, cellIndex) => cellIndex,
    ).filter(
      (cellIndex) =>
        !problem.board.mineCellIndices.includes(cellIndex) &&
        !initialRevealedCellIndices.includes(cellIndex),
    );
    const hiddenSafeCellIndex = hiddenSafeCellIndices[0]!;
    const hiddenMineCellIndex = problem.board.mineCellIndices[0]!;
    const initialVisibleCells = getMinesweeperSessionVisibleCells(
      createMinesweeperSession(problem, 1),
    );

    function stepMine(startedAt: number): MinesweeperSession {
      return revealMinesweeperSessionCell(
        createMinesweeperSession(problem, startedAt),
        hiddenMineCellIndex,
        startedAt,
      );
    }

    function revealUntilLast(session: MinesweeperSession): {
      beforeLast: MinesweeperSession;
      lastCellIndex: number;
    } {
      let current = session;
      let beforeLast = session;
      let lastCellIndex = -1;
      for (const cellIndex of hiddenSafeCellIndices) {
        const next = revealMinesweeperSessionCell(
          current,
          cellIndex,
          current.startedAt,
        );
        if (next !== current) {
          beforeLast = current;
          lastCellIndex = cellIndex;
          current = next;
        }
      }
      return { beforeLast, lastCellIndex };
    }
    function renderRestoredPlay(
      session: MinesweeperSession,
      operation: MinesweeperOperation | null = null,
    ): MinesweeperPlayHook {
      savePlayState("minesweeper", problemId, {
        ...createPlayState(restored, session.startedAt),
        session,
        operation,
      } satisfies ReturnType<typeof createPlayState>);
      return renderHook(() =>
        useMinesweeperPlay("5", restored, undefined, problemId),
      );
    }

    describe("初期開示の盤面の場合", () => {
      let hook: MinesweeperPlayHook;

      beforeEach(() => {
        hook = renderHook(() => useMinesweeperPlay("5", restored));
      });

      test("その問題を初期開示から始めること", () => {
        const play = hook.result.current;

        expect(play.problemIdentity).toEqual(identity);
        expect(
          play.visibleCells.flatMap((cell, cellIndex) =>
            cell.state === "revealed" ? [cellIndex] : [],
          ),
        ).toEqual(initialRevealedCellIndices);
      });

      test("マスを開くと、開いたマスの数を操作の知らせとして返すこと", () => {
        act(() => hook.result.current.revealCell(hiddenSafeCellIndex));
        const play = hook.result.current;
        const openedCellCount = play.visibleCells.filter(
          (cell, cellIndex) =>
            cell.state === "revealed" &&
            initialVisibleCells[cellIndex]?.state !== "revealed",
        ).length;

        expect(play.operation).toMatchObject({
          type: "cells-opened",
          cellIndex: hiddenSafeCellIndex,
          openedCellCount,
        });
      });

      test("盤面が変わらない操作では操作の知らせを返さないこと", () => {
        act(() =>
          hook.result.current.revealCell(initialRevealedCellIndices[0]!),
        );
        const { operation } = hook.result.current;

        expect(operation).toBeNull();
      });

      test("旗を立てると、旗を立てたことを操作の知らせとして返すこと", () => {
        act(() => hook.result.current.toggleFlag(hiddenSafeCellIndex));
        const { operation } = hook.result.current;

        expect(operation).toMatchObject({
          type: "flag-placed",
          cellIndex: hiddenSafeCellIndex,
        });
      });

      test("地雷を踏むと、プレイを続けてミスを数えること", () => {
        act(() => hook.result.current.revealCell(hiddenMineCellIndex));
        const play = hook.result.current;

        expect(play.status).toBe("playing");
        expect(play.mistakeCount).toBe(1);
        expect(play.visibleCells[hiddenMineCellIndex]).toEqual({
          state: "steppedMine",
        });
      });

      test("地雷を踏むと、踏んだ地雷の数を操作の知らせとして返すこと", () => {
        act(() => hook.result.current.revealCell(hiddenMineCellIndex));
        const { operation } = hook.result.current;

        expect(operation).toMatchObject({
          type: "mine-stepped",
          cellIndex: hiddenMineCellIndex,
          steppedMineCount: 1,
          openedCellCount: 0,
        });
      });

      test("別の問題で同じ難易度の異なる問題を始めること", () => {
        act(() => hook.result.current.startNewProblem());
        const play = hook.result.current;

        expect(play.problemIdentity.seed).not.toBe(identity.seed);
        expect(
          isInMinesweeperDifficultyBoardRange(
            "5",
            play.problemIdentity.conditions,
          ),
        ).toBe(true);
      });

      describe("旗を立てた場合", () => {
        let firstId: number | undefined;

        beforeEach(() => {
          act(() => hook.result.current.toggleFlag(hiddenSafeCellIndex));
          firstId = hook.result.current.operation?.id;
        });

        test("同じマスの旗を外すと、前の知らせと別の id で知らせること", () => {
          act(() => hook.result.current.toggleFlag(hiddenSafeCellIndex));
          const { operation } = hook.result.current;

          expect(operation?.id).not.toBe(firstId);
        });
      });
    });

    describe("旗を立てた盤面の場合", () => {
      const flagPlaced: MinesweeperOperation = {
        id: 0,
        type: "flag-placed",
        cellIndex: hiddenSafeCellIndex,
      };
      let hook: MinesweeperPlayHook;

      beforeEach(() => {
        hook = renderRestoredPlay(
          toggleMinesweeperSessionFlag(
            createMinesweeperSession(problem, Date.now()),
            hiddenSafeCellIndex,
          ),
          flagPlaced,
        );
      });

      test("開き直して最初の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
        act(() => hook.result.current.toggleFlag(hiddenSafeCellIndex));
        const { operation } = hook.result.current;

        expect(operation).toMatchObject({ type: "flag-removed" });
        expect(operation?.id).not.toBe(flagPlaced.id);
      });

      test("同じマスの旗を外すと、旗を外したことを操作の知らせとして返すこと", () => {
        act(() => hook.result.current.toggleFlag(hiddenSafeCellIndex));
        const { operation } = hook.result.current;

        expect(operation).toMatchObject({
          type: "flag-removed",
          cellIndex: hiddenSafeCellIndex,
        });
      });
    });

    describe("旗に切り替えている場合", () => {
      let hook: MinesweeperPlayHook;

      beforeEach(() => {
        hook = renderRestoredPlay(
          createMinesweeperSession(problem, Date.now()),
        );
        act(() => hook.result.current.changeInputMode("flag"));
      });

      test("画面を離れて戻っても、旗のまま続けること", () => {
        hook.unmount();
        const reopened = renderHook(() =>
          useMinesweeperPlay("5", restored, undefined, problemId),
        );

        expect(reopened.result.current.inputMode).toBe("flag");
      });

      test.each([
        ["リセット", "replay"],
        ["別の問題", "startNewProblem"],
      ] as const)("「%s」で、開くに戻すこと", (_, operation) => {
        act(() => hook.result.current[operation]());
        const { inputMode } = hook.result.current;

        expect(inputMode).toBe("reveal");
      });
    });

    describe("切り替えを持たない保存が残っている場合", () => {
      const session = stepMine(Date.now());

      beforeEach(() => {
        const { inputMode: _inputMode, ...saved } = createPlayState(
          restored,
          session.startedAt,
        );
        savePlayState("minesweeper", problemId, { ...saved, session });
      });

      test("盤面を捨てずに、開くから続けること", () => {
        const { result } = renderHook(() =>
          useMinesweeperPlay("5", restored, undefined, problemId),
        );
        const { inputMode, mistakeCount } = result.current;

        expect(inputMode).toBe("reveal");
        expect(mistakeCount).toBe(1);
      });
    });

    describe("地雷を踏んだ盤面の場合", () => {
      let hook: MinesweeperPlayHook;

      beforeEach(() => {
        hook = renderRestoredPlay(stepMine(Date.now()));
      });

      test("リセットで同じ問題を、ミスを数え直した初期状態の新しいプレイとして始めること", () => {
        act(() => hook.result.current.replay());
        const play = hook.result.current;

        expect(play.problemIdentity).toEqual(identity);
        expect(play.visibleCells).toEqual(initialVisibleCells);
        expect(play.status).toBe("playing");
        expect(play.operation).toBeNull();
        expect(play.mistakeCount).toBe(0);
      });
    });

    describe("地雷を1つ踏んでから、安全なマスを最後の1回を残して開いた盤面の場合", () => {
      let hook: MinesweeperPlayHook;
      let lastCellIndex: number;

      beforeEach(() => {
        const untilLast = revealUntilLast(stepMine(Date.now()));
        lastCellIndex = untilLast.lastCellIndex;
        hook = renderRestoredPlay(untilLast.beforeLast);
      });

      test("残りを開くとクリアして、最終盤面を見せる段階へ進むこと", () => {
        act(() => hook.result.current.revealCell(lastCellIndex));
        const { status, progress } = hook.result.current;

        expect(status).toBe("cleared");
        expect(progress).toBe("clearing");
      });

      test("残りを開くと、ミスを反映した評価を結果として返すこと", () => {
        act(() => hook.result.current.revealCell(lastCellIndex));
        const { result, mineCount } = hook.result.current;

        expect(result?.mistakeCount).toBe(1);
        expect(result?.mineCount).toBe(mineCount);
        expect(result?.score.breakdown.accuracy).toBe(45);
        expect(result?.timeDeltaMs).toBe(
          (result?.elapsedMs ?? 0) - (result?.speedRule.fullScoreMs ?? 0),
        );
      });
    });

    describe("クリアした盤面の場合", () => {
      let hook: MinesweeperPlayHook;

      beforeEach(() => {
        const { beforeLast, lastCellIndex } = revealUntilLast(
          stepMine(Date.now()),
        );
        hook = renderRestoredPlay(
          revealMinesweeperSessionCell(
            beforeLast,
            lastCellIndex,
            beforeLast.startedAt,
          ),
        );
      });

      test("リセットでプレイ中へ戻ること", () => {
        act(() => hook.result.current.replay());
        const { progress, result } = hook.result.current;

        expect(progress).toBe("playing");
        expect(result).toBeNull();
      });
    });
  });
});
