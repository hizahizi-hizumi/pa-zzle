import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import {
  createEmptyLoopPuzzleEdgeStates,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import { createLoopPuzzleEnclosingLines } from "@/games/loop-puzzle/puzzle/loop";
import { inspectLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/rules";
import { LoopPuzzleBoard } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard";

/** 横の辺は 0〜8、縦の辺は 9〜16。点は1段に4つずつ、左上から 0〜11。 */
const board = parseLoopPuzzleBoard(["3.1", ".0."]);
const empty = createEmptyLoopPuzzleEdgeStates(board);

const SPACING_PX = 40;

const callbacks = {
  onCycleEdge: vi.fn(),
  onBeginStroke: vi.fn(),
  onMoveStroke: vi.fn(),
  onEndStroke: vi.fn(),
  onClearAnimationComplete: vi.fn(),
};

type BoardState = {
  edgeStates?: LoopPuzzleEdgeStates;
  solved?: boolean;
  clearing?: boolean;
  interactionDisabled?: boolean;
};

function renderBoard({
  edgeStates = empty,
  solved = false,
  clearing = false,
  interactionDisabled = false,
}: BoardState = {}) {
  render(
    <LoopPuzzleBoard
      board={board}
      edgeStates={edgeStates}
      status={inspectLoopPuzzleBoard(board, edgeStates)}
      solved={solved}
      clearing={clearing}
      interactionDisabled={interactionDisabled}
      {...callbacks}
    />,
  );
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "ループパズル盤面 2行3列" });
}

function getInput(): Element {
  const input = getBoard().querySelector("[data-board-input]");
  if (!input) {
    throw new Error("盤面の入力の範囲が無い");
  }
  return input;
}

/** 点の間隔を 1 とした座標を、画面の座標へ直す。押せる範囲は端の点から 0.5 だけ外側まである。 */
function at(x: number, y: number) {
  return {
    pointerId: 1,
    isPrimary: true,
    clientX: (x + 0.5) * SPACING_PX,
    clientY: (y + 0.5) * SPACING_PX,
  };
}

function listCrosses(): number[] {
  return Array.from(getBoard().querySelectorAll("[data-cross]"), (element) =>
    Number(element.getAttribute("data-cross")),
  );
}

function getHighlightedEdge(): string | null {
  return (
    getBoard()
      .querySelector("[data-highlighted-edge]")
      ?.getAttribute("data-highlighted-edge") ?? null
  );
}

function getFocusedDot(): string | null {
  return (
    getBoard()
      .querySelector("[data-focused-dot]")
      ?.getAttribute("data-focused-dot") ?? null
  );
}

function getDotButton(name: string): HTMLElement {
  return screen.getByRole("button", { name });
}

function listClues(): string[] {
  return Array.from(
    getBoard().querySelectorAll("[data-clue-state]"),
    (clue) => `${clue.textContent}:${clue.getAttribute("data-clue-state")}`,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 4 * SPACING_PX, 3 * SPACING_PX),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("LoopPuzzleBoard", () => {
  describe("何も引いていない盤面の場合", () => {
    beforeEach(() => {
      renderBoard();
    });

    test("指で押して離すと、いちばん近い辺を1回だけ進めること", () => {
      fireEvent.pointerDown(getInput(), {
        ...at(1.5, 0.9),
        pointerType: "touch",
      });
      fireEvent.pointerUp(getInput(), {
        ...at(1.5, 0.9),
        pointerType: "touch",
      });

      expect(callbacks.onCycleEdge).toHaveBeenCalledExactlyOnceWith(
        4,
        "forward",
      );
    });

    test("マスのちょうど中央を押しても、どの辺も変えないこと", () => {
      fireEvent.pointerDown(getInput(), at(1.5, 0.5));
      fireEvent.pointerUp(getInput(), at(1.5, 0.5));

      expect(callbacks.onCycleEdge).not.toHaveBeenCalled();
    });

    test("右クリックで辺を逆に回すこと", () => {
      fireEvent.pointerDown(getInput(), {
        ...at(2, 0.5),
        pointerType: "mouse",
        button: 2,
      });

      expect(callbacks.onCycleEdge).toHaveBeenCalledExactlyOnceWith(
        11,
        "backward",
      );
    });

    test("点から点へなぞると、通った点を順に伝え、押した辺は進めないこと", () => {
      fireEvent.pointerDown(getInput(), at(0, 0));
      fireEvent.pointerMove(getInput(), at(2, 0));
      fireEvent.pointerMove(getInput(), at(2, 0.5));
      fireEvent.pointerUp(getInput(), at(2, 0.55));

      expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(0);
      expect(callbacks.onMoveStroke.mock.calls).toEqual([[1], [2], [6]]);
      expect(callbacks.onEndStroke).toHaveBeenCalledOnce();
      expect(callbacks.onCycleEdge).not.toHaveBeenCalled();
    });

    test("なぞりの途中で指を取られたら、そこまでで終えること", () => {
      fireEvent.pointerDown(getInput(), at(0, 0));
      fireEvent.pointerMove(getInput(), at(1, 0));
      fireEvent.pointerCancel(getInput(), at(1, 0));

      expect(callbacks.onEndStroke).toHaveBeenCalledOnce();
      expect(callbacks.onCycleEdge).not.toHaveBeenCalled();
    });

    test("マウスを乗せた辺を示し、離れたら消すこと", () => {
      fireEvent.pointerMove(getInput(), {
        ...at(1.5, 0.9),
        pointerType: "mouse",
      });
      const hovered = getHighlightedEdge();
      fireEvent.pointerLeave(getInput(), { pointerType: "mouse" });
      const left = getHighlightedEdge();

      expect(hovered).toBe("4");
      expect(left).toBeNull();
    });

    test("指で押している間だけ、離すと変わる辺を示すこと", () => {
      fireEvent.pointerDown(getInput(), {
        ...at(1.5, 0.9),
        pointerType: "touch",
      });
      const pressed = getHighlightedEdge();
      fireEvent.pointerUp(getInput(), {
        ...at(1.5, 0.9),
        pointerType: "touch",
      });
      const released = getHighlightedEdge();

      expect(pressed).toBe("4");
      expect(released).toBeNull();
    });

    test("矢印キーで今の点を移し、Shift と矢印でその向きの辺を回すこと", () => {
      act(() => getDotButton("1行1列の点").focus());
      fireEvent.keyDown(getDotButton("1行1列の点"), { key: "ArrowRight" });
      const focusedDot = getFocusedDot();
      const focusedElement = document.activeElement;
      fireEvent.keyDown(getDotButton("1行2列の点"), {
        key: "ArrowDown",
        shiftKey: true,
      });

      expect(focusedDot).toBe("1");
      expect(focusedElement).toBe(getDotButton("1行2列の点"));
      expect(callbacks.onCycleEdge).toHaveBeenCalledExactlyOnceWith(
        10,
        "forward",
      );
    });

    test("盤の外へ向かう矢印キーでは、点も辺も変えないこと", () => {
      act(() => getDotButton("1行1列の点").focus());
      fireEvent.keyDown(getDotButton("1行1列の点"), { key: "ArrowUp" });
      fireEvent.keyDown(getDotButton("1行1列の点"), {
        key: "ArrowLeft",
        shiftKey: true,
      });
      const focusedDot = getFocusedDot();

      expect(focusedDot).toBe("0");
      expect(callbacks.onCycleEdge).not.toHaveBeenCalled();
    });

    test("2本目の指を受けないこと", () => {
      fireEvent.pointerDown(getInput(), {
        ...at(0.5, 0),
        pointerId: 2,
        isPrimary: false,
      });
      fireEvent.pointerUp(getInput(), {
        ...at(0.5, 0),
        pointerId: 2,
        isPrimary: false,
      });

      expect(callbacks.onCycleEdge).not.toHaveBeenCalled();
    });
  });

  describe("線と×がある盤面の場合", () => {
    beforeEach(() => {
      renderBoard({ edgeStates: empty.with(4, "line").with(12, "cross") });
    });

    test("点ごとに、線と×の向きを読み上げること", () => {
      const labels = screen
        .getAllByRole("button")
        .map((button) => button.textContent);

      expect(labels).toContain("2行2列の点 右に線");
      expect(labels).toContain("1行4列の点 下に×");
    });

    test("×を、その辺に描くこと", () => {
      const crosses = listCrosses();

      expect(crosses).toEqual([12]);
    });
  });

  describe("引きすぎと枝分かれがある盤面の場合", () => {
    // 中央上のマスを囲む輪は、3 と 1 に1本ずつ、0 にも1本を引く。右へ延ばした線で 1 も多すぎになる。
    const edgeStates = createLoopPuzzleEnclosingLines(board, [1]).with(
      2,
      "line",
    );

    beforeEach(() => {
      renderBoard({ edgeStates });
    });

    test("数字の状態と、枝分かれした点を示すこと", () => {
      const clues = listClues();
      const branchingDots = Array.from(
        getBoard().querySelectorAll("[data-branching]"),
        (pin) => pin.getAttribute("data-branching"),
      );

      expect(clues).toEqual(["3:open", "1:over", "0:over"]);
      expect(branchingDots).toEqual(["2"]);
    });
  });

  describe("解き終えた盤面の場合", () => {
    const edgeStates = createLoopPuzzleEnclosingLines(board, [0, 1]).with(
      16,
      "cross",
    );

    beforeEach(() => {
      renderBoard({
        edgeStates,
        solved: true,
        clearing: true,
        interactionDisabled: true,
      });
    });

    test("輪の中に布を張り、×を片付けること", () => {
      const cloth = getBoard().querySelector("[data-cloth]");
      const crosses = listCrosses();

      expect(cloth).not.toBeNull();
      expect(crosses).toEqual([]);
    });

    test("まわりに×の無い 0 も、ほかの数字と同じ済んだ姿にすること", () => {
      const clues = listClues();

      expect(clues).toEqual(["3:settled", "1:settled", "0:settled"]);
    });

    test("演出を終えたことを伝えること", () => {
      expect(callbacks.onClearAnimationComplete).toHaveBeenCalledOnce();
    });

    test("押しても辺を進めないこと", () => {
      fireEvent.pointerDown(getInput(), at(0.5, 0));
      fireEvent.pointerUp(getInput(), at(0.5, 0));

      expect(callbacks.onCycleEdge).not.toHaveBeenCalled();
    });
  });
});
