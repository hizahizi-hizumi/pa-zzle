import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import {
  parseShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { createShikakuRectangleViews } from "@/games/shikaku/session/session";
import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";

const board = parseShikakuBoard(["4.2", "...", ".3.", "..3"]);
const fitting = { top: 0, left: 0, height: 2, width: 2 };
const violating = { top: 2, left: 0, height: 1, width: 2 };

const cellSide = 100;
const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };
const secondTouch = { ...touch, pointerId: 2, isPrimary: false };

function getCellCenter(cellIndex: number) {
  return {
    clientX: ((cellIndex % 3) + 0.5) * cellSide,
    clientY: (Math.floor(cellIndex / 3) + 0.5) * cellSide,
  };
}

function getBoardGroup(): HTMLElement {
  return screen.getByRole("group", { name: "四角に切れ盤面 4行3列" });
}

function press(cellIndex: number, pointer = touch) {
  fireEvent.pointerDown(getBoardGroup(), {
    ...pointer,
    ...getCellCenter(cellIndex),
  });
}

function trace(cellIndices: readonly number[], pointer = touch) {
  for (const cellIndex of cellIndices) {
    fireEvent.pointerMove(getBoardGroup(), {
      ...pointer,
      ...getCellCenter(cellIndex),
    });
  }
}

function release(pointer = touch) {
  fireEvent.pointerUp(getBoardGroup(), pointer);
}

afterEach(cleanup);

describe("ShikakuBoard", () => {
  const onDrawRectangle = vi.fn<(rectangle: ShikakuRectangle) => void>();
  const onRemoveRectangle = vi.fn<(cellIndex: number) => void>();

  function renderBoard(interactionDisabled = false) {
    render(
      <ShikakuBoard
        board={board}
        rectangles={createShikakuRectangleViews(board, [fitting, violating])}
        interactionDisabled={interactionDisabled}
        onDrawRectangle={onDrawRectangle}
        onRemoveRectangle={onRemoveRectangle}
      />,
    );
    vi.spyOn(getBoardGroup(), "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, cellSide * 3, cellSide * 4),
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("操作を受け付ける場合", () => {
    beforeEach(() => {
      renderBoard();
    });

    test("数字をマスの名前で伝えること", () => {
      const cell = screen.getByRole("img", { name: "1行3列 数字2" });

      expect(cell).toBeTruthy();
    });

    test("決まりに反した四角だけを、反していると伝えること", () => {
      const names = screen
        .getAllByRole("img", { name: /四角/ })
        .map((piece) => piece.getAttribute("aria-label"));

      expect(names).toEqual([
        "1行1列から2行2列の四角",
        "3行1列から1行2列の四角 決まりに反しています",
      ]);
    });

    test("なぞっている間、囲んだマスの数を出すこと", () => {
      press(11);
      trace([10, 7]);

      const count = screen.getByRole("status").textContent;

      expect(count).toBe("4マス");
    });

    test("指を離すと、始めのマスと終わりのマスを角にした四角を1回だけ引くこと", () => {
      press(11);
      trace([10, 7]);
      release();

      expect(onDrawRectangle.mock.calls).toEqual([
        [{ top: 2, left: 1, height: 2, width: 2 }],
      ]);
      expect(onRemoveRectangle).not.toHaveBeenCalled();
      expect(screen.queryByRole("status")).toBeNull();
    });

    test("動かさずに離すと、そのマスの四角を消すことを通知すること", () => {
      press(4);
      release();

      expect(onRemoveRectangle.mock.calls).toEqual([[4]]);
      expect(onDrawRectangle).not.toHaveBeenCalled();
    });

    test("始めのマスへ戻して離すと、引きも消しもしないこと", () => {
      press(4);
      trace([5, 4]);
      release();

      expect(onDrawRectangle).not.toHaveBeenCalled();
      expect(onRemoveRectangle).not.toHaveBeenCalled();
    });

    test("なぞりが中断すると、引きも消しもしないこと", () => {
      press(4);
      trace([5]);
      fireEvent.pointerCancel(getBoardGroup(), touch);

      expect(onDrawRectangle).not.toHaveBeenCalled();
      expect(onRemoveRectangle).not.toHaveBeenCalled();
      expect(screen.queryByRole("status")).toBeNull();
    });

    const secondTouchEnds = [
      ["盤から離れて", fireEvent.lostPointerCapture],
      ["中断して", fireEvent.pointerCancel],
    ] as const;

    test.each(secondTouchEnds)(
      "なぞっている途中に触れた別の指が%sも、1本目の指を離すと四角を1回引くこと",
      (_, endSecondTouch) => {
        press(8);
        trace([7]);
        press(0, secondTouch);
        endSecondTouch(getBoardGroup(), secondTouch);
        release();

        expect(onDrawRectangle.mock.calls).toEqual([
          [{ top: 2, left: 1, height: 1, width: 2 }],
        ]);
      },
    );

    const ignoredPointers = [
      ["2本目の指", { ...secondTouch, button: 0 }],
      [
        "マウスの右ボタン",
        { pointerId: 1, pointerType: "mouse", isPrimary: true, button: 2 },
      ],
    ] as const;

    test.each(ignoredPointers)("%s では操作を始めないこと", (_, pointer) => {
      press(4, pointer);
      trace([5], pointer);
      release(pointer);

      expect(onDrawRectangle).not.toHaveBeenCalled();
      expect(onRemoveRectangle).not.toHaveBeenCalled();
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      renderBoard(true);
    });

    test("なぞっても押しても通知しないこと", () => {
      press(4);
      trace([5]);
      release();

      expect(onDrawRectangle).not.toHaveBeenCalled();
      expect(onRemoveRectangle).not.toHaveBeenCalled();
    });
  });
});
