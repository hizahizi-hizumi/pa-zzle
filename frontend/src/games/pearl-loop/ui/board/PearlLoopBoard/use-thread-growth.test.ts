import { cleanup, fireEvent, renderHook } from "@testing-library/react";

import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import { useThreadGrowth } from "@/games/pearl-loop/ui/board/PearlLoopBoard/use-thread-growth";
import { listThreadTrails } from "@/games/pearl-loop/ui/board/thread-path";

const board = parsePearlLoopBoard(["....", ".W..", "...."]);
const FULL_PATH = "M0.5 1.5L1.2 1.5Q1.5 1.5 1.8 1.5L2.5 1.5";

const before = parsePearlLoopThreads(["・・・・", "╶╴・・", "・・・・"]);
const after = parsePearlLoopThreads(["・・・・", "╶─╴・", "・・・・"]);

type Shown = { edgeStates: PearlLoopEdgeStates; settled: boolean };

describe("useThreadGrowth", () => {
  let frames: FrameRequestCallback[];
  let line: Element;

  function drawNextEdge(settled: boolean, pressBefore?: () => void) {
    const figure = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg",
    );
    figure.innerHTML = `<g data-thread="4 5 6"><path data-line="" d="${FULL_PATH}" /></g>`;
    document.createElement("div").append(figure);
    line = figure.querySelector("[data-line]") as Element;
    const { result, rerender } = renderHook(
      ({ edgeStates, settled }: Shown) =>
        useThreadGrowth(
          { current: figure },
          board,
          edgeStates,
          listThreadTrails(board, edgeStates),
          settled,
        ),
      { initialProps: { edgeStates: before, settled: false } },
    );
    pressBefore?.();
    rerender({ edgeStates: after, settled });
    return result.current.current;
  }

  beforeEach(() => {
    frames = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  test("引いた1本を、前からある糸の先から伸ばし、描き終えた姿で終えること", () => {
    const lastDrawn = drawNextEdge(false);
    const started = line.getAttribute("d");
    frames.pop()?.(performance.now() + 1_000);

    expect(lastDrawn).toEqual({ from: 5, to: 6 });
    expect(started).not.toBe(FULL_PATH);
    expect(line.getAttribute("d")).toBe(FULL_PATH);
  });

  test("演出を終えた姿では、伸ばさないこと", () => {
    drawNextEdge(true);

    expect(line.getAttribute("d")).toBe(FULL_PATH);
  });

  describe("ほかの盤面を押した後の場合", () => {
    let otherInput: HTMLElement;

    beforeEach(() => {
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 412, 312),
      );
      otherInput = document.createElement("div");
      otherInput.setAttribute("data-board-input", "");
      document.body.append(otherInput);
    });

    afterEach(() => {
      otherInput.remove();
      vi.restoreAllMocks();
    });

    test("その指の位置を使わず、前からある糸の先から伸ばすこと", () => {
      const lastDrawn = drawNextEdge(false, () =>
        fireEvent.pointerDown(otherInput, { clientX: 0, clientY: 150 }),
      );

      expect(lastDrawn).toEqual({ from: 5, to: 6 });
    });
  });
});
