import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { UNMEASURED_BOARD_AREA } from "@/components/play-board-area";
import type { TangramOperation } from "@/games/tangram/play/operation";
import {
  createInitialTangramState,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import {
  type BoardPoint,
  createBoardLayout,
  getPieceCenter,
  toBoardPoint,
} from "@/games/tangram/ui/board/board-geometry";
import { TangramBoard } from "@/games/tangram/ui/board/TangramBoard";

const { board, solution } = solvedBoards.square;
const initial = createInitialTangramState(board);
const mediumIndex = 2;
const layout = createBoardLayout(board.outline, UNMEASURED_BOARD_AREA);
const placed = initial.with(mediumIndex, solution[mediumIndex]!);
const placedCenter = getPieceCenter(layout, placed, mediumIndex)!;

const callbacks = {
  onTapPiece: vi.fn(),
  onFlipPiece: vi.fn(),
  onDropPiece: vi.fn(),
};

const pointer = {
  pointerId: 1,
  isPrimary: true,
  pointerType: "mouse",
  button: 0,
};

function renderRejectableBoard(
  puzzleState: TangramState,
  operation: TangramOperation | null,
) {
  return (
    <TangramBoard
      board={board}
      puzzleState={puzzleState}
      operation={operation}
      interactionDisabled={false}
      {...callbacks}
    />
  );
}

function renderBoard(
  puzzleState: TangramState,
  interactionDisabled = false,
): void {
  render(
    <TangramBoard
      board={board}
      puzzleState={puzzleState}
      interactionDisabled={interactionDisabled}
      {...callbacks}
    />,
  );
}

function renderSolvedBoard(handHidden: boolean) {
  return (
    <TangramBoard
      board={board}
      puzzleState={solution}
      interactionDisabled
      handHidden={handHidden}
      {...callbacks}
    />
  );
}

function readSilhouettePath(): string | null | undefined {
  return getBoard().querySelector("clipPath path")?.getAttribute("d");
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "タングラム盤面" });
}

function getMedium(): HTMLElement {
  return within(getBoard()).getByRole("button", { name: /^中くらいの三角形 / });
}

function at({ x, y }: BoardPoint) {
  return { ...pointer, clientX: x, clientY: y };
}

function drag(from: BoardPoint, to: BoardPoint): void {
  fireEvent.pointerDown(getBoard(), at(from));
  fireEvent.pointerMove(getBoard(), at(to));
  fireEvent.pointerUp(getBoard(), at(to));
}

function findLandingPreview(): Element | null {
  return getBoard().querySelector("[data-landing-preview]");
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(cleanup);

describe("TangramBoard", () => {
  describe("手元にピースがある場合", () => {
    const start = getPieceCenter(layout, initial, mediumIndex)!;

    beforeEach(() => {
      renderBoard(initial);
    });

    test("ピースを押すと、押したピースを知らせること", () => {
      fireEvent.pointerDown(getBoard(), at(start));
      fireEvent.pointerUp(getBoard(), at(start));

      expect(callbacks.onTapPiece).toHaveBeenCalledExactlyOnceWith(mediumIndex);
      expect(callbacks.onDropPiece).not.toHaveBeenCalled();
    });

    test("ポインターを使わずにピースを選ぶと、選んだピースを知らせること", () => {
      fireEvent.click(getMedium());

      expect(callbacks.onTapPiece).toHaveBeenCalledExactlyOnceWith(mediumIndex);
    });

    test("ポインターで押した後に続く click では、もう一度知らせないこと", () => {
      fireEvent.click(getMedium(), { detail: 1 });

      expect(callbacks.onTapPiece).not.toHaveBeenCalled();
    });

    test("運んで離すと、離した所の影の座標を知らせること", () => {
      drag(start, toBoardPoint(layout, { x: 1, y: 2 }));
      const [[pieceIndex, center]] = callbacks.onDropPiece.mock
        .calls as unknown as [[number, { x: number; y: number }]];

      expect(pieceIndex).toBe(mediumIndex);
      expect(center.x).toBeCloseTo(1, 6);
      expect(center.y).toBeCloseTo(2, 6);
      expect(callbacks.onTapPiece).not.toHaveBeenCalled();
    });

    test("影の角の近くまで運ぶと、落ち着く所の形を見せること", () => {
      fireEvent.pointerDown(getBoard(), at(start));
      fireEvent.pointerMove(
        getBoard(),
        at(toBoardPoint(layout, { x: 1, y: 1 })),
      );

      const preview = findLandingPreview();

      expect(preview).not.toBeNull();
    });

    test("運んでいる途中で指の知らせが途切れると、置かずに手元へ戻すこと", () => {
      fireEvent.pointerDown(getBoard(), at(start));
      fireEvent.pointerMove(
        getBoard(),
        at(toBoardPoint(layout, { x: 1, y: 1 })),
      );

      fireEvent.pointerCancel(getBoard(), pointer);

      expect(findLandingPreview()).toBeNull();
      expect(callbacks.onDropPiece).not.toHaveBeenCalled();
    });

    test("裏返すボタンを押すと、平行四辺形を知らせること", () => {
      fireEvent.click(
        screen.getByRole("button", { name: "平行四辺形を裏返す" }),
      );

      expect(callbacks.onFlipPiece).toHaveBeenCalledExactlyOnceWith(3);
    });

    test("2本目の指では、ピースを動かさないこと", () => {
      fireEvent.pointerDown(getBoard(), { ...at(start), isPrimary: false });
      fireEvent.pointerUp(getBoard(), { ...at(start), isPrimary: false });

      expect(callbacks.onTapPiece).not.toHaveBeenCalled();
    });
  });

  describe("影の上にピースがある場合", () => {
    beforeEach(() => {
      renderBoard(placed);
    });

    const slipCases = [
      ["押すつもりで滑った距離では、動かさない", 20, 0],
      ["それより遠くへ運ぶと、離した所を知らせる", 30, 1],
    ] as const;

    test.each(slipCases)("%sこと", (_, distance, dropCount) => {
      drag(placedCenter, { x: placedCenter.x - distance, y: placedCenter.y });

      expect(callbacks.onDropPiece).toHaveBeenCalledTimes(dropCount);
      expect(callbacks.onTapPiece).not.toHaveBeenCalled();
    });
  });

  describe("平行四辺形が影の上にある場合", () => {
    beforeEach(() => {
      renderBoard(initial.with(3, solution[3]!));
    });

    test("裏返すボタンを押せないこと", () => {
      const flip = screen.getByRole("button", { name: "平行四辺形を裏返す" });

      expect(flip).toHaveProperty("disabled", true);
    });

    test("F を押しても、裏返したことを知らせないこと", () => {
      fireEvent.keyDown(document.body, { key: "f" });

      expect(callbacks.onFlipPiece).not.toHaveBeenCalled();
    });
  });

  describe("手元の跡", () => {
    function countTraces(puzzleState: TangramState): number {
      renderBoard(puzzleState);
      return getBoard().querySelectorAll("[data-trace]").length;
    }

    const cases = [
      ["1枚を影に置いた盤面では1つ", placed, 1],
      ["どのピースも手元にある盤面では0", initial, 0],
    ] as const;

    test.each(cases)("%s見せること", (_, puzzleState, expected) => {
      const count = countTraces(puzzleState);

      expect(count).toBe(expected);
    });
  });

  describe("置けない所でピースを離した場合", () => {
    const large = solution[0]!;
    const cases = [
      ["影からはみ出したときは、影の縁", initial, 4, 1],
      ["重なったときは、相手のピースの輪郭", initial.with(0, large), 2, 3],
    ] as const;

    test.each(cases)("%sを示すこと", (_, puzzleState, x, lineCount) => {
      const { rerender } = render(renderRejectableBoard(puzzleState, null));
      rerender(
        renderRejectableBoard(puzzleState, {
          id: 1,
          type: "rejected",
          pieceIndex: 5,
          obstacle: "piece",
          center: { x, y: 3.2 },
        }),
      );
      const path = getBoard()
        .querySelector("[data-rejection-cue] > :last-child")
        ?.getAttribute("d");

      expect(path?.match(/[LZ]/g)).toHaveLength(lineCount);
    });
  });

  describe("解き終えて手元を外した場合", () => {
    test("手元の跡と裏返すボタンを消し、影の大きさを変えないこと", () => {
      const { rerender } = render(renderSolvedBoard(false));
      const before = readSilhouettePath();

      rerender(renderSolvedBoard(true));

      expect(readSilhouettePath()).toBe(before);
      expect(getBoard().querySelectorAll("[data-trace]")).toHaveLength(0);
      expect(
        screen.queryByRole("button", { name: "平行四辺形を裏返す" }),
      ).toBeNull();
    });
  });

  describe("完成の演出", () => {
    test("境目の暗い線を残したまま、明るい線を重ねること", () => {
      render(
        <TangramBoard
          board={board}
          puzzleState={solution}
          interactionDisabled
          solvedView="lighting"
          {...callbacks}
        />,
      );

      const layers = [".stroke-play-recess", ".tangram-seams-lighting"].map(
        (selector) => getBoard().querySelectorAll(`${selector} path`).length,
      );

      expect(layers[0]).toBeGreaterThan(0);
      expect(layers[1]).toBe(layers[0]);
    });
  });

  describe("キーボードで操作する場合", () => {
    beforeEach(() => {
      renderBoard(initial);
      getMedium().focus();
    });

    function press(key: string): void {
      fireEvent.keyDown(document.activeElement!, { key });
    }

    test("矢印で、その向きの隣のピースを選ぶこと", () => {
      press("ArrowLeft");

      const name = document.activeElement?.getAttribute("aria-label");

      expect(name).toBe("大きい三角形2 手元");
    });

    test("Enter で影の真ん中へ持ち上げ、矢印で動かし、もう一度の Enter で置くこと", () => {
      for (const key of ["Enter", "ArrowRight", "Enter"]) {
        press(key);
      }
      const [[pieceIndex, center]] = callbacks.onDropPiece.mock
        .calls as unknown as [[number, { x: number; y: number }]];

      expect(pieceIndex).toBe(mediumIndex);
      expect(center.x).toBeCloseTo(2 + Math.SQRT1_2, 6);
      expect(center.y).toBeCloseTo(2, 6);
    });

    test("Esc で、持ち上げたピースを置かずに放すこと", () => {
      for (const key of ["Enter", "ArrowUp", "ArrowUp", "Escape"]) {
        press(key);
      }

      expect(getMedium().hasAttribute("data-carried")).toBe(false);
      expect(callbacks.onDropPiece).not.toHaveBeenCalled();
    });

    test("R で回し、F で平行四辺形を裏返すこと", () => {
      press("r");
      press("f");

      expect(callbacks.onTapPiece).toHaveBeenCalledExactlyOnceWith(mediumIndex);
      expect(callbacks.onFlipPiece).toHaveBeenCalledExactlyOnceWith(3);
    });
  });

  describe("影の上のピースをキーボードで選んでいる場合", () => {
    beforeEach(() => {
      renderBoard(placed);
      getMedium().focus();
    });

    test("Backspace で手元へ戻すこと", () => {
      fireEvent.keyDown(getMedium(), { key: "Backspace" });

      expect(callbacks.onTapPiece).toHaveBeenCalledExactlyOnceWith(mediumIndex);
    });

    test("持ち上げずに R を押しても、何も知らせないこと", () => {
      fireEvent.keyDown(getMedium(), { key: "r" });

      expect(callbacks.onTapPiece).not.toHaveBeenCalled();
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      renderBoard(placed, true);
    });

    test("押しても運んでも、何も知らせないこと", () => {
      fireEvent.pointerDown(getBoard(), at(placedCenter));
      fireEvent.pointerUp(getBoard(), at(placedCenter));
      drag(placedCenter, { x: placedCenter.x - 60, y: placedCenter.y });

      expect(callbacks.onTapPiece).not.toHaveBeenCalled();
      expect(callbacks.onDropPiece).not.toHaveBeenCalled();
    });
  });
});
