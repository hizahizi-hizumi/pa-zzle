import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import {
  createPackingPuzzleProblem,
  PACKING_PUZZLE_GENERATOR_VERSION,
} from "@/games/packing-puzzle/problem/problem";
import {
  createInitialPackingPuzzleState,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import {
  createBoardLayout,
  getPiecePlacement,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { PackingPuzzleBoard } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard";
import { UNMEASURED_BOARD_AREA } from "@/games/packing-puzzle/ui/board/use-board-area";

const board = createPackingPuzzleProblem({
  generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
  seed: "AAAB#/AABBB/DD##C/DDCCC",
  conditions: { initialRotations: [3, 2, 1, 0] },
});
const squareIndex = 3;
const layout = createBoardLayout(board, UNMEASURED_BOARD_AREA, true);
const initial = createInitialPackingPuzzleState(board);
const placed = initial.with(squareIndex, {
  rotation: 0,
  position: { row: 0, column: 0 },
});

const onTapPiece = vi.fn();
const onDropPiece = vi.fn();

function renderBoard(
  puzzleState: PackingPuzzleState,
  interactionDisabled = false,
): void {
  render(
    <PackingPuzzleBoard
      board={board}
      puzzleState={puzzleState}
      interactionDisabled={interactionDisabled}
      onTapPiece={onTapPiece}
      onDropPiece={onDropPiece}
    />,
  );
}

function getSquare(): HTMLElement {
  return screen.getByRole("button", { name: /^ピース4 / });
}

/** ピースの左上のマスの中心。 */
function getPressPoint(puzzleState: PackingPuzzleState) {
  const { x, y, cellPx } = getPiecePlacement(
    layout,
    board.pieces[squareIndex]!,
    squareIndex,
    puzzleState[squareIndex]!.position,
  )!;
  return { clientX: x + cellPx / 2, clientY: y + cellPx / 2 };
}

function getCellPoint(row: number, column: number) {
  const { x, y, cellPx } = layout.frame;
  return {
    clientX: x + (column + 0.5) * cellPx,
    clientY: y + (row + 0.5) * cellPx,
  };
}

const pointer = {
  pointerId: 1,
  isPrimary: true,
  pointerType: "mouse",
  button: 0,
};

beforeEach(() => {
  onTapPiece.mockClear();
  onDropPiece.mockClear();
});

afterEach(cleanup);

describe("PackingPuzzleBoard", () => {
  test("ピースごとに、マスの数と場所を名前に持つボタンを描くこと", () => {
    renderBoard(placed);

    const names = screen
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label"));

    expect(names).toEqual([
      "ピース1 5マス 手元",
      "ピース2 4マス 手元",
      "ピース3 4マス 手元",
      "ピース4 4マス 枠の1行1列から",
    ]);
  });

  describe("手元のピースの場合", () => {
    beforeEach(() => {
      renderBoard(initial);
    });

    test("押すと、押したピースを知らせること", () => {
      fireEvent.click(getSquare(), { detail: 1 });

      expect(onTapPiece).toHaveBeenCalledExactlyOnceWith(squareIndex);
    });

    test("つかんだマスを枠のマスの上へ運んで離すと、そのマスへ置くことを知らせること", () => {
      fireEvent.pointerDown(getSquare(), {
        ...pointer,
        ...getPressPoint(initial),
      });
      fireEvent.pointerMove(getSquare(), { ...pointer, ...getCellPoint(1, 2) });
      fireEvent.pointerUp(getSquare(), { ...pointer, ...getCellPoint(1, 2) });
      fireEvent.click(getSquare(), { detail: 1 });

      expect(onDropPiece).toHaveBeenCalledExactlyOnceWith(squareIndex, {
        row: 1,
        column: 2,
      });
      expect(onTapPiece).not.toHaveBeenCalled();
    });

    test("運ぶ間は、ピースを枠の大きさで指に付けて動かすこと", () => {
      fireEvent.pointerDown(getSquare(), {
        ...pointer,
        ...getPressPoint(initial),
      });
      fireEvent.pointerMove(getSquare(), { ...pointer, ...getCellPoint(1, 2) });

      const { left, top, width } = getSquare().style;

      expect(Number.parseFloat(left)).toBeCloseTo(
        layout.frame.x + 2 * layout.frame.cellPx,
      );
      expect(Number.parseFloat(top)).toBeCloseTo(
        layout.frame.y + layout.frame.cellPx,
      );
      expect(Number.parseFloat(width)).toBeCloseTo(2 * layout.frame.cellPx);
    });

    test("指が少しずれただけなら、運ばずに押したとみなすこと", () => {
      const { clientX, clientY } = getPressPoint(initial);
      const touch = { ...pointer, pointerType: "touch" };
      getSquare().getBoundingClientRect = () =>
        new DOMRect(0, 0, UNMEASURED_BOARD_AREA.width, 540);

      fireEvent.pointerDown(getSquare(), { ...touch, clientX, clientY });
      fireEvent.pointerMove(getSquare(), {
        ...touch,
        clientX: clientX + 7,
        clientY,
      });
      fireEvent.pointerUp(getSquare(), {
        ...touch,
        clientX: clientX + 7,
        clientY,
      });

      expect(onTapPiece).toHaveBeenCalledExactlyOnceWith(squareIndex);
      expect(onDropPiece).not.toHaveBeenCalled();
    });

    test("運ぶ途中でブラウザに指を取られたら、離したことにせず元の場所へ戻すこと", () => {
      const slotLeft = getSquare().style.left;

      fireEvent.pointerDown(getSquare(), {
        ...pointer,
        ...getPressPoint(initial),
      });
      fireEvent.pointerMove(getSquare(), { ...pointer, ...getCellPoint(1, 2) });
      fireEvent.pointerCancel(getSquare(), pointer);

      expect(onDropPiece).not.toHaveBeenCalled();
      expect(getSquare().style.left).toBe(slotLeft);
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      renderBoard(initial, true);
    });

    test("押しても運んでも知らせないこと", () => {
      fireEvent.click(getSquare(), { detail: 1 });
      fireEvent.pointerDown(getSquare(), {
        ...pointer,
        ...getPressPoint(initial),
      });
      fireEvent.pointerMove(getSquare(), { ...pointer, ...getCellPoint(1, 2) });
      fireEvent.pointerUp(getSquare(), { ...pointer, ...getCellPoint(1, 2) });

      expect(onTapPiece).not.toHaveBeenCalled();
      expect(onDropPiece).not.toHaveBeenCalled();
    });
  });
});
