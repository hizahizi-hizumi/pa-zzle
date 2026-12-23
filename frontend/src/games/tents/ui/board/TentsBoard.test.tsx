import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  parseTentsSolvedLayout,
  type TentsPlacement,
} from "@/games/tents/puzzle/board";
import type { TentsCycleDirection } from "@/games/tents/puzzle/transitions";
import { createTentsBoardView } from "@/games/tents/session/session";
import { TentsBoard } from "@/games/tents/ui/board/TentsBoard";

const { board: puzzleBoard, solution } = parseTentsSolvedLayout([
  "TA.",
  "...",
  "AT.",
]);
/** 0行目に2つ張って数を超え、右のテントの隣には木が無い。左下は草。 */
const placedView = createTentsBoardView(puzzleBoard, [
  null,
  "tent",
  "tent",
  null,
  null,
  null,
  "grass",
  null,
  null,
]);

afterEach(cleanup);

describe("TentsBoard", () => {
  const onCycleCell =
    vi.fn<(cellIndex: number, direction: TentsCycleDirection) => void>();
  const onPlaceCell =
    vi.fn<(cellIndex: number, placement: TentsPlacement) => void>();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function getBoard(): HTMLElement {
    return screen.getByRole("group", { name: "テントと木盤面" });
  }

  function getCell(name: RegExp): HTMLElement {
    return within(getBoard()).getByRole("button", { name });
  }

  describe("操作できる場合", () => {
    beforeEach(() => {
      render(
        <TentsBoard
          board={placedView}
          interactionDisabled={false}
          cellOverlays={new Map([[4, <span key="hint" data-overlay="" />]])}
          onCycleCell={onCycleCell}
          onPlaceCell={onPlaceCell}
        />,
      );
    });

    test("破った決まりのあるマスにだけ、違反の印を付けること", () => {
      const violated = within(getBoard())
        .getAllByRole("button")
        .flatMap((cell, cellIndex) =>
          cell.hasAttribute("data-violated") ? [cellIndex] : [],
        );

      expect(violated).toEqual([1, 2, 7]);
    });

    test("外の数字の多すぎる行・列に違反の印を、1以上のちょうどの行・列に薄くする印を付けること", () => {
      const lines = within(getBoard())
        .getAllByRole("img")
        .map((line) => [
          line.getAttribute("aria-label"),
          line.hasAttribute("data-violated"),
          line.hasAttribute("data-exact"),
        ]);

      expect(lines).toEqual([
        ["1列目 テント1 足りない", false, false],
        ["2列目 テント1 ちょうど", false, true],
        ["3列目 テント0 多すぎる", true, false],
        ["1行目 テント1 多すぎる", true, false],
        ["2行目 テント0 ちょうど", false, false],
        ["3行目 テント1 足りない", false, false],
      ]);
    });

    test("空き地のタップで順方向の巡回を通知すること", () => {
      fireEvent.click(getCell(/^2行1列/));

      expect(onCycleCell).toHaveBeenCalledWith(3, "forward");
    });

    test("木のタップと右クリックを通知しないこと", () => {
      const tree = getCell(/^1行1列/);

      fireEvent.click(tree);
      fireEvent.contextMenu(tree);

      expect(onCycleCell).not.toHaveBeenCalled();
    });

    test("右クリックで逆方向の巡回を通知すること", () => {
      fireEvent.contextMenu(getCell(/^2行1列/));

      expect(onCycleCell).toHaveBeenCalledWith(3, "backward");
    });

    test("矢印キーで動かしたマスを Delete で空き地にすること", () => {
      const first = getCell(/^1行1列/);

      fireEvent.keyDown(first, { key: "ArrowRight" });
      fireEvent.keyDown(first, { key: "Delete" });

      expect(onPlaceCell).toHaveBeenCalledWith(1, null);
    });

    test("渡したマスにだけ、重ねる物を置くこと", () => {
      const overlaid = within(getBoard())
        .getAllByRole("button")
        .flatMap((cell, cellIndex) =>
          cell.querySelector("[data-overlay]") ? [cellIndex] : [],
        );

      expect(overlaid).toEqual([4]);
    });

    test("木とテントの組の線を見せないこと", () => {
      const pairs = getBoard().querySelectorAll('[data-clear-part="pair"]');

      expect(pairs).toHaveLength(0);
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      render(
        <TentsBoard
          board={placedView}
          interactionDisabled
          onCycleCell={onCycleCell}
          onPlaceCell={onPlaceCell}
        />,
      );
    });

    test("タップも右クリックも通知しないこと", () => {
      const cell = getCell(/^2行1列/);

      fireEvent.click(cell);
      fireEvent.contextMenu(cell);

      expect(onCycleCell).not.toHaveBeenCalled();
    });
  });

  describe("完成した盤面の場合", () => {
    beforeEach(() => {
      render(
        <TentsBoard
          board={createTentsBoardView(puzzleBoard, solution)}
          completed
          interactionDisabled
          onCycleCell={onCycleCell}
          onPlaceCell={onPlaceCell}
        />,
      );
    });

    test("外の数字を、0 も含めて全部薄くする印を付けること", () => {
      const exact = within(getBoard())
        .getAllByRole("img")
        .map((line) => line.hasAttribute("data-exact"));

      expect(exact).toEqual(Array(6).fill(true));
    });

    test("木とテントの組ごとに1本の線を見せること", () => {
      const pairs = getBoard().querySelectorAll('[data-clear-part="pair"]');

      expect(pairs).toHaveLength(2);
    });
  });
});
