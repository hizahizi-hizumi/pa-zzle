import { act, cleanup, renderHook } from "@testing-library/react";

import { SETTLE_DELAY_MS } from "@/games/fleet-puzzle/play/settle-delay";
import { useFleetPuzzlePlay } from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import { toFleetPuzzlePooledProblem } from "@/games/fleet-puzzle/problem/problem-pool";
import {
  createFleetPuzzlePress,
  type FleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import { createProblemId } from "@/games/problem-id";

/** 6×6。20 は船の左端、12 は海として最初から見えている。解は 1〜3・5・17・18・20〜21・24・32。 */
const problem = toFleetPuzzlePooledProblem([
  1000000,
  "6x6|322111|401311|213202|............~.......L...............",
  "a",
  "p",
  1,
  1,
  0,
  0,
]);
const problemId = createProblemId(problem.identity);

function renderDecision() {
  return renderHook(() => {
    const play = useFleetPuzzlePlay("1", problem, undefined, problemId);
    return { play, decision: play.shipDecision };
  }).result;
}

type Result = ReturnType<typeof renderDecision>;

function press(result: Result, cellIndex: number): void {
  act(() => {
    result.current.play.traceStroke(createFleetPuzzlePress(cellIndex));
    result.current.play.endStroke();
  });
}

function drag(result: Result, cellIndices: readonly number[]): void {
  const stroke: FleetPuzzleStroke = {
    cellIndices,
    firstNeighborIndex: cellIndices[1] ?? null,
  };
  act(() => result.current.play.traceStroke(stroke));
  act(() => result.current.play.endStroke());
}

function waitToSettle(): void {
  act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));
}

describe("useShipDecision", () => {
  let result: Result;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    result = renderDecision();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    window.sessionStorage.clear();
  });

  test("開いたばかりの盤面では知らせないこと", () => {
    const { decision } = result.current;

    expect(decision).toBeNull();
  });

  test("押して置いた船は、次の指を待つ時間が過ぎてから、置いた操作とは別に知らせること", () => {
    press(result, 21);
    const waiting = result.current.decision?.ships;
    waitToSettle();
    const { decision } = result.current;

    expect(waiting).toBeUndefined();
    expect(decision).toMatchObject({ ships: [[20, 21]], operationId: null });
  });

  describe("海を付けて船が決まった場合", () => {
    beforeEach(() => {
      drag(result, [1, 2, 3]);
      press(result, 0);
      press(result, 0);
    });

    test("離れた所の船を、海を付けた操作と同じ瞬間に知らせること", () => {
      const { decision, play } = result.current;

      expect(decision?.ships).toEqual([[1, 2, 3]]);
      expect(decision?.operationId).toBe(play.operation?.id);
    });

    test("ほかの所を操作しても、同じ船をもう一度知らせないこと", () => {
      const before = result.current.decision;
      press(result, 7);
      press(result, 7);
      const { decision } = result.current;

      expect(decision).toBe(before);
    });

    test("待ったで戻すと、知らせを消すこと", () => {
      act(() => result.current.play.undo());
      const { decision } = result.current;

      expect(decision).toBeNull();
    });

    test("待ったで、決まった姿へ戻っても知らせないこと", () => {
      press(result, 0);
      act(() => result.current.play.undo());
      const { decision, play } = result.current;

      expect(play.marks[0]).toBe("water");
      expect(decision).toBeNull();
    });

    test.each(["restart", "replay"] as const)(
      "%s の後に知らせを残さないこと",
      (action) => {
        act(() => result.current.play[action]());
        const { decision } = result.current;

        expect(decision).toBeNull();
      },
    );

    test("開き直したときに、決まっていた船を知らせないこと", () => {
      cleanup();
      const reopened = renderDecision();
      const { decision, play } = reopened.current;

      expect(play.marks[1]).toBe("ship");
      expect(decision).toBeNull();
    });
  });

  test("置いてすぐに数字を押すと、待たずに、数字を押した操作と同じ瞬間に知らせること", () => {
    press(result, 21);
    act(() => result.current.play.pressLine({ axis: "row", index: 1 }));
    const { decision, play } = result.current;

    expect(decision?.ships).toEqual([[20, 21]]);
    expect(decision?.operationId).toBe(play.operation?.id);
  });

  test("続けて押して海へ進める船は知らせないこと", () => {
    press(result, 21);
    press(result, 21);
    waitToSettle();
    const { decision } = result.current;

    expect(decision).toBeNull();
  });

  test("なぞって置いた船は、指を離すまで知らせないこと", () => {
    press(result, 0);
    press(result, 0);
    act(() =>
      result.current.play.traceStroke({
        cellIndices: [3, 2, 1],
        firstNeighborIndex: 2,
      }),
    );
    const tracing = result.current.decision;
    act(() => result.current.play.endStroke());
    const { decision } = result.current;

    expect(tracing).toBeNull();
    expect(decision?.ships).toEqual([[1, 2, 3]]);
  });

  test("最後の1マスを押し、待つ時間が過ぎてクリアになっても、知らせないこと", () => {
    drag(result, [1, 2, 3]);
    for (const cellIndex of [5, 17, 18, 21, 24, 32]) {
      press(result, cellIndex);
    }
    const waiting = result.current;
    waitToSettle();
    const { decision, play } = result.current;

    expect(waiting.play.progress).toBe("playing");
    expect(waiting.decision?.ships ?? []).not.toContainEqual([32]);
    expect(play.progress).toBe("clearing");
    expect(decision).toBeNull();
  });

  test("クリアした手で決まった船は知らせないこと", () => {
    for (const cellIndex of [5, 17, 18, 21, 24, 32]) {
      press(result, cellIndex);
    }
    drag(result, [1, 2, 3]);
    const { decision, play } = result.current;

    expect(play.progress).toBe("clearing");
    expect(decision).toBeNull();
  });
});
