import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  parseNumberSnakeBoard,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import { NumberSnakeBoard } from "@/games/number-snake/ui/board/NumberSnakeBoard";

const board = parseNumberSnakeBoard(["1 . 4", ". . .", "9 . ."]);

afterEach(cleanup);

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "ナンバースネーク盤面" });
}

function getCell(row: number, column: number): HTMLElement {
  return within(getBoard()).getByRole("button", {
    name: new RegExp(`^${row}行${column}列 `),
  });
}

describe("NumberSnakeBoard", () => {
  const onPressCell = vi.fn();

  function renderBoard({
    rows = ["1 . 4", ". 2 .", "9 . ."],
    interactionDisabled = false,
  }: {
    rows?: readonly string[];
    interactionDisabled?: boolean;
  } = {}) {
    render(
      <NumberSnakeBoard
        board={board}
        numbers={parseNumberSnakeNumbers(rows)}
        interactionDisabled={interactionDisabled}
        onPressCell={onPressCell}
      />,
    );
  }

  beforeEach(() => {
    onPressCell.mockClear();
  });

  describe("続く数字が隣り合う組と離れた組のある盤面の場合", () => {
    beforeEach(() => {
      renderBoard({ rows: ["1 . 4", ". 2 .", "9 . 3"] });
    });

    test("隣り合う組だけを線でつなぐこと", () => {
      const links = Array.from(
        getBoard().querySelectorAll("[data-link]"),
        (link) => link.getAttribute("data-link"),
      );

      expect(links).toEqual(["1", "2"]);
    });

    test("離れた組の両方の数字だけを赤い知らせにすること", () => {
      const separated = within(getBoard())
        .getAllByRole("button", { name: /離れている$/ })
        .map((cell) => cell.textContent);

      expect(separated).toEqual(["4", "3"]);
    });
  });

  describe("遊べる盤面の場合", () => {
    beforeEach(() => {
      renderBoard();
    });

    test("マスを押すと、そのマスを知らせること", () => {
      fireEvent.click(getCell(2, 3));

      expect(onPressCell).toHaveBeenCalledExactlyOnceWith(5);
    });

    test("矢印キーで隣のマスへフォーカスを移し、マスは押さないこと", () => {
      getCell(1, 1).focus();

      fireEvent.keyDown(getCell(1, 1), { key: "ArrowDown" });

      expect(document.activeElement).toBe(getCell(2, 1));
      expect(onPressCell).not.toHaveBeenCalled();
    });
  });

  describe("操作を受け付けない盤面の場合", () => {
    beforeEach(() => {
      renderBoard({ interactionDisabled: true });
    });

    test("マスを押しても知らせないこと", () => {
      fireEvent.click(getCell(2, 3));

      expect(onPressCell).not.toHaveBeenCalled();
    });
  });
});
