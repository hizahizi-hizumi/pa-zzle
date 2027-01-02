import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import { PipePuzzleBoard } from "@/games/pipe-puzzle/ui/board/PipePuzzleBoard";

const { board, turns } = parsePipePuzzleGrid(["┌┬╷", "╴└╴"]);
const boardState = { turns, locks: turns.map((_, index) => index === 2) };

afterEach(cleanup);

describe("PipePuzzleBoard", () => {
  const onPressCell = vi.fn<(cellIndex: number) => void>();

  function getCell(position: string): HTMLElement {
    return within(
      screen.getByRole("group", { name: "パイプパズル盤面" }),
    ).getByRole("button", { name: new RegExp(`^${position} `) });
  }

  function renderBoard(interactionDisabled: boolean) {
    render(
      <PipePuzzleBoard
        board={board}
        boardState={boardState}
        interactionDisabled={interactionDisabled}
        onPressCell={onPressCell}
      />,
    );
  }

  beforeEach(() => {
    onPressCell.mockClear();
  });

  describe("操作できる場合", () => {
    beforeEach(() => {
      renderBoard(false);
    });

    test("全部のマスをボタンにし、位置・口の向き・水・固定を名前で伝えること", () => {
      const names = within(screen.getByRole("group"))
        .getAllByRole("button")
        .map((cell) => cell.getAttribute("aria-label"));

      expect(names).toEqual([
        "1行1列 口右下 水あり",
        "1行2列 口右下左 水あり",
        "1行3列 口下 水なし 固定",
        "2行1列 口左 水なし",
        "2行2列 口上右 水の出る所",
        "2行3列 口左 水あり",
      ]);
    });

    test("マスのクリックで、そのマスを知らせること", () => {
      fireEvent.click(getCell("2行1列"));

      expect(onPressCell).toHaveBeenCalledExactlyOnceWith(3);
    });

    test("前の指を離す前に次のマスへ触れても、2つとも押した順に知らせること", () => {
      const touch = { pointerType: "touch", clientX: 0, clientY: 0 };
      const first = getCell("1行1列");
      const second = getCell("2行1列");

      fireEvent.pointerDown(first, { ...touch, pointerId: 1 });
      fireEvent.pointerDown(second, { ...touch, pointerId: 2 });
      fireEvent.pointerUp(first, { ...touch, pointerId: 1 });
      fireEvent.pointerUp(second, { ...touch, pointerId: 2 });

      expect(onPressCell.mock.calls).toEqual([[0], [3]]);
    });

    test("矢印キーで、隣のマスへフォーカスを移すこと", () => {
      fireEvent.keyDown(getCell("1行1列"), { key: "ArrowRight" });
      fireEvent.keyDown(getCell("1行2列"), { key: "ArrowDown" });

      const focusedName = document.activeElement?.getAttribute("aria-label");

      expect(focusedName).toMatch(/^2行2列 /);
    });

    const enterCases = [
      ["押し始めの Enter は、ブラウザの click に任せる", false, true],
      ["押し続けた Enter の繰り返しは、click にさせない", true, false],
    ] as const;

    test.each(enterCases)("%sこと", (_, repeat, expected) => {
      const clickAllowed = fireEvent.keyDown(getCell("1行1列"), {
        key: "Enter",
        repeat,
      });

      expect(clickAllowed).toBe(expected);
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      renderBoard(true);
    });

    test("クリックを知らせないこと", () => {
      fireEvent.click(getCell("1行1列"));

      expect(onPressCell).not.toHaveBeenCalled();
    });
  });
});
