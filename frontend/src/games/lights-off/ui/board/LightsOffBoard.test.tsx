import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import { LightsOffBoard } from "@/games/lights-off/ui/board/LightsOffBoard";

const { board, flags: lights } = parseLightsOffGrid(["##-", "#--", "---"]);

afterEach(cleanup);

describe("LightsOffBoard", () => {
  const onPressCell = vi.fn<(cellIndex: number) => void>();

  function getCell(name: string): HTMLElement {
    return within(
      screen.getByRole("group", { name: "ライツアウト盤面" }),
    ).getByRole("button", { name });
  }

  beforeEach(() => {
    onPressCell.mockClear();
  });

  describe("左上と真ん中が穴の盤の場合", () => {
    const { board: holedBoard, flags } = parseLightsOffGrid([
      ".#-",
      "-.-",
      "---",
    ]);

    beforeEach(() => {
      render(
        <LightsOffBoard
          board={holedBoard}
          lights={flags}
          interactionDisabled={false}
          onPressCell={onPressCell}
        />,
      );
    });

    test("穴を除いたマスだけをボタンにすること", () => {
      const cells = within(screen.getByRole("group")).getAllByRole("button");

      expect(cells).toHaveLength(7);
    });

    test("最初の押せるマスだけを Tab の止まり先にすること", () => {
      const tabStops = within(screen.getByRole("group"))
        .getAllByRole("button")
        .filter((cell) => cell.tabIndex === 0)
        .map((cell) => cell.getAttribute("aria-label"));

      expect(tabStops).toEqual(["1行2列 点灯"]);
    });
  });

  describe("操作できる場合", () => {
    beforeEach(() => {
      render(
        <LightsOffBoard
          board={board}
          lights={lights}
          interactionDisabled={false}
          onPressCell={onPressCell}
        />,
      );
    });

    test("全部のマスをボタンにし、位置と明かりを名前で伝えること", () => {
      const names = within(screen.getByRole("group"))
        .getAllByRole("button")
        .map((cell) => cell.getAttribute("aria-label"));

      expect(names).toEqual([
        "1行1列 点灯",
        "1行2列 点灯",
        "1行3列 消灯",
        "2行1列 点灯",
        "2行2列 消灯",
        "2行3列 消灯",
        "3行1列 消灯",
        "3行2列 消灯",
        "3行3列 消灯",
      ]);
    });

    test("マスのクリックで、そのマスを知らせること", () => {
      fireEvent.click(getCell("3行2列 消灯"));

      expect(onPressCell).toHaveBeenCalledExactlyOnceWith(7);
    });

    test("前の指を離す前に次のマスへ触れても、2つとも押した順に知らせること", () => {
      const touch = { pointerType: "touch", clientX: 0, clientY: 0 };
      const first = getCell("1行1列 点灯");
      const second = getCell("3行1列 消灯");

      fireEvent.pointerDown(first, { ...touch, pointerId: 1 });
      fireEvent.pointerDown(second, { ...touch, pointerId: 2 });
      fireEvent.pointerUp(first, { ...touch, pointerId: 1 });
      fireEvent.pointerUp(second, { ...touch, pointerId: 2 });

      expect(onPressCell.mock.calls).toEqual([[0], [6]]);
    });

    test("矢印キーで、隣のマスへフォーカスを移すこと", () => {
      fireEvent.keyDown(getCell("1行1列 点灯"), { key: "ArrowRight" });
      fireEvent.keyDown(getCell("1行2列 点灯"), { key: "ArrowDown" });

      const focusedName = document.activeElement?.getAttribute("aria-label");

      expect(focusedName).toBe("2行2列 消灯");
    });

    const enterCases = [
      ["押し始めの Enter は、ブラウザの click に任せる", false, true],
      ["押し続けた Enter の繰り返しは、click にさせない", true, false],
    ] as const;

    test.each(enterCases)("%sこと", (_, repeat, expected) => {
      const clickAllowed = fireEvent.keyDown(getCell("1行1列 点灯"), {
        key: "Enter",
        repeat,
      });

      expect(clickAllowed).toBe(expected);
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      render(
        <LightsOffBoard
          board={board}
          lights={lights}
          interactionDisabled
          onPressCell={onPressCell}
        />,
      );
    });

    test("クリックを知らせないこと", () => {
      fireEvent.click(getCell("1行1列 点灯"));

      expect(onPressCell).not.toHaveBeenCalled();
    });
  });

  describe("押した後の動き", () => {
    let animate: ReturnType<typeof vi.fn<Element["animate"]>>;
    let cancel: ReturnType<typeof vi.fn<() => void>>;

    beforeEach(() => {
      cancel = vi.fn<() => void>();
      animate = vi.fn<Element["animate"]>(
        () => ({ cancel }) as unknown as Animation,
      );
      Element.prototype.animate = animate;
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
      vi.unstubAllGlobals();
    });

    function renderOperation(id: number, cellIndex: number) {
      return (
        <LightsOffBoard
          board={board}
          lights={lights}
          operation={{ id, cellIndex }}
          interactionDisabled={false}
          onPressCell={onPressCell}
        />
      );
    }

    /** 明かりを動かしたマスの名前。 */
    function listSpreads() {
      return animate.mock.contexts.map((element) =>
        (element as Element).closest("button")?.getAttribute("aria-label"),
      );
    }

    describe("動かす設定の場合", () => {
      let rerender: ReturnType<typeof render>["rerender"];

      beforeEach(() => {
        ({ rerender } = render(renderOperation(1, 1)));
      });

      test("読み込み直した直後に復元した操作では、動かさないこと", () => {
        const spreads = listSpreads();

        expect(spreads).toEqual([]);
      });

      test("押したマスと上下左右の明かりを動かし、ほかのマスは動かさないこと", () => {
        rerender(renderOperation(2, 1));

        const spreads = listSpreads();

        expect(spreads).toEqual([
          "1行2列 点灯",
          "1行1列 点灯",
          "1行3列 消灯",
          "2行2列 消灯",
        ]);
      });

      test("続けて押すと、同じマスの前の動きを止めてから動かすこと", () => {
        rerender(renderOperation(2, 1));
        rerender(renderOperation(3, 2));

        const sharedCellCount = 2;

        expect(cancel).toHaveBeenCalledTimes(sharedCellCount);
      });
    });

    describe("動きを減らす設定の場合", () => {
      let rerender: ReturnType<typeof render>["rerender"];

      beforeEach(() => {
        vi.stubGlobal(
          "matchMedia",
          vi.fn(() => ({ matches: true }) as MediaQueryList),
        );
        ({ rerender } = render(renderOperation(1, 1)));
      });

      test("押しても動かさないこと", () => {
        rerender(renderOperation(2, 1));

        expect(animate).not.toHaveBeenCalled();
      });
    });
  });
});
