import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import {
  fillNumberPyramidSums,
  findNumberPyramidViolations,
} from "@/games/number-pyramid/puzzle/rules";
import { NumberPyramidBoard } from "@/games/number-pyramid/ui/board/NumberPyramidBoard";

const clues = parseNumberPyramidBoard([".", "9 .", "5 . ."]);
const board = parseNumberPyramidBoard([".", "9 .", "5 3 ."]);
const noMemo = { numbers: [], draft: null };

afterEach(cleanup);

describe("NumberPyramidBoard", () => {
  const onSelectCell = vi.fn();

  function renderBoard(interactionDisabled: boolean) {
    render(
      <NumberPyramidBoard
        clues={clues}
        board={board}
        memos={[
          noMemo,
          noMemo,
          { numbers: [2, 7], draft: null },
          noMemo,
          { numbers: [10, 12], draft: 1 },
          noMemo,
        ]}
        sumCellIndices={[]}
        selectedCellIndex={1}
        violations={findNumberPyramidViolations(board, null)}
        interactionDisabled={interactionDisabled}
        onSelectCell={onSelectCell}
      />,
    );
  }

  beforeEach(() => {
    onSelectCell.mockClear();
  });

  describe("操作できる場合", () => {
    beforeEach(() => {
      renderBoard(false);
    });

    test("上の段から順に、全部のマスを並べること", () => {
      const names = within(
        screen.getByRole("group", { name: "数字ピラミッド盤面" }),
      )
        .getAllByRole("button")
        .map((cell) => cell.getAttribute("aria-label"));

      expect(names).toEqual([
        "下から3段目の左から1番目、空き",
        "下から2段目の左から1番目、9、最初からある数、合っていない",
        "下から2段目の左から2番目、空き、メモ 10・12・書きかけの1",
        "下から1段目の左から1番目、5、最初からある数、合っていない",
        "下から1段目の左から2番目、3、合っていない",
        "下から1段目の左から3番目、空き、メモ 2・7",
      ]);
    });

    test("選んだマスだけを、選んだ状態にすること", () => {
      const pressed = screen.getAllByRole("button", { pressed: true });

      expect(pressed.map(({ textContent }) => textContent)).toEqual(["3"]);
    });

    test("Tab で止まるのは、選んだマスだけにすること", () => {
      const tabStops = screen
        .getAllByRole("button")
        .filter(({ tabIndex }) => tabIndex === 0);

      expect(tabStops.map(({ textContent }) => textContent)).toEqual(["3"]);
    });

    test("押したマスの番号を知らせること", () => {
      fireEvent.click(
        screen.getByRole("button", { name: /^下から2段目の左から2番目/ }),
      );

      expect(onSelectCell).toHaveBeenCalledExactlyOnceWith(4);
    });
  });

  describe("いちばん下の段がそろって、残りが足し算で埋まった場合", () => {
    const entered = parseNumberPyramidBoard([".", "9 .", "5 3 4"]);
    const filled = fillNumberPyramidSums(entered);
    let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

    function renderFilling(reduced: boolean) {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: reduced }) as MediaQueryList),
      );
      const shared = {
        clues,
        memos: entered.cells.map(() => noMemo),
        selectedCellIndex: 2,
        violations: { mismatchedSums: [], repeatedBaseCellIndices: [] },
        interactionDisabled: false,
        onSelectCell,
      };
      const { rerender } = render(
        <NumberPyramidBoard {...shared} board={board} sumCellIndices={[]} />,
      );
      rerender(
        <NumberPyramidBoard
          {...shared}
          board={filled}
          sumCellIndices={[4, 5]}
        />,
      );
    }

    beforeEach(() => {
      animate = vi.fn<Element["animate"]>();
      Element.prototype.animate = animate;
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
      vi.unstubAllGlobals();
    });

    test("埋まった数だけを、下に近い段から順に現すこと", () => {
      renderFilling(false);

      const shownInOrder = animate.mock.contexts
        .map((number, call) => ({
          value: (number as Element).textContent,
          delay: Number(
            (
              animate.mock.calls[call]?.[1] as
                | KeyframeAnimationOptions
                | undefined
            )?.delay,
          ),
        }))
        .toSorted((left, right) => left.delay - right.delay)
        .map(({ value }) => value);

      expect(shownInOrder).toEqual(["7", "16"]);
    });

    test("動きを減らす設定では、一度に出すこと", () => {
      renderFilling(true);

      const number = screen.getByText("16");

      expect(number).toBeTruthy();
      expect(animate).not.toHaveBeenCalled();
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      renderBoard(true);
    });

    test("どのマスも押せなくすること", () => {
      const cells = screen.getAllByRole<HTMLButtonElement>("button");

      expect(cells.every(({ disabled }) => disabled)).toBe(true);
    });
  });
});
