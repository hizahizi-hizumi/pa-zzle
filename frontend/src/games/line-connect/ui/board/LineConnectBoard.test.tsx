import {
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ComponentProps } from "react";

import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  beginLineConnectStroke,
  type LineConnectDrawing,
  traceLineConnectStroke,
} from "@/games/line-connect/puzzle/drawing";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";
import { LineConnectBoard } from "@/games/line-connect/ui/board/LineConnectBoard";

// 0  1  2
// 3  4  5
// 6  7  8
// 9 10 11
const board = parseLineConnectBoard(["A.A", "B..", "...", "..B"]);
const drawing: LineConnectDrawing = {
  lines: [
    [[], []],
    [[3, 4], []],
  ],
  bastings: [[6, 7]],
  stroke: null,
  selectedCell: 4,
};
const callbacks = {
  onBeginStroke: vi.fn(),
  onTraceStroke: vi.fn(),
  onEndStroke: vi.fn(),
  onCancelStroke: vi.fn(),
  onReleaseSelection: vi.fn(),
  onClearAnimationComplete: vi.fn(),
};

const CELL_PX = 40;

function renderBoard(
  props: Partial<ComponentProps<typeof LineConnectBoard>> = {},
): HTMLElement {
  render(
    <LineConnectBoard
      board={board}
      drawing={drawing}
      notice={null}
      solved={false}
      clearing={false}
      interactionDisabled={false}
      {...callbacks}
      {...props}
    />,
  );
  const element = screen.getByRole("group", {
    name: `${LINE_CONNECT_DISPLAY_NAME}盤面 4行3列`,
  });
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, CELL_PX * 3, CELL_PX * 4),
  );
  return element;
}

function atCell(cell: number) {
  return {
    pointerId: 1,
    isPrimary: true,
    button: 0,
    pointerType: "touch",
    clientX: ((cell % 3) + 0.5) * CELL_PX,
    clientY: (Math.floor(cell / 3) + 0.5) * CELL_PX,
  };
}

function getCell(element: HTMLElement, name: string): HTMLElement {
  return within(element).getByRole("button", { name });
}

afterEach(cleanup);

describe("LineConnectBoard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("完成の演出の途中の場合", () => {
    const finish = vi.fn();
    const onClearSkip = vi.fn();
    let element: HTMLElement;

    beforeEach(() => {
      Object.defineProperty(Element.prototype, "animate", {
        configurable: true,
        value: () => ({
          currentTime: 600,
          finished: new Promise(() => {}),
          finish,
          cancel: vi.fn(),
        }),
      });
      element = renderBoard({
        solved: true,
        clearing: true,
        interactionDisabled: true,
        onClearSkip,
      });
    });

    afterEach(() => {
      cleanup();
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("盤面を押すと、線を引かずに演出を飛ばし、飛ばしたことを伝えること", () => {
      fireEvent.pointerDown(element, atCell(0));

      expect(finish).toHaveBeenCalled();
      expect(onClearSkip).toHaveBeenCalledOnce();
      expect(callbacks.onBeginStroke).not.toHaveBeenCalled();
    });
  });

  describe("触る所を案内している場合", () => {
    const heldName = "2行2列 線2 選択中";
    const goalName = "3行3列 空いたマス";
    let element: HTMLElement;

    beforeEach(() => {
      element = renderBoard({
        cues: [4, 8].map((cell) => ({
          cell,
          kind: "mark",
          recallId: null,
          swipe: null,
        })),
      });
    });

    test("選んだマスを除いて、案内の印を出すこと", () => {
      const markedCells = [heldName, goalName].filter(
        (name) =>
          getCell(element, name).querySelector("[data-tutorial-cue]") !== null,
      );

      expect(markedCells).toEqual([goalName]);
    });
  });

  describe("操作できる盤面の場合", () => {
    let element: HTMLElement;

    beforeEach(() => {
      element = renderBoard();
    });

    const nameCases = [
      ["丸", "1行1列 丸1"],
      ["選んだ先端", "2行2列 線2 選択中"],
      ["空いたマス", "3行3列 空いたマス"],
      ["しつけ糸", "3行1列 しつけ糸"],
    ] as const;

    test.each(nameCases)("%sの位置と中身を読み上げること", (_, name) => {
      const cell = getCell(element, name);

      expect(cell).toBeTruthy();
    });

    test("押した所からなぞったマスを、離すまで順に伝えること", () => {
      fireEvent.pointerDown(element, atCell(0));
      fireEvent.pointerMove(element, atCell(1));
      fireEvent.pointerUp(element, atCell(1));

      expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(0);
      expect(callbacks.onTraceStroke).toHaveBeenCalledExactlyOnceWith([
        { from: 0, to: 1, horizontalFirst: true },
      ]);
      expect(callbacks.onEndStroke).toHaveBeenCalledOnce();
      expect(callbacks.onCancelStroke).not.toHaveBeenCalled();
    });

    test("丸のすぐ外を押して丸を握ったら、指が少し動いただけでは移ったマスを伝えないこと", () => {
      const nearTerminal = { ...atCell(8), clientY: 2.95 * CELL_PX };
      fireEvent.pointerDown(element, nearTerminal);
      fireEvent.pointerMove(element, {
        ...nearTerminal,
        clientY: 2.93 * CELL_PX,
      });

      expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(11);
      expect(callbacks.onTraceStroke).not.toHaveBeenCalled();
    });

    test("なぞりが途中で奪われると、離したことではなく取り消しを伝えること", () => {
      fireEvent.pointerDown(element, atCell(0));
      fireEvent.pointerCancel(element, atCell(0));

      expect(callbacks.onCancelStroke).toHaveBeenCalledOnce();
      expect(callbacks.onEndStroke).not.toHaveBeenCalled();
    });

    test("なぞっている間の2本目の指を受けないこと", () => {
      fireEvent.pointerDown(element, atCell(0));
      fireEvent.pointerDown(element, {
        ...atCell(8),
        pointerId: 2,
        isPrimary: false,
      });

      expect(callbacks.onBeginStroke).toHaveBeenCalledOnce();
    });

    test("touchstart の既定の動作を止めること", () => {
      const event = createEvent.touchStart(element);
      fireEvent(element, event);

      expect(event.defaultPrevented).toBe(true);
    });

    test("キーボードで押したマスを、押して離した操作として伝えること", () => {
      fireEvent.click(getCell(element, "1行1列 丸1"));

      expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(0);
      expect(callbacks.onEndStroke).toHaveBeenCalledOnce();
    });

    test("キーボードで選んだ先端を押すと、選びを外すことを伝えること", () => {
      fireEvent.click(getCell(element, "2行2列 線2 選択中"));

      expect(callbacks.onReleaseSelection).toHaveBeenCalledOnce();
      expect(callbacks.onBeginStroke).not.toHaveBeenCalled();
    });
  });

  test("キーボードで選んだしつけ糸の端を押すと、指で押したときと同じ操作として伝えること", () => {
    const element = renderBoard({ drawing: { ...drawing, selectedCell: 7 } });
    fireEvent.click(getCell(element, "3行2列 しつけ糸 選択中"));

    expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(7);
    expect(callbacks.onReleaseSelection).not.toHaveBeenCalled();
  });

  describe("画面を送れる盤面の場合", () => {
    let element: HTMLElement;

    beforeEach(() => {
      element = renderBoard({ touchScrollLock: "threads" });
    });

    function getTouchLock(cell: number): HTMLElement | null {
      return element.querySelector<HTMLElement>(
        `[data-touch-lock-cell="${cell}"]`,
      );
    }

    test("丸・線・しつけ糸の上だけで、画面を送らせないこと", () => {
      const locked = Array.from(
        element.querySelectorAll("[data-touch-lock-cell]"),
        (lock) => Number(lock.getAttribute("data-touch-lock-cell")),
      ).toSorted((left, right) => left - right);

      expect(locked).toEqual([0, 2, 3, 4, 6, 7, 11]);
    });

    test("画面を送らせない所から、指でなぞれること", () => {
      fireEvent.pointerDown(getTouchLock(4)!, atCell(4));
      fireEvent.pointerMove(element, atCell(5));

      expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(4);
      expect(callbacks.onTraceStroke).toHaveBeenCalledOnce();
    });

    test("ほかのマスでは、指を離したときに押した操作として伝えること", () => {
      fireEvent.pointerDown(element, atCell(5));
      const beganBeforeRelease = callbacks.onBeginStroke.mock.calls.length;
      fireEvent.pointerUp(element, atCell(5));

      expect(beganBeforeRelease).toBe(0);
      expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(5);
      expect(callbacks.onEndStroke).toHaveBeenCalledOnce();
    });

    test("ほかのマスに置いた指で画面を送り始めたら、押したことにしないこと", () => {
      fireEvent.pointerDown(element, atCell(5));
      fireEvent.pointerCancel(element, atCell(5));
      fireEvent.pointerUp(element, atCell(5));

      expect(callbacks.onBeginStroke).not.toHaveBeenCalled();
    });

    test("画面を送らせない所だけで、touchstart の既定の動作を止めること", () => {
      const onThread = createEvent.touchStart(getTouchLock(4)!);
      const onEmptyCell = createEvent.touchStart(element);
      fireEvent(getTouchLock(4)!, onThread);
      fireEvent(element, onEmptyCell);

      expect([onThread.defaultPrevented, onEmptyCell.defaultPrevented]).toEqual(
        [true, false],
      );
    });
  });

  describe("操作を受けない盤面の場合", () => {
    let element: HTMLElement;

    beforeEach(() => {
      element = renderBoard({ interactionDisabled: true });
    });

    test("押してもなぞりを始めないこと", () => {
      fireEvent.pointerDown(element, atCell(0));

      expect(callbacks.onBeginStroke).not.toHaveBeenCalled();
    });
  });

  describe("ほかの線を仮に切っている場合", () => {
    let element: HTMLElement;

    beforeEach(() => {
      element = renderBoard({
        drawing: {
          lines: [
            [[], []],
            [[3, 4, 5], []],
          ],
          bastings: [],
          stroke: {
            startCell: 0,
            moved: {
              line: 0,
              side: 0,
              path: [0, 1, 4],
              otherPath: [2],
              gripped: [0],
              splitCell: null,
            },
            dragged: true,
          },
          selectedCell: null,
        },
      });
    });

    test("切れる線の元の道筋を残して見せること", () => {
      const suspendedLines = Array.from(
        element.querySelectorAll<SVGElement>(
          "[data-suspended-lines] [data-line]",
        ),
        (line) => line.dataset.line,
      );

      expect(suspendedLines).toEqual(["1"]);
    });
  });

  describe("全部つないでマスが余った場合", () => {
    let element: HTMLElement;

    beforeEach(() => {
      element = renderBoard({
        drawing: {
          lines: [
            [[0, 1, 2], []],
            [[3, 4, 5, 8, 11], []],
          ],
          bastings: [],
          stroke: null,
          selectedCell: null,
        },
      });
    });

    test("余ったマスに印を付けること", () => {
      const cells = Array.from(
        element.querySelectorAll<SVGElement>(
          `[${lineConnectFigureParts.leftoverCell}]`,
        ),
        (cell) => Number(cell.dataset.leftoverCell),
      );

      expect(cells).toEqual([6, 7, 9, 10]);
    });
  });

  describe("線がつながって選びが外れる場合", () => {
    const props = {
      board,
      notice: null,
      solved: false,
      clearing: false,
      interactionDisabled: false,
      ...callbacks,
    };
    const selected: LineConnectDrawing = {
      lines: [
        [[0, 1], []],
        [[], []],
      ],
      bastings: [],
      stroke: null,
      selectedCell: 1,
    };
    const traced = traceLineConnectStroke(
      board,
      beginLineConnectStroke({ ...selected, selectedCell: null }, 1),
      { from: 1, to: 4, horizontalFirst: false },
    ).drawing;
    const connected: LineConnectDrawing = {
      lines: [
        [[0, 1, 2], []],
        [[], []],
      ],
      bastings: [],
      stroke: null,
      selectedCell: null,
    };
    let rerender: ReturnType<typeof render>["rerender"];

    describe.each([
      ["選んだ先端から進めてつながる", selected, "1行2列 線1 選択中"],
      ["なぞってつながる", traced, "2行2列 線1 選択中"],
    ] as const)("マスにフォーカスがあり、%s場合", (_, before, name) => {
      beforeEach(() => {
        ({ rerender } = render(
          <LineConnectBoard {...props} drawing={before} />,
        ));
        screen.getByRole("button", { name }).focus();
      });

      test("着いた丸へフォーカスを移すこと", () => {
        rerender(<LineConnectBoard {...props} drawing={connected} />);

        expect(document.activeElement?.getAttribute("aria-label")).toBe(
          "1行3列 丸1",
        );
      });
    });

    describe("マスにフォーカスが無い場合", () => {
      beforeEach(() => {
        ({ rerender } = render(
          <LineConnectBoard {...props} drawing={traced} />,
        ));
      });

      test("着いた丸を、次にフォーカスが入るマスにすること", () => {
        rerender(<LineConnectBoard {...props} drawing={connected} />);
        const tabStops = screen
          .getAllByRole("button")
          .filter((cell) => cell.tabIndex === 0)
          .map((cell) => cell.getAttribute("aria-label"));

        expect(tabStops).toEqual(["1行3列 丸1"]);
        expect(document.activeElement).toBe(document.body);
      });
    });
  });
});
