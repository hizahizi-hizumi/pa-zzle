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
  onPressEdge: vi.fn(),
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
  touchLockDots?: readonly number[];
};

function renderBoard({
  edgeStates = empty,
  solved = false,
  clearing = false,
  interactionDisabled = false,
  touchLockDots,
}: BoardState = {}) {
  render(
    <LoopPuzzleBoard
      board={board}
      edgeStates={edgeStates}
      status={inspectLoopPuzzleBoard(board, edgeStates)}
      solved={solved}
      clearing={clearing}
      interactionDisabled={interactionDisabled}
      touchLockDots={touchLockDots}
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
function at(x: number, y: number, spacing = SPACING_PX) {
  return {
    pointerId: 1,
    isPrimary: true,
    clientX: (x + 0.5) * spacing,
    clientY: (y + 0.5) * spacing,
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

function getDotButton(name: string | RegExp): HTMLElement {
  return screen.getByRole("button", { name });
}

function listClues(): string[] {
  return Array.from(
    getBoard().querySelectorAll("[data-clue-state]"),
    (clue) => `${clue.textContent}:${clue.getAttribute("data-clue-state")}`,
  );
}

function setSpacing(spacing: number) {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 4 * spacing, 3 * spacing),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  setSpacing(SPACING_PX);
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

    test("指で押して離すと、いちばん近い辺を1回だけ押したと伝えること", () => {
      fireEvent.pointerDown(getInput(), {
        ...at(1.5, 0.9),
        pointerType: "touch",
      });
      fireEvent.pointerUp(getInput(), {
        ...at(1.5, 0.9),
        pointerType: "touch",
      });

      expect(callbacks.onPressEdge).toHaveBeenCalledExactlyOnceWith(
        4,
        "primary",
      );
    });

    test("マスのちょうど中央を押しても、どの辺も変えないこと", () => {
      fireEvent.pointerDown(getInput(), at(1.5, 0.5));
      fireEvent.pointerUp(getInput(), at(1.5, 0.5));

      expect(callbacks.onPressEdge).not.toHaveBeenCalled();
    });

    test("右クリックした辺を、secondary で押したと伝えること", () => {
      fireEvent.pointerDown(getInput(), {
        ...at(2, 0.5),
        pointerType: "mouse",
        button: 2,
      });

      expect(callbacks.onPressEdge).toHaveBeenCalledExactlyOnceWith(
        11,
        "secondary",
      );
    });

    test("点から点へなぞると、通った点を順に伝え、辺を押したとは伝えないこと", () => {
      fireEvent.pointerDown(getInput(), at(0, 0));
      fireEvent.pointerMove(getInput(), at(2, 0));
      fireEvent.pointerMove(getInput(), at(2, 0.5));
      fireEvent.pointerUp(getInput(), at(2, 0.55));

      expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(0);
      expect(callbacks.onMoveStroke.mock.calls).toEqual([[1], [2], [6]]);
      expect(callbacks.onEndStroke).toHaveBeenCalledOnce();
      expect(callbacks.onPressEdge).not.toHaveBeenCalled();
    });

    test.each([
      ["狭い盤", 39.5, 0.55],
      ["広い盤", 63, 0.48],
    ])(
      "%s で、隣の点に届く前に離しても、押した辺ではなく、なぞった向きの辺に引くこと",
      (_, spacing, distance) => {
        setSpacing(spacing);
        fireEvent.pointerDown(getInput(), at(1, 0.95, spacing));
        fireEvent.pointerMove(getInput(), at(1 + distance, 1, spacing));
        const highlightedEdge = getHighlightedEdge();
        fireEvent.pointerUp(getInput(), at(1 + distance, 1, spacing));

        expect(highlightedEdge).toBe("4");
        expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(5);
        expect(callbacks.onMoveStroke).toHaveBeenCalledExactlyOnceWith(6);
        expect(callbacks.onEndStroke).toHaveBeenCalledOnce();
        expect(callbacks.onPressEdge).not.toHaveBeenCalled();
      },
    );

    test("辺の中ほどを押した指が直角に滑っても、隣の辺ではなく、押した辺を伝えること", () => {
      fireEvent.pointerDown(getInput(), at(1.5, 1));
      fireEvent.pointerMove(getInput(), at(1.55, 1.5));
      const highlightedEdge = getHighlightedEdge();
      fireEvent.pointerUp(getInput(), at(1.55, 1.5));

      expect(highlightedEdge).toBe("4");
      expect(callbacks.onBeginStroke).not.toHaveBeenCalled();
      expect(callbacks.onPressEdge).toHaveBeenCalledExactlyOnceWith(
        4,
        "primary",
      );
    });

    test("斜めに動いて離したら、どの辺も変えないこと", () => {
      fireEvent.pointerDown(getInput(), at(1, 1));
      fireEvent.pointerUp(getInput(), at(1.45, 1.4));

      expect(callbacks.onBeginStroke).not.toHaveBeenCalled();
      expect(callbacks.onPressEdge).not.toHaveBeenCalled();
    });

    test("押している間に指が少しずれても、押した辺を伝えること", () => {
      fireEvent.pointerDown(getInput(), at(1.5, 1));
      fireEvent.pointerUp(getInput(), at(1.9, 1.2));

      expect(callbacks.onPressEdge).toHaveBeenCalledExactlyOnceWith(
        4,
        "primary",
      );
    });

    test("点の真上から始めても、なぞった線を引くこと", () => {
      fireEvent.pointerDown(getInput(), at(1, 1));
      fireEvent.pointerMove(getInput(), at(1.7, 1));
      fireEvent.pointerUp(getInput(), at(2, 1));

      expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(5);
      expect(callbacks.onMoveStroke).toHaveBeenCalledExactlyOnceWith(6);
    });

    test("なぞりの途中で指を取られたら、そこまでで終えること", () => {
      fireEvent.pointerDown(getInput(), at(0, 0));
      fireEvent.pointerMove(getInput(), at(1, 0));
      fireEvent.pointerCancel(getInput(), at(1, 0));

      expect(callbacks.onEndStroke).toHaveBeenCalledOnce();
      expect(callbacks.onPressEdge).not.toHaveBeenCalled();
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

    test.each([
      ["左ボタン", { button: 0 }],
      ["右ボタン", { button: 2 }],
    ])(
      "マウスの%sで押した辺は、マウスが一度離れるまで示さないこと",
      (_, init) => {
        const mouse = { pointerType: "mouse", ...init };
        fireEvent.pointerMove(getInput(), { ...at(1.5, 0.9), ...mouse });
        fireEvent.pointerDown(getInput(), { ...at(1.5, 0.9), ...mouse });
        fireEvent.pointerUp(getInput(), { ...at(1.5, 0.9), ...mouse });
        fireEvent.pointerMove(getInput(), { ...at(1.6, 0.9), ...mouse });
        const pressed = getHighlightedEdge();
        fireEvent.pointerMove(getInput(), { ...at(0.5, 0.9), ...mouse });
        const moved = getHighlightedEdge();
        fireEvent.pointerMove(getInput(), { ...at(1.5, 0.9), ...mouse });
        const returned = getHighlightedEdge();

        expect([pressed, moved, returned]).toEqual([null, "3", "4"]);
      },
    );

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

    test("矢印キーで今の点を移し、Shift と矢印でその向きの辺を押したと伝えること", () => {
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
      expect(callbacks.onPressEdge).toHaveBeenCalledExactlyOnceWith(
        10,
        "primary",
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
      expect(callbacks.onPressEdge).not.toHaveBeenCalled();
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

      expect(callbacks.onPressEdge).not.toHaveBeenCalled();
    });
  });

  describe("指で画面を送るのを止める点を渡さない場合", () => {
    beforeEach(() => {
      renderBoard();
    });

    test("盤面の全体で止めること", () => {
      const input = getInput();

      expect(input.classList).toContain("touch-none");
    });
  });

  describe("指で画面を送るのを止める点を渡した場合", () => {
    beforeEach(() => {
      renderBoard({ touchLockDots: [0, 5] });
    });

    test("その点のまわりだけで止めること", () => {
      const input = getInput();
      const locks = Array.from(
        input.querySelectorAll("[data-touch-lock-dot]"),
        (lock) => [
          lock.getAttribute("data-touch-lock-dot"),
          lock.classList.contains("touch-none"),
        ],
      );

      expect(input.classList).not.toContain("touch-none");
      expect(locks).toEqual([
        ["0", true],
        ["5", true],
      ]);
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
    // 中央上のマスを囲む輪は、3 と 1 に1つずつ、0 にも1つを引く。右へ延ばした線で 1 も多すぎになる。
    const edgeStates = createLoopPuzzleEnclosingLines(board, [1]).with(
      2,
      "line",
    );

    beforeEach(() => {
      renderBoard({ edgeStates });
    });

    test("多すぎる数字の印の下に、印が消えた瞬間から読める数字を置くこと", () => {
      const overClues = Array.from(
        getBoard().querySelectorAll('[data-clue-state="over"]'),
        (clue) => clue.classList.contains("fill-play-done"),
      );

      expect(overClues).toEqual([true, true]);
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

    test("輪の中を塗り、×と使わなかった点を片付けること", () => {
      const enclosure = getBoard().querySelector("[data-loop-enclosure]");
      const crosses = listCrosses();
      const unusedDots = getBoard().querySelectorAll("[data-unused-dot]");

      expect(enclosure).not.toBeNull();
      expect(crosses).toEqual([]);
      expect(unusedDots).toHaveLength(0);
    });

    test("塗りの上に数字を描き直し、塗りの始まりから遠い数字ほど後に替えること", () => {
      const orders = Object.fromEntries(
        Array.from(getBoard().querySelectorAll("[data-loop-clue]"), (clue) => [
          clue.textContent,
          Number(clue.getAttribute("data-loop-clue")),
        ]),
      );

      expect(Object.keys(orders).toSorted()).toEqual(["0", "1", "3"]);
      expect(orders["3"]).toBeLessThan(orders["1"] ?? 0);
    });

    test("まわりに×の無い 0 も、ほかの数字と同じ済んだ姿に、待たずに替えること", () => {
      const clues = listClues();
      const delayedMarks = getBoard().querySelectorAll("[data-marked]");

      expect(clues).toEqual(["3:settled", "1:settled", "0:settled"]);
      expect(delayedMarks).toHaveLength(0);
    });

    test("キーボードで点に合わせても、完成した絵に枠を重ねないこと", () => {
      fireEvent.focus(getDotButton(/^1行1列の点/));

      const focusedDot = getFocusedDot();

      expect(focusedDot).toBeNull();
    });

    test("演出を終えたことを伝えること", () => {
      expect(callbacks.onClearAnimationComplete).toHaveBeenCalledOnce();
    });

    test("押しても辺を押したと伝えないこと", () => {
      fireEvent.pointerDown(getInput(), at(0.5, 0));
      fireEvent.pointerUp(getInput(), at(0.5, 0));

      expect(callbacks.onPressEdge).not.toHaveBeenCalled();
    });
  });
});
