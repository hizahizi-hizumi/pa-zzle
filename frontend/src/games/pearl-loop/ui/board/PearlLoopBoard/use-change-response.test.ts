import { cleanup, renderHook } from "@testing-library/react";

import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { inspectPearlLoopBoard } from "@/games/pearl-loop/puzzle/rules";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import { useChangeResponse } from "@/games/pearl-loop/ui/board/PearlLoopBoard/use-change-response";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

const board = parsePearlLoopBoard(["....", ".W..", "...."]);
const PEARL_CELL = 5;

const threads = {
  halfway: parsePearlLoopThreads(["・・・・", "╶╴・・", "・・・・"]),
  passed: parsePearlLoopThreads(["・・・・", "╶─╴・", "・・・・"]),
  satisfied: parsePearlLoopThreads(["・・・・", "╶─┐・", "・・╵・"]),
};

type Shown = {
  edgeStates: PearlLoopEdgeStates;
  erasingEdges: readonly number[];
};

const shownThreads = {
  halfway: { edgeStates: threads.halfway, erasingEdges: [] },
  passed: { edgeStates: threads.passed, erasingEdges: [] },
} as const satisfies Record<string, Shown>;

/** 真珠の右の糸を、なぞって消している途中。 */
const erasing: Shown = {
  edgeStates: threads.halfway,
  erasingEdges: threads.passed.flatMap((state, edge) =>
    state !== threads.halfway[edge] ? [edge] : [],
  ),
};

describe("useChangeResponse", () => {
  let moved: string[];
  let figure: SVGSVGElement;

  function respond(from: Shown, to: Shown): void {
    const { rerender } = renderHook(
      (shown: Shown) =>
        useChangeResponse(
          { current: figure },
          {
            ...shown,
            board,
            status: inspectPearlLoopBoard(board, shown.edgeStates),
          },
        ),
      { initialProps: from },
    );
    rerender(to);
  }

  beforeEach(() => {
    moved = [];
    Object.defineProperty(Element.prototype, "animate", {
      configurable: true,
      value(this: Element) {
        moved.push(this.getAttribute("d") ?? this.id);
        return {};
      },
    });
    figure = document.createElementNS(SVG_NAMESPACE, "svg");
    figure.innerHTML = `
      <g id="真珠" data-pearl="${PEARL_CELL}">
        <circle id="縁取り" data-rim="${PEARL_CELL}" />
      </g>
      <g data-vanishing="" />
    `;
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(Element.prototype, "animate");
    vi.unstubAllGlobals();
  });

  test.each([
    ["真珠を通ると、真珠", threads.halfway, threads.passed, ["真珠"]],
    ["縁取りが付くと、縁取り", threads.passed, threads.satisfied, ["縁取り"]],
    [
      "糸を消すと、消えた糸",
      threads.passed,
      threads.halfway,
      ["M1.5 1.5L2.5 1.5"],
    ],
  ])("%sだけを動かすこと", (_, from, to, expected) => {
    respond(
      { edgeStates: from, erasingEdges: [] },
      { edgeStates: to, erasingEdges: [] },
    );

    expect(moved).toEqual(expected);
  });

  test.each([
    ["なぞって消している間は、何も動かさない", shownThreads.passed, erasing, 0],
    [
      "指を離して跡が消えると、消えた糸を動かす",
      erasing,
      shownThreads.halfway,
      1,
    ],
  ])("%sこと", (_, from, to, expected) => {
    respond(from, to);

    expect(moved).toHaveLength(expected);
  });

  test("盤面が変わらない描き直しでは、何も動かさないこと", () => {
    respond(
      { edgeStates: threads.satisfied, erasingEdges: [] },
      { edgeStates: threads.satisfied, erasingEdges: [] },
    );

    expect(moved).toEqual([]);
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true })),
      );
    });

    test("何も動かさないこと", () => {
      respond(
        { edgeStates: threads.halfway, erasingEdges: [] },
        { edgeStates: threads.satisfied, erasingEdges: [] },
      );

      expect(moved).toEqual([]);
    });
  });
});
