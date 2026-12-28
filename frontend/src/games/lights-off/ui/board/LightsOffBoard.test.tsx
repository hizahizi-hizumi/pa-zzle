import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import { LightsOffBoard } from "@/games/lights-off/ui/board/LightsOffBoard";

const { board, flags: lights } = parseLightsOffGrid(["##-", "#.-", "---"]);
const presses = parseLightsOffGrid(["-#-", "-.-", "--#"]).flags;

afterEach(cleanup);

describe("LightsOffBoard", () => {
  const onPressCell = vi.fn<(cellIndex: number) => void>();

  function getCell(name: string): HTMLElement {
    return within(
      screen.getByRole("group", { name: "消灯パズル盤面" }),
    ).getByRole("button", { name });
  }

  beforeEach(() => {
    onPressCell.mockClear();
  });

  describe("操作できる場合", () => {
    beforeEach(() => {
      render(
        <LightsOffBoard
          board={board}
          lights={lights}
          presses={presses}
          interactionDisabled={false}
          onPressCell={onPressCell}
        />,
      );
    });

    test("穴を除いたマスだけをボタンにし、位置・明かり・印を名前で伝えること", () => {
      const names = within(screen.getByRole("group"))
        .getAllByRole("button")
        .map((cell) => cell.getAttribute("aria-label"));

      expect(names).toEqual([
        "1行1列 点灯",
        "1行2列 点灯 印",
        "1行3列 消灯",
        "2行1列 点灯",
        "2行3列 消灯",
        "3行1列 消灯",
        "3行2列 消灯",
        "3行3列 消灯 印",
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

    test("矢印キーで、穴を飛び越えて隣のマスへフォーカスを移すこと", () => {
      fireEvent.keyDown(getCell("1行1列 点灯"), { key: "ArrowRight" });
      fireEvent.keyDown(getCell("1行2列 点灯 印"), { key: "ArrowDown" });

      const focusedName = document.activeElement?.getAttribute("aria-label");

      expect(focusedName).toBe("3行2列 消灯");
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
          presses={presses}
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
          presses={presses}
          operation={{ id, cellIndex, marked: true }}
          interactionDisabled={false}
          onPressCell={onPressCell}
        />
      );
    }

    /** 動かした窓の明かりを、マスの名前と、動き出すまでの時間で返す。 */
    function listSpreads() {
      return animate.mock.calls.flatMap(([, timing], index) => {
        const element = animate.mock.contexts[index] as Element;
        return element.matches("[data-light]")
          ? [
              [
                element.closest("button")?.getAttribute("aria-label"),
                Number((timing as KeyframeAnimationOptions).delay) > 0,
              ],
            ]
          : [];
      });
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

      test("押した窓をすぐ、上下左右の窓を遅れて動かし、ほかの窓と穴は動かさないこと", () => {
        rerender(renderOperation(2, 1));

        const spreads = listSpreads();

        expect(spreads).toEqual([
          ["1行2列 点灯 印", false],
          ["1行1列 点灯", true],
          ["1行3列 消灯", true],
        ]);
      });

      test("続けて押すと、同じ窓の前の動きを止めてから動かすこと", () => {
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
