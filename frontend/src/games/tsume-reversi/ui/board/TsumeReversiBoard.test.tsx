import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TsumeReversiOperation } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import { TsumeReversiBoard } from "@/games/tsume-reversi/ui/board/TsumeReversiBoard";

const board = parseTsumeReversiBoard(
  "BW..../....../....../....../....../......",
);

afterEach(cleanup);

describe("TsumeReversiBoard", () => {
  const onPressCell = vi.fn<(cellIndex: number) => void>();

  function getCell(name: string): HTMLElement {
    return within(
      screen.getByRole("group", { name: "詰めリバーシ盤面" }),
    ).getByRole("button", { name });
  }

  beforeEach(() => {
    onPressCell.mockClear();
  });

  describe("操作できる場合", () => {
    beforeEach(() => {
      render(
        <TsumeReversiBoard
          board={board}
          interactionDisabled={false}
          onPressCell={onPressCell}
        />,
      );
    });

    test("全部のマスをボタンにし、位置と石を名前で伝え、置けるマスを区別しないこと", () => {
      const names = within(screen.getByRole("group"))
        .getAllByRole("button")
        .map((cell) => cell.getAttribute("aria-label"));

      expect(names).toHaveLength(36);
      expect(names.slice(0, 4)).toEqual([
        "1行1列 黒",
        "1行2列 白",
        "1行3列 空き",
        "1行4列 空き",
      ]);
    });

    test("マスのクリックで、そのマスを知らせること", () => {
      fireEvent.click(getCell("2行1列 空き"));

      expect(onPressCell).toHaveBeenCalledExactlyOnceWith(6);
    });

    test("前の指を離す前に次のマスへ触れても、2つとも押した順に知らせること", () => {
      const touch = { pointerType: "touch", clientX: 0, clientY: 0 };
      const first = getCell("1行3列 空き");
      const second = getCell("6行6列 空き");

      fireEvent.pointerDown(first, { ...touch, pointerId: 1 });
      fireEvent.pointerDown(second, { ...touch, pointerId: 2 });
      fireEvent.pointerUp(first, { ...touch, pointerId: 1 });
      fireEvent.pointerUp(second, { ...touch, pointerId: 2 });

      expect(onPressCell.mock.calls).toEqual([[2], [35]]);
    });

    test("矢印キーで、隣のマスへフォーカスを移すこと", () => {
      fireEvent.keyDown(getCell("1行1列 黒"), { key: "ArrowRight" });
      fireEvent.keyDown(getCell("1行2列 白"), { key: "ArrowDown" });

      const focusedName = document.activeElement?.getAttribute("aria-label");

      expect(focusedName).toBe("2行2列 空き");
    });

    const enterCases = [
      ["押し始めの Enter は、ブラウザの click に任せる", false, true],
      ["押し続けた Enter の繰り返しは、click にさせない", true, false],
    ] as const;

    test.each(enterCases)("%sこと", (_, repeat, expected) => {
      const clickAllowed = fireEvent.keyDown(getCell("1行1列 黒"), {
        key: "Enter",
        repeat,
      });

      expect(clickAllowed).toBe(expected);
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      render(
        <TsumeReversiBoard
          board={board}
          interactionDisabled
          onPressCell={onPressCell}
        />,
      );
    });

    test("クリックを知らせないこと", () => {
      fireEvent.click(getCell("1行3列 空き"));

      expect(onPressCell).not.toHaveBeenCalled();
    });
  });

  describe("押した後の知らせ", () => {
    let animate: ReturnType<typeof vi.fn<Element["animate"]>>;
    let rerender: ReturnType<typeof render>["rerender"];

    beforeEach(() => {
      animate = vi.fn<Element["animate"]>(
        () => ({ cancel: vi.fn() }) as unknown as Animation,
      );
      Element.prototype.animate = animate;
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
      vi.unstubAllGlobals();
    });

    function renderOperation(operation: TsumeReversiOperation) {
      return (
        <TsumeReversiBoard
          board={board}
          operation={operation}
          interactionDisabled={false}
          onPressCell={onPressCell}
        />
      );
    }

    function listAnimatedCells() {
      return animate.mock.contexts.map((element) =>
        (element as Element).closest("button")?.getAttribute("aria-label"),
      );
    }

    describe("動かす設定の場合", () => {
      beforeEach(() => {
        ({ rerender } = render(
          renderOperation({ id: 1, type: "rejected", cellIndex: 9 }),
        ));
      });

      test("読み込み直した直後に復元した知らせでは、動かさないこと", () => {
        const cells = listAnimatedCells();

        expect(cells).toEqual([]);
      });

      test("置けないマスを続けて押すと、押すたびにそのマスで知らせること", () => {
        rerender(renderOperation({ id: 2, type: "rejected", cellIndex: 9 }));
        rerender(renderOperation({ id: 3, type: "rejected", cellIndex: 9 }));

        const cells = listAnimatedCells();

        expect(cells).toEqual(["2行4列 空き", "2行4列 空き"]);
      });
    });

    describe("動きを減らす設定の場合", () => {
      beforeEach(() => {
        vi.stubGlobal(
          "matchMedia",
          vi.fn(() => ({ matches: true }) as MediaQueryList),
        );
        ({ rerender } = render(
          renderOperation({ id: 1, type: "rejected", cellIndex: 9 }),
        ));
      });

      test("置けないマスを押しても動かさないこと", () => {
        rerender(renderOperation({ id: 2, type: "rejected", cellIndex: 9 }));

        expect(animate).not.toHaveBeenCalled();
      });
    });
  });
});
