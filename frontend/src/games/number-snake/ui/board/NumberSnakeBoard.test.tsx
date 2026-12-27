import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  parseNumberSnakeBoard,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  NumberSnakeBoard,
  type NumberSnakeTouchScrollLock,
} from "@/games/number-snake/ui/board/NumberSnakeBoard";

const board = parseNumberSnakeBoard(["1 . 4", ". . .", "9 . ."]);

afterEach(cleanup);

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "ナンバースネーク盤面" });
}

function getCell(row: number, column: number): HTMLElement {
  return within(getBoard()).getByRole("button", {
    name: new RegExp(`^${row}行${column}列 `),
  });
}

function listMarkedNumbers(): (string | null | undefined)[] {
  const cells = within(getBoard()).getAllByRole("button");
  return Array.from(
    getBoard().querySelectorAll("[data-marked-cell]"),
    (mark) => cells[Number(mark.getAttribute("data-marked-cell"))]?.textContent,
  );
}

/** 1マス 100px の盤面として指を動かす。 */
function pointAt(
  type: "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel",
  clientX: number,
  clientY: number,
): void {
  vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 300, 300),
  );
  fireEvent[type](getBoard(), {
    pointerId: 1,
    pointerType: "touch",
    isPrimary: true,
    clientX,
    clientY,
  });
}

describe("NumberSnakeBoard", () => {
  const onPressCell = vi.fn();
  const trace = { onBegin: vi.fn(), onExtend: vi.fn(), onEnd: vi.fn() };

  function renderBoard({
    rows = ["1 . 4", ". 2 .", "9 . ."],
    interactionDisabled = false,
    blockingNumber,
    touchScrollLock,
  }: {
    blockingNumber?: number;
    rows?: readonly string[];
    interactionDisabled?: boolean;
    touchScrollLock?: NumberSnakeTouchScrollLock;
  } = {}) {
    render(
      <NumberSnakeBoard
        board={board}
        numbers={parseNumberSnakeNumbers(rows)}
        selectedNumber={3}
        interactionDisabled={interactionDisabled}
        blockingNumber={blockingNumber}
        onPressCell={onPressCell}
        trace={trace}
        touchScrollLock={touchScrollLock}
      />,
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("続く数字が隣り合う組と離れた組のある盤面の場合", () => {
    beforeEach(() => {
      renderBoard({ rows: ["1 . 4", ". 2 .", "9 . 3"] });
    });

    test("隣り合う組の間だけを線でつなぐこと", () => {
      const linked = Array.from(
        getBoard().querySelectorAll("[data-link]"),
        (link) => link.getAttribute("data-link"),
      );

      expect(linked).toEqual(["1", "2"]);
    });

    test("離れた組の両方の数字だけを赤い知らせにすること", () => {
      const separated = within(getBoard())
        .getAllByRole("button", { name: /離れている$/ })
        .map((cell) => cell.textContent);

      expect(separated).toEqual(["4", "3"]);
    });

    test("離れた組のうち、置いた数字だけの丸を赤くすること", () => {
      const reddened = [3, 4].map(
        (number) =>
          getBoard().querySelector<SVGElement>(`[data-bead-face="${number}"]`)
            ?.style.color === "var(--play-wrong)",
      );

      expect(reddened).toEqual([true, false]);
    });
  });

  const completionCases = [
    ["途中の盤面では、太い胴を見せない", ["1 3 4", ". 2 5", "9 7 6"], false],
    [
      "1から最後の数字までつながった盤面では、太い胴の蛇にする",
      ["1 3 4", "8 2 5", "9 7 6"],
      true,
    ],
  ] as const;

  test.each(completionCases)("%sこと", (_, rows, showsBody) => {
    renderBoard({ rows });

    const body = getBoard().querySelector("[data-body-distances]");

    expect(body !== null).toBe(showsBody);
  });

  describe("盤面の動きを当てられる場合", () => {
    const animate = vi.fn();

    beforeEach(() => {
      Object.assign(Element.prototype, { animate });
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("なぞりが進めないわけの数字を渡すと、その数字と丸だけを揺らすこと", () => {
      renderBoard({ blockingNumber: 2 });

      const shaken = animate.mock.contexts.map((element) => {
        const { number, bead } = (element as HTMLElement | SVGElement).dataset;
        return { number, bead };
      });

      expect(shaken).toEqual([{ number: "2" }, { bead: "2" }]);
    });
  });

  const scrollLockCases = [
    ["渡さないと、盤面の全体", undefined, true, []],
    [
      "数字のあるマスだけにすると、そのマス",
      "numbered-cells",
      false,
      ["1", "4", "2", "9"],
    ],
  ] as const;

  test.each(scrollLockCases)(
    "指のスクロールを止める範囲を%sにすること",
    (_, touchScrollLock, expectedBoard, expectedCells) => {
      renderBoard({ touchScrollLock });

      const lockedCells = within(getBoard())
        .getAllByRole("button")
        .filter((cell) => cell.classList.contains("touch-none"))
        .map((cell) => cell.textContent);

      expect(getBoard().classList.contains("touch-none")).toBe(expectedBoard);
      expect(lockedCells).toEqual(expectedCells);
    },
  );

  describe("遊べる盤面の場合", () => {
    beforeEach(() => {
      renderBoard();
    });

    test("マスを押すと、そのマスを知らせること", () => {
      fireEvent.click(getCell(2, 3));

      expect(onPressCell).toHaveBeenCalledExactlyOnceWith(5, "keyboard");
    });

    test("選んでいる数字の、盤面の前後でいちばん近い数字だけに印を付けること", () => {
      expect(listMarkedNumbers()).toEqual(["4", "2"]);
    });

    test("別のマスへ入らずに指を離すと、そのマスを押したことを知らせること", () => {
      pointAt("pointerDown", 150, 50);
      pointAt("pointerMove", 170, 60);
      pointAt("pointerUp", 170, 60);

      expect(onPressCell).toHaveBeenCalledExactlyOnceWith(1, "pointer");
      expect(trace.onBegin).not.toHaveBeenCalled();
    });

    test("押したマスへフォーカスを移すのを妨げないこと", () => {
      const allowed = fireEvent.pointerDown(getCell(1, 2), {
        pointerId: 1,
        isPrimary: true,
      });

      expect(allowed).toBe(true);
    });

    test("別のマスへ入ると、始めたマスからのなぞりとして知らせ、押したことにしないこと", () => {
      pointAt("pointerDown", 150, 150);
      pointAt("pointerMove", 50, 50);
      pointAt("pointerUp", 50, 50);

      expect(trace.onBegin).toHaveBeenCalledExactlyOnceWith([4, 0]);
      expect(trace.onEnd).toHaveBeenCalledOnce();
      expect(onPressCell).not.toHaveBeenCalled();
    });

    test("なぞりの途中の1回の動きで続けて入ったマスを、まとめて知らせること", () => {
      pointAt("pointerDown", 50, 50);
      pointAt("pointerMove", 150, 50);
      pointAt("pointerMove", 150, 250);

      expect(trace.onExtend).toHaveBeenCalledExactlyOnceWith([1, 4, 7]);
    });

    test("ブラウザが指を取ると、押したことにしないこと", () => {
      pointAt("pointerDown", 150, 50);
      pointAt("pointerCancel", 150, 50);
      pointAt("pointerUp", 150, 50);

      expect(onPressCell).not.toHaveBeenCalled();
    });

    test("矢印キーで隣のマスへフォーカスを移し、マスは押さないこと", () => {
      getCell(1, 1).focus();

      fireEvent.keyDown(getCell(1, 1), { key: "ArrowDown" });

      expect(document.activeElement).toBe(getCell(2, 1));
      expect(onPressCell).not.toHaveBeenCalled();
    });
  });

  describe("操作を受け付けない盤面の場合", () => {
    beforeEach(() => {
      renderBoard({ interactionDisabled: true });
    });

    test("マスをキーボードで押しても知らせないこと", () => {
      fireEvent.click(getCell(2, 3));

      expect(onPressCell).not.toHaveBeenCalled();
    });

    test("マスを指で押しても知らせないこと", () => {
      pointAt("pointerDown", 150, 50);
      pointAt("pointerUp", 150, 50);

      expect(onPressCell).not.toHaveBeenCalled();
    });

    test("マスをなぞっても知らせないこと", () => {
      pointAt("pointerDown", 150, 150);
      pointAt("pointerMove", 50, 50);
      pointAt("pointerUp", 50, 50);

      expect(trace.onBegin).not.toHaveBeenCalled();
      expect(trace.onExtend).not.toHaveBeenCalled();
      expect(trace.onEnd).not.toHaveBeenCalled();
    });
  });
});
