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
const layout = createBoardLayout(board, UNMEASURED_BOARD_AREA);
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

/** 盤面のピースの読み上げ名を、描いた順に並べる。 */
function readPieceNames(): (string | null)[] {
  return screen
    .getAllByRole("button")
    .map((button) => button.getAttribute("aria-label"));
}

describe("PackingPuzzleBoard", () => {
  describe("答えを左上から読んだ順と、手元の並びが違う問題の場合", () => {
    const upsideDownBoard = createPackingPuzzleProblem({
      generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
      seed: "AAABB/A##BB/CCCDD/#CDDD",
      conditions: { initialRotations: [0, 0, 0, 1] },
    });

    beforeEach(() => {
      render(
        <PackingPuzzleBoard
          board={upsideDownBoard}
          puzzleState={createInitialPackingPuzzleState(upsideDownBoard)}
          interactionDisabled={false}
          onTapPiece={onTapPiece}
          onDropPiece={onDropPiece}
        />,
      );
    });

    test("手元の並びの順に描いて番号を付けること", () => {
      const names = readPieceNames();

      expect(names).toEqual([
        "ピース1 5マス 手元",
        "ピース2 4マス 手元",
        "ピース3 4マス 手元",
        "ピース4 4マス 手元",
      ]);
      expect(listTrayOrder(upsideDownBoard.pieces)[0]).toBe(3);
    });

    test("いちばん先に描いたピースを押すと、手元の並びで先頭のピースを知らせること", () => {
      fireEvent.click(screen.getAllByRole("button")[0]!, { detail: 1 });

      expect(onTapPiece).toHaveBeenCalledExactlyOnceWith(3);
    });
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
    const { frame } = layout;
    /** 見えているピースの左上が、この行の高さに来る指の位置。 */
    function getFingerPoint(visibleRow: number) {
      return {
        clientX: frame.x + 3.5 * frame.cellPx,
        clientY: frame.y + (visibleRow + 2) * frame.cellPx + 30,
      };
    }
    const { rowCount } = board.frame;
    const releaseCases = [
      [
        "枠の中に収まって見えていれば、重なった所",
        rowCount - 2,
        { row: rowCount - 2, column: 3 },
      ],
      [
        "半分が枠の中に見えていれば、はみ出した所",
        rowCount - 0.6,
        { row: rowCount - 1, column: 3 },
      ],
      ["枠の中に見えているのが半分より少なければ、手元", rowCount - 0.4, null],
    ] as const;

    beforeEach(() => {
      renderBoard(solution.with(squareIndex, { rotation: 0, position: null }));
    });

    test.each(releaseCases)(
      "ピースが%sで離したことを知らせること",
      (_, visibleRow, expected) => {
        const touch = { ...pointer, pointerType: "touch" };
        const point = getFingerPoint(visibleRow);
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
      },
    );
  });

  describe("運んでいるピースの影の場合", () => {
    const cases = [
      ["置ける所", 0, 1, 1],
      ["置ける所が近くに無い所", 9, 2, 0],
    ] as const;

    beforeEach(() => {
      renderBoard(initial);
    });

    test.each(cases)(
      "%sでは、落ちる先の影を出すかを決めること",
      (_, row, column, expected) => {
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
    const { clientX, clientY } = getPressPoint(placed);

    beforeEach(() => {
      renderBoard(placed);
    });

    test("ピースごとに、マスの数と場所を名前に持つボタンを描くこと", () => {
      const names = readPieceNames();

      expect(names).toEqual([
        "ピース1 5マス 手元",
        "ピース2 4マス 手元",
        "ピース3 4マス 手元",
        "ピース4 4マス 枠の1行1列から",
      ]);
    });

    test("手元を離れたピースの所にだけ、取った跡を残すこと", () => {
      const traces = document.querySelectorAll("[data-trace]");

      expect(traces).toHaveLength(1);
    });

    test("指が少し滑っても、置いた所のままにすること", () => {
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

    describe("枠に置いたピースにフォーカスがある場合", () => {
      beforeEach(() => {
        renderBoard(placed);
        getSquare().focus();
      });

      test("持ち上げて矢印で運び、置けること", () => {
        press("Enter", "ArrowRight", "ArrowRight", "ArrowLeft", "Enter");

        expect(onDropPiece).toHaveBeenCalledExactlyOnceWith(squareIndex, {
          row: 0,
          column: 1,
        });
      });

      test("枠の外へは運ばないこと", () => {
        press("Enter", "ArrowUp", "ArrowLeft", "Enter");

        expect(onDropPiece).toHaveBeenCalledExactlyOnceWith(squareIndex, {
          row: 0,
          column: 0,
        });
      });

      test("Esc で、置かずにやめること", () => {
        press("Enter", "ArrowRight", "Escape");

        expect(onDropPiece).not.toHaveBeenCalled();
        expect(document.querySelector("[data-carried]")).toBeNull();
      });

      const pickUpKeys = [
        ["Enter", "Enter"],
        ["Space", " "],
      ] as const;

      test.each(pickUpKeys)(
        "%s を押し続けても、ピースの click にせず、持ち上げたままにすること",
        (_, key) => {
          press(key);

          const clickable = fireEvent.keyDown(getSquare(), {
            key,
            repeat: true,
          });

          expect(clickable).toBe(false);
          expect(document.querySelector("[data-carried]")).not.toBeNull();
        },
      );

      test("ほかのキーの押し続けは、ブラウザに任せること", () => {
        const handledByBrowser = fireEvent.keyDown(getSquare(), {
          key: "Tab",
          repeat: true,
        });

        expect(handledByBrowser).toBe(true);
      });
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

    describe("どこにもフォーカスが無い場合", () => {
      beforeEach(() => {
        renderBoard(initial);
      });

      test("矢印で手元のピースを選び始めること", () => {
        press("ArrowDown");

        expect(document.activeElement?.getAttribute("aria-label")).toMatch(
          /手元$/,
        );
      });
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

  describe("ピースを置いた知らせの場合", () => {
    test.each([
      { name: "新しい知らせでは、かけらを散らすこと", ids: [1, 2], count: 1 },
      {
        name: "開き直したプレイの知らせでは、かけらを散らさないこと",
        ids: [1, 1],
        count: 0,
      },
    ])("$name", ({ ids, count }) => {
      const [first, second] = ids.map((id) => (
        <PackingPuzzleBoard
          key="board"
          board={board}
          puzzleState={placed}
          operation={{ id, type: "placed", pieceIndex: squareIndex }}
          interactionDisabled={false}
          onTapPiece={onTapPiece}
          onDropPiece={onDropPiece}
        />
      ));
      const { rerender } = render(first);
      rerender(second);

      const crumbs = document.querySelectorAll("[data-crumbs]");

      expect(crumbs).toHaveLength(count);
    });
  });

  test("置いたピースを手元へ戻すと、置いた所の影とかけらを残さないこと", () => {
    const steps = [
      { puzzleState: placed, type: "placed" },
      { puzzleState: initial, type: "returned" },
      { puzzleState: placed, type: "placed" },
      { puzzleState: initial, type: "returned" },
    ] as const;
    const [first, ...rest] = [
      <PackingPuzzleBoard
        key="board"
        board={board}
        puzzleState={initial}
        interactionDisabled={false}
        onTapPiece={onTapPiece}
        onDropPiece={onDropPiece}
      />,
      ...steps.map(({ puzzleState, type }, id) => (
        <PackingPuzzleBoard
          key="board"
          board={board}
          puzzleState={puzzleState}
          operation={{ id, type, pieceIndex: squareIndex }}
          interactionDisabled={false}
          onTapPiece={onTapPiece}
          onDropPiece={onDropPiece}
        />
      )),
    ];
    const { rerender } = render(first);
    const emptyNest = document.querySelector("[data-nest]")!.innerHTML;
    for (const step of rest) {
      rerender(step);
    }

    const nests = [...document.querySelectorAll("[data-nest]")];

    expect(nests.map((nest) => nest.innerHTML)).toEqual([emptyNest]);
    expect(document.querySelectorAll("[data-crumbs]")).toHaveLength(0);
  });

  describe("ピースを運んでいる場合", () => {
    beforeEach(() => {
      renderBoard(initial);
      fireEvent.pointerDown(getSquare(), {
        ...pointer,
        ...getPressPoint(initial),
      });
      fireEvent.pointerMove(getSquare(), { ...pointer, ...getCellPoint(1, 2) });
    });

    test("画面が隠れたら、運ぶのをやめること", () => {
      fireEvent.blur(window);

      expect(document.querySelector("[data-carried]")).toBeNull();
    });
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

    test("キーで持ち上げると、離すのをやめる操作を知らせること", () => {
      getSquare().focus();
      fireEvent.keyDown(getSquare(), { key: "Enter" });

      act(() => onHoldingChange.mock.lastCall![0]());

      expect(onHoldingChange.mock.lastCall).toEqual([null]);
      expect(document.querySelector("[data-carried]")).toBeNull();
      expect(onDropPiece).not.toHaveBeenCalled();
    });

    test("ポインターで運んで離すと、つかんだことと離したことを1回ずつ知らせること", () => {
      fireEvent.pointerDown(getSquare(), {
        ...pointer,
        ...getPressPoint(initial),
      });
      fireEvent.pointerMove(getSquare(), { ...pointer, ...getCellPoint(1, 2) });
      fireEvent.pointerMove(getSquare(), { ...pointer, ...getCellPoint(1, 3) });
      fireEvent.pointerUp(getSquare(), { ...pointer, ...getCellPoint(1, 3) });

      expect(onHoldingChange.mock.calls).toEqual([
        [expect.any(Function)],
        [null],
      ]);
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

    test("キーでも何も知らせないこと", () => {
      for (const key of ["ArrowDown", "Enter", "Backspace"]) {
        fireEvent.keyDown(document.body, { key });
      }

      expect(onTapPiece).not.toHaveBeenCalled();
      expect(onDropPiece).not.toHaveBeenCalled();
    });
  });
});
