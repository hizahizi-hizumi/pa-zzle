import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { inspectPearlLoopBoard } from "@/games/pearl-loop/puzzle/rules";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import {
  PearlLoopBoard,
  type PearlLoopBoardStage,
} from "@/games/pearl-loop/ui/board/PearlLoopBoard";

/**
 * ```text
 * 0 -0-  1 -1-  2 -2-  3
 * 9     10     11     12
 * 4 -3-  5 -4-  6 -5-  7
 * 13    14     15     16
 * 8 -6-  9 -7- 10 -8- 11
 * ```
 */
const board = parsePearlLoopBoard(["B...", "...W", "...."]);
const empty = createEmptyPearlLoopEdgeStates(board);

const CELL_PX = 40;

const callbacks = {
  onTapEdge: vi.fn(),
  onCycleEdge: vi.fn(),
  onBeginStroke: vi.fn(),
  onMoveStroke: vi.fn(),
  onEndStroke: vi.fn(),
  onCancelStroke: vi.fn(),
  onClearAnimationComplete: vi.fn(),
};

function renderBoard(
  edgeStates: PearlLoopEdgeStates,
  {
    stage = "playing",
    erasingEdges,
  }: {
    stage?: PearlLoopBoardStage;
    erasingEdges?: readonly number[];
  } = {},
) {
  render(
    <PearlLoopBoard
      board={board}
      edgeStates={edgeStates}
      status={inspectPearlLoopBoard(board, edgeStates)}
      stage={stage}
      erasingEdges={erasingEdges}
      interactionDisabled={stage !== "playing"}
      {...callbacks}
    />,
  );
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "真珠つなぎ盤面 3行4列" });
}

function getInput(): Element {
  const input = getBoard().querySelector("[data-board-input]");
  if (!input) {
    throw new Error("盤面の入力の範囲が無い");
  }
  return input;
}

/** マスの一辺を 1 とした座標を、画面の座標へ直す。押せる範囲は盤から 0.5 だけ外側まである。 */
function at(x: number, y: number) {
  return {
    pointerId: 1,
    isPrimary: true,
    pointerType: "touch",
    clientX: (x + 0.5) * CELL_PX,
    clientY: (y + 0.5) * CELL_PX,
  };
}

function listMarkedTexts(attribute: string): (string | null)[] {
  return Array.from(getBoard().querySelectorAll(`[${attribute}]`), (element) =>
    element.getAttribute(attribute),
  );
}

function listMarked(attribute: string): number[] {
  return listMarkedTexts(attribute).map(Number);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 5 * CELL_PX, 4 * CELL_PX),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("PearlLoopBoard", () => {
  describe("何も引いていない盤面の場合", () => {
    beforeEach(() => {
      renderBoard(empty);
    });

    test("指で押して離すと、いちばん近い境目を押したと伝えること", () => {
      fireEvent.pointerDown(getInput(), at(1.95, 0.5));
      fireEvent.pointerMove(getInput(), at(2.2, 0.5));
      fireEvent.pointerUp(getInput(), at(2.2, 0.5));

      expect(callbacks.onTapEdge).toHaveBeenCalledExactlyOnceWith(1);
      expect(callbacks.onBeginStroke).not.toHaveBeenCalled();
    });

    test("触れた指の動きを、ブラウザのスクロールやタップの判定に渡さないこと", () => {
      const accepted = fireEvent.touchStart(getInput());

      expect(accepted).toBe(false);
    });

    test("右クリックでも境目を押したと伝えること", () => {
      fireEvent.pointerDown(getInput(), {
        ...at(1.5, 1),
        pointerType: "mouse",
        button: 2,
      });

      expect(callbacks.onTapEdge).toHaveBeenCalledExactlyOnceWith(10);
    });

    test("マスからマスへなぞると、通ったマスを順に伝え、押したとは伝えないこと", () => {
      fireEvent.pointerDown(getInput(), at(0.5, 0.5));
      fireEvent.pointerMove(getInput(), at(2.5, 0.5));
      fireEvent.pointerMove(getInput(), at(2.5, 1));
      fireEvent.pointerUp(getInput(), at(2.5, 1.05));

      expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(0);
      expect(callbacks.onMoveStroke.mock.calls).toEqual([[1], [2], [6]]);
      expect(callbacks.onEndStroke).toHaveBeenCalledOnce();
      expect(callbacks.onTapEdge).not.toHaveBeenCalled();
    });

    test("隣のマスに届かずに離した短いなぞりを、動いた向きの1本として伝えること", () => {
      fireEvent.pointerDown(getInput(), at(0.7, 0.5));
      fireEvent.pointerMove(getInput(), at(1.14, 0.5));
      fireEvent.pointerUp(getInput(), at(1.14, 0.5));

      expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(0);
      expect(callbacks.onMoveStroke).toHaveBeenCalledExactlyOnceWith(1);
      expect(callbacks.onEndStroke).toHaveBeenCalledOnce();
      expect(callbacks.onTapEdge).not.toHaveBeenCalled();
    });

    test("なぞりの途中で指を取られたら、打ち切りを伝えること", () => {
      fireEvent.pointerDown(getInput(), at(0.5, 0.5));
      fireEvent.pointerMove(getInput(), at(1.5, 0.5));
      fireEvent.pointerCancel(getInput(), at(1.5, 0.5));

      expect(callbacks.onCancelStroke).toHaveBeenCalledOnce();
      expect(callbacks.onEndStroke).not.toHaveBeenCalled();
    });

    test("2本目の指を受けないこと", () => {
      fireEvent.pointerDown(getInput(), {
        ...at(2, 0.5),
        pointerId: 2,
        isPrimary: false,
      });
      fireEvent.pointerUp(getInput(), {
        ...at(2, 0.5),
        pointerId: 2,
        isPrimary: false,
      });

      expect(callbacks.onTapEdge).not.toHaveBeenCalled();
    });

    test("マウスを境目に乗せると、×が付く所を薄く示すこと", () => {
      fireEvent.pointerMove(getInput(), {
        ...at(2, 0.5),
        pointerType: "mouse",
      });

      expect(listMarked("data-cross-preview")).toEqual([1]);
    });

    describe("マウスで境目を押した後の場合", () => {
      beforeEach(() => {
        fireEvent.pointerDown(getInput(), {
          ...at(2, 0.5),
          pointerType: "mouse",
        });
        fireEvent.pointerUp(getInput(), {
          ...at(2, 0.5),
          pointerType: "mouse",
        });
      });

      test.each([
        ["同じ境目の上にいる間は、予告を出さない", [2, 0.6], []],
        ["別の境目へ移ると、予告を出す", [1, 0.5], [0]],
      ] as const)("%sこと", (_, [x, y], expected) => {
        fireEvent.pointerMove(getInput(), {
          ...at(x, y),
          pointerType: "mouse",
        });

        const previews = listMarked("data-cross-preview");

        expect(previews).toEqual(expected);
      });
    });

    describe("左上のマスにキーボードで入った場合", () => {
      beforeEach(() => {
        within(getBoard())
          .getByRole("button", { name: "1行1列 黒い真珠" })
          .focus();
      });

      test("矢印キーで隣のマスへ移ること", () => {
        fireEvent.keyDown(document.activeElement ?? document.body, {
          key: "ArrowRight",
        });

        expect(document.activeElement?.textContent).toBe("1行2列");
      });

      test("今いるマスに枠を描くこと", () => {
        const framed = listMarked("data-focused-cell");

        expect(framed).toEqual([0]);
      });

      test("Shift と矢印キーで、その向きの境目を回すと伝えること", () => {
        fireEvent.keyDown(document.activeElement ?? document.body, {
          key: "ArrowDown",
          shiftKey: true,
        });

        expect(callbacks.onCycleEdge).toHaveBeenCalledExactlyOnceWith(9);
      });
    });
  });

  describe("クリア演出の途中で、キーボードのフォーカスが残っている場合", () => {
    beforeEach(() => {
      renderBoard(empty, { stage: "clearing" });
      act(() =>
        within(getBoard())
          .getByRole("button", { name: "1行1列 黒い真珠" })
          .focus(),
      );
    });

    test("今いるマスの枠を描かないこと", () => {
      const framed = listMarked("data-focused-cell");

      expect(framed).toEqual([]);
    });
  });

  describe("糸と×のある盤面の場合", () => {
    beforeEach(() => {
      renderBoard(
        parsePearlLoopThreads(["╶╴・・", "・・・・", "・・・・"]).with(
          1,
          "cross",
        ),
      );
    });

    test("マスの真ん中の点を、真珠のあるマスと糸の通ったマスには置かないこと", () => {
      const dotted = listMarked("data-cell-dot");

      expect(dotted).toEqual([2, 3, 4, 5, 6, 8, 9, 10, 11]);
    });

    test.each([
      ["糸", [1, 0.5], 0],
      ["×", [2, 0.5], 1],
    ] as const)(
      "マウスを%sの境目に乗せると、押すと消えることを示すこと",
      (_, [x, y], expected) => {
        fireEvent.pointerMove(getInput(), {
          ...at(x, y),
          pointerType: "mouse",
        });

        const previews = {
          erase: listMarked("data-erase-preview"),
          cross: listMarked("data-cross-preview"),
        };

        expect(previews).toEqual({ erase: [expected], cross: [] });
      },
    );
  });

  test("離すと消える糸の下に、マスの真ん中の点を出さないこと", () => {
    renderBoard(empty, { erasingEdges: [3, 4] });

    const dotted = listMarked("data-cell-dot");

    expect(dotted).toEqual([1, 2, 3, 8, 9, 10, 11]);
  });

  test("糸と×と、合った真珠を描くこと", () => {
    renderBoard(
      parsePearlLoopThreads(["┌─╴・", "│・・・", "╵・・・"]).with(12, "cross"),
    );

    const pearl = within(getBoard()).getByRole("button", {
      name: "1行1列 黒い真珠 決まりに合う 右に糸 下に糸",
    });

    expect(pearl).toBeTruthy();
    expect(listMarkedTexts("data-thread")).toEqual(["2 1 0 4 8"]);
    expect(listMarked("data-cross")).toEqual([12]);
  });

  test.each([
    [
      "全部の真珠を通る前に閉じた輪",
      ["┌─┐・", "│・│・", "└─┘・"],
      { threads: ["0 1 2 6 10 9 8 4"], knots: [] },
    ],
    [
      "枝分かれしたマス",
      ["・╷・・", "╶┼╴・", "・╵・・"],
      { threads: [], knots: [5] },
    ],
    [
      "全部の真珠を通り、外に糸が残る輪",
      ["┌──┐", "│╶╴│", "└──┘"],
      { threads: [], knots: [] },
    ],
  ])("%sの赤い所を示すこと", (_, threadRows, expected) => {
    renderBoard(parsePearlLoopThreads(threadRows));

    const threads = Array.from(
      getBoard().querySelectorAll("[data-violated]"),
      (thread) => thread.getAttribute("data-thread"),
    );

    expect({ threads, knots: listMarked("data-branching") }).toEqual(expected);
  });

  test.each([
    ["全部の真珠を通る輪の外に残った", ["┌──┐", "│╶╴│", "└──┘"], ["5 6"]],
    ["まだ輪ができていない盤面の", ["┌─╴・", "│・・・", "╵・╶╴"], []],
    ["赤い輪の外に残った", ["┌─┐・", "│・│╷", "└─┘╵"], []],
  ])(
    "%s糸のうち、消せば仕上がる糸だけを、残った糸として示すこと",
    (_, threadRows, expected) => {
      renderBoard(parsePearlLoopThreads(threadRows));

      const loose = Array.from(
        getBoard().querySelectorAll("[data-loose]"),
        (thread) => thread.getAttribute("data-thread"),
      );

      expect(loose).toEqual(expected);
    },
  );

  test("なぞって消している糸の跡を、残っている糸と分けて示すこと", () => {
    renderBoard(parsePearlLoopThreads(["╶╴・・", "・・・・", "・・・・"]), {
      erasingEdges: [1, 2],
    });

    const marks = {
      threads: listMarkedTexts("data-thread"),
      erasing: listMarkedTexts("data-erasing"),
    };

    expect(marks).toEqual({ threads: ["0 1"], erasing: ["1 2 3"] });
  });

  describe("解き終えた盤面の場合", () => {
    beforeEach(() => {
      renderBoard(
        parsePearlLoopThreads(["┌──┐", "│・・│", "└──┘"]).with(4, "cross"),
        { stage: "clearing" },
      );
    });

    test("演出を終えたことを伝えること", () => {
      expect(callbacks.onClearAnimationComplete).toHaveBeenCalledOnce();
    });

    test("押しても境目を押したと伝えないこと", () => {
      fireEvent.pointerDown(getInput(), at(2, 0.5));
      fireEvent.pointerUp(getInput(), at(2, 0.5));

      expect(callbacks.onTapEdge).not.toHaveBeenCalled();
    });
  });

  test.each([
    ["finished-loop", { crosses: [], fading: true, constellation: false }],
    ["constellation", { crosses: [], fading: false, constellation: true }],
  ] as const)(
    "%s では、×を片付け、星座の姿にするときだけマスの点と縁取りも消すこと",
    (stage, expected) => {
      renderBoard(
        parsePearlLoopThreads(["┌──┐", "│・・│", "└──┘"]).with(4, "cross"),
        { stage },
      );

      const shown = {
        crosses: listMarked("data-cross"),
        fading: listMarkedTexts("data-clear-fade").length > 0,
        constellation: listMarkedTexts("data-constellation").length > 0,
      };

      expect(shown).toEqual(expected);
    },
  );
});
