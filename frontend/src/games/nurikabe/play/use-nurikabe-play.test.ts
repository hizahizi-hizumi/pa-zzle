import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { NurikabeOperation } from "@/games/nurikabe/play/stroke-operation";
import {
  _private,
  useNurikabePlay,
} from "@/games/nurikabe/play/use-nurikabe-play";
import {
  encodeNurikabePoolEntry,
  toNurikabePooledProblem,
} from "@/games/nurikabe/problem/problem-pool";
import {
  createInitialNurikabeBoard,
  parseNurikabeClueRows,
  parseNurikabePosition,
} from "@/games/nurikabe/puzzle/board";
import {
  createNurikabeSession,
  endNurikabeSessionStroke,
  NURIKABE_NOTICE_DELAY_MS,
  type NurikabeSession,
  startNurikabeSessionStroke,
} from "@/games/nurikabe/session/session";
import { savePlayState } from "@/games/play-state-persistence";

type HookResult = { current: ReturnType<typeof useNurikabePlay> };

const { createPlayState } = _private;

const difficulty = "1";
const startedAt = 1_000;
const pooled = toNurikabePooledProblem(
  encodeNurikabePoolEntry(parseNurikabeClueRows(["2..", "...", "1.1"]), {
    roundCount: 4,
    hardRoundCount: 0,
  }),
);
const problemId = createProblemId(pooled.identity);
const clueCellIndex = 0;
const blankCellIndex = 1;
const initialSession = createNurikabeSession(pooled.problem, startedAt);

function createSessionAt(rows: readonly string[]): NurikabeSession {
  return { ...initialSession, puzzleState: parseNurikabePosition(rows).board };
}

function tap(session: NurikabeSession, cellIndex: number, operatedAt: number) {
  return endNurikabeSessionStroke(
    startNurikabeSessionStroke(session, cellIndex, "primary", operatedAt),
    operatedAt,
  );
}

function renderRestoredPlay(
  session: NurikabeSession,
  operation: NurikabeOperation | null = null,
): HookResult {
  savePlayState("nurikabe", problemId, {
    ...createPlayState(pooled, startedAt),
    session,
    operation,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() => useNurikabePlay(difficulty, pooled, problemId))
    .result;
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useNurikabePlay", () => {
  describe("問題を渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useNurikabePlay(difficulty, pooled, problemId),
      ));
    });

    test("渡した問題の数字だけがある盤面でプレイを始めること", () => {
      const { width, height, cells, operation, problemIdentity } =
        result.current;

      expect([width, height]).toEqual([3, 3]);
      expect(cells.map(({ clue }) => clue)).toEqual(pooled.problem.clues);
      expect(cells.map(({ cell }) => cell)).toEqual(
        createInitialNurikabeBoard(pooled.problem).cells,
      );
      expect(operation).toBeNull();
      expect(problemIdentity).toEqual(pooled.identity);
    });

    test("空白を押すと壁を塗り、塗ったマスを知らせること", () => {
      act(() => result.current.startStroke(blankCellIndex, "primary"));
      const { cells, operation } = result.current;

      expect(cells[blankCellIndex]?.cell).toBe("sea");
      expect(operation).toMatchObject({
        type: "painted",
        cell: "sea",
        lastCellIndex: blankCellIndex,
        cellCount: 1,
      });
    });

    describe("空白を押してなぞり始めた場合", () => {
      beforeEach(() => {
        act(() => result.current.startStroke(3, "primary"));
      });

      test("続けて入った空白に壁を塗って知らせること", () => {
        act(() => result.current.extendStroke([4, 5]));
        const { cells, operation } = result.current;

        expect(cells.slice(3, 6).map(({ cell }) => cell)).toEqual([
          "sea",
          "sea",
          "sea",
        ]);
        expect(operation).toMatchObject({ type: "painted", lastCellIndex: 5 });
      });

      test("なぞりを終えた後は、入ったマスを塗らないこと", () => {
        act(() => result.current.endStroke());
        act(() => result.current.extendStroke([4]));
        const { cells } = result.current;

        expect(cells[4]?.cell).toBe("blank");
      });
    });
  });

  describe("空白に壁を塗った盤面を読み戻した場合", () => {
    const painted: NurikabeOperation = {
      id: 0,
      type: "painted",
      cell: "sea",
      lastCellIndex: blankCellIndex,
      cellCount: 1,
    };
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        tap(initialSession, blankCellIndex, startedAt),
        painted,
      );
    });

    test("次の操作を、読み戻した知らせと別の番号で知らせること", () => {
      act(() => result.current.startStroke(2, "primary"));
      const { operation } = result.current;

      expect(operation).toMatchObject({ type: "painted", lastCellIndex: 2 });
      expect(operation?.id).not.toBe(painted.id);
    });

    test("壁を押すと、離したときに空白へ戻して知らせること", () => {
      act(() => result.current.startStroke(blankCellIndex, "primary"));
      const pressed = result.current;
      act(() => result.current.endStroke());
      const { cells, operation } = result.current;

      expect(pressed.cells[blankCellIndex]?.cell).toBe("sea");
      expect(pressed.operation).toEqual(painted);
      expect(cells[blankCellIndex]?.cell).toBe("blank");
      expect(operation).toMatchObject({ type: "painted", cell: "blank" });
    });

    test("壁を押している間に指を取られると、壁のまま残すこと", () => {
      act(() => result.current.startStroke(blankCellIndex, "primary"));
      act(() => result.current.cancelStroke());
      const { cells, operation } = result.current;

      expect(cells[blankCellIndex]?.cell).toBe("sea");
      expect(operation).toEqual(painted);
    });

    test("待ったで、塗ったばかりの壁を数えずに取り消し、操作の知らせを消すこと", () => {
      act(() => result.current.undo());
      const { cells, seaErasureCount, operation } = result.current;

      expect(cells[blankCellIndex]?.cell).toBe("blank");
      expect(seaErasureCount).toBe(0);
      expect(operation).toBeNull();
    });

    test("盤面を戻すと、数字だけの盤面にして操作の知らせを消すこと", () => {
      act(() => result.current.restart());
      const { cells, canRestart, operation } = result.current;

      expect(cells[blankCellIndex]?.cell).toBe("blank");
      expect(canRestart).toBe(false);
      expect(operation).toBeNull();
    });

    test("リセットで、同じ問題を新しいプレイとして始めること", () => {
      act(() => result.current.replay());
      const { cells, seaErasureCount, canUndo, problemIdentity } =
        result.current;

      expect(cells[blankCellIndex]?.cell).toBe("blank");
      expect(seaErasureCount).toBe(0);
      expect(canUndo).toBe(false);
      expect(problemIdentity).toEqual(pooled.identity);
    });
  });

  describe("庭の印を付ける切り替えをオンにした場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        tap(initialSession, blankCellIndex, startedAt),
      );
      act(() => result.current.toggleIslandInput());
    });

    test("空白を押すと、庭の印を付けたことを知らせること", () => {
      act(() => result.current.startStroke(3, "primary"));
      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "painted",
        cell: "island",
        lastCellIndex: 3,
      });
    });

    test("もう一度切り替えると、オフに戻すこと", () => {
      act(() => result.current.toggleIslandInput());
      const { inputMode } = result.current;

      expect(inputMode).toBe("sea");
    });

    test("待ったではオンのままにすること", () => {
      act(() => result.current.undo());
      const { inputMode } = result.current;

      expect(inputMode).toBe("island");
    });

    test.each(["restart", "replay"] as const)(
      "%s でオフに戻すこと",
      (operation) => {
        act(() => result.current[operation]());
        const { inputMode } = result.current;

        expect(inputMode).toBe("sea");
      },
    );

    test("開き直しても、オンのまま続けること", () => {
      const { result: reopened } = renderHook(() =>
        useNurikabePlay(difficulty, pooled, problemId),
      );
      const { inputMode } = reopened.current;

      expect(inputMode).toBe("island");
    });
  });

  describe("なぞりの途中で庭の印を付ける切り替えを押した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initialSession);
      act(() => result.current.startStroke(3, "primary"));
    });

    test("なぞりをそこまでで終え、続く指の動きで盤面を変えないこと", () => {
      act(() => {
        result.current.toggleIslandInput();
        result.current.extendStroke([4]);
        result.current.endStroke();
      });
      const { cells } = result.current;

      expect([cells[3]?.cell, cells[4]?.cell]).toEqual(["sea", "blank"]);
    });
  });

  describe("庭の印を付ける切り替えを持たない保存を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      const { inputMode: _inputMode, ...saved } = createPlayState(
        pooled,
        startedAt,
      );
      savePlayState("nurikabe", problemId, {
        ...saved,
        session: tap(initialSession, blankCellIndex, startedAt),
      });
      ({ result } = renderHook(() =>
        useNurikabePlay(difficulty, pooled, problemId),
      ));
    });

    test("盤面を捨てずに、オフから続けること", () => {
      const { cells, inputMode } = result.current;

      expect(cells[blankCellIndex]?.cell).toBe("sea");
      expect(inputMode).toBe("sea");
    });
  });

  describe("塗ってあった壁を消したことを、前の形で持つ保存を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      const {
        lastTouchedCell: _lastTouchedCell,
        settledStepCount: _settledStepCount,
        ...session
      } = initialSession;
      const painted = tap(initialSession, blankCellIndex, startedAt);
      savePlayState("nurikabe", problemId, {
        ...createPlayState(pooled, startedAt),
        session: {
          ...session,
          history: [initialSession.puzzleState, painted.puzzleState],
          editingCell: {
            cellIndex: blankCellIndex,
            cellBeforeEditing: "sea",
            lastPressedAt: startedAt,
            undoable: true,
          },
        },
      });
      ({ result } = renderHook(() =>
        useNurikabePlay(difficulty, pooled, problemId),
      ));
    });

    test("消した壁の数を保って続けること", () => {
      const { cells, seaErasureCount } = result.current;

      expect(cells[blankCellIndex]?.cell).toBe("blank");
      expect(seaErasureCount).toBe(1);
    });

    test("待ったで壁に戻すと、数から外すこと", () => {
      act(() => result.current.undo());
      const { cells, seaErasureCount } = result.current;

      expect(cells[blankCellIndex]?.cell).toBe("sea");
      expect(seaErasureCount).toBe(0);
    });
  });

  describe("なぞった後の、続けて押したマスを前の形で持たない保存を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      const {
        lastTouchedCell: _lastTouchedCell,
        settledStepCount: _settledStepCount,
        ...session
      } = tap(initialSession, blankCellIndex, startedAt);
      savePlayState("nurikabe", problemId, {
        ...createPlayState(pooled, startedAt),
        session: { ...session, editingCell: null },
      });
      ({ result } = renderHook(() =>
        useNurikabePlay(difficulty, pooled, problemId),
      ));
    });

    test("盤面を捨てずに続けること", () => {
      const { cells } = result.current;

      expect(cells[blankCellIndex]?.cell).toBe("sea");
    });
  });

  describe("空白を壁にしたばかりのマスで、2を1マスに閉じ込めた場合", () => {
    const pressedAt = 10_000;
    let result: HookResult;

    beforeEach(() => {
      vi.useFakeTimers({
        now: pressedAt,
        toFake: ["Date", "setTimeout", "clearTimeout"],
      });
      result = renderRestoredPlay(
        tap(createSessionAt(["2..", "#..", "1.1"]), blankCellIndex, pressedAt),
      );
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("操作しなくても、知らせを控える時間が過ぎたらルールの違反を知らせること", () => {
      const violatingBefore = result.current.cells.map(
        ({ violating }) => violating,
      );
      act(() => vi.advanceTimersByTime(NURIKABE_NOTICE_DELAY_MS));
      const violatingAfter = result.current.cells.map(
        ({ violating }) => violating,
      );

      expect(violatingBefore).not.toContain(true);
      expect(violatingAfter[clueCellIndex]).toBe(true);
    });
  });

  describe("残り1マスを塗ると解ける盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(createSessionAt(["2.#", "##.", "1#1"]));
    });

    test("最後の壁を塗ると完成演出へ進み、遊んだ問題の作業の量で結果を作ること", () => {
      act(() => result.current.startStroke(5, "primary"));
      const { progress, completedAt, result: playResult } = result.current;

      expect(progress).toBe("clearing");
      expect(completedAt).not.toBeNull();
      expect(playResult).toMatchObject({
        seaErasureCount: 0,
        strokeCount: 1,
        workload: pooled.workload,
      });
    });

    describe("完成演出中の場合", () => {
      beforeEach(() => {
        act(() => result.current.startStroke(5, "primary"));
      });

      test("庭の印を付ける切り替えを受け付けないこと", () => {
        act(() => result.current.toggleIslandInput());
        const { inputMode } = result.current;

        expect(inputMode).toBe("sea");
      });

      test("完成演出を終えると結果へ進むこと", () => {
        act(() => result.current.completeClearAnimation());
        const { progress } = result.current;

        expect(progress).toBe("result");
      });
    });
  });
});
