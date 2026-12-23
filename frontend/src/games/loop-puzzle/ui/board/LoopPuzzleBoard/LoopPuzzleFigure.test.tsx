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
  let rerender: ReturnType<typeof render>["rerender"];

  function openBoard({ reducedMotion }: { reducedMotion: boolean }) {
    stubReducedMotion(reducedMotion);
    ({ rerender } = render(createFigure(opened), { reactStrictMode: true }));
  }

  describe("柵のある盤面を開いた場合", () => {
    beforeEach(() => {
      openBoard({ reducedMotion: false });
    });

    test("始めからある柵を動かさないこと", () => {
      const moved = listMovedFences();

      expect(moved).toEqual([]);
    });

    test("後から立てた柵だけを動かすこと", () => {
      rerender(createFigure(opened.with(1, "line")));

      const moved = listMovedFences();

      expect(moved).toEqual(["1"]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      openBoard({ reducedMotion: true });
    });

    test("後から立てた柵も動かさないこと", () => {
      rerender(createFigure(opened.with(1, "line")));

      const moved = listMovedFences();

      expect(moved).toEqual([]);
    });
  });
});
