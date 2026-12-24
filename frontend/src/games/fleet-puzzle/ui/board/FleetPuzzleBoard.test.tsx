import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleShipDecision } from "@/games/fleet-puzzle/play/ship-decision";
import {
  createInitialFleetPuzzleMarks,
  type FleetPuzzleMarks,
  type FleetPuzzlePlacedMark,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { createFleetPuzzlePress } from "@/games/fleet-puzzle/puzzle/transitions";
import { FleetPuzzleBoard } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard";

const board = parseFleetPuzzleBoard("3x3|21|201|210|L........");
const initialMarks = createInitialFleetPuzzleMarks(board);

/** 数字の帯 0.8 マスを含めて、1マスを 100px にする。 */
const boardWidth = 380;
const clueBandWidth = 80;

function pointAt(row: number, column: number) {
  return {
    clientX: clueBandWidth + (column + 0.5) * 100,
    clientY: clueBandWidth + (row + 0.5) * 100,
    isPrimary: true,
    pointerId: 1,
    pointerType: "touch",
  };
}

const rowCluePoint = { ...pointAt(1, 0), clientX: 40 };

describe("FleetPuzzleBoard", () => {
  const callbacks = {
    onTraceStroke: vi.fn(),
    onEndStroke: vi.fn(),
    onCancelStroke: vi.fn(),
    onPressClue: vi.fn(),
  };

  function createBoardElement(
    marks: FleetPuzzleMarks,
    {
      interactionDisabled = false,
      operation = null,
      shipDecision = null,
      selectedMark = "ship",
      boardRevision,
    }: {
      interactionDisabled?: boolean;
      operation?: FleetPuzzleOperation | null;
      shipDecision?: FleetPuzzleShipDecision | null;
      selectedMark?: FleetPuzzlePlacedMark;
      boardRevision?: string;
    } = {},
  ) {
    return (
      <FleetPuzzleBoard
        view={createFleetPuzzleBoardView(board, marks)}
        operation={operation}
        shipDecision={shipDecision}
        selectedMark={selectedMark}
        boardRevision={boardRevision}
        interactionDisabled={interactionDisabled}
        {...callbacks}
      />
    );
  }

  function renderBoard(
    marks: FleetPuzzleMarks,
    options?: Parameters<typeof createBoardElement>[1],
  ) {
    return render(createBoardElement(marks, options));
  }

  function getBoard(): HTMLElement {
    return screen.getByRole("group", { name: "戦艦パズル盤面" });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, boardWidth, boardWidth),
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(Element.prototype, "animate");
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderBoard(initialMarks);
    });

    test("マスを押すと、そのマスだけのなぞりを始めること", () => {
      fireEvent.pointerDown(getBoard(), pointAt(1, 1));

      expect(callbacks.onTraceStroke).toHaveBeenCalledExactlyOnceWith(
        createFleetPuzzlePress(4, "ship"),
      );
    });

    test("数字を押して離すと、その行を知らせること", () => {
      fireEvent.pointerDown(getBoard(), rowCluePoint);
      fireEvent.pointerUp(getBoard(), rowCluePoint);

      expect(callbacks.onPressClue).toHaveBeenCalledExactlyOnceWith({
        axis: "row",
        index: 1,
      });
      expect(callbacks.onTraceStroke).not.toHaveBeenCalled();
    });

    test("数字から指をずらして離すと、何も知らせないこと", () => {
      fireEvent.pointerDown(getBoard(), rowCluePoint);
      fireEvent.pointerUp(getBoard(), pointAt(1, 1));

      expect(callbacks.onPressClue).not.toHaveBeenCalled();
    });

    test("キーボードでマスを押すと、1マスのなぞりとして終えること", () => {
      fireEvent.click(screen.getByRole("button", { name: /^2行2列/ }));

      expect(callbacks.onTraceStroke).toHaveBeenCalledExactlyOnceWith(
        createFleetPuzzlePress(4, "ship"),
      );
      expect(callbacks.onEndStroke).toHaveBeenCalledExactlyOnceWith(
        createFleetPuzzlePress(4, "ship"),
      );
    });

    test("キーボードで数字を押せること", () => {
      fireEvent.click(screen.getByRole("button", { name: "2列目の数字 1" }));

      expect(callbacks.onPressClue).toHaveBeenCalledExactlyOnceWith({
        axis: "column",
        index: 1,
      });
    });

    test.each([
      ["マス", pointAt(2, 1), /^3行2列 /, "3行3列 空白"],
      ["数字", rowCluePoint, /^2行目の数字/, "2行1列 空白"],
    ] as const)(
      "マウスで%s を押すと、そこから矢印で続けられること",
      (_, point, pressedName, nextName) => {
        fireEvent.pointerDown(getBoard(), { ...point, pointerType: "mouse" });
        const focusedName = document.activeElement?.getAttribute("aria-label");
        fireEvent.keyDown(document.activeElement ?? getBoard(), {
          key: "ArrowRight",
        });

        expect(focusedName).toMatch(pressedName);
        expect(document.activeElement?.getAttribute("aria-label")).toBe(
          nextName,
        );
      },
    );

    test("左上のマスから左の矢印で、行の数字へ移ること", () => {
      const cell = screen.getByRole("button", { name: /^1行1列/ });
      fireEvent.focus(cell);
      fireEvent.keyDown(cell, { key: "ArrowLeft" });

      expect(document.activeElement?.getAttribute("aria-label")).toBe(
        "1行目の数字 2",
      );
    });
  });

  describe("海を選んでいる場合", () => {
    beforeEach(() => {
      renderBoard(initialMarks, { selectedMark: "water" });
    });

    test("指でマスを押すと、海を置くなぞりを始めること", () => {
      fireEvent.pointerDown(getBoard(), pointAt(1, 1));

      expect(callbacks.onTraceStroke).toHaveBeenCalledExactlyOnceWith(
        createFleetPuzzlePress(4, "water"),
      );
    });

    test("キーボードでマスを押すと、海を置くこと", () => {
      fireEvent.click(screen.getByRole("button", { name: /^2行2列/ }));

      expect(callbacks.onEndStroke).toHaveBeenCalledExactlyOnceWith(
        createFleetPuzzlePress(4, "water"),
      );
    });
  });

  describe("マウスの右のボタンで押す場合", () => {
    const rightButton = { pointerType: "mouse", button: 2 };

    test.each([
      ["船", "ship"],
      ["海", "water"],
    ] as const)("%sを選んでいても、マスに海を置くこと", (_, selectedMark) => {
      renderBoard(initialMarks, { selectedMark });

      fireEvent.pointerDown(getBoard(), { ...pointAt(1, 1), ...rightButton });

      expect(callbacks.onTraceStroke).toHaveBeenCalledExactlyOnceWith(
        createFleetPuzzlePress(4, "water"),
      );
    });

    test("数字は受け付けないこと", () => {
      renderBoard(initialMarks);

      fireEvent.pointerDown(getBoard(), { ...rowCluePoint, ...rightButton });
      fireEvent.pointerUp(getBoard(), { ...rowCluePoint, ...rightButton });

      expect(callbacks.onPressClue).not.toHaveBeenCalled();
    });
  });

  describe("マスに指を置いている場合", () => {
    beforeEach(() => {
      renderBoard(initialMarks);
      fireEvent.pointerDown(getBoard(), pointAt(1, 0));
      callbacks.onTraceStroke.mockClear();
    });

    test("横へ動かすと、通ったマスまでのなぞりを知らせること", () => {
      fireEvent.pointerMove(getBoard(), pointAt(1, 2));

      expect(callbacks.onTraceStroke).toHaveBeenCalledExactlyOnceWith({
        cellIndices: [3, 4, 5],
        mark: "ship",
        firstNeighborIndex: 4,
      });
    });

    test("離すと、なぞりの終わりを知らせること", () => {
      fireEvent.pointerUp(getBoard(), pointAt(1, 0));

      expect(callbacks.onEndStroke).toHaveBeenCalledExactlyOnceWith(
        createFleetPuzzlePress(3, "ship"),
      );
      expect(callbacks.onCancelStroke).not.toHaveBeenCalled();
    });

    test("ブラウザに指を取られると、なぞりをやめたことを知らせること", () => {
      fireEvent.pointerCancel(getBoard(), pointAt(1, 0));

      expect(callbacks.onCancelStroke).toHaveBeenCalledOnce();
      expect(callbacks.onEndStroke).not.toHaveBeenCalled();
    });
  });

  describe("なぞっている途中で、待ったなどで盤面が替わった場合", () => {
    beforeEach(() => {
      const { rerender } = renderBoard(initialMarks, { boardRevision: "0" });
      fireEvent.pointerDown(getBoard(), pointAt(1, 0));
      fireEvent.pointerMove(getBoard(), pointAt(1, 1));
      rerender(createBoardElement(initialMarks, { boardRevision: "1" }));
      vi.clearAllMocks();
    });

    test("指を動かしても離しても、前のなぞりを知らせないこと", () => {
      fireEvent.pointerMove(getBoard(), pointAt(1, 2));
      fireEvent.pointerUp(getBoard(), pointAt(1, 2));

      expect(callbacks.onTraceStroke).not.toHaveBeenCalled();
      expect(callbacks.onEndStroke).not.toHaveBeenCalled();
    });
  });

  describe("前の指を離す前に、次の指が触れた場合", () => {
    const secondFinger = { ...pointAt(2, 2), pointerId: 2, isPrimary: false };

    beforeEach(() => {
      renderBoard(initialMarks);
    });

    test("前の押しをそこで決めてから、次の指の押しを受けること", () => {
      fireEvent.pointerDown(getBoard(), pointAt(1, 0));
      fireEvent.pointerDown(getBoard(), secondFinger);
      fireEvent.pointerUp(getBoard(), pointAt(1, 0));
      fireEvent.pointerUp(getBoard(), secondFinger);

      expect(callbacks.onEndStroke.mock.calls).toEqual([
        [createFleetPuzzlePress(3, "ship")],
        [createFleetPuzzlePress(8, "ship")],
      ]);
      expect(callbacks.onCancelStroke).not.toHaveBeenCalled();
    });

    test("前の指が数字を押していれば、数字を決めてから次の指を受けること", () => {
      fireEvent.pointerDown(getBoard(), rowCluePoint);
      fireEvent.pointerDown(getBoard(), secondFinger);
      fireEvent.pointerUp(getBoard(), secondFinger);

      expect(callbacks.onPressClue).toHaveBeenCalledExactlyOnceWith({
        axis: "row",
        index: 1,
      });
      expect(callbacks.onEndStroke).toHaveBeenCalledExactlyOnceWith(
        createFleetPuzzlePress(8, "ship"),
      );
    });

    test("なぞっている途中なら、次の指を受けずになぞりを続けること", () => {
      fireEvent.pointerDown(getBoard(), pointAt(1, 0));
      fireEvent.pointerMove(getBoard(), pointAt(1, 1));
      fireEvent.pointerDown(getBoard(), secondFinger);
      fireEvent.pointerUp(getBoard(), secondFinger);
      fireEvent.pointerMove(getBoard(), pointAt(1, 2));
      fireEvent.pointerUp(getBoard(), pointAt(1, 2));

      expect(callbacks.onEndStroke).toHaveBeenCalledExactlyOnceWith({
        cellIndices: [3, 4, 5],
        mark: "ship",
        firstNeighborIndex: 4,
      });
    });
  });

  describe("船が決まった場合", () => {
    // 1行目の左端は最初から見えている。2マス目に船を置いて決まった船。
    const decidedMarks = initialMarks.with(1, "ship").with(2, "water");
    const shipDecision: FleetPuzzleShipDecision = {
      id: 0,
      ships: [[0, 1]],
      operationId: null,
    };
    let animated: (string | null)[];

    function renderDecision(reduced: boolean) {
      animated = [];
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: reduced })),
      );
      Element.prototype.animate = function animate() {
        animated.push(this.getAttribute("data-motion"));
        return {} as Animation;
      };
      const { rerender } = renderBoard(decidedMarks);
      rerender(createBoardElement(decidedMarks, { shipDecision }));
      return rerender;
    }

    describe("動きを減らさない設定の場合", () => {
      let rerender: ReturnType<typeof renderDecision>;

      beforeEach(() => {
        rerender = renderDecision(false);
      });

      test("置いたマスの霧の影を消し、船のまわりに波を1回広げること", () => {
        const motions = animated.toSorted();

        expect(motions).toEqual(["ship-reveal", "ship-wave"]);
      });

      test("同じ知らせのまま描き直しても、もう一度流さないこと", () => {
        rerender(createBoardElement(decidedMarks, { shipDecision }));

        expect(animated).toHaveLength(2);
      });

      test("次の操作で崩れた船には、動きの絵を残さないこと", () => {
        rerender(createBoardElement(initialMarks, { shipDecision }));
        const remaining = getBoard().querySelectorAll('[data-motion^="ship-"]');

        expect(remaining).toHaveLength(0);
      });
    });

    describe("動きを減らす設定の場合", () => {
      beforeEach(() => {
        renderDecision(true);
      });

      test("動かさずに決まった姿だけを見せること", () => {
        const motions = animated;

        expect(motions).toEqual([]);
      });
    });
  });

  describe("動きを減らす設定の場合", () => {
    test.each([
      [
        "合っていない数字",
        "その行の枠",
        { id: 1, type: "line-rejected", line: { axis: "row", index: 0 } },
        "line-outline",
      ],
      [
        "最初から見えているマス",
        "動かせない錠",
        { id: 1, type: "given-pressed", cellIndex: 0 },
        "given-lock",
      ],
    ] as const)(
      "%s を押した知らせで、%s だけを、濃さも形も変えずに見せること",
      (_pressed, _shown, operation, motionName) => {
        const animated: [string | null, Keyframe[]][] = [];
        vi.stubGlobal(
          "matchMedia",
          vi.fn(() => ({ matches: true })),
        );
        Element.prototype.animate = function animate(keyframes) {
          animated.push([
            this.getAttribute("data-motion"),
            keyframes as Keyframe[],
          ]);
          return {} as Animation;
        };
        const { rerender } = renderBoard(initialMarks);

        rerender(createBoardElement(initialMarks, { operation }));
        const [[shownName, [first, last] = []] = []] = animated;

        expect(animated).toHaveLength(1);
        expect(shownName).toBe(motionName);
        expect(first?.opacity).toBeGreaterThan(0);
        expect(last).toEqual(first);
      },
    );
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      renderBoard(initialMarks, { interactionDisabled: true });
    });

    test("マスを押しても知らせないこと", () => {
      fireEvent.pointerDown(getBoard(), pointAt(1, 1));

      expect(callbacks.onTraceStroke).not.toHaveBeenCalled();
    });
  });

  describe("船と海を置いた盤面の場合", () => {
    beforeEach(() => {
      renderBoard(
        initialMarks.with(1, "ship").with(3, "water").with(5, "ship"),
      );
    });

    test("マスの中身を、最初から見えているかも含めて伝えること", () => {
      const labels = ["1行1列", "1行2列", "2行1列", "3行3列"].map((name) =>
        screen
          .getByRole("button", { name: new RegExp(`^${name} `) })
          .getAttribute("aria-label"),
      );

      expect(labels).toEqual([
        "1行1列 船の左端 最初から 決まりに反している",
        "1行2列 船の右端 決まりに反している",
        "2行1列 海",
        "3行3列 空白",
      ]);
    });

    test("くっついた2隻の触れ合う点に印を付け、当たる船のマスに伝えること", () => {
      const touchingMarks = getBoard().querySelectorAll(
        '[data-violation-mark="touching"]',
      );
      const violatingCells = screen
        .getAllByRole("button", { name: /決まりに反している/ })
        .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);

      expect(touchingMarks).toHaveLength(1);
      expect(violatingCells).toEqual(["1行1列", "1行2列", "2行3列"]);
    });

    test("船が多すぎる行と列の数字を、多いと伝えること", () => {
      const overfilled = screen
        .getAllByRole("button", { name: /船が多い/ })
        .map((button) => button.getAttribute("aria-label"));

      expect(overfilled).toEqual([
        "3列目の数字 0 船が多い",
        "2行目の数字 0 船が多い",
      ]);
    });
  });

  describe("いちばん長い船より長く続けた盤面の場合", () => {
    beforeEach(() => {
      renderBoard(initialMarks.with(1, "ship").with(2, "ship"));
    });

    test("続いたマスの数を、長すぎる船に添えること", () => {
      const lengths = Array.from(
        getBoard().querySelectorAll('[data-violation-mark="overlong"]'),
        (mark) => mark.textContent,
      );

      expect(lengths).toEqual(["3"]);
    });
  });

  describe("指のスクロールを一部のマスだけで止める場合", () => {
    beforeEach(() => {
      render(
        <FleetPuzzleBoard
          view={createFleetPuzzleBoardView(board, initialMarks)}
          selectedMark="ship"
          interactionDisabled={false}
          clueBandHidden
          touchTraceCells={[4]}
          {...callbacks}
        />,
      );
    });

    /** 数字の帯が無いので、盤面の幅を3等分した所がマスになる。 */
    function pointInCropped(row: number, column: number) {
      const cell = boardWidth / 3;
      return {
        ...pointAt(row, column),
        clientX: (column + 0.5) * cell,
        clientY: (row + 0.5) * cell,
      };
    }

    test("止めないマスは、指を離すまで盤面に知らせず、離したときに押したことにすること", () => {
      fireEvent.pointerDown(getBoard(), pointInCropped(2, 2));
      const tracedWhilePressing = callbacks.onTraceStroke.mock.calls.length;
      fireEvent.pointerUp(getBoard(), pointInCropped(2, 2));

      expect(tracedWhilePressing).toBe(0);
      expect(callbacks.onEndStroke).toHaveBeenCalledWith(
        createFleetPuzzlePress(8, "ship"),
      );
    });

    test("止めないマスからスクロールが始まると、何も置かないこと", () => {
      fireEvent.pointerDown(getBoard(), pointInCropped(2, 2));
      fireEvent.pointerCancel(getBoard(), pointInCropped(2, 2));

      expect(callbacks.onTraceStroke).not.toHaveBeenCalled();
      expect(callbacks.onEndStroke).not.toHaveBeenCalled();
    });

    test("止めるマスでは、すぐになぞりを始めること", () => {
      fireEvent.pointerDown(getBoard(), pointInCropped(1, 1));

      expect(callbacks.onTraceStroke).toHaveBeenCalledWith(
        createFleetPuzzlePress(4, "ship"),
      );
    });

    test("数字を描かないこと", () => {
      const clues = screen.queryAllByRole("button", { name: /の数字/ });

      expect(clues).toEqual([]);
    });
  });
});
