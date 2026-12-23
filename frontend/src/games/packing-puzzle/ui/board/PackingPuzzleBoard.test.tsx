import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import {
  createPackingPuzzleProblem,
  createPackingPuzzleSolution,
  PACKING_PUZZLE_GENERATOR_VERSION,
  type PackingPuzzleProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import {
  createInitialPackingPuzzleState,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import {
  createBoardLayout,
  getPiecePlacement,
  listTrayOrder,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { PackingPuzzleBoard } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard";
import { UNMEASURED_BOARD_AREA } from "@/games/packing-puzzle/ui/board/use-board-area";

const identity: PackingPuzzleProblemIdentity = {
  generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
  seed: "AAAB#/AABBB/DD##C/DDCCC",
  conditions: { initialRotations: [3, 2, 1, 0] },
};
const board = createPackingPuzzleProblem(identity);
const solution = createPackingPuzzleSolution(identity);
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

  test("答えを左上から読んだ順ではなく、手元の並びの順に描いて番号を付けること", () => {
    const upsideDownBoard = createPackingPuzzleProblem({
      generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
      seed: "AAABB/A##BB/CCCDD/#CDDD",
      conditions: { initialRotations: [0, 0, 0, 1] },
    });
    render(
      <PackingPuzzleBoard
        board={upsideDownBoard}
        puzzleState={createInitialPackingPuzzleState(upsideDownBoard)}
        interactionDisabled={false}
        onTapPiece={onTapPiece}
        onDropPiece={onDropPiece}
      />,
    );

    const buttons = screen.getAllByRole("button");
    for (const button of buttons) {
      fireEvent.click(button, { detail: 1 });
    }

    expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
      "ピース1 5マス 手元",
      "ピース2 4マス 手元",
      "ピース3 4マス 手元",
      "ピース4 4マス 手元",
    ]);
    expect(onTapPiece.mock.calls.map(([pieceIndex]) => pieceIndex)).toEqual(
      listTrayOrder(upsideDownBoard.pieces),
    );
    expect(onTapPiece.mock.calls[0]).toEqual([3]);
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

    test("手元の中で離し、吸い付く所も無ければ、手元で離したことを知らせること", () => {
      const { x, y, height } = layout.tray!;
      const touch = { ...pointer, pointerType: "touch" };
      const overTray = { clientX: x + 40, clientY: y + height - 4 };

      fireEvent.pointerDown(getSquare(), {
        ...touch,
        ...getPressPoint(initial),
      });
      fireEvent.pointerMove(getSquare(), { ...touch, ...overTray });
      fireEvent.pointerUp(getSquare(), { ...touch, ...overTray });

      expect(onDropPiece).toHaveBeenCalledExactlyOnceWith(squareIndex, null);
    });

    test("いちばん下の行へ置こうとして指が手元に入っても、吸い付く所へ置くこと", () => {
      const { x, y } = layout.tray!;
      const touch = { ...pointer, pointerType: "touch" };
      const overTrayEdge = { clientX: x + 40, clientY: y + 4 };

      fireEvent.pointerDown(getSquare(), {
        ...touch,
        ...getPressPoint(initial),
      });
      fireEvent.pointerMove(getSquare(), { ...touch, ...overTrayEdge });
      fireEvent.pointerUp(getSquare(), { ...touch, ...overTrayEdge });

      expect(onDropPiece).toHaveBeenCalledExactlyOnceWith(
        squareIndex,
        expect.objectContaining({ row: board.frame.rowCount - 2 }),
      );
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

  describe("空いた所の無い枠の下の端で、指が手元に入った場合", () => {
    const column3 = layout.frame.x + 3.5 * layout.frame.cellPx;
    const { y, height } = layout.tray!;
    const releaseCases = [
      [
        "ピースが枠の中に収まって見えていれば、重なった所で離したこと",
        { clientX: column3, clientY: y + 4 },
        { row: board.frame.rowCount - 2, column: 3 },
      ],
      [
        "ピースが枠の下へ出ていれば、手元で離したこと",
        { clientX: column3, clientY: y + height - 4 },
        null,
      ],
    ] as const;

    beforeEach(() => {
      renderBoard(solution.with(squareIndex, { rotation: 0, position: null }));
    });

    test.each(releaseCases)("%sを知らせること", (_, point, expected) => {
      const touch = { ...pointer, pointerType: "touch" };
      fireEvent.pointerDown(getSquare(), {
        ...touch,
        ...getPressPoint(initial),
      });
      fireEvent.pointerMove(getSquare(), { ...touch, ...point });

      fireEvent.pointerUp(getSquare(), { ...touch, ...point });

      expect(onDropPiece).toHaveBeenCalledExactlyOnceWith(
        squareIndex,
        expected,
      );
    });
  });

  describe("運んでいるピースの影の場合", () => {
    const cases = [
      ["置ける所", 0, 1, 1],
      ["置ける所が近くに無い所", 9, 2, 0],
    ] as const;

    test.each(cases)(
      "%sでは、落ちる先の影を出すかを決めること",
      (_, row, column, expected) => {
        renderBoard(initial);
        fireEvent.pointerDown(getSquare(), {
          ...pointer,
          ...getPressPoint(initial),
        });

        fireEvent.pointerMove(getSquare(), {
          ...pointer,
          ...getCellPoint(row, column),
        });

        expect(document.querySelectorAll("[data-landing-shadow]")).toHaveLength(
          expected,
        );
      },
    );
  });

  describe("枠に置いたピースの場合", () => {
    test("指が少し滑っても、置いた所のままにすること", () => {
      renderBoard(placed);
      const { clientX, clientY } = getPressPoint(placed);

      fireEvent.pointerDown(getSquare(), { ...pointer, clientX, clientY });
      fireEvent.pointerMove(getSquare(), {
        ...pointer,
        clientX: clientX + 20,
        clientY,
      });
      fireEvent.pointerUp(getSquare(), {
        ...pointer,
        clientX: clientX + 20,
        clientY,
      });

      expect(onDropPiece).toHaveBeenCalledExactlyOnceWith(squareIndex, {
        row: 0,
        column: 0,
      });
    });
  });

  describe("キーボードで操作する場合", () => {
    function press(...keys: readonly string[]) {
      for (const key of keys) {
        fireEvent.keyDown(document.activeElement ?? document.body, { key });
      }
    }

    test("フォーカスが無くても、矢印で手元のピースを選び始めること", () => {
      renderBoard(initial);

      press("ArrowDown");

      expect(document.activeElement?.getAttribute("aria-label")).toMatch(
        /手元$/,
      );
    });

    test("持ち上げて矢印で運び、置けること", () => {
      renderBoard(placed);
      getSquare().focus();

      press("Enter", "ArrowRight", "ArrowRight", "ArrowLeft", "Enter");

      expect(onDropPiece).toHaveBeenCalledExactlyOnceWith(squareIndex, {
        row: 0,
        column: 1,
      });
    });

    test("枠の外へは運ばないこと", () => {
      renderBoard(placed);
      getSquare().focus();

      press("Enter", "ArrowUp", "ArrowLeft", "Enter");

      expect(onDropPiece).toHaveBeenCalledExactlyOnceWith(squareIndex, {
        row: 0,
        column: 0,
      });
    });

    test("Esc で、置かずにやめること", () => {
      renderBoard(placed);
      getSquare().focus();

      press("Enter", "ArrowRight", "Escape");

      expect(onDropPiece).not.toHaveBeenCalled();
      expect(document.querySelector("[data-carried]")).toBeNull();
    });

    const tapCases = [
      ["R で手元のピースを1回押したことにして回すこと", "r", initial, 1],
      ["R だけでは枠のピースを動かさないこと", "r", placed, 0],
      ["Backspace で枠のピースを手元へ戻すこと", "Backspace", placed, 1],
      ["Backspace では手元のピースを回さないこと", "Backspace", initial, 0],
    ] as const;

    test.each(tapCases)("%s", (_, key, puzzleState, expected) => {
      renderBoard(puzzleState);
      getSquare().focus();

      press(key);

      expect(onTapPiece).toHaveBeenCalledTimes(expected);
    });

    test("操作を受け付けない間は、キーで何も知らせないこと", () => {
      renderBoard(placed, true);

      press("ArrowDown", "Enter", "Backspace");

      expect(onTapPiece).not.toHaveBeenCalled();
      expect(onDropPiece).not.toHaveBeenCalled();
    });
  });

  describe("置けない所で離した知らせの場合", () => {
    function renderRejected(operationIds: readonly [number, number]) {
      const [first, second] = operationIds.map((id) => (
        <PackingPuzzleBoard
          key="board"
          board={board}
          puzzleState={placed}
          operation={{
            id,
            type: "rejected",
            pieceIndex: 0,
            position: { row: 0, column: 0 },
          }}
          interactionDisabled={false}
          onTapPiece={onTapPiece}
          onDropPiece={onDropPiece}
        />
      ));
      const { rerender } = render(first);
      rerender(second);
    }

    test("離した所でつかえたマスを示すこと", () => {
      renderRejected([1, 2]);

      const blocked = document.querySelectorAll("[data-blocked-cell]");

      expect(blocked.length).toBeGreaterThan(0);
    });

    test("開き直したプレイの知らせでは、つかえたマスを示さないこと", () => {
      renderRejected([1, 1]);

      const blocked = document.querySelectorAll("[data-blocked-cell]");

      expect(blocked).toHaveLength(0);
    });
  });

  test("運ぶ途中で画面が隠れたら、運ぶのをやめること", () => {
    renderBoard(initial);
    fireEvent.pointerDown(getSquare(), {
      ...pointer,
      ...getPressPoint(initial),
    });
    fireEvent.pointerMove(getSquare(), { ...pointer, ...getCellPoint(1, 2) });

    fireEvent.blur(window);

    expect(document.querySelector("[data-carried]")).toBeNull();
  });

  describe("送る画面の中に並べた場合", () => {
    const onHoldingChange = vi.fn();

    beforeEach(() => {
      onHoldingChange.mockClear();
      render(
        <PackingPuzzleBoard
          board={board}
          puzzleState={initial}
          interactionDisabled={false}
          embedded
          onHoldingChange={onHoldingChange}
          renderOverlay={({ frame }) => (
            <span data-testid="overlay">{frame.cellPx}</span>
          )}
          onTapPiece={onTapPiece}
          onDropPiece={onDropPiece}
        />,
      );
    });

    test("指の送りを、盤面では止めずピースの上でだけ止めること", () => {
      const boardClasses = screen.getByRole("group").classList;

      expect(boardClasses).not.toContain("touch-none");
      expect(getSquare().outerHTML).toContain("touch-none");
    });

    test("盤面にフォーカスが無い間は、キーを受けないこと", () => {
      fireEvent.keyDown(document.body, { key: "ArrowRight" });

      expect(document.activeElement).toBe(document.body);
    });

    test("つかんでいる間だけ、離すのをやめる操作を知らせること", () => {
      getSquare().focus();
      fireEvent.keyDown(getSquare(), { key: "Enter" });
      const cancelHolding = onHoldingChange.mock.lastCall![0];

      act(() => cancelHolding());

      expect(onHoldingChange.mock.lastCall).toEqual([null]);
      expect(onDropPiece).not.toHaveBeenCalled();
    });

    test("盤面の寸法を渡して、重ねる物を描くこと", () => {
      const overlay = screen.getByTestId("overlay");

      expect(overlay.textContent).toBe(`${layout.frame.cellPx}`);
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
