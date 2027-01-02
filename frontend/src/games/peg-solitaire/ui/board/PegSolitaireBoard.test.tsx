import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { PegSolitaireOperation } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import type { PegSolitaireAction } from "@/games/peg-solitaire/puzzle/board-operation";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";
import { PegSolitaireBoard } from "@/games/peg-solitaire/ui/board/PegSolitaireBoard";
import { REJECTION_FLASH_MS } from "@/games/peg-solitaire/ui/board/use-rejection-flash";

/** 穴の番号は左から 0〜4。0 のペグは 1 を跳び越えて 2 へ跳べる。 */
const { board, pegs } = parsePegSolitaireGrid(["##..#"]);
const { pegs: jumpedPegs } = parsePegSolitaireGrid(["..#.#"]);
const intervalPx = 100;
const centerY = intervalPx / 2;
const touch = { pointerType: "touch", pointerId: 1 };

function getArea(): HTMLElement {
  return screen.getByRole("group", { name: "ペグソリティア盤面" });
}

function getHole(name: string): HTMLElement {
  return within(getArea()).getByRole("button", { name });
}

function at(holeIndex: number, { dx = 0, dy = 0 } = {}) {
  return {
    clientX: (holeIndex + 0.5) * intervalPx + dx,
    clientY: centerY + dy,
  };
}

beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, board.columnCount * intervalPx, intervalPx),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("PegSolitaireBoard", () => {
  const onOperate = vi.fn<(action: PegSolitaireAction) => void>();

  beforeEach(() => {
    onOperate.mockClear();
  });

  describe("操作できる場合", () => {
    beforeEach(() => {
      render(
        <PegSolitaireBoard
          board={board}
          pegs={pegs}
          selectedHoleIndex={1}
          interactionDisabled={false}
          onOperate={onOperate}
        />,
      );
    });

    test("全部の穴をボタンにし、位置とペグの有無と、選んだペグを伝えること", () => {
      const holes = within(getArea())
        .getAllByRole("button")
        .map((hole) => [
          hole.getAttribute("aria-label"),
          hole.getAttribute("aria-pressed"),
        ]);

      expect(holes).toEqual([
        ["1行1列 ペグ", "false"],
        ["1行2列 ペグ", "true"],
        ["1行3列 空いた穴", null],
        ["1行4列 空いた穴", null],
        ["1行5列 ペグ", "false"],
      ]);
    });

    test("キーボードや読み上げの click で、その穴を押したと知らせること", () => {
      fireEvent.click(getHole("1行3列 空いた穴"));

      expect(onOperate).toHaveBeenCalledExactlyOnceWith({
        type: "press",
        holeIndex: 2,
      });
    });

    test("指で押すと、後に続く click とあわせて1回だけ押したと知らせること", () => {
      fireEvent.pointerDown(getArea(), { ...touch, ...at(0) });
      fireEvent.pointerUp(getArea(), { ...touch, ...at(0) });
      fireEvent.click(getHole("1行1列 ペグ"), { detail: 1 });

      expect(onOperate).toHaveBeenCalledExactlyOnceWith({
        type: "press",
        holeIndex: 0,
      });
    });

    test("押した指が同じ穴の中で滑っても、押したと知らせること", () => {
      fireEvent.pointerDown(getArea(), { ...touch, ...at(0) });
      fireEvent.pointerMove(getArea(), { ...touch, ...at(0, { dx: 40 }) });
      fireEvent.pointerUp(getArea(), { ...touch, ...at(0, { dx: 40 }) });

      expect(onOperate).toHaveBeenCalledExactlyOnceWith({
        type: "press",
        holeIndex: 0,
      });
    });

    test("前の指を離す前に次の穴へ触れても、2つとも押した順に知らせること", () => {
      const second = { ...touch, pointerId: 2 };
      fireEvent.pointerDown(getArea(), { ...touch, ...at(0) });
      fireEvent.pointerDown(getArea(), { ...second, ...at(2) });
      fireEvent.pointerUp(getArea(), { ...touch, ...at(0) });
      fireEvent.pointerUp(getArea(), { ...second, ...at(2) });

      expect(onOperate.mock.calls).toEqual([
        [{ type: "press", holeIndex: 0 }],
        [{ type: "press", holeIndex: 2 }],
      ]);
    });

    const dropCases = [
      ["指を跳び先に合わせて", at(2), 2],
      ["跳び先の近くまで指を引いて", at(2, { dx: -70 }), 2],
      ["浮いたペグを跳び先に合わせて", at(2, { dy: 66 }), 2],
      ["跳べない穴の上で", at(4, { dx: -60 }), 3],
      ["盤から離れた所で", at(2, { dy: 400 }), null],
    ] as const;

    test.each(dropCases)(
      "引いたペグを%s離すと、離した所の穴を知らせること",
      (_, released, to) => {
        fireEvent.pointerDown(getArea(), { ...touch, ...at(0) });
        fireEvent.pointerMove(getArea(), { ...touch, ...released });
        fireEvent.pointerUp(getArea(), { ...touch, ...released });

        expect(onOperate).toHaveBeenCalledExactlyOnceWith({
          type: "drop",
          from: 0,
          to,
        });
      },
    );

    test("ペグを引いている間に別の指が触れても、引いているペグだけを受けること", () => {
      const second = { ...touch, pointerId: 2 };
      fireEvent.pointerDown(getArea(), { ...touch, ...at(0) });
      fireEvent.pointerMove(getArea(), { ...touch, ...at(1) });
      fireEvent.pointerDown(getArea(), { ...second, ...at(4) });
      fireEvent.pointerUp(getArea(), { ...second, ...at(4) });
      fireEvent.pointerUp(getArea(), { ...touch, ...at(2) });

      expect(onOperate).toHaveBeenCalledExactlyOnceWith({
        type: "drop",
        from: 0,
        to: 2,
      });
    });

    const cancelCases = [
      ["ブラウザに指を取り上げられた", "pointerCancel"],
      ["盤が指を手放した", "lostPointerCapture"],
    ] as const;

    test.each(cancelCases)(
      "引いている途中に%sら、何も知らせないこと",
      (_, eventName) => {
        fireEvent.pointerDown(getArea(), { ...touch, ...at(0) });
        fireEvent.pointerMove(getArea(), { ...touch, ...at(1) });
        fireEvent[eventName](getArea(), touch);
        fireEvent.pointerUp(getArea(), { ...touch, ...at(2) });

        expect(onOperate).not.toHaveBeenCalled();
      },
    );

    test("別のペグを引いている間は、選んだペグを浮かせて見せないこと", () => {
      const selectedPeg =
        getHole("1行2列 ペグ").querySelector<HTMLElement>("[data-peg]")!;
      const liftedBefore = selectedPeg.style.transform !== "";
      fireEvent.pointerDown(getArea(), { ...touch, ...at(0) });
      fireEvent.pointerMove(getArea(), { ...touch, ...at(1) });
      const liftedWhilePulling = selectedPeg.style.transform !== "";

      expect(liftedBefore).toBe(true);
      expect(liftedWhilePulling).toBe(false);
    });

    test("盤の外で離したマウスが戻ってきても、ペグを引かないこと", () => {
      const mouse = { pointerType: "mouse", pointerId: 1 };
      fireEvent.pointerDown(getArea(), { ...mouse, ...at(0), buttons: 1 });
      fireEvent.pointerMove(getArea(), { ...mouse, ...at(1), buttons: 0 });
      fireEvent.pointerUp(getArea(), { ...mouse, ...at(2), buttons: 0 });

      expect(onOperate).not.toHaveBeenCalled();
    });

    const ignoredCases = [
      ["空いた穴から引いて別の穴で離して", at(2), at(4)],
      ["どの穴からも遠い所を押して", at(-3), at(-3)],
    ] as const;

    test.each(ignoredCases)("%sも、何も知らせないこと", (_, from, to) => {
      fireEvent.pointerDown(getArea(), { ...touch, ...from });
      fireEvent.pointerMove(getArea(), { ...touch, ...to });
      fireEvent.pointerUp(getArea(), { ...touch, ...to });

      expect(onOperate).not.toHaveBeenCalled();
    });

    test("矢印キーで、隣の穴へフォーカスを移すこと", () => {
      fireEvent.keyDown(getHole("1行3列 空いた穴"), { key: "ArrowRight" });

      const focusedName = document.activeElement?.getAttribute("aria-label");

      expect(focusedName).toBe("1行4列 空いた穴");
    });

    const enterCases = [
      ["押し始めの Enter は、ブラウザの click に任せる", false, true],
      ["押し続けた Enter の繰り返しは、click にさせない", true, false],
    ] as const;

    test.each(enterCases)("%sこと", (_, repeat, expected) => {
      const clickAllowed = fireEvent.keyDown(getHole("1行1列 ペグ"), {
        key: "Enter",
        repeat,
      });

      expect(clickAllowed).toBe(expected);
    });
  });

  describe("送る画面の中に並べた場合", () => {
    beforeEach(() => {
      render(
        <PegSolitaireBoard
          board={board}
          pegs={pegs}
          selectedHoleIndex={null}
          interactionDisabled={false}
          embedded
          onOperate={onOperate}
        />,
      );
    });

    test("指の送りを、盤と空いた穴では止めず、ペグの上でだけ止めること", () => {
      const stopping = [
        getArea(),
        getHole("1行1列 ペグ"),
        getHole("1行3列 空いた穴"),
      ].map((element) => element.classList.contains("touch-none"));

      expect(stopping).toEqual([false, true, false]);
    });
  });

  const undraggableCases = [
    ["操作を受け付けない盤", pegs, true],
    ["どのペグも跳べない盤", jumpedPegs, false],
  ] as const;

  describe.each(undraggableCases)(
    "送る画面の中に並べた、%sの場合",
    (_, shownPegs, interactionDisabled) => {
      beforeEach(() => {
        render(
          <PegSolitaireBoard
            board={board}
            pegs={shownPegs}
            selectedHoleIndex={null}
            interactionDisabled={interactionDisabled}
            embedded
            onOperate={onOperate}
          />,
        );
      });

      test("引けないペグの上では、指の送りを止めないこと", () => {
        const stopping = getArea().querySelector(".touch-none");

        expect(stopping).toBeNull();
      });
    },
  );

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      render(
        <PegSolitaireBoard
          board={board}
          pegs={pegs}
          selectedHoleIndex={null}
          interactionDisabled
          onOperate={onOperate}
        />,
      );
    });

    test("押しても引いても知らせないこと", () => {
      fireEvent.pointerDown(getArea(), { ...touch, ...at(0) });
      fireEvent.pointerMove(getArea(), { ...touch, ...at(2) });
      fireEvent.pointerUp(getArea(), { ...touch, ...at(2) });
      fireEvent.click(getHole("1行1列 ペグ"));

      expect(onOperate).not.toHaveBeenCalled();
    });
  });

  describe("どのペグも跳べない場合", () => {
    beforeEach(() => {
      render(
        <PegSolitaireBoard
          board={board}
          pegs={jumpedPegs}
          selectedHoleIndex={null}
          interactionDisabled={false}
          onOperate={onOperate}
        />,
      );
    });

    test("ペグを引いても、持ち上げて見せないこと", () => {
      const peg =
        getHole("1行3列 ペグ").querySelector<HTMLElement>("[data-peg]")!;
      fireEvent.pointerDown(getArea(), { ...touch, ...at(2) });
      fireEvent.pointerMove(getArea(), { ...touch, ...at(3) });

      expect(peg.style.transform).toBe("");
      expect(peg.style.filter).toBe("");
    });

    test("指で押すと、後に続く click とあわせて1回だけ押したと知らせること", () => {
      fireEvent.pointerDown(getArea(), { ...touch, ...at(2) });
      fireEvent.pointerUp(getArea(), { ...touch, ...at(2) });
      fireEvent.click(getHole("1行3列 ペグ"), { detail: 1 });

      expect(onOperate).toHaveBeenCalledExactlyOnceWith({
        type: "press",
        holeIndex: 2,
      });
    });
  });

  describe("操作した後の動き", () => {
    let animate: ReturnType<typeof vi.fn<Element["animate"]>>;
    let rerender: ReturnType<typeof render>["rerender"];

    const selected: PegSolitaireOperation = {
      id: 1,
      type: "peg-selected",
      holeIndex: 0,
    };
    const jumped: PegSolitaireOperation = {
      id: 2,
      type: "jumped",
      jump: { from: 0, over: 1, to: 2 },
      dragged: false,
    };
    const rejected: PegSolitaireOperation = {
      id: 2,
      type: "rejected",
      from: 0,
      to: 4,
    };
    /** 0 のペグが 2 へ跳んだ後、2 のペグが 3 を跳び越えて 4 へ跳べる。 */
    const continuing = {
      before: parsePegSolitaireGrid(["##.#."]).pegs,
      after: parsePegSolitaireGrid(["..##."]).pegs,
    };
    const stuck = { before: pegs, after: jumpedPegs };

    function renderOperation(
      operation: PegSolitaireOperation | null,
      { before, after } = continuing,
    ) {
      return (
        <PegSolitaireBoard
          board={board}
          pegs={operation?.type === "jumped" ? after : before}
          selectedHoleIndex={operation?.type === "jumped" ? null : 0}
          operation={operation}
          interactionDisabled={false}
          onOperate={onOperate}
        />
      );
    }

    /** 動かした物のある穴の名前。 */
    function listAnimatedHoles() {
      return animate.mock.contexts.map((element) =>
        (element as Element).closest("button")?.getAttribute("aria-label"),
      );
    }

    beforeEach(() => {
      animate = vi.fn<Element["animate"]>(() => ({}) as unknown as Animation);
      Element.prototype.animate = animate;
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
      vi.unstubAllGlobals();
    });

    describe("跳んだ後の盤を始めから描いた場合", () => {
      beforeEach(() => {
        render(renderOperation(jumped));
      });

      test("動かさないこと", () => {
        const animated = listAnimatedHoles();

        expect(animated).toEqual([]);
      });
    });

    describe("ペグを選んだ盤の場合", () => {
      beforeEach(() => {
        ({ rerender } = render(renderOperation(selected)));
      });

      test("跳ぶと、先の穴に着くペグと、跳び越されて消えるペグを動かすこと", () => {
        rerender(renderOperation(jumped));

        const animated = listAnimatedHoles();

        expect(animated).toEqual(["1行3列 ペグ", "1行2列 空いた穴"]);
      });

      test("跳べない穴を押すと、選んだペグを揺らすこと", () => {
        rerender(renderOperation(rejected));

        const animated = listAnimatedHoles();

        expect(animated).toEqual(["1行1列 ペグ"]);
      });

      test("操作の無い盤に戻した後は、同じ番号の操作でももう一度動かすこと", () => {
        rerender(renderOperation(jumped));
        rerender(renderOperation(null));
        animate.mockClear();
        rerender(renderOperation(jumped));

        const animated = listAnimatedHoles();

        expect(animated).toEqual(["1行3列 ペグ", "1行2列 空いた穴"]);
      });
    });

    describe("跳ぶと行き詰まる盤の場合", () => {
      beforeEach(() => {
        ({ rerender } = render(renderOperation(selected, stuck)));
      });

      test("跳ぶ動きに続けて、残ったペグを全部動かすこと", () => {
        rerender(renderOperation(jumped, stuck));

        const animated = listAnimatedHoles();

        expect(animated.slice(0, 2)).toEqual([
          "1行3列 ペグ",
          "1行2列 空いた穴",
        ]);
        expect(new Set(animated.slice(2))).toEqual(
          new Set(["1行3列 ペグ", "1行5列 ペグ"]),
        );
      });
    });

    describe("動きを減らす設定の場合", () => {
      beforeEach(() => {
        vi.stubGlobal(
          "matchMedia",
          vi.fn(() => ({ matches: true }) as MediaQueryList),
        );
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
        ({ rerender } = render(renderOperation(selected)));
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      test.each([
        ["跳んで", jumped],
        ["跳べない穴を押して", rejected],
      ] as const)("%sも、動かさないこと", (_, operation) => {
        rerender(renderOperation(operation));

        expect(animate).not.toHaveBeenCalled();
      });

      const refusedCases = [
        ["跳べない穴を押す", rejected, "1行5列 空いた穴"],
        [
          "引いたペグを跳べない穴で離す",
          { id: 2, type: "returned", holeIndex: 0, refusedBy: 4 },
          "1行5列 空いた穴",
        ],
        [
          "引いたペグを、別のペグの上で離す",
          { id: 2, type: "returned", holeIndex: 0, refusedBy: 1 },
          "1行2列 ペグ",
        ],
      ] as const satisfies readonly [string, PegSolitaireOperation, string][];

      test.each(refusedCases)(
        "%sと、ペグの色は変えず、その穴に短い間だけ印を付けること",
        (_, operation, name) => {
          function listRefusingHoles() {
            return [...getArea().querySelectorAll("[data-refusing]")].map(
              (mark) => mark.closest("button")?.getAttribute("aria-label"),
            );
          }
          rerender(renderOperation(operation));
          const markedAtFirst = listRefusingHoles();
          act(() => vi.advanceTimersByTime(REJECTION_FLASH_MS));
          const markedLater = listRefusingHoles();

          expect(markedAtFirst).toEqual([name]);
          expect(markedLater).toEqual([]);
        },
      );
    });
  });
});
