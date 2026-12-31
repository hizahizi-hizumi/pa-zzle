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

    test("マスの位置・中身・映っているか・違反を名前で伝えること", () => {
      const result = within(board)
        .getAllByRole("button")
        .map((cell) => cell.getAttribute("aria-label"));

      expect(result).toEqual([
        "1行1列 カメラ 映っている 映り合う",
        "1行2列 壁 数字1 多すぎる",
        "2行1列 置かない印 死角",
        "2行2列 壁 数字2 ちょうど",
      ]);
    });

    test("映り合うカメラと多すぎる数字に違反の印を、1以上のちょうどの数字に薄くする印を付けること", () => {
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

    test("映っている床にだけ、明るい床の層を置くこと", () => {
      const result = within(board)
        .getAllByRole("button")
        .map((cell) => cell.querySelector("[data-lit-layer]") !== null);

      expect(result).toEqual([true, false, false, false]);
    });

    test("床のタップで順方向の巡回を通知すること", () => {
      fireEvent.click(within(board).getByRole("button", { name: /^2行1列/ }));

      expect(onCycleCell).toHaveBeenCalledWith(2, "forward");
    });

    test("壁のタップを通知しないこと", () => {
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
});
