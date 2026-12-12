import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import type { LightUpCellView } from "@/games/light-up/session/session";
import { LightUpBoard } from "@/games/light-up/ui/board/LightUpBoard";

/**
 * ```
 * * 1
 * x 2
 * ```
 * 左上に電球、左下に印。右上の 1 は多すぎ、右下の 2 はちょうど。
 */
const cells: LightUpCellView[] = [
  {
    square: { kind: "white" },
    placement: "bulb",
    lit: true,
    conflicting: true,
    clueState: null,
  },
  {
    square: { kind: "black", clue: 1 },
    placement: null,
    lit: false,
    conflicting: false,
    clueState: "over",
  },
  {
    square: { kind: "white" },
    placement: "mark",
    lit: false,
    conflicting: false,
    clueState: null,
  },
  {
    square: { kind: "black", clue: 2 },
    placement: null,
    lit: false,
    conflicting: false,
    clueState: "exact",
  },
];

afterEach(() => {
  cleanup();
});

describe("LightUpBoard", () => {
  let onCycleCell: ReturnType<
    typeof vi.fn<(cellIndex: number, direction: LightUpCycleDirection) => void>
  >;
  let onPlaceCell: ReturnType<
    typeof vi.fn<(cellIndex: number, placement: LightUpPlacement) => void>
  >;
  let board: HTMLElement;

  beforeEach(() => {
    onCycleCell =
      vi.fn<(cellIndex: number, direction: LightUpCycleDirection) => void>();
    onPlaceCell =
      vi.fn<(cellIndex: number, placement: LightUpPlacement) => void>();
  });

  describe("操作できる場合", () => {
    beforeEach(() => {
      render(
        <LightUpBoard
          size={2}
          cells={cells}
          interactionDisabled={false}
          onCycleCell={onCycleCell}
          onPlaceCell={onPlaceCell}
        />,
      );
      board = screen.getByRole("group", { name: "美術館盤面" });
    });

    test("マスの位置・中身・照らされているか・違反を名前で伝えること", () => {
      const result = within(board)
        .getAllByRole("button")
        .map((cell) => cell.getAttribute("aria-label"));

      expect(result).toEqual([
        "1行1列 電球 照らされている 照らし合う",
        "1行2列 柱 数字1 多すぎる",
        "2行1列 置かない印 暗い",
        "2行2列 柱 数字2 ちょうど",
      ]);
    });

    test("照らし合う電球と多すぎる数字に違反の印を、1以上のちょうどの数字に薄くする印を付けること", () => {
      const result = within(board)
        .getAllByRole("button")
        .map((cell) => [
          cell.hasAttribute("data-violated"),
          cell.hasAttribute("data-exact"),
        ]);

      expect(result).toEqual([
        [true, false],
        [true, false],
        [false, false],
        [false, true],
      ]);
    });

    test("照らされた床にだけ、明るい床の層を置くこと", () => {
      const result = within(board)
        .getAllByRole("button")
        .map((cell) => cell.querySelector("[data-lit-layer]") !== null);

      expect(result).toEqual([true, false, false, false]);
    });

    test("白いマスのタップで順方向の巡回を通知すること", () => {
      fireEvent.click(within(board).getByRole("button", { name: /^2行1列/ }));

      expect(onCycleCell).toHaveBeenCalledWith(2, "forward");
    });

    test("黒いマスのタップを通知しないこと", () => {
      fireEvent.click(within(board).getByRole("button", { name: /^1行2列/ }));

      expect(onCycleCell).not.toHaveBeenCalled();
    });

    test("右クリックで逆方向の巡回を通知すること", () => {
      fireEvent.contextMenu(
        within(board).getByRole("button", { name: /^1行1列/ }),
      );

      expect(onCycleCell).toHaveBeenCalledWith(0, "backward");
    });

    test("タッチの長押しでは逆方向の巡回を通知しないこと", () => {
      const cell = within(board).getByRole("button", { name: /^1行1列/ });

      fireEvent.pointerDown(cell, { pointerType: "touch" });
      fireEvent.contextMenu(cell);

      expect(onCycleCell).not.toHaveBeenCalled();
    });

    test("タッチで指を離したマスで巡回を通知し、続いて届く click を捨てること", () => {
      const cell = within(board).getByRole("button", { name: /^2行1列/ });

      fireEvent.pointerUp(cell, {
        pointerType: "touch",
        isPrimary: true,
        clientX: 0,
        clientY: 0,
      });
      fireEvent.click(cell, { detail: 1 });

      expect(onCycleCell).toHaveBeenCalledTimes(1);
    });

    test("矢印キーで動かしたマスを Delete で空白にすること", () => {
      const first = within(board).getByRole("button", { name: /^1行1列/ });

      fireEvent.keyDown(first, { key: "ArrowDown" });
      fireEvent.keyDown(first, { key: "Delete" });

      expect(onPlaceCell).toHaveBeenCalledWith(2, null);
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      render(
        <LightUpBoard
          size={2}
          cells={cells}
          interactionDisabled
          onCycleCell={onCycleCell}
          onPlaceCell={onPlaceCell}
        />,
      );
      board = screen.getByRole("group", { name: "美術館盤面" });
    });

    test("タップも右クリックも通知しないこと", () => {
      const cell = within(board).getByRole("button", { name: /^2行1列/ });

      fireEvent.click(cell);
      fireEvent.contextMenu(cell);

      expect(onCycleCell).not.toHaveBeenCalled();
    });
  });

  describe("マスに重ねる物を渡した場合", () => {
    beforeEach(() => {
      render(
        <LightUpBoard
          size={2}
          cells={cells}
          interactionDisabled={false}
          cellOverlays={new Map([[2, <span key="hint" data-overlay="" />]])}
          onCycleCell={onCycleCell}
          onPlaceCell={onPlaceCell}
        />,
      );
      board = screen.getByRole("group", { name: "美術館盤面" });
    });

    test("渡したマスにだけ重ねること", () => {
      const result = within(board)
        .getAllByRole("button")
        .map((cell) => cell.querySelector("[data-overlay]") !== null);

      expect(result).toEqual([false, false, true, false]);
    });
  });

  describe("置いた電球の動き", () => {
    let animate: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      animate = vi.fn();
      Element.prototype.animate = animate as unknown as Element["animate"];
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    function countBulbAnimations(): number {
      return animate.mock.contexts.filter(
        (element) =>
          element instanceof Element && element.hasAttribute("data-bulb"),
      ).length;
    }

    function renderBoard(operationId: number, boardCells: LightUpCellView[]) {
      return (
        <LightUpBoard
          size={2}
          cells={boardCells}
          operation={{ id: operationId, type: "bulb-lit", cellIndex: 0 }}
          interactionDisabled={false}
          onCycleCell={onCycleCell}
          onPlaceCell={onPlaceCell}
        />
      );
    }

    test("読み込み直した直後に復元した操作では、電球をふくらませないこと", () => {
      render(renderBoard(5, cells));

      const count = countBulbAnimations();

      expect(count).toBe(0);
    });

    test("新しい操作のときだけ電球をふくらませ、同じ操作のまま描き直しても流し直さないこと", () => {
      const { rerender } = render(renderBoard(1, cells));
      rerender(renderBoard(2, cells));
      const afterOperation = countBulbAnimations();
      rerender(renderBoard(2, [...cells]));

      const afterRedraw = countBulbAnimations();

      expect(afterOperation).toBe(1);
      expect(afterRedraw).toBe(1);
    });
  });
});
