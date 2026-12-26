import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import {
  parseShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { drawShikakuRectangles } from "@/games/shikaku/puzzle/transitions";
import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";

const board = parseShikakuBoard(["4.2", "...", ".3.", "..3"]);
const fitting = { top: 0, left: 0, height: 2, width: 2 };
const violating = { top: 2, left: 0, height: 1, width: 2 };
const rectangles = drawShikakuRectangles(board, [fitting, violating]);

const cellSide = 100;
const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };
const secondTouch = { ...touch, pointerId: 2, isPrimary: false };

function getCellCenter(cellIndex: number) {
  return {
    clientX: ((cellIndex % 3) + 0.5) * cellSide,
    clientY: (Math.floor(cellIndex / 3) + 0.5) * cellSide,
  };
}

function getBoardGroup(): HTMLElement {
  return screen.getByRole("group", { name: "四角に切れ盤面 4行3列" });
}

function press(cellIndex: number, pointer = touch) {
  fireEvent.pointerDown(getBoardGroup(), {
    ...pointer,
    ...getCellCenter(cellIndex),
  });
}

function trace(cellIndices: readonly number[], pointer = touch) {
  for (const cellIndex of cellIndices) {
    fireEvent.pointerMove(getBoardGroup(), {
      ...pointer,
      ...getCellCenter(cellIndex),
    });
  }
}

function release(pointer = touch) {
  fireEvent.pointerUp(getBoardGroup(), pointer);
}

afterEach(cleanup);

describe("ShikakuBoard", () => {
  const onDrawRectangle = vi.fn<(rectangle: ShikakuRectangle) => void>();
  const onRemoveRectangle = vi.fn<(cellIndex: number) => void>();
  const onDraftResize = vi.fn();

  function renderBoard(interactionDisabled = false) {
    render(
      <ShikakuBoard
        board={board}
        rectangles={rectangles}
        interactionDisabled={interactionDisabled}
        onDrawRectangle={onDrawRectangle}
        onRemoveRectangle={onRemoveRectangle}
        onDraftResize={onDraftResize}
      />,
    );
    vi.spyOn(getBoardGroup(), "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, cellSide * 3, cellSide * 4),
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("操作を受け付ける場合", () => {
    beforeEach(() => {
      renderBoard();
    });

    test("引く四角に重なる四角だけを、離す前に薄くすること", () => {
      press(8);
      trace([7]);

      const pieces = Array.from(
        getBoardGroup().querySelectorAll("[data-piece]"),
        (piece) => piece.hasAttribute("data-faded"),
      );

      expect(pieces).toEqual([false, true]);
    });

    test("マスを移るたびに、囲む数が変わったことを通知すること", () => {
      press(8);
      trace([7, 7, 6]);

      expect(onDraftResize).toHaveBeenCalledTimes(2);
    });

    test("なぞっている間、囲んだマスの数を出すこと", () => {
      press(11);
      trace([10, 7]);

      const count = screen.getByRole("status").textContent;

      expect(count).toBe("4マス");
    });

    test("指を離すと、始めのマスと終わりのマスを角にした四角を1回だけ引くこと", () => {
      press(11);
      trace([10, 7]);
      release();

      expect(onDrawRectangle.mock.calls).toEqual([
        [{ top: 2, left: 1, height: 2, width: 2 }],
      ]);
      expect(onRemoveRectangle).not.toHaveBeenCalled();
      expect(screen.queryByRole("status")).toBeNull();
    });

    test("動かさずに離すと、そのマスの四角を消すことを通知すること", () => {
      press(4);
      release();

      expect(onRemoveRectangle.mock.calls).toEqual([[4]]);
      expect(onDrawRectangle).not.toHaveBeenCalled();
    });

    test("始めのマスへ戻して離すと、引きも消しもしないこと", () => {
      press(4);
      trace([5, 4]);
      release();

      expect(onDrawRectangle).not.toHaveBeenCalled();
      expect(onRemoveRectangle).not.toHaveBeenCalled();
    });

    const interruptions = [
      ["pointercancel", fireEvent.pointerCancel],
      ["lostpointercapture", fireEvent.lostPointerCapture],
    ] as const;

    test.each(interruptions)(
      "なぞりが %s で中断すると、引きも消しもしないこと",
      (_, interrupt) => {
        press(4);
        trace([5]);
        interrupt(getBoardGroup(), touch);
        release();

        expect(onDrawRectangle).not.toHaveBeenCalled();
        expect(onRemoveRectangle).not.toHaveBeenCalled();
        expect(screen.queryByRole("status")).toBeNull();
      },
    );

    test("盤の外で離すと、いちばん近い端のマスまでの四角を引くこと", () => {
      press(8);
      fireEvent.pointerMove(getBoardGroup(), {
        ...touch,
        clientX: 250,
        clientY: 900,
      });
      release();

      expect(onDrawRectangle.mock.calls).toEqual([
        [{ top: 2, left: 2, height: 2, width: 1 }],
      ]);
    });

    const secondTouchEnds = [
      ["盤から離れて", fireEvent.lostPointerCapture],
      ["中断して", fireEvent.pointerCancel],
    ] as const;

    test.each(secondTouchEnds)(
      "なぞっている途中に触れた別の指が%sも、1本目の指を離すと四角を1回引くこと",
      (_, endSecondTouch) => {
        press(8);
        trace([7]);
        press(0, secondTouch);
        endSecondTouch(getBoardGroup(), secondTouch);
        release();

        expect(onDrawRectangle.mock.calls).toEqual([
          [{ top: 2, left: 1, height: 1, width: 2 }],
        ]);
      },
    );

    const ignoredPointers = [
      ["2本目の指", { ...secondTouch, button: 0 }],
      [
        "マウスの右ボタン",
        { pointerId: 1, pointerType: "mouse", isPrimary: true, button: 2 },
      ],
    ] as const;

    test.each(ignoredPointers)("%s では操作を始めないこと", (_, pointer) => {
      press(4, pointer);
      trace([5], pointer);
      release(pointer);

      expect(onDrawRectangle).not.toHaveBeenCalled();
      expect(onRemoveRectangle).not.toHaveBeenCalled();
    });
  });

  describe("キーボードで操作する場合", () => {
    function getCell(cellIndex: number): HTMLElement {
      return screen.getByRole("button", {
        name: new RegExp(
          `^${Math.floor(cellIndex / 3) + 1}行${(cellIndex % 3) + 1}列`,
        ),
      });
    }

    /** ブラウザは、フォーカスのあるボタンの Enter と Space を `detail` が 0 の click にする。 */
    function confirm() {
      fireEvent.click(document.activeElement ?? document.body, { detail: 0 });
    }

    function pressKeys(...keys: string[]) {
      for (const key of keys) {
        fireEvent.keyDown(document.activeElement ?? document.body, { key });
      }
    }

    beforeEach(() => {
      renderBoard();
      act(() => getCell(8).focus());
    });

    test("始めと終わりを決めると、矢印で広げた四角を引くこと", () => {
      confirm();
      pressKeys("ArrowLeft", "ArrowDown");
      confirm();

      expect(onDrawRectangle.mock.calls).toEqual([
        [{ top: 2, left: 1, height: 2, width: 2 }],
      ]);
      expect(document.activeElement).toBe(getCell(10));
    });

    test("始めを決めてから Escape を押すと、次の決定では引かずに始めを決め直すこと", () => {
      confirm();
      pressKeys("ArrowLeft", "Escape");
      confirm();

      expect(onDrawRectangle).not.toHaveBeenCalled();
      expect(screen.queryByRole("status")).toBeNull();
    });

    test.each(["Delete", "Backspace"])(
      "%s で、選んだマスの四角を消すことを通知すること",
      (key) => {
        pressKeys("ArrowLeft", key);

        expect(onRemoveRectangle.mock.calls).toEqual([[7]]);
      },
    );
  });

  const focusCases = [
    ["マウス", "mouse", true],
    ["指", "touch", false],
  ] as const;

  test.each(focusCases)(
    "%sで押すとき、押したマスへフォーカスを移すかを分けること",
    (_, pointerType, movesFocus) => {
      renderBoard();

      const notPrevented = fireEvent.pointerDown(getBoardGroup(), {
        ...touch,
        ...getCellCenter(8),
        pointerType,
        button: 0,
      });

      expect(notPrevented).toBe(movesFocus);
    },
  );

  describe("四角が盤面から消えた場合", () => {
    const animate = vi.fn<Element["animate"]>();

    beforeEach(() => {
      Element.prototype.animate = animate.mockImplementation(
        () =>
          ({
            finished: Promise.resolve(),
            cancel: vi.fn(),
          }) as unknown as Animation,
      );
      const props = {
        board,
        interactionDisabled: false,
        onDrawRectangle,
        onRemoveRectangle,
      };
      const { rerender } = render(
        <ShikakuBoard {...props} rectangles={rectangles} />,
      );
      rerender(<ShikakuBoard {...props} rectangles={[]} />);
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("消えた直後は、部屋も赤い四角も端から消していくこと", () => {
      const erasing = getBoardGroup().querySelectorAll("[data-erasing]");
      const keyframes = animate.mock.lastCall?.[0];

      expect(erasing).toHaveLength(rectangles.length);
      expect(keyframes).toEqual([
        { clipPath: "inset(0 0 0 0)" },
        { clipPath: "inset(0 0 0 100%)" },
      ]);
    });

    test("消す動きを終えると、その四角を残さないこと", async () => {
      await waitFor(() => {
        expect(getBoardGroup().querySelector("[data-erasing]")).toBeNull();
      });

      expect(getBoardGroup().querySelector("[data-piece]")).toBeNull();
    });
  });

  test("部屋を消した後に盤面を開き直しても、残った部屋の壁の口を同じ所に開けること", () => {
    const houseBoard = parseShikakuBoard(["2.", "2.", ".."]);
    const states = [
      [],
      [{ top: 0, left: 0, height: 1, width: 2 }],
      [
        { top: 0, left: 0, height: 1, width: 2 },
        { top: 1, left: 0, height: 1, width: 2 },
      ],
      [{ top: 1, left: 0, height: 1, width: 2 }],
    ].map((rooms) =>
      rooms.map((room) => ({ ...room, roomKind: "bath" as const })),
    );
    function renderState(step: number, shownStates: typeof states) {
      return (
        <ShikakuBoard
          board={houseBoard}
          rectangles={shownStates[step] ?? []}
          history={shownStates.slice(0, step)}
          interactionDisabled={false}
          onDrawRectangle={onDrawRectangle}
          onRemoveRectangle={onRemoveRectangle}
        />
      );
    }
    function readWalls(): string[] {
      return Array.from(
        document.querySelectorAll('[data-piece="room"] line'),
        (wall) => wall.outerHTML,
      );
    }
    const { rerender, unmount } = render(renderState(0, states));
    for (const step of [1, 2, 3]) {
      rerender(renderState(step, states));
    }
    const before = readWalls();
    unmount();

    render(renderState(3, structuredClone(states)));

    // 上の壁の口は、消した部屋が開けたもの。
    expect(before).toHaveLength(5);
    expect(readWalls()).toEqual(before);
  });

  describe("引くのをやめる手を受け取る場合", () => {
    const onDraftingChange =
      vi.fn<(cancelDraft: (() => void) | null) => void>();
    let unmount: () => void;

    beforeEach(() => {
      const rendered = render(
        <ShikakuBoard
          board={board}
          rectangles={rectangles}
          interactionDisabled={false}
          onDrawRectangle={onDrawRectangle}
          onRemoveRectangle={onRemoveRectangle}
          onDraftingChange={onDraftingChange}
        />,
      );
      unmount = rendered.unmount;
      fireEvent.click(screen.getByRole("button", { name: /^3行3列/ }), {
        detail: 0,
      });
    });

    test("引き始めに受け取った手で、引く前の四角を消して null を受け取ること", () => {
      const cancelDraft = onDraftingChange.mock.lastCall?.[0];
      act(() => cancelDraft?.());

      const draft = getBoardGroup().querySelector("[data-draft]");

      expect(cancelDraft).toBeTypeOf("function");
      expect(draft).toBeNull();
      expect(onDraftingChange).toHaveBeenLastCalledWith(null);
    });

    test("引いている途中で盤面が外れると、null を受け取ること", () => {
      unmount();

      expect(onDraftingChange).toHaveBeenLastCalledWith(null);
    });
  });

  const touchLockCases = [
    ["渡さないときは盤面の全体", undefined, true, []],
    ["渡したときはそのマスの上だけ", [4], false, ["4"]],
  ] as const;

  test.each(touchLockCases)(
    "touchLockCells を%sで、指のスクロールを止めること",
    (_, touchLockCells, locksBoard, lockedCells) => {
      render(
        <ShikakuBoard
          board={board}
          rectangles={rectangles}
          interactionDisabled={false}
          touchLockCells={touchLockCells}
          onDrawRectangle={onDrawRectangle}
          onRemoveRectangle={onRemoveRectangle}
        />,
      );

      const locks = Array.from(
        getBoardGroup().querySelectorAll("[data-touch-lock-cell]"),
        (lock) => lock.getAttribute("data-touch-lock-cell"),
      );

      expect(getBoardGroup().classList.contains("touch-none")).toBe(locksBoard);
      expect(locks).toEqual(lockedCells);
    },
  );

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      renderBoard(true);
    });

    test("なぞっても押しても通知しないこと", () => {
      press(4);
      trace([5]);
      release();

      expect(onDrawRectangle).not.toHaveBeenCalled();
      expect(onRemoveRectangle).not.toHaveBeenCalled();
    });
  });
});
