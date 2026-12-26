import { cleanup, fireEvent, renderHook } from "@testing-library/react";

import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import { useThreadGrowth } from "@/games/pearl-loop/ui/board/PearlLoopBoard/use-thread-growth";
import type { LastDrawnLink } from "@/games/pearl-loop/ui/board/thread-growth";
import { listThreadTrails } from "@/games/pearl-loop/ui/board/thread-path";

const board = parsePearlLoopBoard(["....", ".W..", "...."]);
const FULL_PATH = "M0.5 1.5L1.26 1.5Q1.5 1.5 1.74 1.5L2.5 1.5";

const before = parsePearlLoopThreads(["・・・・", "╶╴・・", "・・・・"]);
const after = parsePearlLoopThreads(["・・・・", "╶─╴・", "・・・・"]);

type Shown = { edgeStates: PearlLoopEdgeStates; settled: boolean };

describe("useThreadGrowth", () => {
  let frames: FrameRequestCallback[];
  let line: Element;
  let ownInput: HTMLElement;
  let otherInput: HTMLElement;
  let drawNextEdge: (shown?: Partial<Shown>) => LastDrawnLink | null;

  /** 盤面の絵と押せる範囲を、本番と同じく1つの親に並べる。 */
  function createBoardElement(figure?: Element): HTMLElement {
    const input = document.createElement("div");
    input.setAttribute("data-board-input", "");
    const boardElement = document.createElement("div");
    boardElement.append(...(figure ? [figure] : []), input);
    document.body.append(boardElement);
    return input;
  }

  beforeEach(() => {
    frames = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 412, 312),
    );
    const figure = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg",
    );
    figure.innerHTML = `<g data-thread="4 5 6"><path data-line="" d="${FULL_PATH}" /></g>`;
    line = figure.querySelector("[data-line]") as Element;
    ownInput = createBoardElement(figure);
    otherInput = createBoardElement();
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
    drawNextEdge = function draw(shown) {
      rerender({ edgeStates: after, settled: false, ...shown });
      return result.current.current;
    };
  });

  afterEach(() => {
    cleanup();
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test("引いた1本を、前からある糸の先から伸ばし、描き終えた姿で終えること", () => {
    const lastDrawn = drawNextEdge();
    const started = line.getAttribute("d");
    frames.pop()?.(performance.now() + 1_000);

    expect(lastDrawn).toEqual({ from: 5, to: 6 });
    expect(started).not.toBe(FULL_PATH);
    expect(line.getAttribute("d")).toBe(FULL_PATH);
  });

  test("演出を終えた姿では、伸ばさないこと", () => {
    drawNextEdge({ settled: true });

    expect(line.getAttribute("d")).toBe(FULL_PATH);
  });

  describe("前からある糸の先の近くを押した場合", () => {
    const nearThreadEnd = { clientX: 156, clientY: 156 };

    test("自分の盤面を押した指に近い端を、最後に着いたマスとすること", () => {
      fireEvent.pointerDown(ownInput, nearThreadEnd);

      const lastDrawn = drawNextEdge();

      expect(lastDrawn).toEqual({ from: 6, to: 5 });
    });

    test("ほかの盤面を押した指の位置は使わず、前からある糸の先から伸ばすこと", () => {
      fireEvent.pointerDown(otherInput, nearThreadEnd);

      const lastDrawn = drawNextEdge();

      expect(lastDrawn).toEqual({ from: 5, to: 6 });
    });
  });
});
