import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import type { PressButton } from "@/games/press-button";

import { createTentsOperation } from "@/games/tents/play/use-tents-play";
import {
  parseTentsSolvedLayout,
  type TentsPlacement,
} from "@/games/tents/puzzle/board";
import { createTentsBoardView } from "@/games/tents/session/session";
import { getTentsBoardLayout } from "@/games/tents/ui/board/board-geometry";
import { TentsBoard } from "@/games/tents/ui/board/TentsBoard";

const { board: puzzleBoard, solution } = parseTentsSolvedLayout([
  "TA.",
  "...",
  "AT.",
]);
/** 0行目に2つ張って数を超え、右のテントの隣には木が無い。左下は張らない印。 */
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
  const onPressCell = vi.fn<(cellIndex: number, button: PressButton) => void>();
  const onPlaceCell =
    vi.fn<(cellIndex: number, placement: TentsPlacement) => void>();

  const onSweepGrass = vi.fn<(sweptCellIndices: readonly number[]) => void>();
  const onSweepEnd = vi.fn<() => void>();
  const onSweepCancel = vi.fn<() => void>();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function getBoard(): HTMLElement {
    return screen.getByRole("group", { name: "テントと木盤面" });
  }

  function getCell(name: RegExp): HTMLElement {
    return within(getBoard()).getByRole("button", { name });
  }

  function createBoardElement(
    props: Partial<ComponentProps<typeof TentsBoard>>,
  ) {
    return (
      <TentsBoard
        board={placedView}
        interactionDisabled={false}
        onPressCell={onPressCell}
        onPlaceCell={onPlaceCell}
        onSweepGrass={onSweepGrass}
        onSweepEnd={onSweepEnd}
        onSweepCancel={onSweepCancel}
        {...props}
      />
    );
  }

  function renderBoard(props: Partial<ComponentProps<typeof TentsBoard>>) {
    return render(createBoardElement(props));
  }

  describe("木を押した場合", () => {
    const animate = vi.fn();
    const onPressTree = vi.fn();

    beforeEach(() => {
      Element.prototype.animate = animate as unknown as Element["animate"];
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    const answerCases = [
      ["動きを減らさない設定では、枝を揺らす", false, "[data-tree-standing]"],
      ["動きを減らす設定では、マスの色を変える", true, "[data-press-mark]"],
    ] as const;

    test.each(answerCases)(
      "%s ことで返し、押したことを通知すること",
      (_, reduced, selector) => {
        vi.stubGlobal(
          "matchMedia",
          vi.fn(() => ({ matches: reduced })),
        );
        renderBoard({ onPressTree });

        fireEvent.click(getCell(/^1行1列/), { detail: 0 });

        const answered = animate.mock.contexts.map((element) =>
          (element as Element).matches(selector),
        );
        expect(answered).not.toEqual([]);
        expect(answered).not.toContain(false);
        expect(onPressTree).toHaveBeenCalledOnce();
      },
    );
  });

  describe("置いた物を片付けた場合", () => {
    const animate = vi.fn();

    beforeEach(() => {
      Element.prototype.animate = animate as unknown as Element["animate"];
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    /** 2行1列だけに置いた盤面。 */
    function createPlacements(placement: TentsPlacement): TentsPlacement[] {
      return solution.map((_, index) => (index === 3 ? placement : null));
    }

    const clearedCases = [
      ["テントを外したときは、たたんで見せる", "tent", null, 1],
      ["張らない印を消したときは、何もたたまない", "grass", null, 0],
    ] as const;

    test.each(clearedCases)("%s こと", (_, before, after, foldedCount) => {
      const { rerender } = renderBoard({
        board: createTentsBoardView(puzzleBoard, createPlacements(before)),
      });

      rerender(
        createBoardElement({
          board: createTentsBoardView(puzzleBoard, createPlacements(after)),
          operation: createTentsOperation(
            1,
            createPlacements(before),
            createPlacements(after),
          ),
        }),
      );

      const folded = animate.mock.contexts.filter((element) =>
        (element as Element).matches("[data-folded]"),
      );
      expect(folded).toHaveLength(foldedCount);
    });
  });

  test("外の数字を出さない盤面では、マスだけを描くこと", () => {
    renderBoard({ lineNumbers: "hidden" });

    const numbers = within(getBoard()).queryAllByRole("img");

    expect(numbers).toEqual([]);
    expect(within(getBoard()).getAllByRole("button")).toHaveLength(9);
  });

  test("なぞれる盤面だけが、触れた指で画面を送らせないこと", () => {
    const locked = [undefined, true, false].map((sweepable) => {
      renderBoard({ sweepable });
      const touchLocked = getBoard().classList.contains("touch-none");
      cleanup();
      return touchLocked;
    });

    expect(locked).toEqual([true, true, false]);
  });

  test("なぞれない盤面では、なぞっても離しても打ち切られても、張らない印も押したことも知らせないこと", () => {
    renderBoard({ sweepable: false });
    vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 375, 375),
    );
    const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };
    const start = { ...touch, clientX: 125, clientY: 225 };
    const end = { ...touch, clientX: 325, clientY: 225 };
    fireEvent.pointerDown(getBoard(), start);
    fireEvent.pointerMove(getBoard(), end);
    fireEvent.pointerUp(getBoard(), end);
    fireEvent.pointerDown(getBoard(), start);
    fireEvent.pointerMove(getBoard(), end);

    fireEvent.pointerCancel(getBoard(), touch);

    for (const callback of [
      onSweepGrass,
      onSweepEnd,
      onSweepCancel,
      onPressCell,
    ]) {
      expect(callback).not.toHaveBeenCalled();
    }
  });

  test("赤と数字の薄さを、操作の無い間は済んだ姿として、操作の後は待って出すこと", () => {
    const settled = [
      null,
      { id: 1, type: "emptied", cellIndices: [] },
    ] as const;

    const marks = settled.map((operation) => {
      renderBoard({ operation });
      const mark = getBoard().hasAttribute("data-marks-settled");
      cleanup();
      return mark;
    });

    expect(marks).toEqual([true, false]);
  });

  describe("操作できる場合", () => {
    beforeEach(() => {
      render(
        <TentsBoard
          board={placedView}
          interactionDisabled={false}
          cellOverlays={new Map([[4, <span key="hint" data-overlay="" />]])}
          onPressCell={onPressCell}
          onPlaceCell={onPlaceCell}
          onSweepGrass={onSweepGrass}
          onSweepEnd={onSweepEnd}
          onSweepCancel={onSweepCancel}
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
        ["2列目 テント1 数字どおり", false, true],
        ["3列目 テント0 数字より多い", true, false],
        ["1行目 テント1 数字より多い", true, false],
        ["2行目 テント0 数字どおり", false, false],
        ["3行目 テント1 足りない", false, false],
      ]);
    });

    test("Enter と Space の送る click を、左ボタンで押したこととして通知すること", () => {
      fireEvent.click(getCell(/^2行1列/), { detail: 0 });

      expect(onPressCell).toHaveBeenCalledWith(3, "primary");
    });

    test("木の click と右クリックを通知しないこと", () => {
      const tree = getCell(/^1行1列/);

      fireEvent.click(tree);
      fireEvent.contextMenu(tree);

      expect(onPressCell).not.toHaveBeenCalled();
    });

    test("右クリックを通知すること", () => {
      fireEvent.contextMenu(getCell(/^2行1列/));

      expect(onPressCell).toHaveBeenCalledWith(3, "secondary");
    });

    test("押したマスは、マウスが離れるまで乗せている強調を出さないこと", () => {
      const cell = getCell(/^2行1列/);

      fireEvent.contextMenu(cell);
      const pressed = cell.hasAttribute("data-just-pressed");
      fireEvent.pointerLeave(cell);
      const left = cell.hasAttribute("data-just-pressed");

      expect([pressed, left]).toEqual([true, false]);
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

    test("木とテントの組を動かす目印を付けないこと", () => {
      const pairedCells = getBoard().querySelectorAll("[data-clear-delay]");

      expect(pairedCells).toHaveLength(0);
    });
  });

  describe("盤面を指で触る場合", () => {
    /** 外の数字を含めた盤面を、マスの一辺 100px で置く。 */
    const cellSize = 100;
    const { width, height, cellsLeft, cellsTop } = getTentsBoardLayout(3);
    const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };

    function at(row: number, column: number, finger = touch) {
      return {
        ...finger,
        clientX: (column + 0.5 + cellsLeft) * cellSize,
        clientY: (row + 0.5 + cellsTop) * cellSize,
      };
    }

    const rightMargin = {
      ...at(1, 0),
      clientX: (cellsLeft + 3 + cellsLeft / 2) * cellSize,
    };

    beforeEach(() => {
      render(
        <TentsBoard
          board={placedView}
          interactionDisabled={false}
          onPressCell={onPressCell}
          onPlaceCell={onPlaceCell}
          onSweepGrass={onSweepGrass}
          onSweepEnd={onSweepEnd}
          onSweepCancel={onSweepCancel}
        />,
      );
      vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, cellSize * width, cellSize * height),
      );
    });

    test("数字の無い右の余白を押しても、何も通知しないこと", () => {
      fireEvent.pointerDown(getBoard(), rightMargin);
      fireEvent.pointerUp(getBoard(), rightMargin);

      expect(onPressCell).not.toHaveBeenCalled();
    });

    test("数字の無い右の余白からなぞり始めても、通ったマスを通知すること", () => {
      fireEvent.pointerDown(getBoard(), rightMargin);
      fireEvent.pointerMove(getBoard(), at(1, 1));

      expect(onSweepGrass.mock.calls).toEqual([[[5, 4]]]);
    });

    test("触れただけでは通知せず、離すと押したことを通知すること", () => {
      fireEvent.pointerDown(getBoard(), at(1, 0));
      const notifiedOnDown = onPressCell.mock.calls.length;
      fireEvent.pointerUp(getBoard(), at(1, 0));

      expect(notifiedOnDown).toBe(0);
      expect(onPressCell.mock.calls).toEqual([[3, "primary"]]);
    });

    test("タップに続く click を、もう1回押したことにしないこと", () => {
      fireEvent.pointerDown(getBoard(), at(1, 0));
      fireEvent.pointerUp(getBoard(), at(1, 0));
      fireEvent.click(getCell(/^2行1列/), { detail: 1 });

      expect(onPressCell).toHaveBeenCalledOnce();
    });

    test("木のタップを通知しないこと", () => {
      fireEvent.pointerDown(getBoard(), at(0, 0));
      fireEvent.pointerUp(getBoard(), at(0, 0));

      expect(onPressCell).not.toHaveBeenCalled();
    });

    test("なぞったマスを指の進むたびに通知し、離すと終わりを通知すること", () => {
      fireEvent.pointerDown(getBoard(), at(1, 0));
      fireEvent.pointerMove(getBoard(), at(1, 1));
      fireEvent.pointerUp(getBoard(), at(1, 2));

      expect(onSweepGrass.mock.calls).toEqual([[[3, 4]], [[3, 4, 5]]]);
      expect(onSweepEnd).toHaveBeenCalledOnce();
      expect(onPressCell).not.toHaveBeenCalled();
    });

    test("なぞりが OS に取り上げられたら、取り消しを通知すること", () => {
      fireEvent.pointerDown(getBoard(), at(1, 0));
      fireEvent.pointerMove(getBoard(), at(1, 1));
      fireEvent.pointerCancel(getBoard(), at(1, 1));

      expect(onSweepCancel).toHaveBeenCalledOnce();
      expect(onSweepEnd).not.toHaveBeenCalled();
    });

    test("2本目の指の動きを通知しないこと", () => {
      const secondFinger = { ...touch, pointerId: 2, isPrimary: false };

      fireEvent.pointerDown(getBoard(), at(1, 0));
      fireEvent.pointerDown(getBoard(), at(2, 0, secondFinger));
      fireEvent.pointerMove(getBoard(), at(2, 2, secondFinger));

      expect(onSweepGrass).not.toHaveBeenCalled();
    });

    test("長押しで届く contextmenu を、右クリックにしないこと", () => {
      fireEvent.pointerDown(getBoard(), at(1, 0));
      fireEvent.contextMenu(getCell(/^2行1列/));

      expect(onPressCell).not.toHaveBeenCalled();
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      render(
        <TentsBoard
          board={placedView}
          interactionDisabled
          onPressCell={onPressCell}
          onPlaceCell={onPlaceCell}
          onSweepGrass={onSweepGrass}
          onSweepEnd={onSweepEnd}
          onSweepCancel={onSweepCancel}
        />,
      );
    });

    test("タップも右クリックも通知しないこと", () => {
      const cell = getCell(/^2行1列/);

      fireEvent.click(cell);
      fireEvent.contextMenu(cell);

      expect(onPressCell).not.toHaveBeenCalled();
    });
  });

  describe("完成した盤面の場合", () => {
    beforeEach(() => {
      render(
        <TentsBoard
          board={createTentsBoardView(puzzleBoard, solution)}
          completed
          interactionDisabled
          onPressCell={onPressCell}
          onPlaceCell={onPlaceCell}
          onSweepGrass={onSweepGrass}
          onSweepEnd={onSweepEnd}
          onSweepCancel={onSweepCancel}
        />,
      );
    });

    test("外の数字を、0 も含めて全部薄くする印を付けること", () => {
      const exact = within(getBoard())
        .getAllByRole("img")
        .map((line) => line.hasAttribute("data-exact"));

      expect(exact).toEqual(Array(6).fill(true));
    });

    test("木とテントの組ごとに、一緒に動かす目印を付けること", () => {
      const delays = within(getBoard())
        .getAllByRole("button")
        .map((cell) =>
          cell
            .querySelector("[data-clear-delay]")
            ?.getAttribute("data-clear-delay"),
        );

      const [firstTree, firstTent] = delays;
      const [secondTent, secondTree] = delays.slice(6);
      expect(firstTree).toBe(firstTent);
      expect(secondTent).toBe(secondTree);
      expect(firstTent).not.toBe(secondTent);
      expect(delays.filter((delay) => delay !== undefined)).toHaveLength(4);
    });
  });
});
