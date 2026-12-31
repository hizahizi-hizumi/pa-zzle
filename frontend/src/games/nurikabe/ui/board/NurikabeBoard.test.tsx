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

    test("数字のマスを押して通らないと、そのマスの数字だけを寄せること", () => {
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

    test("数字の無いマスも含めた庭の全体に、読み終えた面を敷くこと", () => {
      const closedGarden = document.querySelector("[data-closed-garden]");

      expect(closedGarden?.getAttribute("d")).toBe("M0 0h1v1h-1zM1 0h1v1h-1z");
    });

    test("庭の印を見せること", () => {
      const marked = screen.getByRole("button", {
        name: "1行2列 庭の印 囲んだ庭",
      });

      const mark = marked.querySelector("[data-island-mark]");

      expect(mark).not.toBeNull();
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
            cellCount: 1,
          },
          true,
          true,
        ),
      );
    });

    test("マスの線を、消えた姿で描くこと", () => {
      const vanished = Array.from(
        document.querySelectorAll('[data-clear="vanish"]'),
        (element) => element.classList.contains("opacity-0"),
      );

      expect(vanished.length).toBeGreaterThan(0);
      expect(vanished).not.toContain(false);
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
