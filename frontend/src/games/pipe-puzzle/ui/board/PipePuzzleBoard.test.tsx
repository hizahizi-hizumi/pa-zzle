import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import { PipePuzzleBoard } from "@/games/pipe-puzzle/ui/board/PipePuzzleBoard";
import { WATER_SETTLE_MS } from "@/games/pipe-puzzle/ui/board/pipe-timing";

const { board, turns } = parsePipePuzzleGrid(["┌┬╷", "╴└╴"]);
const boardState = { turns, locks: turns.map((_, index) => index === 2) };

afterEach(cleanup);

describe("PipePuzzleBoard", () => {
  const onPressCell = vi.fn<(cellIndex: number) => void>();
  const onToggleLock = vi.fn<(cellIndex: number) => void>();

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
        onToggleLock={onToggleLock}
      />,
    );
  }

  beforeEach(() => {
    onPressCell.mockClear();
    onToggleLock.mockClear();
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
        "2行2列 口上右 しずくのマス",
        "2行3列 口左 水あり",
      ]);
    });

    test("マスのクリックで、そのマスを知らせること", () => {
      fireEvent.click(getCell("2行1列"));

      expect(onPressCell).toHaveBeenCalledExactlyOnceWith(3);
    });

    test("矢印キーで、隣のマスへフォーカスを移すこと", () => {
      fireEvent.keyDown(getCell("1行1列"), { key: "ArrowRight" });
      fireEvent.keyDown(getCell("1行2列"), { key: "ArrowDown" });

      const focusedName = document.activeElement?.getAttribute("aria-label");

      expect(focusedName).toMatch(/^2行2列 /);
    });

    test("L キーで、フォーカスのあるマスの固定を知らせること", () => {
      fireEvent.keyDown(getCell("1行1列"), { key: "ArrowDown" });
      fireEvent.keyDown(getCell("2行1列"), { key: "l" });

      expect(onToggleLock).toHaveBeenCalledExactlyOnceWith(3);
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

  describe("続けて回す間の水", () => {
    /** 左下を回すと、もう1つ水が届く。 */
    const turnedState = {
      ...boardState,
      turns: parsePipePuzzleGrid(["┌┬╷", "╵└╴"]).turns,
    };

    function countWetPipes(): number {
      return document.querySelectorAll("[data-pipe] .text-play-own").length;
    }

    function renderTurned(solved: boolean) {
      return (
        <PipePuzzleBoard
          board={board}
          boardState={turnedState}
          interactionDisabled={solved}
          solved={solved}
          onPressCell={onPressCell}
        />
      );
    }

    let rerender: ReturnType<typeof render>["rerender"];

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      ({ rerender } = render(
        <PipePuzzleBoard
          board={board}
          boardState={boardState}
          interactionDisabled={false}
          onPressCell={onPressCell}
        />,
      ));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("回した直後は色を変えず、手が止まってから変えること", () => {
      rerender(renderTurned(false));
      const wetWhileTurning = countWetPipes();
      act(() => {
        vi.advanceTimersByTime(WATER_SETTLE_MS);
      });

      const wetAfterSettled = countWetPipes();

      expect(wetWhileTurning).toBe(4);
      expect(wetAfterSettled).toBe(5);
    });

    test("解けた盤では、手が止まるのを待たずに変えること", () => {
      rerender(renderTurned(true));

      const wetPipes = countWetPipes();

      expect(wetPipes).toBe(5);
    });
  });
});
