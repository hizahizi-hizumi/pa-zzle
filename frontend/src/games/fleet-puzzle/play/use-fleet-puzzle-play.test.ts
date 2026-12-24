import { act, cleanup, renderHook } from "@testing-library/react";

import { SETTLE_DELAY_MS } from "@/games/fleet-puzzle/play/settle-delay";
import {
  _private,
  useFleetPuzzlePlay,
} from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import { toFleetPuzzlePooledProblem } from "@/games/fleet-puzzle/problem/problem-pool";
import { selectFleetPuzzleProblemForDifficulty } from "@/games/fleet-puzzle/problem-selection";
import { createInitialFleetPuzzleMarks } from "@/games/fleet-puzzle/puzzle/board";
import {
  createFleetPuzzlePress,
  type FleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import {
  createFleetPuzzleSession,
  type FleetPuzzleSession,
  paintFleetPuzzleSessionStroke,
} from "@/games/fleet-puzzle/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import { createProblemSeed } from "@/games/problem-seed";

vi.mock("@/games/problem-seed", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/problem-seed")>()),
  createProblemSeed: vi.fn(),
}));

type HookResult = { current: ReturnType<typeof useFleetPuzzlePlay> };

const { createPlayState } = _private;

const difficulty = "1";
/** 6×6。20 は船の左端、12 は海として最初から見えている。 */
const initial = toFleetPuzzlePooledProblem([
  1000000,
  "6x6|322111|401311|213202|............~.......L...............",
  "a",
  "p",
  1,
  1,
  0,
  0,
]);
const problemId = createProblemId(initial.identity);
const solvingCells = [1, 2, 3, 5, 17, 18, 21, 24, 32] as const;
const lastSolvingCell = 32;
const startedAt = 1_000;
const freshSession = createFleetPuzzleSession(initial.problem, startedAt);
const lastCellSession = solvingCells
  .slice(0, -1)
  .reduce(
    (session, cellIndex) =>
      paintFleetPuzzleSessionStroke(
        session,
        createFleetPuzzlePress(cellIndex),
        2_000,
      ),
    freshSession,
  );
const solvedAt = 5_000;
const waitingSession = paintFleetPuzzleSessionStroke(
  lastCellSession,
  createFleetPuzzlePress(lastSolvingCell),
  solvedAt,
);

function reopenPlay(): HookResult {
  return renderHook(() =>
    useFleetPuzzlePlay(difficulty, initial, undefined, problemId),
  ).result;
}

function renderPlay(
  session: FleetPuzzleSession,
  unsettledCellIndex: number | null = null,
): HookResult {
  savePlayState("fleet-puzzle", problemId, {
    ...createPlayState(initial, startedAt),
    session,
    unsettledCellIndex,
  } satisfies ReturnType<typeof createPlayState>);
  return reopenPlay();
}

function drag(cellIndices: readonly number[]): FleetPuzzleStroke {
  return { cellIndices, firstNeighborIndex: cellIndices[1] ?? null };
}

function press(result: HookResult, cellIndex: number): void {
  act(() => {
    result.current.traceStroke(createFleetPuzzlePress(cellIndex));
    result.current.endStroke();
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
  vi.mocked(createProblemSeed).mockReset();
});

describe("useFleetPuzzlePlay", () => {
  describe("難易度だけを渡した場合", () => {
    const seed = "use-fleet-puzzle-play";
    const selected = selectFleetPuzzleProblemForDifficulty(difficulty, seed);

    beforeEach(() => {
      vi.mocked(createProblemSeed).mockReturnValueOnce(seed);
    });

    test("seed で問題集から選んだ問題の、最初の盤面でプレイを始めること", () => {
      const { result } = renderHook(() => useFleetPuzzlePlay(difficulty));
      const { problemIdentity, marks, progress, operation } = result.current;

      expect(problemIdentity).toEqual(selected.identity);
      expect(marks).toEqual(
        createInitialFleetPuzzleMarks(selected.problem.board),
      );
      expect(progress).toBe("playing");
      expect(operation).toBeNull();
    });
  });

  describe("問題を選び直す場合", () => {
    const seed = "use-fleet-puzzle-play";
    const otherSeed = "use-fleet-puzzle-play-other";
    const selected = selectFleetPuzzleProblemForDifficulty(difficulty, seed);
    const other = selectFleetPuzzleProblemForDifficulty(difficulty, otherSeed);

    test("最初の新しい seed が今と同じ問題を指すなら、引き直して別の問題を始めること", () => {
      vi.mocked(createProblemSeed)
        .mockReturnValueOnce(seed)
        .mockReturnValueOnce(seed)
        .mockReturnValueOnce(otherSeed);
      const { result } = renderHook(() => useFleetPuzzlePlay(difficulty));
      const firstIdentity = result.current.problemIdentity;

      act(() => result.current.startNewProblem());
      const { problemIdentity, marks, progress } = result.current;

      expect(firstIdentity).toEqual(selected.identity);
      expect(problemIdentity).toEqual(other.identity);
      expect(marks).toEqual(createInitialFleetPuzzleMarks(other.problem.board));
      expect(progress).toBe("playing");
    });
  });

  describe("始めたばかりの場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(freshSession);
    });

    test("なぞっている間は、塗った盤面を見せて知らせ、まだ1手にしないこと", () => {
      act(() => result.current.traceStroke(drag([6, 7, 8])));
      const { marks, operation, canUndo } = result.current;

      expect(marks.slice(6, 9)).toEqual(["ship", "ship", "ship"]);
      expect(operation).toMatchObject({
        type: "ship-placed",
        cellIndices: [6, 7, 8],
      });
      expect(canUndo).toBe(false);
    });

    test("見えているマスを押すと、盤面を変えずに動かせないことを知らせること", () => {
      press(result, 20);
      const { operation, canUndo } = result.current;

      expect(operation).toMatchObject({ type: "given-pressed", cellIndex: 20 });
      expect(canUndo).toBe(false);
    });

    test("船の数が合っている行の数字を押すと、海を付けたことを知らせること", () => {
      act(() => result.current.pressLine({ axis: "row", index: 1 }));
      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "line-filled",
        line: { axis: "row", index: 1 },
        cellIndices: [6, 7, 8, 9, 10, 11],
      });
    });

    test("船の数が合っていない行の数字を押すと、盤面を変えずに断ったことを知らせること", () => {
      act(() => result.current.pressLine({ axis: "row", index: 0 }));
      const { operation, marks, canUndo } = result.current;

      expect(operation).toMatchObject({
        type: "line-rejected",
        line: { axis: "row", index: 0 },
      });
      expect(marks).toEqual(freshSession.puzzleState);
      expect(canUndo).toBe(false);
    });
  });

  describe("なぞっている途中の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(freshSession);
      act(() => result.current.traceStroke(drag([6, 7, 8])));
    });

    test("先へ伸ばすと、新しく塗ったマスだけを知らせること", () => {
      act(() => result.current.traceStroke(drag([6, 7, 8, 9])));
      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "ship-placed",
        cellIndices: [9],
      });
    });

    test("縮めて元へ戻ったマスは知らせず、前の知らせを保つこと", () => {
      act(() => result.current.traceStroke(drag([6, 7])));
      const { operation, marks } = result.current;

      expect(marks[8]).toBeNull();
      expect(operation).toMatchObject({
        type: "ship-placed",
        cellIndices: [6, 7, 8],
      });
    });

    test("始めのマスへ戻って別の向きへ折り返すと、新しく塗ったマスだけを知らせること", () => {
      act(() => result.current.traceStroke(drag([6, 12, 18])));
      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "ship-placed",
        cellIndices: [18],
      });
    });

    test("指を離すと1手にすること", () => {
      act(() => result.current.endStroke());
      const { marks, session } = result.current;

      expect(marks.slice(6, 9)).toEqual(["ship", "ship", "ship"]);
      expect(session.inputCount).toBe(1);
    });

    test("開き直すと、離していないなぞりを盤面に残さないこと", () => {
      const { marks } = reopenPlay().current;

      expect(marks).toEqual(freshSession.puzzleState);
    });

    test("なぞりをやめると、盤面を変えないこと", () => {
      act(() => result.current.cancelStroke());
      const { marks, canUndo } = result.current;

      expect(marks).toEqual(freshSession.puzzleState);
      expect(canUndo).toBe(false);
    });
  });

  describe("なぞりを終えた後の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(freshSession);
      act(() => {
        result.current.traceStroke(drag([6, 7, 8]));
        result.current.endStroke();
      });
    });

    test("開き直した後の操作を、開き直す前の知らせと別の番号で知らせること", () => {
      const operationBefore = result.current.operation;
      cleanup();
      const reopened = reopenPlay();

      act(() => reopened.current.pressLine({ axis: "row", index: 0 }));
      const { operation } = reopened.current;

      expect(operationBefore).not.toBeNull();
      expect(operation).toMatchObject({ type: "line-rejected" });
      expect(operation?.id).not.toBe(operationBefore?.id);
    });

    test("待った1回で全部戻し、知らせを消すこと", () => {
      act(() => result.current.undo());
      const { marks, session, operation } = result.current;

      expect(marks).toEqual(freshSession.puzzleState);
      expect(session.undoCount).toBe(1);
      expect(operation).toBeNull();
    });
  });

  describe("最後の船の1マスを押した後で開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(waitingSession, lastSolvingCell);
    });

    test("次の指を待つ間は、まだクリアにしないこと", () => {
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS - 1));
      const { progress } = result.current;

      expect(progress).toBe("playing");
    });

    test("次の指を待つ間も、解けた時刻で時間を止めて見せること", () => {
      const { elapsedMs } = result.current;

      expect(elapsedMs).toBe(solvedAt - startedAt);
    });

    test("次の指が来なければ、解けた時刻でクリアにして完成演出へ進むこと", () => {
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));
      const { progress, completedAt, result: playResult } = result.current;

      expect(progress).toBe("clearing");
      expect(completedAt).toBe(solvedAt);
      expect(playResult?.workload).toEqual(initial.workload);
    });

    test("続けて同じマスを押すと、海にしてクリアを待たないこと", () => {
      press(result, lastSolvingCell);
      const { marks, session } = result.current;

      expect(marks[lastSolvingCell]).toBe("water");
      expect(session.pendingClear).toBeNull();
    });

    test.each(["pagehide", "popstate"])(
      "%s で画面を離れるときは、待たずにクリアを残すこと",
      (eventType) => {
        window.dispatchEvent(new Event(eventType));
        const { progress, completedAt } = result.current;

        expect(progress).toBe("clearing");
        expect(completedAt).toBe(solvedAt);
      },
    );

    test("Navigation API があれば、画面が替わる前の navigate でクリアを残すこと", () => {
      cleanup();
      const navigation = new EventTarget();
      vi.stubGlobal("navigation", navigation);
      result = renderPlay(waitingSession, lastSolvingCell);

      act(() => {
        window.dispatchEvent(new Event("popstate"));
      });
      const afterPopstate = result.current.progress;
      navigation.dispatchEvent(new Event("navigate"));
      const { progress, completedAt } = result.current;

      expect(afterPopstate).toBe("playing");
      expect(progress).toBe("clearing");
      expect(completedAt).toBe(solvedAt);
    });

    test.each([
      ["待った", "undo"],
      ["盤面を戻す", "restart"],
    ] as const)(
      "%s を指で押し始めて離すまでに待つ時間が過ぎても、クリアにせず取り消せること",
      (_, action) => {
        act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS - 10));
        act(() => {
          window.dispatchEvent(new Event("pointerdown"));
        });
        act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS - 10));
        act(() => result.current[action]());
        act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));
        const { progress, marks } = result.current;

        expect(progress).toBe("playing");
        expect(marks[lastSolvingCell]).toBeNull();
      },
    );

    test("盤面の外を押しただけなら、待ち直してからクリアにすること", () => {
      act(() => {
        window.dispatchEvent(new Event("pointerdown"));
      });
      const waiting = result.current.progress;
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));
      const { progress } = result.current;

      expect(waiting).toBe("playing");
      expect(progress).toBe("clearing");
    });

    test("ほかのマスを押すと、そのマスを変えずに完成演出へ進むこと", () => {
      press(result, 6);
      const { marks, progress } = result.current;

      expect(marks[6]).toBeNull();
      expect(progress).toBe("clearing");
    });
  });

  describe("船を1マスだけ押した後の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(freshSession);
      press(result, 6);
    });

    test("次の指を待つ間は、船を見せたまま知らせに数えないこと", () => {
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS - 1));
      const { marks, settledMarks } = result.current;

      expect(marks[6]).toBe("ship");
      expect(settledMarks[6]).toBeNull();
    });

    test("次の指が来なければ、知らせに数えること", () => {
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));
      const { settledMarks } = result.current;

      expect(settledMarks[6]).toBe("ship");
    });

    test("ほかのマスを押すと、前の船をすぐ知らせに数えること", () => {
      act(() => result.current.traceStroke(createFleetPuzzlePress(7)));
      const { settledMarks } = result.current;

      expect(settledMarks[6]).toBe("ship");
    });
  });

  describe("置いた船を押している場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(
        paintFleetPuzzleSessionStroke(
          freshSession,
          createFleetPuzzlePress(6),
          2_000,
        ),
      );
      act(() => result.current.traceStroke(createFleetPuzzlePress(6)));
    });

    test("そこから伸ばす始めかもしれないので、指を離すまで変えずに見せること", () => {
      const { marks, operation } = result.current;

      expect(marks[6]).toBe("ship");
      expect(operation).toBeNull();
    });

    test("指を離すと海にして、知らせること", () => {
      act(() => result.current.endStroke());
      const { marks, operation } = result.current;

      expect(marks[6]).toBe("water");
      expect(operation).toMatchObject({
        type: "water-placed",
        cellIndices: [6],
      });
    });
  });

  describe("クリアを待つ間に、同じマスへ指を置いている場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(waitingSession, lastSolvingCell);
      act(() =>
        result.current.traceStroke(createFleetPuzzlePress(lastSolvingCell)),
      );
    });

    test("隣のマスから戻して離しても、待ち直してからクリアにすること", () => {
      act(() => {
        result.current.traceStroke({
          cellIndices: [lastSolvingCell],
          firstNeighborIndex: 26,
        });
        result.current.endStroke();
      });
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));
      const { progress, completedAt } = result.current;

      expect(progress).toBe("clearing");
      expect(completedAt).toBe(solvedAt);
    });

    test("待つ時間が過ぎても、指を離すまでクリアにしないこと", () => {
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));
      const { progress } = result.current;

      expect(progress).toBe("playing");
    });

    test("なぞりをやめても、待ち直す時間が過ぎるまではクリアにしないこと", () => {
      act(() => result.current.cancelStroke());
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS - 1));
      const { progress } = result.current;

      expect(progress).toBe("playing");
    });

    test("なぞりをやめると、待ち直してからクリアにすること", () => {
      act(() => result.current.cancelStroke());
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));
      const { progress, completedAt } = result.current;

      expect(progress).toBe("clearing");
      expect(completedAt).toBe(solvedAt);
    });
  });

  describe("完成演出の間の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(waitingSession, lastSolvingCell);
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));
    });

    test("クリアした手で決まった船を知らせないこと", () => {
      const { progress, shipDecision } = result.current;

      expect(progress).toBe("clearing");
      expect(shipDecision).toBeNull();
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

  describe("置くと船が決まるマスを押す場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(freshSession);
    });

    test("次の指を待つ時間が過ぎてから、置いた操作とは別に、決まった船を知らせること", () => {
      press(result, 21);
      const waiting = result.current.shipDecision;
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));
      const { shipDecision } = result.current;

      expect(waiting).toBeNull();
      expect(shipDecision).toMatchObject({
        ships: [[20, 21]],
        operationId: null,
      });
    });
  });

  describe("置いたばかりの船が、次の指を待っている場合", () => {
    const placedCell = 21;
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay(
        paintFleetPuzzleSessionStroke(
          freshSession,
          createFleetPuzzlePress(placedCell),
          2_000,
        ),
        placedCell,
      );
    });

    test("待つ間に数字を押すと、その操作と同じ瞬間に、決まった船を知らせること", () => {
      act(() => result.current.pressLine({ axis: "row", index: 1 }));
      const { shipDecision, operation } = result.current;

      expect(shipDecision?.ships).toEqual([[20, 21]]);
      expect(shipDecision?.operationId).toBe(operation?.id);
    });

    test("続けて押して海へ進めた船を、知らせないこと", () => {
      press(result, placedCell);
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));
      const { shipDecision } = result.current;

      expect(shipDecision).toBeNull();
    });
  });

  describe("左どなりを海にすると決まる船がある場合", () => {
    const leftCell = 0;
    let result: HookResult;

    beforeEach(() => {
      const session = [
        drag([1, 2, 3]),
        createFleetPuzzlePress(leftCell),
      ].reduce(
        (current, stroke) =>
          paintFleetPuzzleSessionStroke(current, stroke, 2_000),
        freshSession,
      );
      result = renderPlay(session, leftCell);
    });

    test("離れた所の船を、海を付けた操作と同じ瞬間に知らせること", () => {
      press(result, leftCell);
      const { shipDecision, operation } = result.current;

      expect(shipDecision?.ships).toEqual([[1, 2, 3]]);
      expect(shipDecision?.operationId).toBe(operation?.id);
    });

    test.each(["undo", "restart", "replay"] as const)(
      "%s で、船が決まった知らせを消すこと",
      (action) => {
        press(result, leftCell);
        const announced = result.current.shipDecision;
        act(() => result.current[action]());
        const { shipDecision } = result.current;

        expect(announced).not.toBeNull();
        expect(shipDecision).toBeNull();
      },
    );
  });

  describe("両端が決まっている所へなぞる場合", () => {
    let result: HookResult;

    beforeEach(() => {
      const session = [0, 0].reduce(
        (current, cellIndex) =>
          paintFleetPuzzleSessionStroke(
            current,
            createFleetPuzzlePress(cellIndex),
            2_000,
          ),
        freshSession,
      );
      result = renderPlay(session);
    });

    test("指を離すまで、決まった船を知らせないこと", () => {
      act(() => result.current.traceStroke(drag([3, 2, 1])));
      const tracing = result.current.shipDecision;
      act(() => result.current.endStroke());
      const { shipDecision } = result.current;

      expect(tracing).toBeNull();
      expect(shipDecision?.ships).toEqual([[1, 2, 3]]);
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
