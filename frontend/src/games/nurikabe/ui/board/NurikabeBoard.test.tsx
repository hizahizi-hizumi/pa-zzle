import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { NurikabeOperation } from "@/games/nurikabe/play/stroke-operation";
import type { NurikabeCycleDirection } from "@/games/nurikabe/puzzle/transitions";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { NurikabeBoard } from "@/games/nurikabe/ui/board/NurikabeBoard";

const cells: NurikabeCellView[] = [
  { cell: "island", clue: 2, violating: false, closesIsland: false },
  { cell: "island", clue: null, violating: false, closesIsland: false },
  { cell: "sea", clue: null, violating: true, closesIsland: false },
  { cell: "blank", clue: null, violating: false, closesIsland: false },
  { cell: "blank", clue: null, violating: false, closesIsland: false },
  { cell: "blank", clue: null, violating: false, closesIsland: false },
  { cell: "island", clue: 3, violating: true, closesIsland: false },
  { cell: "blank", clue: null, violating: false, closesIsland: false },
  { cell: "blank", clue: null, violating: false, closesIsland: false },
];

const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };

const boardRect = new DOMRect(0, 0, 300, 300);

function getCellCenter(cellIndex: number) {
  return {
    clientX: ((cellIndex % 3) + 0.5) * 100,
    clientY: (Math.floor(cellIndex / 3) + 0.5) * 100,
  };
}

function getBoardGroup(): HTMLElement {
  return screen.getByRole("group", { name: "ぬりかべ盤面 3行3列" });
}

afterEach(() => {
  cleanup();
});

describe("NurikabeBoard", () => {
  let onStartStroke: ReturnType<
    typeof vi.fn<(cellIndex: number, direction: NurikabeCycleDirection) => void>
  >;
  let onExtendStroke: ReturnType<
    typeof vi.fn<(cellIndices: readonly number[]) => void>
  >;
  let onEndStroke: ReturnType<typeof vi.fn<() => void>>;
  let onCancelStroke: ReturnType<typeof vi.fn<() => void>>;

  function renderBoard(
    operation: NurikabeOperation | null,
    interactionDisabled = false,
    solved = false,
  ) {
    return (
      <NurikabeBoard
        width={3}
        height={3}
        cells={cells}
        operation={operation}
        solved={solved}
        interactionDisabled={interactionDisabled}
        onStartStroke={onStartStroke}
        onExtendStroke={onExtendStroke}
        onEndStroke={onEndStroke}
        onCancelStroke={onCancelStroke}
      />
    );
  }

  beforeEach(() => {
    onStartStroke =
      vi.fn<(cellIndex: number, direction: NurikabeCycleDirection) => void>();
    onExtendStroke = vi.fn<(cellIndices: readonly number[]) => void>();
    onEndStroke = vi.fn<() => void>();
    onCancelStroke = vi.fn<() => void>();
  });

  describe("操作できる場合", () => {
    beforeEach(() => {
      render(renderBoard(null));
      vi.spyOn(getBoardGroup(), "getBoundingClientRect").mockReturnValue(
        boardRect,
      );
    });

    test("マスの位置・状態・違反を名前で伝えること", () => {
      const labels = within(getBoardGroup())
        .getAllByRole("button")
        .map((cell) => cell.getAttribute("aria-label"));

      expect(labels).toEqual([
        "1行1列 数字2",
        "1行2列 庭の印",
        "1行3列 壁 ルールに合わない",
        "2行1列 空白",
        "2行2列 空白",
        "2行3列 空白",
        "3行1列 数字3 ルールに合わない",
        "3行2列 空白",
        "3行3列 空白",
      ]);
    });

    test("Tab で入る先を左上のマスひとつにすること", () => {
      const tabIndices = within(getBoardGroup())
        .getAllByRole("button")
        .map((cell) => cell.tabIndex);

      expect(tabIndices).toEqual([0, -1, -1, -1, -1, -1, -1, -1, -1]);
    });

    test("盤面の全体で指のスクロールと長押しのメニューを止めること", () => {
      const { className } = getBoardGroup();

      expect(className).toContain("touch-none");
      expect(className).toContain("[-webkit-touch-callout:none]");
    });

    test("指を置くと、そのマスで順の巡りのなぞりを始めること", () => {
      fireEvent.pointerDown(getBoardGroup(), { ...touch, ...getCellCenter(4) });

      expect(onStartStroke.mock.calls).toEqual([[4, "forward"]]);
    });

    const mouseButtonCases = [
      ["主ボタン", 0, [[4, "forward"]]],
      ["右ボタン", 2, [[4, "backward"]]],
      ["中ボタン", 1, []],
    ] as const;

    test.each(mouseButtonCases)(
      "マウスの%sで始めるなぞりの巡りの向きを、ボタンで決めること",
      (_, button, expected) => {
        fireEvent.pointerDown(getBoardGroup(), {
          pointerId: 2,
          pointerType: "mouse",
          isPrimary: true,
          button,
          ...getCellCenter(4),
        });

        expect(onStartStroke.mock.calls).toEqual(expected);
      },
    );

    test("主でないポインターでは、なぞりを始めないこと", () => {
      fireEvent.pointerDown(getBoardGroup(), {
        ...touch,
        isPrimary: false,
        ...getCellCenter(4),
      });

      expect(onStartStroke).not.toHaveBeenCalled();
    });

    test("右クリックのメニューを出さないこと", () => {
      const shown = fireEvent.contextMenu(getBoardGroup());

      expect(shown).toBe(false);
    });

    test("指の長押しで右クリックのイベントが届いても、逆の巡りのなぞりを始めないこと", () => {
      fireEvent.pointerDown(getBoardGroup(), { ...touch, ...getCellCenter(4) });

      fireEvent.contextMenu(getBoardGroup(), {
        ...getCellCenter(4),
        button: 0,
      });

      expect(onStartStroke.mock.calls).toEqual([[4, "forward"]]);
    });

    describe("なぞっている場合", () => {
      beforeEach(() => {
        fireEvent.pointerDown(getBoardGroup(), {
          ...touch,
          ...getCellCenter(3),
        });
      });

      test("指が通り越したマスも、入った順に渡すこと", () => {
        fireEvent.pointerMove(getBoardGroup(), {
          ...touch,
          ...getCellCenter(5),
        });

        expect(onExtendStroke.mock.calls).toEqual([[[4, 5]]]);
      });

      test("ほかの指の動きは渡さないこと", () => {
        fireEvent.pointerMove(getBoardGroup(), {
          ...touch,
          pointerId: 9,
          ...getCellCenter(5),
        });

        expect(onExtendStroke).not.toHaveBeenCalled();
      });

      const endEvents = [
        ["指を離した", fireEvent.pointerUp, { ended: 1, cancelled: 0 }],
        [
          "ブラウザに指を取られた",
          fireEvent.pointerCancel,
          { ended: 0, cancelled: 1 },
        ],
        [
          "ポインターの捕捉が外れた",
          fireEvent.lostPointerCapture,
          { ended: 0, cancelled: 1 },
        ],
      ] as const;

      test.each(endEvents)(
        "%sら、離したかやめたかを分けて、なぞりを終えること",
        (_, fire, expected) => {
          fire(getBoardGroup(), touch);
          fireEvent.pointerMove(getBoardGroup(), {
            ...touch,
            ...getCellCenter(5),
          });

          expect({
            ended: onEndStroke.mock.calls.length,
            cancelled: onCancelStroke.mock.calls.length,
          }).toEqual(expected);
          expect(onExtendStroke).not.toHaveBeenCalled();
        },
      );
    });

    test("キーボードから押したマスを、押して離したなぞりとして渡すこと", () => {
      fireEvent.click(
        within(getBoardGroup()).getByRole("button", { name: "2行2列 空白" }),
        { detail: 0 },
      );

      expect(onStartStroke.mock.calls).toEqual([[4, "forward"]]);
      expect(onEndStroke).toHaveBeenCalledOnce();
    });

    test("ポインターから届く click は押下として受けないこと", () => {
      fireEvent.click(
        within(getBoardGroup()).getByRole("button", { name: "2行2列 空白" }),
        { detail: 1 },
      );

      expect(onStartStroke).not.toHaveBeenCalled();
    });

    describe("左上のマスにフォーカスがある場合", () => {
      const arrowKeyCases = [
        ["ArrowRight", "1行2列 庭の印"],
        ["ArrowDown", "2行1列 空白"],
        ["ArrowLeft", "1行1列 数字2"],
        ["ArrowUp", "1行1列 数字2"],
      ] as const;

      beforeEach(() => {
        within(getBoardGroup())
          .getByRole("button", { name: "1行1列 数字2" })
          .focus();
      });

      test.each(arrowKeyCases)(
        "%s キーで %s のマスへフォーカスを移すこと",
        (key, expectedName) => {
          fireEvent.keyDown(document.activeElement ?? getBoardGroup(), { key });

          expect(document.activeElement?.getAttribute("aria-label")).toBe(
            expectedName,
          );
        },
      );

      test("修飾キーと一緒の矢印キーではフォーカスを移さないこと", () => {
        fireEvent.keyDown(document.activeElement ?? getBoardGroup(), {
          key: "ArrowRight",
          shiftKey: true,
        });

        expect(document.activeElement?.getAttribute("aria-label")).toBe(
          "1行1列 数字2",
        );
      });
    });
  });

  describe("指のスクロールを止めない場合", () => {
    beforeEach(() => {
      render(
        <NurikabeBoard
          width={3}
          height={3}
          cells={cells}
          operation={null}
          solved={false}
          interactionDisabled={false}
          touchScrollLock="none"
          onStartStroke={onStartStroke}
          onExtendStroke={onExtendStroke}
          onEndStroke={onEndStroke}
          onCancelStroke={onCancelStroke}
        />,
      );
      vi.spyOn(getBoardGroup(), "getBoundingClientRect").mockReturnValue(
        boardRect,
      );
      fireEvent.pointerDown(getBoardGroup(), { ...touch, ...getCellCenter(4) });
    });

    test("盤面の上から指で画面を送れるようにすること", () => {
      const { className } = getBoardGroup();

      expect(className).not.toContain("touch-none");
    });

    const releaseCases = [
      ["同じマスで離す", 4, [[4, "forward"]]],
      ["ほかのマスで離す", 5, []],
    ] as const;

    test.each(releaseCases)(
      "指を%sと、同じマスのときだけ、押して離したなぞりとして渡すこと",
      (_, releasedCell, expected) => {
        fireEvent.pointerUp(getBoardGroup(), {
          ...touch,
          ...getCellCenter(releasedCell),
        });

        expect(onStartStroke.mock.calls).toEqual(expected);
        expect(onEndStroke).toHaveBeenCalledTimes(expected.length);
      },
    );

    test("ブラウザが画面を送り始めて指を取ると、押しとして受けないこと", () => {
      fireEvent.pointerCancel(getBoardGroup(), touch);
      fireEvent.pointerUp(getBoardGroup(), { ...touch, ...getCellCenter(4) });

      expect(onStartStroke).not.toHaveBeenCalled();
    });
  });

  describe("要素を動かせる環境の場合", () => {
    let animate: ReturnType<typeof vi.fn>;
    let rerender: ReturnType<typeof render>["rerender"];

    beforeEach(() => {
      animate = vi.fn();
      Object.defineProperty(HTMLElement.prototype, "animate", {
        configurable: true,
        value: animate,
      });
      ({ rerender } = render(renderBoard(null)));
    });

    afterEach(() => {
      delete (HTMLElement.prototype as { animate?: Element["animate"] })
        .animate;
    });

    test("数字のマスを押して通らないと、そのマスの数字の石だけを揺らすこと", () => {
      rerender(renderBoard({ id: 1, type: "rejected", cellIndex: 6 }));
      const clueCell = within(getBoardGroup()).getByRole("button", {
        name: "3行1列 数字3 ルールに合わない",
      });

      expect(animate).toHaveBeenCalledOnce();
      expect(animate.mock.contexts[0]).toBe(
        clueCell.querySelector("[data-nurikabe-clue]"),
      );
    });
  });

  describe("囲んだ庭の中に庭の印がある場合", () => {
    const closedIsland: NurikabeCellView[] = [
      { cell: "island", clue: 2, violating: false, closesIsland: true },
      { cell: "island", clue: null, violating: false, closesIsland: false },
      { cell: "sea", clue: null, violating: false, closesIsland: false },
    ];
    beforeEach(() => {
      render(
        <NurikabeBoard
          width={3}
          height={1}
          cells={closedIsland}
          operation={null}
          solved={false}
          interactionDisabled={false}
          onStartStroke={onStartStroke}
          onExtendStroke={onExtendStroke}
          onEndStroke={onEndStroke}
          onCancelStroke={onCancelStroke}
        />,
      );
    });

    test("庭のどのマスも、囲んだ庭の中だと名前で伝えること", () => {
      const labels = screen
        .getAllByRole("button")
        .map((cell) => cell.getAttribute("aria-label"));

      expect(labels).toEqual([
        "1行1列 数字2 囲んだ庭",
        "1行2列 庭の印 囲んだ庭",
        "1行3列 壁",
      ]);
    });

    test("庭の印を見せること", () => {
      const marked = screen.getByRole("button", {
        name: "1行2列 庭の印 囲んだ庭",
      });

      const mark = marked.querySelector("[data-island-mark]");

      expect(mark).not.toBeNull();
    });
  });

  describe("動かせる環境で盤面が変わった場合", () => {
    const openCells: NurikabeCellView[] = cells.map((view) => ({
      ...view,
      cell: view.clue === null ? "blank" : view.cell,
      violating: false,
      closesIsland: false,
    }));
    const seaPainted = openCells.with(4, { ...openCells[4]!, cell: "sea" });
    const animatedElements: Element[] = [];
    const cancel = vi.fn();
    let rerender: ReturnType<typeof render>["rerender"];

    function renderCells(nextCells: NurikabeCellView[], solved = false) {
      return (
        <NurikabeBoard
          width={3}
          height={3}
          cells={nextCells}
          operation={null}
          solved={solved}
          interactionDisabled={false}
          onStartStroke={onStartStroke}
          onExtendStroke={onExtendStroke}
          onEndStroke={onEndStroke}
          onCancelStroke={onCancelStroke}
        />
      );
    }

    beforeEach(() => {
      animatedElements.length = 0;
      cancel.mockClear();
      Element.prototype.animate = function recordAnimation(this: Element) {
        animatedElements.push(this);
        return { playState: "running", cancel } as unknown as Animation;
      };
      ({ rerender } = render(renderCells(openCells)));
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
      vi.unstubAllGlobals();
    });

    test("塗ったマスだけに、壁土を塗って瓦を載せる動きを見せること", () => {
      rerender(renderCells(seaPainted));

      expect(
        animatedElements.map((element) => [
          element.closest("[data-cell]")?.getAttribute("data-cell"),
          element.matches("[data-sand-cover]") ? "壁土" : "瓦",
        ]),
      ).toEqual([
        ["4", "壁土"],
        ["4", "瓦"],
      ]);
    });

    describe("塗ってある壁から左へなぞり始めた場合", () => {
      const seaAtRight = openCells.with(5, { ...openCells[5]!, cell: "sea" });

      beforeEach(() => {
        rerender(renderCells(seaAtRight));
        vi.spyOn(getBoardGroup(), "getBoundingClientRect").mockReturnValue(
          boardRect,
        );
        animatedElements.length = 0;
        fireEvent.pointerDown(getBoardGroup(), {
          ...touch,
          ...getCellCenter(5),
        });
      });

      test("一度に何マスも塗れても、なぞった順に塗ること", () => {
        rerender(
          renderCells(
            seaAtRight.map((view, index) =>
              index === 3 || index === 4 ? { ...view, cell: "sea" } : view,
            ),
          ),
        );

        expect(
          animatedElements
            .filter((element) => element.matches("[data-sand-cover]"))
            .map((element) =>
              element.closest("[data-cell]")?.getAttribute("data-cell"),
            ),
        ).toEqual(["4", "3"]);
      });
    });

    test("庭が閉じると、庭のマスの数だけ苔を生やすこと", () => {
      rerender(
        renderCells(
          openCells.map((view, index) => {
            if (index === 0) return { ...view, closesIsland: true };
            return [2, 3, 4].includes(index) ? { ...view, cell: "sea" } : view;
          }),
        ),
      );

      expect(
        animatedElements.filter((element) =>
          element.matches("[data-moss-step]"),
        ),
      ).toHaveLength(2);
    });

    describe("塗った動きの途中の場合", () => {
      let startedCount: number;

      beforeEach(() => {
        rerender(renderCells(seaPainted));
        startedCount = animatedElements.length;
        animatedElements.length = 0;
      });

      test("完成した盤面に変わると、途中の動きを止め、新しく動かさないこと", () => {
        rerender(renderCells(cells, true));

        expect(cancel).toHaveBeenCalledTimes(startedCount);
        expect(animatedElements).toEqual([]);
      });
    });

    describe("動きを減らす設定の場合", () => {
      beforeEach(() => {
        vi.stubGlobal(
          "matchMedia",
          vi.fn(() => ({ matches: true }) as MediaQueryList),
        );
      });

      test("変わったマスを動かさないこと", () => {
        rerender(renderCells(seaPainted));

        expect(animatedElements).toEqual([]);
      });
    });
  });

  describe("解き終えた場合", () => {
    beforeEach(() => {
      render(
        renderBoard(
          {
            id: 1,
            type: "painted",
            cell: "sea",
            lastCellIndex: 2,
            cellCount: 1,
          },
          true,
          true,
        ),
      );
    });

    test("最後に塗った壁のマスを、クリアの光の起点にすること", () => {
      const steps = Array.from(
        getBoardGroup().querySelectorAll<HTMLElement>("[data-clear-wave-step]"),
        (sea) => sea.dataset.clearWaveStep,
      );

      expect(steps).toEqual(["0"]);
    });

    test("壁でないマスのすべてに花を咲かせること", () => {
      const bloomingCells = new Set(
        Array.from(
          getBoardGroup().querySelectorAll("[data-bloom-step]"),
          (bloom) => bloom.closest("[data-cell]")?.getAttribute("data-cell"),
        ),
      );

      expect([...bloomingCells]).toEqual([
        "0",
        "1",
        "3",
        "4",
        "5",
        "6",
        "7",
        "8",
      ]);
    });
  });

  describe("操作できない場合", () => {
    beforeEach(() => {
      render(renderBoard(null, true));
      vi.spyOn(getBoardGroup(), "getBoundingClientRect").mockReturnValue(
        boardRect,
      );
    });

    test("指を置いても、なぞりを始めないこと", () => {
      fireEvent.pointerDown(getBoardGroup(), { ...touch, ...getCellCenter(4) });

      expect(onStartStroke).not.toHaveBeenCalled();
    });

    test("マスのボタンを押せないこと", () => {
      const disabled = within(getBoardGroup())
        .getAllByRole("button")
        .every((cell) => (cell as HTMLButtonElement).disabled);

      expect(disabled).toBe(true);
    });
  });
});
