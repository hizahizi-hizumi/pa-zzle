import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { NurikabeOperation } from "@/games/nurikabe/play/use-nurikabe-play";
import type { NurikabeCycleDirection } from "@/games/nurikabe/puzzle/transitions";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { NurikabeBoard } from "@/games/nurikabe/ui/board/NurikabeBoard";

const cells: NurikabeCellView[] = [
  { cell: "island", clue: 2, violating: false, settled: true },
  { cell: "island", clue: null, violating: false, settled: false },
  { cell: "sea", clue: null, violating: true, settled: false },
  { cell: "blank", clue: null, violating: false, settled: false },
  { cell: "blank", clue: null, violating: false, settled: false },
  { cell: "blank", clue: null, violating: false, settled: false },
  { cell: "island", clue: 3, violating: true, settled: false },
  { cell: "blank", clue: null, violating: false, settled: false },
  { cell: "blank", clue: null, violating: false, settled: false },
];

const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };

/** 3×3 の盤面を 300px 四方に置いたときの、マスの中央。 */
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
  let onExtendStroke: ReturnType<typeof vi.fn<(cellIndex: number) => void>>;
  let onEndStroke: ReturnType<typeof vi.fn<() => void>>;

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
      />
    );
  }

  beforeEach(() => {
    onStartStroke =
      vi.fn<(cellIndex: number, direction: NurikabeCycleDirection) => void>();
    onExtendStroke = vi.fn<(cellIndex: number) => void>();
    onEndStroke = vi.fn<() => void>();
  });

  describe("操作できる場合", () => {
    beforeEach(() => {
      render(renderBoard(null));
      vi.spyOn(getBoardGroup(), "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 300, 300),
      );
    });

    test("マスの位置・状態・閉じた島・違反を名前で伝えること", () => {
      const labels = within(getBoardGroup())
        .getAllByRole("button")
        .map((cell) => cell.getAttribute("aria-label"));

      expect(labels).toEqual([
        "1行1列 数字2 閉じた島",
        "1行2列 島の印",
        "1行3列 海 違反",
        "2行1列 空白",
        "2行2列 空白",
        "2行3列 空白",
        "3行1列 数字3 違反",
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
      "マウスの%sで押したときの巡りの向きを決めること",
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

        expect(onExtendStroke.mock.calls).toEqual([[4], [5]]);
      });

      const edgeCases = [
        ["隣のマスへ 0.1マスだけ入った", 110, []],
        ["隣のマスへ 0.16マス入った", 116, [[4]]],
      ] as const;

      test.each(edgeCases)(
        "指が%sときの隣のマスの塗り分けを、縁から 0.15マスで決めること",
        (_, clientX, expected) => {
          fireEvent.pointerMove(getBoardGroup(), {
            ...touch,
            clientX,
            clientY: 150,
          });

          expect(onExtendStroke.mock.calls).toEqual(expected);
        },
      );

      test("ほかの指の動きは渡さないこと", () => {
        fireEvent.pointerMove(getBoardGroup(), {
          ...touch,
          pointerId: 9,
          ...getCellCenter(5),
        });

        expect(onExtendStroke).not.toHaveBeenCalled();
      });

      const endEvents = [
        ["指を離した", fireEvent.pointerUp],
        ["ブラウザに指を取られた", fireEvent.pointerCancel],
        ["ポインターの捕捉が外れた", fireEvent.lostPointerCapture],
      ] as const;

      test.each(endEvents)("%sら、なぞりを終えること", (_, fire) => {
        fire(getBoardGroup(), touch);
        fireEvent.pointerMove(getBoardGroup(), {
          ...touch,
          ...getCellCenter(5),
        });

        expect(onEndStroke).toHaveBeenCalledOnce();
        expect(onExtendStroke).not.toHaveBeenCalled();
      });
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
        ["ArrowRight", "1行2列 島の印"],
        ["ArrowDown", "2行1列 空白"],
        ["ArrowLeft", "1行1列 数字2 閉じた島"],
        ["ArrowUp", "1行1列 数字2 閉じた島"],
      ] as const;

      beforeEach(() => {
        within(getBoardGroup())
          .getByRole("button", { name: "1行1列 数字2 閉じた島" })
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
          "1行1列 数字2 閉じた島",
        );
      });
    });
  });

  describe("数字のマスを押して通らなかった場合", () => {
    let animate: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      animate = vi.fn();
      Object.defineProperty(HTMLElement.prototype, "animate", {
        configurable: true,
        value: animate,
      });
      const { rerender } = render(renderBoard(null));
      rerender(renderBoard({ id: 1, type: "rejected", cellIndex: 6 }));
    });

    afterEach(() => {
      delete (HTMLElement.prototype as { animate?: Element["animate"] })
        .animate;
    });

    test("そのマスの数字だけを揺らすこと", () => {
      const clueCell = within(getBoardGroup()).getByRole("button", {
        name: "3行1列 数字3 違反",
      });

      expect(animate).toHaveBeenCalledOnce();
      expect(animate.mock.contexts[0]).toBe(
        clueCell.querySelector("[data-nurikabe-clue]"),
      );
    });
  });

  describe("解き終えた場合", () => {
    beforeEach(() => {
      render(
        renderBoard(
          { id: 1, type: "painted", cellIndex: 2, cell: "sea" },
          true,
          true,
        ),
      );
    });

    test("最後に塗った海のマスを、クリアの波の起点にすること", () => {
      const steps = Array.from(
        getBoardGroup().querySelectorAll<HTMLElement>("[data-clear-wave-step]"),
        (sea) => sea.dataset.clearWaveStep,
      );

      expect(steps).toEqual(["0"]);
    });
  });

  describe("操作できない場合", () => {
    beforeEach(() => {
      render(renderBoard(null, true));
      vi.spyOn(getBoardGroup(), "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 300, 300),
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
