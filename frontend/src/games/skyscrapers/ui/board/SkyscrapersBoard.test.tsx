import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  createEmptySkyscrapersCity,
  parseSkyscrapersBoard,
} from "@/games/skyscrapers/puzzle/board";
import { createSkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
import { BUILDING_LANDING_MS } from "@/games/skyscrapers/ui/board/building-animation";
import { SkyscrapersBoard } from "@/games/skyscrapers/ui/board/SkyscrapersBoard";

const board = parseSkyscrapersBoard("103002000000");
const city = createSkyscrapersCityView(
  board,
  {
    heights: [3, 1, 2, 1, null, null, null, null, null],
    memos: createEmptySkyscrapersCity(3).memos.with(4, [2, 3]),
  },
  { side: "left", index: 1 },
);
const duplicatedCity = createSkyscrapersCityView(board, {
  ...createEmptySkyscrapersCity(3),
  heights: [1, 2, 1, null, null, null, null, null, null],
});

afterEach(cleanup);

describe("SkyscrapersBoard", () => {
  const onSelectCell = vi.fn();
  const onViewFrom = vi.fn();

  function renderBoard(shown = city, interactionDisabled = false) {
    render(
      <SkyscrapersBoard
        city={shown}
        selectedCellIndex={4}
        interactionDisabled={interactionDisabled}
        onSelectCell={onSelectCell}
        onViewFrom={onViewFrom}
      />,
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の街の場合", () => {
    beforeEach(() => {
      renderBoard();
    });

    const nameCases = [
      ["建ったビル", "1行1列 高さ3"],
      ["見ている所から見えるビル", "2行1列 高さ1 見える"],
      ["メモを書いた空き地", "2行2列 空き地 メモ 2 3"],
      ["何も無い空き地", "3行3列 空き地"],
      ["合った外の数字", "1行目の左から見える数 1 合った"],
      ["まだ合ったか決まらない外の数字", "3行目の右から見える数 2"],
    ] as const;

    test.each(nameCases)("%s を示すこと", (_, name) => {
      const button = screen.queryByRole("button", { name });

      expect(button).not.toBeNull();
    });

    test("選んだマスと見ている外の数字だけを、押した状態にすること", () => {
      const pressed = screen
        .getAllByRole("button", { pressed: true })
        .map((button) => button.getAttribute("aria-label"));

      expect(pressed).toEqual([
        "2行2列 空き地 メモ 2 3",
        "2行目の左から見える数 3",
      ]);
    });

    test("マスを押すと、そのマスを選ぶことを知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "3行3列 空き地" }));

      expect(onSelectCell).toHaveBeenCalledWith(8);
    });

    test("外の数字を押すと、そこから見ることを知らせること", () => {
      fireEvent.click(
        screen.getByRole("button", { name: "3行目の右から見える数 2" }),
      );

      expect(onViewFrom).toHaveBeenCalledWith({ side: "right", index: 2 });
    });
  });

  describe("左上の2行1列だけを見せる場合", () => {
    beforeEach(() => {
      render(
        <SkyscrapersBoard
          city={city}
          selectedCellIndex={3}
          interactionDisabled={false}
          shownRange={{ rowCount: 2, columnCount: 1 }}
          onSelectCell={onSelectCell}
          onViewFrom={onViewFrom}
        />,
      );
    });

    test("範囲の中のマスと、その行の外の数字だけを示すこと", () => {
      const names = screen
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label"));

      expect(names).toEqual([
        "1行1列 高さ3",
        "2行1列 高さ1 見える",
        "1行目の左から見える数 1 合った",
        "2行目の左から見える数 3",
      ]);
    });

    test("押したマスを、街の中での番号で知らせること", () => {
      fireEvent.click(
        screen.getByRole("button", { name: "2行1列 高さ1 見える" }),
      );

      expect(onSelectCell).toHaveBeenCalledWith(3);
    });

    test("矢印キーで、範囲の外のマスを選ばないこと", () => {
      const lot = screen.getByRole("button", { name: "2行1列 高さ1 見える" });
      lot.focus();
      fireEvent.keyDown(lot, { key: "ArrowRight" });

      expect(onSelectCell).not.toHaveBeenCalled();
    });
  });

  describe("真ん中のマスを選んだ盤面をキーで操作する場合", () => {
    let lots: HTMLElement[];

    beforeEach(() => {
      renderBoard();
      lots = within(screen.getByRole("group"))
        .getAllByRole("button")
        .slice(0, 9);
    });

    function listTabIndices(): number[] {
      return lots.map((lot) => lot.tabIndex);
    }

    test("Tab で入るマスを、選んだマスひとつにすること", () => {
      const tabIndices = listTabIndices();

      expect(tabIndices).toEqual([-1, -1, -1, -1, 0, -1, -1, -1, -1]);
    });

    test("矢印キーで隣のマスへフォーカスを移し、そのマスを選ぶことを知らせること", () => {
      lots[4]?.focus();
      fireEvent.keyDown(lots[4] ?? document.body, { key: "ArrowRight" });
      const focused = document.activeElement;
      const tabIndices = listTabIndices();

      expect(focused).toBe(lots[5]);
      expect(tabIndices.indexOf(0)).toBe(5);
      expect(onSelectCell).toHaveBeenCalledWith(5);
    });

    test("選びが移らなくても、続けて矢印キーを押すとさらに隣へ移ること", () => {
      lots[4]?.focus();
      fireEvent.keyDown(lots[4] ?? document.body, { key: "ArrowUp" });
      fireEvent.keyDown(lots[1] ?? document.body, { key: "ArrowLeft" });
      const focused = document.activeElement;

      expect(focused).toBe(lots[0]);
    });

    test("盤面の中にフォーカスが無いときは、矢印キーを受けないこと", () => {
      fireEvent.keyDown(document.body, { key: "ArrowRight" });

      expect(onSelectCell).not.toHaveBeenCalled();
    });
  });

  describe("建てる・消す動き", () => {
    let animate: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      animate = vi.fn();
      Element.prototype.animate = animate as unknown as Element["animate"];
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    function listAnimatedParts(): string[] {
      return animate.mock.contexts.flatMap((element) =>
        element instanceof SVGElement ? Object.keys(element.dataset) : [],
      );
    }

    const built = {
      id: 5,
      type: "built",
      cellIndex: 0,
      buildingHeight: 3,
    } as const;

    function renderOperated(operation: SkyscrapersOperation, shown = city) {
      return (
        <SkyscrapersBoard
          city={shown}
          selectedCellIndex={0}
          operation={operation}
          interactionDisabled={false}
          onSelectCell={onSelectCell}
          onViewFrom={onViewFrom}
        />
      );
    }

    test("読み込み直した直後に復元した操作では、動きを流さないこと", () => {
      render(renderOperated(built));
      const parts = listAnimatedParts();

      expect(parts).toEqual([]);
    });

    test("新しい操作のときだけビルを置く動きを流し、同じ操作のまま描き直しても流し直さないこと", () => {
      const { rerender } = render(renderOperated(built));
      rerender(renderOperated({ ...built, id: 6 }));
      const afterOperation = listAnimatedParts();
      rerender(renderOperated({ ...built, id: 6 }, { ...city }));
      const afterRedraw = listAnimatedParts();

      expect(afterOperation).toEqual(["buildingRoof", "buildingShadow"]);
      expect(afterRedraw).toEqual(afterOperation);
    });

    test("高いビルほど、屋上を置いてから影が伸びきるまでを長くすること", () => {
      const { rerender } = render(renderOperated(built));
      rerender(renderOperated({ ...built, id: 6, buildingHeight: 1 }));
      rerender(renderOperated({ ...built, id: 7, buildingHeight: 3 }));
      const [low, tall] = animate.mock.calls
        .filter((_, call) =>
          (animate.mock.contexts[call] as Element).matches(
            "[data-building-shadow]",
          ),
        )
        .map(([, options]) => options as KeyframeAnimationOptions);

      expect(low?.delay).toBe(BUILDING_LANDING_MS);
      expect(tall?.delay).toBe(BUILDING_LANDING_MS);
      expect(Number(tall?.duration)).toBeGreaterThan(Number(low?.duration));
    });

    test("消したときは、消したビルを取り払う動きを流すこと", () => {
      const { rerender } = render(renderOperated(built));
      rerender(renderOperated({ ...built, id: 6, type: "demolished" }));
      const parts = listAnimatedParts();

      expect(parts).toEqual(["demolishedBuilding"]);
    });
  });

  describe("同じ高さが並んで外の数字も合わない街の場合", () => {
    beforeEach(() => {
      renderBoard(duplicatedCity);
    });

    test("並んだビルと合わない数字を示すこと", () => {
      const names = [
        "1行1列 高さ1 同じ高さがある",
        "1行3列 高さ1 同じ高さがある",
        "1行目の左から見える数 1 合わない",
      ].map((name) => screen.queryByRole("button", { name }));

      expect(names.every((button) => button !== null)).toBe(true);
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      renderBoard(city, true);
    });

    test("マスを押しても知らせないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "3行3列 空き地" }));

      expect(onSelectCell).not.toHaveBeenCalled();
    });
  });

  describe("動きを当てる場合", () => {
    const emptyCity = createEmptySkyscrapersCity(3);
    const before = createSkyscrapersCityView(board, {
      ...emptyCity,
      heights: [3, 1, null, null, null, null, 1, 2, 3],
    });
    const matched = createSkyscrapersCityView(board, {
      ...emptyCity,
      heights: [3, 1, 2, null, null, null, 1, 2, 3],
    });
    const viewed = createSkyscrapersCityView(
      board,
      { ...emptyCity, heights: [3, 1, null, null, null, null, 1, 2, 3] },
      { side: "right", index: 2 },
    );
    const built: SkyscrapersOperation = {
      id: 1,
      type: "built",
      cellIndex: 2,
      buildingHeight: 2,
    };
    const animated: {
      element: Element;
      delay: number | undefined;
      cancel: ReturnType<typeof vi.fn>;
    }[] = [];
    let rerender: ReturnType<typeof render>["rerender"];

    function createBoard(
      shown: typeof before,
      operation: SkyscrapersOperation | null,
    ) {
      return (
        <SkyscrapersBoard
          city={shown}
          selectedCellIndex={2}
          operation={operation}
          interactionDisabled={false}
          onSelectCell={onSelectCell}
          onViewFrom={onViewFrom}
        />
      );
    }

    function listGlows() {
      return animated.filter(({ element }) =>
        element.matches("[data-lot-glow]"),
      );
    }

    beforeEach(() => {
      animated.length = 0;
      Element.prototype.animate = function animate(
        this: Element,
        _keyframes,
        options,
      ) {
        const cancel = vi.fn();
        animated.push({
          element: this,
          delay: typeof options === "object" ? options.delay : undefined,
          cancel,
        });
        return { cancel } as unknown as Animation;
      };
      ({ rerender } = render(createBoard(before, null)));
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
      vi.unstubAllGlobals();
    });

    test("建てて数字と合うと、その数字から見えるビルだけを明るくすること", () => {
      rerender(createBoard(matched, built));
      const buildings = listGlows().map(({ element }) =>
        element.getAttribute("data-lot-glow"),
      );

      expect(buildings).toEqual(["0"]);
    });

    test("操作によらず合った街に変わっても、明るくしないこと", () => {
      rerender(createBoard(matched, null));
      const glows = listGlows();

      expect(glows).toEqual([]);
    });

    test("右の数字から見ると、光を右端のビルから順に届かせること", () => {
      rerender(createBoard(viewed, null));
      const delays = animated
        .filter(({ element }) => element.matches("[data-sight-unlit]"))
        .map(({ delay }) => delay ?? 0);

      expect(delays).toHaveLength(2);
      expect(delays).toEqual(delays.toSorted((left, right) => right - left));
    });

    describe("両端の数字が同時に合う場合", () => {
      const bothEndsBoard = parseSkyscrapersBoard("120000000000");
      const heights = [3, 1, null, null, null, null, null, null, null];

      beforeEach(() => {
        cleanup();
        ({ rerender } = render(
          createBoard(
            createSkyscrapersCityView(bothEndsBoard, { ...emptyCity, heights }),
            null,
          ),
        ));
        animated.length = 0;
      });

      test("左の数字から見えるビルの後に、右の数字から見えるビルを明るくすること", () => {
        rerender(
          createBoard(
            createSkyscrapersCityView(bothEndsBoard, {
              ...emptyCity,
              heights: heights.with(2, 2),
            }),
            built,
          ),
        );
        const glows = listGlows();
        const buildings = glows.map(({ element }) =>
          element.getAttribute("data-lot-glow"),
        );
        const [left = 0, ...right] = glows.map(({ delay }) => delay ?? 0);

        expect(buildings).toEqual(["0", "2", "0"]);
        expect(Math.min(...right)).toBeGreaterThan(left);
      });
    });

    describe("合って見えるビルが明るくなっている場合", () => {
      beforeEach(() => {
        rerender(createBoard(matched, built));
      });

      test("待ったで合わなくなると、明るくするのを止めること", () => {
        rerender(createBoard(before, null));
        const cancels = listGlows().map(({ cancel }) => cancel);

        expect(cancels[0]).toHaveBeenCalledOnce();
      });
    });

    describe("動きを減らす設定の場合", () => {
      beforeEach(() => {
        vi.stubGlobal(
          "matchMedia",
          vi.fn(() => ({ matches: true }) as MediaQueryList),
        );
      });

      const changes = [
        ["見る所を替えた街", viewed, null],
        ["建てて合った街", matched, built],
      ] as const;

      test.each(changes)(
        "%sを、動かさずに見せること",
        (_, shown, operation) => {
          rerender(createBoard(shown, operation));
          const { length } = animated;

          expect(length).toBe(0);
        },
      );
    });
  });
});
