import { act, cleanup, renderHook } from "@testing-library/react";

import {
  _private,
  createFleetPuzzleOperation,
  useFleetPuzzlePlay,
} from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import { selectFleetPuzzleProblemForDifficulty } from "@/games/fleet-puzzle/problem-selection";
import {
  createFleetPuzzleSession,
  type FleetPuzzleSession,
  paintFleetPuzzleSessionStroke,
} from "@/games/fleet-puzzle/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";

type HookResult = { current: ReturnType<typeof useFleetPuzzlePlay> };

const { createPlayState, CLEAR_CONFIRMATION_DELAY_MS } = _private;

const difficulty = "1";
/** 6×6。20 は船の左端、12 は海として最初から見えている。 */
const initial = selectFleetPuzzleProblemForDifficulty(difficulty, "play");
const problemId = createProblemId(initial.identity);
const solvingCells = [1, 2, 3, 5, 17, 18, 21, 24, 32] as const;
const lastSolvingCell = 32;
const startedAt = 1_000;
const freshSession = createFleetPuzzleSession(initial.problem, startedAt);
const lastCellSession = solvingCells
  .slice(0, -1)
  .reduce(
    (session, cellIndex) =>
      paintFleetPuzzleSessionStroke(session, [cellIndex], 2_000),
    freshSession,
  );

function renderPlay(
  session: FleetPuzzleSession,
  strokeCellIndices: readonly number[] | null = null,
): HookResult {
  savePlayState("fleet-puzzle", problemId, {
    ...createPlayState(initial, startedAt),
    session,
    strokeCellIndices,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() =>
    useFleetPuzzlePlay(difficulty, initial, undefined, problemId),
  ).result;
}

function press(result: HookResult, cellIndex: number): void {
  act(() => {
    result.current.traceStroke([cellIndex]);
    result.current.endStroke();
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.sessionStorage.clear();
});

describe("createFleetPuzzleOperation", () => {
  const cases = [
    ["船を置いた", [null, null], ["ship", "ship"], "ship-placed", [0, 1]],
    ["海を付けた", ["ship", null], ["water", null], "water-placed", [0]],
    ["空白にした", ["water", "water"], ["water", null], "emptied", [1]],
  ] as const;

  test.each(cases)(
    "%s ことと、変わったマスを返すこと",
    (_, before, after, type, cellIndices) => {
      const operation = createFleetPuzzleOperation(3, before, after);

      expect(operation).toEqual({ id: 3, type, cellIndices });
    },
  );

  test("変わったマスが無ければ null を返すこと", () => {
    const operation = createFleetPuzzleOperation(3, ["ship"], ["ship"]);

    expect(operation).toBeNull();
  });
});

describe("useFleetPuzzlePlay", () => {
  describe("始めたばかりの場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(freshSession);
    });

    test("なぞっている間は、塗った盤面を見せて知らせ、まだ1手にしないこと", () => {
      act(() => result.current.traceStroke([6, 7, 8]));
      const { marks, operation, canUndo } = result.current;

      expect(marks.slice(6, 9)).toEqual(["ship", "ship", "ship"]);
      expect(operation).toMatchObject({
        type: "ship-placed",
        cellIndices: [6, 7, 8],
      });
      expect(canUndo).toBe(false);
    });

    test("見えているマスを押しても知らせないこと", () => {
      press(result, 20);
      const { operation, canUndo } = result.current;

      expect(operation).toBeNull();
      expect(canUndo).toBe(false);
    });

    test("船の数が合っている行の数字を押すと、海を付けたことを知らせること", () => {
      act(() => result.current.fillLineWater({ axis: "row", index: 1 }));
      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "water-placed",
        cellIndices: [6, 7, 8, 9, 10, 11],
      });
    });
  });

  describe("なぞっている途中の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(freshSession);
      act(() => result.current.traceStroke([6, 7, 8]));
    });

    test("指を離すと1手にし、待った1回で全部戻すこと", () => {
      act(() => result.current.endStroke());
      act(() => result.current.undo());
      const { marks, session } = result.current;

      expect(marks).toEqual(freshSession.puzzleState);
      expect(session.undoCount).toBe(1);
    });

    test("なぞりをやめると、盤面を変えないこと", () => {
      act(() => result.current.cancelStroke());
      const { marks, canUndo } = result.current;

      expect(marks).toEqual(freshSession.puzzleState);
      expect(canUndo).toBe(false);
    });
  });

  describe("なぞりの途中で保存したプレイを開き直した場合", () => {
    test("離していないなぞりを盤面に残さないこと", () => {
      const first = renderPlay(freshSession);
      act(() => first.current.traceStroke([6, 7, 8]));

      const { result } = renderHook(() =>
        useFleetPuzzlePlay(difficulty, initial, undefined, problemId),
      );

      expect(result.current.marks).toEqual(freshSession.puzzleState);
    });
  });

  describe("最後の船の1マスを押した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(lastCellSession);
      press(result, lastSolvingCell);
    });

    test("次の指を待つ間は、まだクリアにしないこと", () => {
      act(() => vi.advanceTimersByTime(CLEAR_CONFIRMATION_DELAY_MS - 1));
      const { progress } = result.current;

      expect(progress).toBe("playing");
    });

    test("次の指が来なければ、待った時間を含めずに結果を作って完成演出へ進むこと", () => {
      const { pendingClear } = result.current.session;
      act(() => vi.advanceTimersByTime(CLEAR_CONFIRMATION_DELAY_MS));
      const { progress, completedAt, result: playResult } = result.current;

      expect(progress).toBe("clearing");
      expect(completedAt).toBe(pendingClear?.solvedAt);
      expect(playResult?.workload).toEqual(initial.workload);
    });

    test("続けて同じマスを押すと、海にしてクリアにしないこと", () => {
      act(() => result.current.traceStroke([lastSolvingCell]));
      act(() => vi.advanceTimersByTime(CLEAR_CONFIRMATION_DELAY_MS));
      act(() => result.current.endStroke());
      act(() => vi.advanceTimersByTime(CLEAR_CONFIRMATION_DELAY_MS));
      const { marks, progress } = result.current;

      expect(marks[lastSolvingCell]).toBe("water");
      expect(progress).toBe("playing");
    });

    test("ほかのマスを押すと、そのマスを変えずに完成演出へ進むこと", () => {
      press(result, 6);
      const { marks, progress } = result.current;

      expect(marks[6]).toBeNull();
      expect(progress).toBe("clearing");
    });
  });

  describe("完成演出の間の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(lastCellSession);
      press(result, lastSolvingCell);
      act(() => vi.advanceTimersByTime(CLEAR_CONFIRMATION_DELAY_MS));
    });

    test("盤面の操作を受け付けないこと", () => {
      press(result, 6);
      const { marks } = result.current;

      expect(marks[6]).toBeNull();
    });

    test("完成演出を終えると結果へ進むこと", () => {
      act(() => result.current.completeClearAnimation());
      const { progress } = result.current;

      expect(progress).toBe("result");
    });

    test("リセットで同じ問題を最初の盤面から始めること", () => {
      act(() => result.current.replay());
      const { progress, marks, problemIdentity } = result.current;

      expect(progress).toBe("playing");
      expect(marks).toEqual(freshSession.puzzleState);
      expect(problemIdentity).toEqual(initial.identity);
    });
  });

  describe("マスを置いた後の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(lastCellSession);
    });

    test("盤面を戻すと、見えているマスだけの盤面にすること", () => {
      act(() => result.current.restart());
      const { marks, canRestart } = result.current;

      expect(marks).toEqual(freshSession.puzzleState);
      expect(canRestart).toBe(false);
    });
  });
});
