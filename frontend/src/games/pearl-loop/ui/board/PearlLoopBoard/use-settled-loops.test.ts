import { act, cleanup, renderHook } from "@testing-library/react";

import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { listPearlLoopStrands } from "@/games/pearl-loop/puzzle/loop";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import { useSettledLoops } from "@/games/pearl-loop/ui/board/PearlLoopBoard/use-settled-loops";
import { STATE_MARK_DELAY_MS } from "@/games/pearl-loop/ui/board/state-mark-timing";

const board = { columns: 5, rows: 2 };
const threads = {
  one: parsePearlLoopThreads(["┌┐・・・", "└┘・・・"]),
  two: parsePearlLoopThreads(["┌┐・┌┐", "└┘・└┘"]),
  /** 左の輪から、右へ1本延ばした。 */
  branched: parsePearlLoopThreads(["┌┬╴・・", "└┘・・・"]),
  /** 左の輪の、上の糸を消した。 */
  cut: parsePearlLoopThreads(["╷╷・・・", "└┘・・・"]),
};

type Shown = { edgeStates: PearlLoopEdgeStates; threadErased?: boolean };

const left = [0, 1, 6, 5];
const right = [3, 4, 9, 8];

/** 輪をたどる向きによらず比べる。 */
function sortCells(loops: readonly (readonly number[])[]): number[][] {
  return loops.map((cells) => cells.toSorted((one, other) => one - other));
}

const sortedLeft = sortCells([left])[0];
const sortedRight = sortCells([right])[0];

function waitMs(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("useSettledLoops", () => {
  let result: { current: readonly (readonly number[])[] };
  let show: (shown: Shown) => void;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const rendered = renderHook(
      ({ edgeStates, threadErased = false }: Shown) =>
        useSettledLoops(
          listPearlLoopStrands(board, edgeStates).flatMap(
            ({ cells, closed }) => (closed ? [cells] : []),
          ),
          { board, edgeStates, threadErased },
        ),
      { initialProps: { edgeStates: threads.one } as Shown },
    );
    result = rendered.result;
    show = rendered.rerender;
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  test("初めからある輪は、待たずに返すこと", () => {
    const loops = sortCells(result.current);

    expect(loops).toEqual([sortedLeft]);
  });

  test("後から閉じた輪は、前からある輪を返したまま、決めた時間だけ待ってから返すこと", () => {
    show({ edgeStates: threads.two });
    waitMs(STATE_MARK_DELAY_MS - 1);
    const waiting = sortCells(result.current);
    waitMs(1);

    expect(waiting).toEqual([sortedLeft]);
    expect(sortCells(result.current)).toEqual([sortedLeft, sortedRight]);
  });

  test("待つ間に開いた輪は、返さないこと", () => {
    show({ edgeStates: threads.two });
    waitMs(STATE_MARK_DELAY_MS - 1);
    show({ edgeStates: threads.one, threadErased: true });
    waitMs(STATE_MARK_DELAY_MS);

    expect(sortCells(result.current)).toEqual([sortedLeft]);
  });

  test("糸を足して枝分かれさせた輪は、決めた時間だけ返し続けてから外すこと", () => {
    show({ edgeStates: threads.branched });
    waitMs(STATE_MARK_DELAY_MS - 1);
    const waiting = sortCells(result.current);
    waitMs(1);

    expect(waiting).toEqual([sortedLeft]);
    expect(result.current).toEqual([]);
  });

  test("足した糸をすぐに消した輪は、途切れずに返し続けること", () => {
    show({ edgeStates: threads.branched });
    const branched = sortCells(result.current);
    show({ edgeStates: threads.one, threadErased: true });
    const returned = sortCells(result.current);
    waitMs(STATE_MARK_DELAY_MS);

    expect([branched, returned, sortCells(result.current)]).toEqual([
      [sortedLeft],
      [sortedLeft],
      [sortedLeft],
    ]);
  });

  test("糸を消して切れた輪は、待たずに外すこと", () => {
    show({ edgeStates: threads.cut, threadErased: true });

    expect(result.current).toEqual([]);
  });

  test("糸を消して切れた輪は、続けて別の所を変えても、返さないこと", () => {
    show({ edgeStates: threads.cut, threadErased: true });
    show({ edgeStates: threads.cut.with(2, "cross") });

    expect(result.current).toEqual([]);
  });
});
