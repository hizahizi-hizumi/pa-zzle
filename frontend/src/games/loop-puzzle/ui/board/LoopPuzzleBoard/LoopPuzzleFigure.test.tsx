import { cleanup, render } from "@testing-library/react";

import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import {
  createEmptyLoopPuzzleEdgeStates,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import { inspectLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/rules";
import { LoopPuzzleFigure } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleFigure";

const board = parseLoopPuzzleBoard(["3.", ".."]);
const opened = createEmptyLoopPuzzleEdgeStates(board).with(0, "line");

const animate = vi.fn(() => ({ cancel: vi.fn() }));

function createFigure(edgeStates: LoopPuzzleEdgeStates) {
  return (
    <LoopPuzzleFigure
      board={board}
      edgeStates={edgeStates}
      status={inspectLoopPuzzleBoard(board, edgeStates)}
      solved={false}
      highlightedEdge={null}
      focusedDot={null}
      lastChangedEdge={null}
    />
  );
}

/** 動いた部品が属する柵の辺。同じ柵の板は1つに数える。 */
function listMovedFences(): (string | null)[] {
  const edges = animate.mock.contexts.flatMap((element) => {
    const fence = (element as unknown as Element).closest("[data-fence]");
    return fence ? [fence.getAttribute("data-fence")] : [];
  });
  return [...new Set(edges)];
}

function stubReducedMotion(reduced: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reduced })),
  );
}

beforeEach(() => {
  animate.mockClear();
  Element.prototype.animate = animate as unknown as Element["animate"];
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("LoopPuzzleFigure", () => {
  test("盤面を開いたときからある柵は動かさず、後から立てた柵だけを動かすこと", () => {
    stubReducedMotion(false);
    const { rerender } = render(createFigure(opened));
    const movedAtOpening = listMovedFences();
    rerender(createFigure(opened.with(1, "line")));

    const movedAfterDrawing = listMovedFences();

    expect(movedAtOpening).toEqual([]);
    expect(movedAfterDrawing).toEqual(["1"]);
  });

  test("動きを減らす設定では、後から立てた柵も動かさないこと", () => {
    stubReducedMotion(true);
    const { rerender } = render(createFigure(opened));
    rerender(createFigure(opened.with(1, "line")));

    expect(animate).not.toHaveBeenCalled();
  });
});
