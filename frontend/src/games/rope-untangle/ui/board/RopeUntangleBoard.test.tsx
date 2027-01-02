import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { RopeUntangleBlockNotice } from "@/games/rope-untangle/play/board-play-state";
import type { RopeUntangleRopes } from "@/games/rope-untangle/puzzle/board";
import {
  getHolePoints,
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
} from "@/games/rope-untangle/puzzle/board-geometry";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import { moveRopeEnd } from "@/games/rope-untangle/puzzle/transitions";
import { RopeUntangleBoard } from "@/games/rope-untangle/ui/board/RopeUntangleBoard";
import { _private } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-shown-block";
import { SLIDE_MS } from "@/games/rope-untangle/ui/board/rope-motion";

// 下から 0-5・2-7・4-8。4-8 だけが動かせ、8 は留めてある。
const { board, ropes } = parseRopeUntangleArrangement("10:05-27-48:8");
const holePoints = getHolePoints(board.holeCount);

const { BLOCK_NOTICE_HOLD_MS } = _private;

const coveredNotice: RopeUntangleBlockNotice = {
  id: 0,
  hole: 0,
  block: { reason: "covered", coveringRopeIds: [1, 2] },
};
const pinnedNotice: RopeUntangleBlockNotice = {
  id: 0,
  hole: 8,
  block: { reason: "pinned" },
};

describe("RopeUntangleBoard", () => {
  const onPressHole = vi.fn<(hole: number) => void>();
  const onDropEnd = vi.fn<(fromHole: number, toHole: number | null) => void>();
  const onReleaseSelection = vi.fn<() => void>();

  type BoardState = {
    ropes?: RopeUntangleRopes;
    selectedHole?: number | null;
    blockNotice?: RopeUntangleBlockNotice | null;
    interactionDisabled?: boolean;
    touchScrollLock?: "ends";
  };

  function createBoard({
    ropes: shownRopes = ropes,
    selectedHole = null,
    blockNotice = null,
    interactionDisabled = false,
    touchScrollLock,
  }: BoardState = {}) {
    return (
      <RopeUntangleBoard
        board={board}
        ropes={shownRopes}
        selectedHole={selectedHole}
        blockNotice={blockNotice}
        interactionDisabled={interactionDisabled}
        touchScrollLock={touchScrollLock}
        onPressHole={onPressHole}
        onDropEnd={onDropEnd}
        onReleaseSelection={onReleaseSelection}
      />
    );
  }

  function getBoard(): HTMLElement {
    return screen.getByRole("group", { name: "ロープほどき盤面" });
  }

  function getHole(hole: number): HTMLElement {
    return within(getBoard()).getByRole("button", {
      name: new RegExp(`^穴${hole + 1} `),
    });
  }

  type Shift = { x: number; y: number };

  function fireTouch(
    type: "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel",
    hole: number,
    shift: Shift = { x: 0, y: 0 },
  ): void {
    const { x, y } = holePoints[hole]!;
    fireEvent[type](getBoard(), {
      pointerId: 1,
      pointerType: "touch",
      isPrimary: true,
      clientX: x + shift.x,
      clientY: y + shift.y,
    });
  }

  function countTones(tone: string): number {
    return getBoard().querySelectorAll(`[data-rope-tone="${tone}"]`).length;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, ROPE_UNTANGLE_BOARD_WIDTH, ROPE_UNTANGLE_BOARD_HEIGHT),
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe("操作できる場合", () => {
    beforeEach(() => {
      render(createBoard());
    });

    test("端を押して離すと、その穴を知らせること", () => {
      fireTouch("pointerDown", 4);
      fireTouch("pointerUp", 4, { x: 5, y: 0 });

      expect(onPressHole).toHaveBeenCalledExactlyOnceWith(4);
      expect(onDropEnd).not.toHaveBeenCalled();
    });

    test("盤の中の、穴から離れた所を押しても、何も知らせないこと", () => {
      fireTouch("pointerDown", 4, { x: -60, y: -60 });
      fireTouch("pointerUp", 4, { x: -60, y: -60 });

      expect(onPressHole).not.toHaveBeenCalled();
      expect(onReleaseSelection).not.toHaveBeenCalled();
    });

    test("盤の外を押しても、何も知らせないこと", () => {
      fireEvent.pointerDown(document.body);

      expect(onReleaseSelection).not.toHaveBeenCalled();
    });

    const dropCases = [
      ["空いた穴", 1, { x: 10, y: 0 }, 1],
      ["ふさがった穴", 0, { x: 0, y: 0 }, 0],
      ["どの穴からも離れた所", 1, { x: -100, y: 60 }, null],
    ] as const;

    test.each(dropCases)(
      "端を運んで離すと、離した所の穴を1回だけ知らせること: %s",
      (_, hole, shift, expected) => {
        fireTouch("pointerDown", 4);
        fireTouch("pointerMove", 4, { x: -8, y: 0 });
        fireTouch("pointerMove", hole, shift);
        fireTouch("pointerUp", hole, shift);

        expect(onDropEnd).toHaveBeenCalledExactlyOnceWith(4, expected);
        expect(onPressHole).not.toHaveBeenCalled();
      },
    );

    test("空いた穴に吸い付いたら、その穴の輪だけを消すこと", () => {
      fireTouch("pointerDown", 4);
      fireTouch("pointerMove", 1, { x: 6, y: 6 });

      const targets = Array.from(
        getBoard().querySelectorAll("[data-target-hole]"),
        (target) => target.getAttribute("data-target-hole"),
      );

      expect(targets).toEqual(["3", "6", "9"]);
    });

    test("運ぶ途中でブラウザに指を取られたら、何も知らせず、空いた穴の印も消すこと", () => {
      fireTouch("pointerDown", 4);
      fireTouch("pointerMove", 1, { x: -60, y: 60 });
      const targetCount =
        getBoard().querySelectorAll("[data-target-hole]").length;
      fireTouch("pointerCancel", 1);
      fireTouch("pointerUp", 1);

      const restTargetCount =
        getBoard().querySelectorAll("[data-target-hole]").length;

      expect(targetCount).toBe(4);
      expect(restTargetCount).toBe(0);
      expect(onDropEnd).not.toHaveBeenCalled();
    });

    test.each([
      ["上にロープが乗っている端", 0],
      ["留めてある端", 8],
    ])("%sは、運ぼうとしても、押したことを1回だけ知らせること", (_, hole) => {
      fireTouch("pointerDown", hole);
      fireTouch("pointerMove", 1);
      fireTouch("pointerUp", 1);

      expect(onPressHole).toHaveBeenCalledExactlyOnceWith(hole);
      expect(onDropEnd).not.toHaveBeenCalled();
    });

    test("2本目の指は受けないこと", () => {
      fireTouch("pointerDown", 4);
      fireEvent.pointerDown(getBoard(), {
        pointerId: 2,
        pointerType: "touch",
        isPrimary: false,
        clientX: holePoints[0]!.x,
        clientY: holePoints[0]!.y,
      });

      expect(onPressHole).not.toHaveBeenCalled();
    });

    test("キーボードで押した穴を知らせること", () => {
      fireEvent.click(getHole(1));

      expect(onPressHole).toHaveBeenCalledExactlyOnceWith(1);
    });

    test("矢印キーで、隣の穴へフォーカスを移すこと", () => {
      fireEvent.keyDown(getHole(0), { key: "ArrowDown" });

      const focusedName = document.activeElement?.getAttribute("aria-label");

      expect(focusedName).toBe(getHole(1).getAttribute("aria-label"));
    });

    test("マウスで押した穴へフォーカスを移し、次にキーを押すまで枠を出さないこと", () => {
      fireEvent.keyDown(getHole(0), { key: "ArrowDown" });

      fireEvent.pointerDown(getBoard(), {
        pointerId: 1,
        isPrimary: true,
        pointerType: "mouse",
        button: 0,
        clientX: holePoints[4]!.x,
        clientY: holePoints[4]!.y,
      });
      const focusedName = document.activeElement?.getAttribute("aria-label");
      const markedByMouse = getBoard().hasAttribute("data-focused-by-mouse");
      fireEvent.keyDown(getHole(4), { key: "ArrowDown" });
      const markedByKey = getBoard().hasAttribute("data-focused-by-mouse");

      expect(focusedName).toBe(getHole(4).getAttribute("aria-label"));
      expect(markedByMouse).toBe(true);
      expect(markedByKey).toBe(false);
    });
  });

  describe("端を選んでいる場合", () => {
    beforeEach(() => {
      render(createBoard({ selectedHole: 4 }));
    });

    test("選んだ端と、動かせる先の空いた穴を全部示すこと", () => {
      const pressed = within(getBoard())
        .getAllByRole("button", { pressed: true })
        .map((button) => button.getAttribute("aria-label"));
      const targets = Array.from(
        getBoard().querySelectorAll("[data-target-hole]"),
        (target) => target.getAttribute("data-target-hole"),
      );

      expect(pressed).toEqual(["穴5 ロープ3の端 動かせる"]);
      expect(targets).toEqual(["1", "3", "6", "9"]);
    });

    test("Escape で選びを外すこと", () => {
      fireEvent.keyDown(getHole(4), { key: "Escape" });

      expect(onReleaseSelection).toHaveBeenCalledOnce();
    });

    test("盤の中の、穴から離れた所を押すと、選びを外すこと", () => {
      fireTouch("pointerDown", 4, { x: -60, y: -60 });
      fireTouch("pointerUp", 4, { x: -60, y: -60 });

      expect(onReleaseSelection).toHaveBeenCalledOnce();
      expect(onPressHole).not.toHaveBeenCalled();
    });

    test("盤の外を押すと、選びを外すこと", () => {
      fireEvent.pointerDown(document.body);

      expect(onReleaseSelection).toHaveBeenCalledOnce();
    });
  });

  test("下のロープだけを、上のロープの両脇で切ること", () => {
    render(createBoard());

    const maskedFlags = Array.from(
      getBoard().querySelectorAll("[data-rope-tone]"),
      (rope) => rope.querySelector("[mask]") !== null,
    );

    expect(maskedFlags).toEqual([true, true, false]);
  });

  describe("端を空いた穴へ動かした場合", () => {
    const movedRopes = moveRopeEnd(board, ropes, 4, 1)!;
    const untanglingRopes = moveRopeEnd(board, ropes, 4, 9)!;
    let rerender: ReturnType<typeof render>["rerender"];

    /** 持ち上げていないときの大きさではない端の、中心。 */
    function listLiftedEnds() {
      return Array.from(
        getBoard().querySelectorAll('[data-rope-tone] circle[r="13"]'),
        (end) => ({
          x: Number(end.getAttribute("cx")),
          y: Number(end.getAttribute("cy")),
        }),
      );
    }

    beforeEach(() => {
      vi.useFakeTimers({
        toFake: [
          "setTimeout",
          "clearTimeout",
          "requestAnimationFrame",
          "cancelAnimationFrame",
          "performance",
        ],
      });
      ({ rerender } = render(createBoard()));
    });

    test("端を元の穴から滑らせ、着いたら穴へ下ろすこと", () => {
      rerender(createBoard({ ropes: movedRopes }));
      const startEnds = listLiftedEnds();
      act(() => {
        vi.advanceTimersByTime(SLIDE_MS + 20);
      });

      const arrivedEnds = listLiftedEnds();

      expect(startEnds).toEqual([holePoints[4]]);
      expect(arrivedEnds).toEqual([]);
    });

    test("滑っている間に次の操作をしても、受けること", () => {
      rerender(createBoard({ ropes: movedRopes }));
      fireTouch("pointerDown", 1);
      fireTouch("pointerUp", 1);

      expect(onPressHole).toHaveBeenCalledExactlyOnceWith(1);
    });

    test("ほどけた色には、端が着いてから替えること", () => {
      rerender(createBoard({ ropes: untanglingRopes }));
      const slidingCount = countTones("untangled");
      act(() => {
        vi.advanceTimersByTime(SLIDE_MS + 20);
      });

      const landedCount = countTones("untangled");

      expect(slidingCount).toBe(0);
      expect(landedCount).toBe(1);
    });
  });

  describe("動かせない端を知らせる場合", () => {
    let rerender: ReturnType<typeof render>["rerender"];

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      ({ rerender } = render(createBoard()));
    });

    test("上にロープが乗っている端では、乗っているロープだけを赤くし、しばらくして戻すこと", () => {
      rerender(createBoard({ blockNotice: coveredNotice }));
      const blockingCount = countTones("blocking");
      act(() => {
        vi.advanceTimersByTime(BLOCK_NOTICE_HOLD_MS.covered);
      });

      const restBlockingCount = countTones("blocking");

      expect(blockingCount).toBe(2);
      expect(restBlockingCount).toBe(0);
    });

    test("留めてある端では、その板だけを囲み、ロープは赤くしないこと", () => {
      rerender(createBoard({ blockNotice: pinnedNotice }));

      const blockingPins = Array.from(
        getBoard().querySelectorAll("[data-blocking-pin]"),
        (pin) => pin.getAttribute("data-blocking-pin"),
      );

      expect(blockingPins).toEqual(["8"]);
      expect(countTones("blocking")).toBe(0);
    });

    test("赤いロープを運び始めたら、濃い面に引く白い線で囲むこと", () => {
      rerender(createBoard({ blockNotice: coveredNotice }));
      const restOutline = getBoard().querySelector(
        '[data-rope-tone="blocking"] path.stroke-play-touch',
      );
      fireTouch("pointerDown", 4);
      fireTouch("pointerMove", 1);

      const liftedOutline = getBoard().querySelector(
        '[data-rope-tone="blocking"] path.stroke-play-touch',
      );

      expect(restOutline).toBeNull();
      expect(liftedOutline).not.toBeNull();
    });

    test("押さえている間は消さず、離してから同じ長さだけ残すこと", () => {
      fireTouch("pointerDown", 8);
      rerender(createBoard({ blockNotice: pinnedNotice }));
      act(() => {
        vi.advanceTimersByTime(BLOCK_NOTICE_HOLD_MS.pinned * 2);
      });
      const heldPin = getBoard().querySelector("[data-blocking-pin]");
      fireTouch("pointerUp", 8);
      act(() => {
        vi.advanceTimersByTime(BLOCK_NOTICE_HOLD_MS.pinned - 1);
      });
      const releasedPin = getBoard().querySelector("[data-blocking-pin]");
      act(() => {
        vi.advanceTimersByTime(1);
      });

      const endedPin = getBoard().querySelector("[data-blocking-pin]");

      expect(heldPin).not.toBeNull();
      expect(releasedPin).not.toBeNull();
      expect(endedPin).toBeNull();
    });
  });

  test("始めに渡された知らせは、離れる前に見せたものなので、もう一度見せないこと", () => {
    render(createBoard({ blockNotice: coveredNotice }));

    const blockingCount = countTones("blocking");

    expect(blockingCount).toBe(0);
  });

  describe("端の上だけで画面の送りを止める場合", () => {
    beforeEach(() => {
      render(createBoard({ touchScrollLock: "ends" }));
    });

    const endHoles = ropes.flatMap(({ holes }) => holes).toSorted();

    function getTouchLock(hole: number): Element {
      return getBoard().querySelectorAll("[data-touch-scroll-lock]")[
        endHoles.indexOf(hole)
      ]!;
    }

    function fireTouchAt(
      target: Element,
      type: "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel",
      hole: number,
    ): void {
      const { x, y } = holePoints[hole]!;
      fireEvent[type](target, {
        pointerId: 1,
        pointerType: "touch",
        isPrimary: true,
        clientX: x,
        clientY: y,
      });
    }

    test("画面の送りを、動かせるかに関わらず、端の上でだけ止めること", () => {
      const targets = [getBoard(), ...endHoles.map(getTouchLock)];

      const prevented = targets.map((target) => !fireEvent.touchStart(target));

      expect(prevented).toEqual([false, ...endHoles.map(() => true)]);
    });

    test("動かせる端の上からは、そのまま運べること", () => {
      const lock = getTouchLock(4);

      fireTouchAt(lock, "pointerDown", 4);
      fireTouchAt(lock, "pointerMove", 6);
      fireTouchAt(lock, "pointerUp", 6);

      expect(onDropEnd).toHaveBeenCalledWith(4, 6);
    });

    test("動かせない端は、押さえたときに、離すのを待たずに知らせること", () => {
      fireTouchAt(getTouchLock(0), "pointerDown", 0);

      expect(onPressHole).toHaveBeenCalledExactlyOnceWith(0);
    });

    test("空いた穴は、指を離したときに押したとみなすこと", () => {
      fireTouchAt(getBoard(), "pointerDown", 6);
      const pressedCountBeforeRelease = onPressHole.mock.calls.length;
      fireTouchAt(getBoard(), "pointerUp", 6);

      expect(pressedCountBeforeRelease).toBe(0);
      expect(onPressHole).toHaveBeenCalledExactlyOnceWith(6);
    });

    test("画面を送り始めた指では、何も押さないこと", () => {
      fireTouchAt(getBoard(), "pointerDown", 6);
      fireTouchAt(getBoard(), "pointerCancel", 6);

      expect(onPressHole).not.toHaveBeenCalled();
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      render(createBoard({ interactionDisabled: true }));
    });

    test("押しても何も知らせないこと", () => {
      fireTouch("pointerDown", 4);
      fireTouch("pointerUp", 4);
      fireEvent.click(getHole(4));

      expect(onPressHole).not.toHaveBeenCalled();
    });
  });
});
