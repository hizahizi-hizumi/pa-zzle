import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { TsumeReversiSide } from "@/games/tsume-reversi/puzzle/board";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import { createTsumeReversiCellSet } from "@/games/tsume-reversi/puzzle/cell-set";
import type { TsumeReversiOperation } from "@/games/tsume-reversi/session/operation";
import { getTsumeReversiFlipsDurationMs } from "@/games/tsume-reversi/ui/board/stone-flip";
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

  describe("最後に置いた石の印", () => {
    const cases = [
      ["白の石には付ける", 1, "1行2列 白"],
      ["黒の石には付けない", 0, undefined],
    ] as const;

    test.each(cases)("%sこと", (_, lastPlacedCellIndex, expected) => {
      const { container } = render(
        <TsumeReversiBoard
          board={board}
          lastPlacedCellIndex={lastPlacedCellIndex}
          interactionDisabled={false}
          onPressCell={onPressCell}
        />,
      );

      const marked = container
        .querySelector("[data-last-stone]")
        ?.closest("button")
        ?.getAttribute("aria-label");

      expect(marked).toBe(expected);
    });
  });

  describe("残った白を見せる場合", () => {
    let container: HTMLElement;

    beforeEach(() => {
      ({ container } = render(
        <TsumeReversiBoard
          board={board}
          interactionDisabled={false}
          remainingWhitesShown
          onPressCell={onPressCell}
        />,
      ));
    });

    test("白の石だけを囲むこと", () => {
      const surrounded = Array.from(
        container.querySelectorAll("[data-remaining-stone]"),
        (ring) => ring.closest("button")?.getAttribute("aria-label"),
      );

      expect(surrounded).toEqual(["1行2列 白"]);
    });
  });

  describe("白の番の間の場合", () => {
    const touch = {
      pointerType: "touch",
      pointerId: 1,
      clientX: 0,
      clientY: 0,
    };
    let rerender: ReturnType<typeof render>["rerender"];

    function renderPaused(inputPaused: boolean) {
      return (
        <TsumeReversiBoard
          board={board}
          interactionDisabled={false}
          inputPaused={inputPaused}
          onPressCell={onPressCell}
        />
      );
    }

    beforeEach(() => {
      ({ rerender } = render(renderPaused(true)));
    });

    test("クリックを知らせず、フォーカスは外さないこと", () => {
      const cell = getCell("1行3列 空き");
      cell.focus();
      fireEvent.click(cell);

      expect(onPressCell).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(cell);
    });

    test("触れた指を、白が打った後に離しても、押したことにしないこと", () => {
      fireEvent.pointerDown(getCell("1行3列 空き"), touch);
      rerender(renderPaused(false));
      fireEvent.pointerUp(getCell("1行3列 空き"), touch);

      expect(onPressCell).not.toHaveBeenCalled();
    });

    test("白が打った後に触れ直すと、押したことを知らせること", () => {
      rerender(renderPaused(false));
      fireEvent.pointerDown(getCell("1行3列 空き"), touch);
      fireEvent.pointerUp(getCell("1行3列 空き"), touch);

      expect(onPressCell).toHaveBeenCalledExactlyOnceWith(2);
    });
  });

  describe("操作の後の動き", () => {
    /** 左上の黒と 1行4列 の黒で、間の白2つをはさんだ盤。 */
    const flippedBoard = parseTsumeReversiBoard(
      "BBBB../....../....../....../....../..W.W.",
    );
    const placed = {
      id: 2,
      type: "placed",
      placement: {
        side: "black",
        cellIndex: 3,
        flipped: createTsumeReversiCellSet([1, 2]),
      },
    } as const satisfies TsumeReversiOperation;
    let animate: ReturnType<typeof vi.fn<Element["animate"]>>;
    let cancel: ReturnType<typeof vi.fn<() => void>>;
    let rerender: ReturnType<typeof render>["rerender"];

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

    function renderOperation(
      operation: TsumeReversiOperation | null,
      passedSide: TsumeReversiSide | null = null,
      remainingWhitesShown = false,
    ) {
      return (
        <TsumeReversiBoard
          board={flippedBoard}
          operation={operation}
          passedSide={passedSide}
          remainingWhitesShown={remainingWhitesShown}
          interactionDisabled={false}
          onPressCell={onPressCell}
        />
      );
    }

    function listAnimatedCells(selector: string) {
      return animate.mock.contexts
        .filter((element) => (element as Element).matches(selector))
        .map((element) =>
          (element as Element).closest("button")?.getAttribute("aria-label"),
        );
    }

    describe("動かす設定の場合", () => {
      beforeEach(() => {
        ({ rerender } = render(
          renderOperation({ id: 1, type: "rejected", cellIndex: 9 }),
        ));
      });

      test("読み込み直した直後に復元した操作では、動かさないこと", () => {
        expect(animate).not.toHaveBeenCalled();
      });

      test("石を置くと、置いた石と、はさんだ石だけを動かすこと", () => {
        rerender(renderOperation(placed));

        const moved = listAnimatedCells("[data-stone]");

        expect(moved).toEqual(["1行4列 黒", "1行2列 黒", "1行3列 黒"]);
      });

      test("裏返る途中で待ったをすると、始めた動きを全部止めること", () => {
        rerender(renderOperation(placed));
        const startedCount = animate.mock.calls.length;
        rerender(renderOperation(null));

        expect(cancel).toHaveBeenCalledTimes(startedCount);
      });

      test("始めの盤へ戻した後に、同じ番号の操作をもう一度渡すと、もう一度動かすこと", () => {
        rerender(renderOperation(placed));
        rerender(renderOperation(null));
        animate.mockClear();
        rerender(renderOperation(placed));

        const moved = listAnimatedCells("[data-stone]");

        expect(moved).toEqual(["1行4列 黒", "1行2列 黒", "1行3列 黒"]);
      });

      test("置けないマスを続けて押すと、押すたびにそのマスに石を出すこと", () => {
        rerender(renderOperation({ id: 2, type: "rejected", cellIndex: 9 }));
        rerender(renderOperation({ id: 3, type: "rejected", cellIndex: 9 }));

        const cells = listAnimatedCells("[data-rejected-stone]");

        expect(cells).toEqual(["2行4列 空き", "2行4列 空き"]);
      });

      test("白が休みになると、盤に残る白の石だけを、石が裏返り終えてから揺らすこと", () => {
        rerender(renderOperation(placed, "white"));

        const shakes = animate.mock.calls.flatMap(([, options], call) => {
          const cell = (animate.mock.contexts[call] as Element).closest(
            "button",
          );
          const label = cell?.getAttribute("aria-label") ?? "";
          return label.endsWith("白")
            ? [[label, (options as KeyframeAnimationOptions).delay]]
            : [];
        });
        const flipsMs = getTsumeReversiFlipsDurationMs(placed.placement);

        expect(shakes.map(([label]) => label)).toEqual([
          "6行3列 白",
          "6行5列 白",
        ]);
        expect(Number(shakes[0]?.[1])).toBeGreaterThan(flipsMs);
      });

      test("残った白を見せ始めると、残った白だけを揺らすこと", () => {
        rerender(renderOperation(placed));
        animate.mockClear();
        rerender(renderOperation(placed, null, true));

        const cells = listAnimatedCells("*");

        expect(cells).toEqual(["6行3列 白", "6行5列 白"]);
      });

      test("残った白を見せている間は、どのマスを押しても、残った白を全部揺らすこと", () => {
        rerender(renderOperation(placed, null, true));
        animate.mockClear();
        rerender(
          renderOperation(
            { id: 3, type: "rejected", cellIndex: 9 },
            null,
            true,
          ),
        );

        const cells = listAnimatedCells("*");

        expect(cells).toEqual(["6行3列 白", "6行5列 白"]);
      });

      test("置けないと知らせるマスに石があると、その石を動かすこと", () => {
        rerender(renderOperation({ id: 2, type: "rejected", cellIndex: 0 }));

        const cells = listAnimatedCells("*");

        expect(cells).toEqual(["1行1列 黒"]);
      });
    });

    describe("動きを減らす設定の場合", () => {
      beforeEach(() => {
        vi.stubGlobal(
          "matchMedia",
          vi.fn(() => ({ matches: true }) as MediaQueryList),
        );
        ({ rerender } = render(renderOperation(null)));
      });

      test("石を置くと、石を動かさずに、はさんだ石の色だけを順に替えること", () => {
        rerender(renderOperation(placed));

        const moved = listAnimatedCells("[data-stone]");
        const recolored = listAnimatedCells("[data-stone-back]");

        expect(moved).toEqual([]);
        expect(recolored).toEqual(["1行2列 黒", "1行3列 黒"]);
      });
    });
  });
});
