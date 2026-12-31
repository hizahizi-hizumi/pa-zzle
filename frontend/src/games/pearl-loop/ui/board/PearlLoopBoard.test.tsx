import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { inspectPearlLoopBoard } from "@/games/pearl-loop/puzzle/rules";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import type { PearlLoopInputMode } from "@/games/pearl-loop/puzzle/transitions";
import {
  PearlLoopBoard,
  type PearlLoopBoardStage,
} from "@/games/pearl-loop/ui/board/PearlLoopBoard";
import { STATE_MARK_DELAY_MS } from "@/games/violation-mark-timing";

/**
 * ```text
 * 0 -0-  1 -1-  2 -2-  3
 * 9     10     11     12
 * 4 -3-  5 -4-  6 -5-  7
 * 13    14     15     16
 * 8 -6-  9 -7- 10 -8- 11
 * ```
 */
const board = parsePearlLoopBoard(["B...", "...W", "...."]);
const empty = createEmptyPearlLoopEdgeStates(board);

const CELL_PX = 40;

const callbacks = {
  onCycleEdge: vi.fn(),
  onBeginStroke: vi.fn(),
  onMoveStroke: vi.fn(),
  onEndStroke: vi.fn(),
  onClearAnimationComplete: vi.fn(),
};

function renderBoard(
  edgeStates: PearlLoopEdgeStates,
  {
    stage = "playing",
    inputMode,
    shownBoard = board,
  }: {
    stage?: PearlLoopBoardStage;
    inputMode?: PearlLoopInputMode;
    shownBoard?: typeof board;
  } = {},
) {
  render(
    <PearlLoopBoard
      board={shownBoard}
      edgeStates={edgeStates}
      status={inspectPearlLoopBoard(shownBoard, edgeStates)}
      stage={stage}
      inputMode={inputMode}
      interactionDisabled={stage !== "playing"}
      {...callbacks}
    />,
  );
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "真珠つなぎ盤面 3行4列" });
}

function getInput(): Element {
  const input = getBoard().querySelector("[data-board-input]");
  if (!input) {
    throw new Error("盤面の入力の範囲が無い");
  }
  return input;
}

/** マスの一辺を 1 とした座標を、画面の座標へ直す。押せる範囲は盤から 0.5 だけ外側まである。 */
function at(x: number, y: number) {
  return {
    pointerId: 1,
    isPrimary: true,
    pointerType: "touch",
    clientX: (x + 0.5) * CELL_PX,
    clientY: (y + 0.5) * CELL_PX,
  };
}

function listMarkedTexts(attribute: string): (string | null)[] {
  return Array.from(getBoard().querySelectorAll(`[${attribute}]`), (element) =>
    element.getAttribute(attribute),
  );
}

function listMarked(attribute: string): number[] {
  return listMarkedTexts(attribute).map(Number);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 5 * CELL_PX, 4 * CELL_PX),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("PearlLoopBoard", () => {
  describe("何も引いていない盤面の場合", () => {
    beforeEach(() => {
      renderBoard(empty);
    });

    test("指で押して離すと、いちばん近い境目を押したと伝えること", () => {
      fireEvent.pointerDown(getInput(), at(1.95, 0.5));
      fireEvent.pointerMove(getInput(), at(2.2, 0.5));
      fireEvent.pointerUp(getInput(), at(2.2, 0.5));

      expect(callbacks.onCycleEdge).toHaveBeenCalledExactlyOnceWith(
        1,
        "forward",
      );
      expect(callbacks.onBeginStroke).not.toHaveBeenCalled();
    });

    test("境目の近くから指が滑っても、押した境目を伝え、なぞったとは伝えないこと", () => {
      fireEvent.pointerDown(getInput(), at(1.95, 0.5));
      fireEvent.pointerMove(getInput(), at(1.95, 1));
      fireEvent.pointerUp(getInput(), at(1.95, 1));

      expect(callbacks.onCycleEdge).toHaveBeenCalledExactlyOnceWith(
        1,
        "forward",
      );
      expect(callbacks.onBeginStroke).not.toHaveBeenCalled();
    });

    test("続けて押した2回目がずれて隣の境目に入っても、同じ境目を伝えること", () => {
      for (const point of [at(1.9, 0.7), at(1.7, 0.9)]) {
        fireEvent.pointerDown(getInput(), point);
        fireEvent.pointerUp(getInput(), point);
      }

      expect(callbacks.onCycleEdge.mock.calls).toEqual([
        [1, "forward"],
        [1, "forward"],
      ]);
    });

    test("触れた指の動きを、ブラウザのスクロールやタップの判定に渡さないこと", () => {
      const accepted = fireEvent.touchStart(getInput());

      expect(accepted).toBe(false);
    });

    test.each([
      ["右クリック", { button: 2 }],
      ["Control キーを押しながらのクリック", { button: 0, ctrlKey: true }],
    ])("%sで、境目を逆の順に回すと伝えること", (_, press) => {
      fireEvent.pointerDown(getInput(), {
        ...at(1.5, 1),
        pointerType: "mouse",
        ...press,
      });

      expect(callbacks.onCycleEdge).toHaveBeenCalledExactlyOnceWith(
        10,
        "backward",
      );
    });

    test("マスからマスへなぞると、通ったマスを順に伝え、押したとは伝えないこと", () => {
      fireEvent.pointerDown(getInput(), at(0.5, 0.5));
      fireEvent.pointerMove(getInput(), at(2.5, 0.5));
      fireEvent.pointerMove(getInput(), at(2.5, 1));
      fireEvent.pointerUp(getInput(), at(2.5, 1.05));

      expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(0);
      expect(callbacks.onMoveStroke.mock.calls).toEqual([[1], [2], [6]]);
      expect(callbacks.onEndStroke).toHaveBeenCalledOnce();
      expect(callbacks.onCycleEdge).not.toHaveBeenCalled();
    });

    test("隣のマスに届かずに離した短いなぞりを、動いた向きの1本として伝えること", () => {
      fireEvent.pointerDown(getInput(), at(0.6, 0.5));
      fireEvent.pointerMove(getInput(), at(1.1, 0.5));
      fireEvent.pointerUp(getInput(), at(1.1, 0.5));

      expect(callbacks.onBeginStroke).toHaveBeenCalledExactlyOnceWith(0);
      expect(callbacks.onMoveStroke).toHaveBeenCalledExactlyOnceWith(1);
      expect(callbacks.onEndStroke).toHaveBeenCalledOnce();
      expect(callbacks.onCycleEdge).not.toHaveBeenCalled();
    });

    test("なぞりの途中で指を取られたら、そこまでで終えたと伝えること", () => {
      fireEvent.pointerDown(getInput(), at(0.5, 0.5));
      fireEvent.pointerMove(getInput(), at(1.5, 0.5));
      fireEvent.pointerCancel(getInput(), at(1.5, 0.5));

      expect(callbacks.onMoveStroke).toHaveBeenCalledExactlyOnceWith(1);
      expect(callbacks.onEndStroke).toHaveBeenCalledOnce();
    });

    test("2本目の指を受けないこと", () => {
      fireEvent.pointerDown(getInput(), {
        ...at(2, 0.5),
        pointerId: 2,
        isPrimary: false,
      });
      fireEvent.pointerUp(getInput(), {
        ...at(2, 0.5),
        pointerId: 2,
        isPrimary: false,
      });

      expect(callbacks.onCycleEdge).not.toHaveBeenCalled();
    });

    test("指で押している間は、予告を出さないこと", () => {
      fireEvent.pointerDown(getInput(), at(2, 0.5));
      fireEvent.pointerMove(getInput(), at(2.1, 0.5));

      const previews = listMarked("data-thread-preview");

      expect(previews).toEqual([]);
    });

    describe("マウスで境目を押した後の場合", () => {
      beforeEach(() => {
        fireEvent.pointerDown(getInput(), {
          ...at(2, 0.5),
          pointerType: "mouse",
        });
        fireEvent.pointerUp(getInput(), {
          ...at(2, 0.5),
          pointerType: "mouse",
        });
      });

      test.each([
        ["同じ境目の上にいる間は、予告を出さない", [2, 0.6], []],
        ["別の境目へ移ると、予告を出す", [1, 0.5], [0]],
      ] as const)("%sこと", (_, [x, y], expected) => {
        fireEvent.pointerMove(getInput(), {
          ...at(x, y),
          pointerType: "mouse",
        });

        const previews = listMarked("data-thread-preview");

        expect(previews).toEqual(expected);
      });
    });

    describe("左上のマスにキーボードで入った場合", () => {
      beforeEach(() => {
        within(getBoard())
          .getByRole("button", { name: "1行1列 黒い真珠" })
          .focus();
      });

      test("矢印キーで隣のマスへ移ること", () => {
        fireEvent.keyDown(document.activeElement ?? document.body, {
          key: "ArrowRight",
        });

        expect(document.activeElement?.textContent).toBe("1行2列");
      });

      test("今いるマスに枠を描くこと", () => {
        const framed = listMarked("data-focused-cell");

        expect(framed).toEqual([0]);
      });

      test("Shift と矢印キーで、その向きの境目を回すと伝えること", () => {
        fireEvent.keyDown(document.activeElement ?? document.body, {
          key: "ArrowDown",
          shiftKey: true,
        });

        expect(callbacks.onCycleEdge).toHaveBeenCalledExactlyOnceWith(
          9,
          "forward",
        );
      });
    });
  });

  describe("クリア演出の途中で、キーボードのフォーカスが残っている場合", () => {
    beforeEach(() => {
      renderBoard(empty, { stage: "clearing" });
      act(() =>
        within(getBoard())
          .getByRole("button", { name: "1行1列 黒い真珠" })
          .focus(),
      );
    });

    test("今いるマスの枠を描かないこと", () => {
      const framed = listMarked("data-focused-cell");

      expect(framed).toEqual([]);
    });
  });

  describe("糸と×のある盤面の場合", () => {
    beforeEach(() => {
      renderBoard(
        parsePearlLoopThreads(["╶╴・・", "・・・・", "・・・・"]).with(
          1,
          "cross",
        ),
      );
    });

    test("マスの真ん中の点を、真珠のあるマスと糸の通ったマスには置かないこと", () => {
      const dotted = listMarked("data-cell-dot");

      expect(dotted).toEqual([2, 3, 4, 5, 6, 8, 9, 10, 11]);
    });
  });

  describe.each([
    [
      "オフ",
      "thread",
      { blank: "糸を出す", thread: "糸を×に替える", cross: "×を消す" },
    ],
    [
      "オン",
      "cross",
      { blank: "×を出す", thread: "糸を×に替える", cross: "×を消す" },
    ],
  ] as const)(
    "×を付ける切り替えが%sで、マウスを境目に乗せた場合",
    (_, inputMode, expected) => {
      const shownByPreview = {
        糸を出す: { thread: 1, cross: 0, erase: 0 },
        "×を出す": { thread: 0, cross: 1, erase: 0 },
        "糸を×に替える": { thread: 0, cross: 1, erase: 1 },
        "×を消す": { thread: 0, cross: 0, erase: 1 },
      } as const;

      beforeEach(() => {
        renderBoard(
          parsePearlLoopThreads(["╶╴・・", "・・・・", "・・・・"]).with(
            1,
            "cross",
          ),
          { inputMode },
        );
      });

      test.each([
        ["空白", "blank", [3, 0.5]],
        ["糸", "thread", [1, 0.5]],
        ["×", "cross", [2, 0.5]],
      ] as const)(
        "%sの境目を押すと変わる姿を、先に見せること",
        (_state, key, [x, y]) => {
          fireEvent.pointerMove(getInput(), {
            ...at(x, y),
            pointerType: "mouse",
          });

          const shown = {
            thread: listMarked("data-thread-preview").length,
            cross: listMarked("data-cross-preview").length,
            erase: listMarked("data-erase-preview").length,
          };

          expect(shown).toEqual(shownByPreview[expected[key]]);
        },
      );
    },
  );

  describe("×のある盤面で、マウスで短くなぞって離す前の場合", () => {
    beforeEach(() => {
      renderBoard(empty.with(0, "cross"));
      const mouse = { pointerType: "mouse" };
      fireEvent.pointerDown(getInput(), { ...at(0.6, 0.5), ...mouse });
      fireEvent.pointerMove(getInput(), { ...at(1.1, 0.5), ...mouse });
    });

    test("離すと×が糸に替わることを、先に見せること", () => {
      const shown = {
        thread: listMarked("data-thread-preview"),
        erase: listMarked("data-erase-preview"),
      };

      expect(shown).toEqual({ thread: [0], erase: [0] });
    });
  });

  test.each([
    [
      "決まりを破った真珠",
      board,
      ["・・・・", "・・╶┐", "・・・╵"],
      7,
      [null, "7"],
    ],
    [
      "隣のマスで枝分かれした真珠",
      parsePearlLoopBoard(["....", ".W..", "...."]),
      ["・・╷・", "╶─┤・", "・・╵・"],
      5,
      [null],
    ],
  ])(
    "%sでは、これから出す赤い縁取りと、外れる合った縁取りだけを待たせること",
    (_, shownBoard, rows, cell, expected) => {
      renderBoard(parsePearlLoopThreads(rows), { shownBoard });

      const waitingRims = Array.from(
        getBoard().querySelectorAll(
          `[data-pearl="${cell}"] circle[data-marked]`,
        ),
        (rim) => rim.getAttribute("data-rim"),
      );

      expect(waitingRims).toEqual(expected);
    },
  );

  test("枝分かれの赤い点を、待ってから出すこと", () => {
    renderBoard(parsePearlLoopThreads(["・╷・・", "╶┼╴・", "・╵・・"]));

    const dot = getBoard().querySelector("[data-branching]");

    expect(dot?.getAttribute("class")).toContain(
      `data-violated:delay-[${STATE_MARK_DELAY_MS}ms]`,
    );
  });

  describe("マウスで続けて押した2回目が、隣の境目へずれた場合", () => {
    beforeEach(() => {
      renderBoard(empty);
      const mouse = { pointerType: "mouse" };
      fireEvent.pointerDown(getInput(), { ...at(1.9, 0.7), ...mouse });
      fireEvent.pointerUp(getInput(), { ...at(1.9, 0.7), ...mouse });
      fireEvent.pointerMove(getInput(), { ...at(1.7, 0.9), ...mouse });
    });

    test("押している間は、変わらない隣の境目の予告を出さないこと", () => {
      const before = listMarked("data-thread-preview");
      fireEvent.pointerDown(getInput(), {
        ...at(1.7, 0.9),
        pointerType: "mouse",
      });
      const pressing = listMarked("data-thread-preview");

      expect({ before, pressing }).toEqual({ before: [10], pressing: [1] });
    });
  });

  describe("真珠が決まりに合った盤面の場合", () => {
    const loop = ["┌──┐", "│・・│", "└──┘"];

    test.each([
      ["playing", true],
      ["clearing", false],
    ] as const)(
      "%s で、×へ進む途中かもしれない間だけ、縁取りを待ってから出すこと",
      (stage, expected) => {
        renderBoard(parsePearlLoopThreads(loop), { stage });

        const waits = Array.from(
          getBoard().querySelectorAll("[data-rim]"),
          (rim) => rim.hasAttribute("data-marked"),
        );

        expect(waits).toEqual([expected, expected]);
      },
    );
  });

  test("糸と×と、合った真珠を描くこと", () => {
    renderBoard(
      parsePearlLoopThreads(["┌─╴・", "│・・・", "╵・・・"]).with(12, "cross"),
    );

    const pearl = within(getBoard()).getByRole("button", {
      name: "1行1列 黒い真珠 決まりに合う 右に糸 下に糸",
    });

    expect(pearl).toBeTruthy();
    expect(listMarkedTexts("data-thread")).toEqual(["2 1 0 4 8"]);
    expect(listMarked("data-cross")).toEqual([12]);
  });

  test.each([
    [
      "全部の真珠を通る前に閉じた輪",
      ["┌─┐・", "│・│・", "└─┘・"],
      { threads: ["0 1 2 6 10 9 8 4"], knots: [] },
    ],
    [
      "枝分かれしたマス",
      ["・╷・・", "╶┼╴・", "・╵・・"],
      { threads: [], knots: [5] },
    ],
    [
      "全部の真珠を通り、外に糸が残る輪",
      ["┌──┐", "│╶╴│", "└──┘"],
      { threads: [], knots: [] },
    ],
  ])("%sの赤い所を示すこと", (_, threadRows, expected) => {
    renderBoard(parsePearlLoopThreads(threadRows));

    const threads = Array.from(
      getBoard().querySelectorAll("[data-thread][data-violated]"),
      (thread) => thread.getAttribute("data-thread"),
    );

    expect({ threads, knots: listMarked("data-branching") }).toEqual(expected);
  });

  test.each([
    ["全部の真珠を通る輪の外に残った", ["┌──┐", "│╶╴│", "└──┘"], ["5 6"]],
    ["まだ輪ができていない盤面の", ["┌─╴・", "│・・・", "╵・╶╴"], []],
    ["赤い輪の外に残った", ["┌─┐・", "│・│╷", "└─┘╵"], []],
  ])(
    "%s糸のうち、消せば仕上がる糸だけを、残った糸として示すこと",
    (_, threadRows, expected) => {
      renderBoard(parsePearlLoopThreads(threadRows));

      const loose = Array.from(
        getBoard().querySelectorAll("[data-loose]"),
        (thread) => thread.getAttribute("data-thread"),
      );

      expect(loose).toEqual(expected);
    },
  );

  describe("解き終えた盤面の場合", () => {
    beforeEach(() => {
      renderBoard(
        parsePearlLoopThreads(["┌──┐", "│・・│", "└──┘"]).with(4, "cross"),
        { stage: "clearing" },
      );
    });

    test("×とマスの点を演出で消し、輪の白い線を現すこと", () => {
      const [vanishing, appearing] = ["vanish", "appear"].map((change) =>
        getBoard().querySelectorAll(
          `[data-clear="${change}"] :is([data-cross], [data-cell-dot]), path[data-clear="${change}"]`,
        ),
      );

      expect(
        Array.from(
          vanishing!,
          (part) => Object.keys((part as SVGElement).dataset)[0],
        ),
      ).toEqual(["cellDot", "cellDot", "cross"]);
      expect(appearing).toHaveLength(1);
    });

    test("演出を終えたことを伝えること", () => {
      expect(callbacks.onClearAnimationComplete).toHaveBeenCalledOnce();
    });

    test("押しても境目を押したと伝えないこと", () => {
      fireEvent.pointerDown(getInput(), at(2, 0.5));
      fireEvent.pointerUp(getInput(), at(2, 0.5));

      expect(callbacks.onCycleEdge).not.toHaveBeenCalled();
    });
  });

  test.each([
    ["finished-loop", { crosses: [], fading: true, completed: false }],
    ["completed", { crosses: [], fading: false, completed: true }],
  ] as const)(
    "%s では、×を片付け、演出を終えたときだけマスの点と縁取りも消すこと",
    (stage, expected) => {
      renderBoard(
        parsePearlLoopThreads(["┌──┐", "│・・│", "└──┘"]).with(4, "cross"),
        { stage },
      );

      const shown = {
        crosses: listMarked("data-cross"),
        fading: getBoard().querySelector('[data-clear="vanish"]') !== null,
        completed: listMarkedTexts("data-completed").length > 0,
      };

      expect(shown).toEqual(expected);
    },
  );
});
