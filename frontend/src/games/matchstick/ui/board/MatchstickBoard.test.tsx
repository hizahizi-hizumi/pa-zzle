import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { useState } from "react";

import {
  type MatchstickPlace,
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import { moveMatchstick } from "@/games/matchstick/puzzle/moves";
import {
  getBoardFrame,
  getPlacePose,
} from "@/games/matchstick/ui/board/board-geometry";
import { MatchstickBoard } from "@/games/matchstick/ui/board/MatchstickBoard";

const PIXELS_PER_UNIT = 40;
/** 引っ張る棒は指の 24px 上に見え、置き場所は指と棒の真ん中で選ぶ。 */
const TOUCH_AIM_OFFSET_PX = 12;

const puzzle = {
  startBoard: createMatchstickBoard("1-1=8"),
  moveLimit: 1,
} as const;
const { startBoard } = puzzle;
const firstTop: MatchstickPlace = {
  cellIndex: 0,
  slot: matchstickDigitSlots.indexOf("top"),
};
const eightTop: MatchstickPlace = {
  cellIndex: 4,
  slot: matchstickDigitSlots.indexOf("top"),
};
const eightUpperRight: MatchstickPlace = {
  cellIndex: 4,
  slot: matchstickDigitSlots.indexOf("upper-right"),
};
const minusStick: MatchstickPlace = {
  cellIndex: 1,
  slot: matchstickOperatorSlots.indexOf("center"),
};
const movedBoard = moveMatchstick(puzzle, startBoard, eightTop, firstTop);

const onLiftStick = vi.fn<(stick: MatchstickPlace) => void>();
const onReleaseStick = vi.fn<() => void>();
const onMoveStick =
  vi.fn<(stick: MatchstickPlace, destination: MatchstickPlace) => void>();

type BoardState = {
  board?: typeof startBoard;
  liftedStick?: MatchstickPlace | null;
  interactionDisabled?: boolean;
  touchLockPlaces?: readonly MatchstickPlace[];
  onlyDraggableStick?: MatchstickPlace;
};

function renderBoard({
  board = startBoard,
  liftedStick = null,
  interactionDisabled = false,
  touchLockPlaces,
  onlyDraggableStick,
}: BoardState = {}) {
  render(
    <MatchstickBoard
      puzzle={puzzle}
      board={board}
      liftedStick={liftedStick}
      interactionDisabled={interactionDisabled}
      touchLockPlaces={touchLockPlaces}
      onlyDraggableStick={onlyDraggableStick}
      onLiftStick={onLiftStick}
      onReleaseStick={onReleaseStick}
      onMoveStick={onMoveStick}
    />,
  );
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "マッチ棒パズル盤面" });
}

function getTarget(name: string): HTMLElement {
  return within(getBoard()).getByRole("button", { name });
}

function getClientPoint(place: MatchstickPlace) {
  const { x, y } = getPlacePose(
    { startBoard, board: startBoard, liftedStick: null },
    place,
  );
  return { clientX: x * PIXELS_PER_UNIT, clientY: y * PIXELS_PER_UNIT };
}

const mouse = {
  pointerId: 1,
  pointerType: "mouse",
  isPrimary: true,
  button: 0,
} as const;

const touch = {
  pointerId: 1,
  pointerType: "touch",
  isPrimary: true,
  button: 0,
} as const;

function tap(place: MatchstickPlace): void {
  const point = { ...touch, ...getClientPoint(place) };
  fireEvent.pointerDown(getBoard(), point);
  fireEvent.pointerUp(getBoard(), point);
}

function dragTo(
  stick: MatchstickPlace,
  end: { clientX: number; clientY: number },
): void {
  const pressed = { ...touch, ...getClientPoint(stick) };
  const moved = { ...touch, ...end };
  fireEvent.pointerDown(getBoard(), pressed);
  fireEvent.pointerMove(getBoard(), moved);
  fireEvent.pointerUp(getBoard(), moved);
}

function getFingerPoint(place: MatchstickPlace) {
  const { clientX, clientY } = getClientPoint(place);
  return { clientX, clientY: clientY + TOUCH_AIM_OFFSET_PX };
}

beforeEach(() => {
  vi.clearAllMocks();
  const frame = getBoardFrame(startBoard);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(
      frame.x * PIXELS_PER_UNIT,
      frame.y * PIXELS_PER_UNIT,
      frame.width * PIXELS_PER_UNIT,
      frame.height * PIXELS_PER_UNIT,
    ),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("MatchstickBoard", () => {
  describe("マウスで遊ぶ場合", () => {
    /** 持った棒と持ち替えを、盤の外の状態と同じように返す。 */
    function StatefulBoard() {
      const [liftedStick, setLiftedStick] = useState<MatchstickPlace | null>(
        null,
      );
      return (
        <MatchstickBoard
          puzzle={puzzle}
          board={startBoard}
          liftedStick={liftedStick}
          interactionDisabled={false}
          onLiftStick={setLiftedStick}
          onReleaseStick={() => setLiftedStick(null)}
          onMoveStick={onMoveStick}
        />
      );
    }

    function click(place: MatchstickPlace): void {
      const point = { ...mouse, ...getClientPoint(place) };
      fireEvent.pointerDown(getBoard(), point);
      fireEvent.pointerUp(getBoard(), point);
    }

    test("引っ張ると、指の上に浮かせずに、離した所に置くこと", () => {
      renderBoard();
      const pressed = { ...mouse, ...getClientPoint(eightTop) };
      const moved = { ...mouse, ...getClientPoint(firstTop) };
      fireEvent.pointerDown(getBoard(), pressed);
      fireEvent.pointerMove(getBoard(), moved);
      fireEvent.pointerUp(getBoard(), moved);

      expect(onMoveStick).toHaveBeenCalledExactlyOnceWith(eightTop, firstTop);
    });

    test("ほかの棒に持ち替えると、その棒にフォーカスを移すこと", () => {
      render(<StatefulBoard />);
      click(eightTop);
      click(eightUpperRight);

      const focusedLabel = document.activeElement?.getAttribute("aria-label");

      expect(focusedLabel).toBe("5文字目 右上の持っている棒");
    });
  });

  describe("引っ張っている途中で、指の動きを取り上げられた場合", () => {
    test("どこにも置かずに、棒を放すこと", () => {
      renderBoard();
      const moved = { ...touch, ...getFingerPoint(firstTop) };
      fireEvent.pointerDown(getBoard(), {
        ...touch,
        ...getClientPoint(eightTop),
      });
      fireEvent.pointerMove(getBoard(), moved);
      fireEvent.pointerCancel(getBoard(), moved);

      expect(onReleaseStick).toHaveBeenCalledOnce();
      expect(onMoveStick).not.toHaveBeenCalled();
    });
  });

  describe("フォーカスが盤の外にあるまま、棒を持っている場合", () => {
    beforeEach(() => {
      renderBoard({ liftedStick: eightTop });
    });

    test("Esc を押すと、棒を放すこと", () => {
      fireEvent.keyDown(document.body, { key: "Escape" });

      expect(onReleaseStick).toHaveBeenCalledOnce();
    });

    test.each(["dialog", "menu"])(
      "上に %s が開いていれば、Esc を押しても棒を放さないこと",
      (role) => {
        render(<div role={role} />);
        fireEvent.keyDown(document.body, { key: "Escape" });

        expect(onReleaseStick).not.toHaveBeenCalled();
      },
    );
  });

  describe("引っ張れる棒を1本に決めた場合", () => {
    beforeEach(() => {
      renderBoard({ onlyDraggableStick: eightUpperRight });
    });

    test("ほかの棒を引っ張ると、押したことだけを知らせ、どこにも置かないこと", () => {
      dragTo(eightTop, getFingerPoint(firstTop));

      expect(onLiftStick).toHaveBeenCalledExactlyOnceWith(eightTop);
      expect(onMoveStick).not.toHaveBeenCalled();
    });

    test("決めた棒を引っ張ると、離した場所に置くこと", () => {
      dragTo(eightUpperRight, getFingerPoint(firstTop));

      expect(onMoveStick).toHaveBeenCalledExactlyOnceWith(
        eightUpperRight,
        firstTop,
      );
    });
  });

  describe("棒を持っていない場合", () => {
    beforeEach(() => {
      renderBoard();
    });

    test("持てる棒を1本ずつボタンにし、最初の棒だけを Tab の止まり先にすること", () => {
      const targets = within(getBoard()).getAllByRole("button");
      const tabStops = targets.filter(({ tabIndex }) => tabIndex === 0);

      expect(targets).toHaveLength(2 + 1 + 2 + 2 + 7);
      expect(
        tabStops.map((target) => target.getAttribute("aria-label")),
      ).toEqual(["1文字目 右上の棒"]);
    });

    test("棒を押すと、その棒を持つこと", () => {
      tap(eightTop);

      expect(onLiftStick).toHaveBeenCalledExactlyOnceWith(eightTop);
      expect(onMoveStick).not.toHaveBeenCalled();
    });

    test("2本目の指では、棒を持たないこと", () => {
      const point = {
        ...touch,
        ...getClientPoint(eightTop),
        pointerId: 2,
        isPrimary: false,
      };
      fireEvent.pointerDown(getBoard(), point);
      fireEvent.pointerUp(getBoard(), point);

      expect(onLiftStick).not.toHaveBeenCalled();
    });

    test("棒を引っ張って置き場所の上で離すと、持って、そこに置くこと", () => {
      dragTo(eightTop, getFingerPoint(firstTop));

      expect(onLiftStick).toHaveBeenCalledExactlyOnceWith(eightTop);
      expect(onMoveStick).toHaveBeenCalledExactlyOnceWith(eightTop, firstTop);
    });

    const minusPlaces = ["parallel", "vertical"] as const;

    test.each(minusPlaces)(
      "棒を引っ張って、指を「−」の %s の置き場所に重ねて離すと、そこに置くこと",
      (slotName) => {
        const place = {
          cellIndex: 1,
          slot: matchstickOperatorSlots.indexOf(slotName),
        };
        dragTo(eightTop, getClientPoint(place));

        expect(onMoveStick).toHaveBeenCalledExactlyOnceWith(eightTop, place);
      },
    );

    test("棒を引っ張って、置き場所の無い所で離すと、棒を放すこと", () => {
      dragTo(eightTop, { clientX: 0, clientY: 900 });

      expect(onReleaseStick).toHaveBeenCalledOnce();
      expect(onMoveStick).not.toHaveBeenCalled();
    });

    test("押すつもりの指が少しぶれても、棒を持ったままにすること", () => {
      const { clientX, clientY } = getClientPoint(eightTop);
      dragTo(eightTop, { clientX, clientY: clientY + 12 });

      expect(onLiftStick).toHaveBeenCalledOnce();
      expect(onReleaseStick).not.toHaveBeenCalled();
      expect(onMoveStick).not.toHaveBeenCalled();
    });

    test.each(["center", "parallel"] as const)(
      "「＝」の %s の棒を引っ張ってから、押した所へ戻して離すと、元に戻すこと",
      (slotName) => {
        const stick = {
          cellIndex: 3,
          slot: matchstickOperatorSlots.indexOf(slotName),
        };
        const start = getClientPoint(stick);
        fireEvent.pointerDown(getBoard(), { ...touch, ...start });
        fireEvent.pointerMove(getBoard(), {
          ...touch,
          clientX: start.clientX + 60,
          clientY: start.clientY + 60,
        });
        fireEvent.pointerMove(getBoard(), { ...touch, ...start });
        fireEvent.pointerUp(getBoard(), { ...touch, ...start });

        expect(onLiftStick).toHaveBeenCalledExactlyOnceWith(stick);
        expect(onReleaseStick).toHaveBeenCalledOnce();
        expect(onMoveStick).not.toHaveBeenCalled();
      },
    );

    test("押しただけで指が離れなければ、何も起きないこと", () => {
      fireEvent.pointerDown(getBoard(), {
        ...touch,
        ...getClientPoint(eightTop),
      });

      expect(onLiftStick).not.toHaveBeenCalled();
    });

    test("選んだ棒を Enter で押すと、その棒を持つこと", () => {
      fireEvent.click(getTarget("2文字目 横の棒"));

      expect(onLiftStick).toHaveBeenCalledExactlyOnceWith(minusStick);
    });

    test("右矢印で、右にある棒へフォーカスを移すこと", () => {
      const minus = getTarget("2文字目 横の棒");
      act(() => minus.focus());
      fireEvent.keyDown(minus, { key: "ArrowRight" });

      const focused = document.activeElement?.getAttribute("aria-label");

      expect(focused).toBe("3文字目 右上の棒");
    });
  });

  describe("棒を持っている場合", () => {
    beforeEach(() => {
      renderBoard({ liftedStick: eightTop });
    });

    test("置ける場所だけをボタンにし、持った棒の元の場所も選べること", () => {
      const names = within(getBoard())
        .getAllByRole("button")
        .map((target) => target.getAttribute("aria-label"));

      expect(names).toHaveLength(5 + 2 + 5 + 1);
      expect(names.every((name) => !name?.endsWith("文字目 上の棒"))).toBe(
        true,
      );
      expect(names).toContain("5文字目 上の持っている棒");
    });

    test("置き場所を押すと、持った棒をそこに置くこと", () => {
      tap(firstTop);

      expect(onMoveStick).toHaveBeenCalledExactlyOnceWith(eightTop, firstTop);
    });

    test("ほかの棒を押すと、その棒に持ち替えること", () => {
      tap(eightUpperRight);

      expect(onLiftStick).toHaveBeenCalledExactlyOnceWith(eightUpperRight);
      expect(onMoveStick).not.toHaveBeenCalled();
    });

    test("Escape で、持った棒を放すこと", () => {
      fireEvent.keyDown(getTarget("5文字目 上の持っている棒"), {
        key: "Escape",
      });

      expect(onReleaseStick).toHaveBeenCalledOnce();
    });

    test("選んだ置き場所を Enter で押すと、持った棒をそこに置くこと", () => {
      fireEvent.click(getTarget("1文字目 上のへこんだ場所"));

      expect(onMoveStick).toHaveBeenCalledExactlyOnceWith(eightTop, firstTop);
    });
  });

  describe("指で画面を送れる所がある場合", () => {
    const { clientX, clientY } = getClientPoint(eightTop);

    beforeEach(() => {
      renderBoard({ touchLockPlaces: [eightTop] });
    });

    test("送れる所から指を縦に動かしても、棒を持たないこと", () => {
      dragTo(eightTop, { clientX, clientY: clientY + 60 });

      expect(onLiftStick).not.toHaveBeenCalled();
    });

    test("送れる所からでも、指を横に動かすと棒を持つこと", () => {
      dragTo(eightTop, { clientX: clientX - 60, clientY });

      expect(onLiftStick).toHaveBeenCalledExactlyOnceWith(eightTop);
    });

    test("送りを止める所からは、指を縦に動かしても棒を持つこと", () => {
      const lock = getBoard().querySelector("[data-matchstick-touch-lock]")!;
      fireEvent.pointerDown(lock, { ...touch, clientX, clientY });
      fireEvent.pointerMove(lock, {
        ...touch,
        clientX,
        clientY: clientY + 60,
      });

      expect(onLiftStick).toHaveBeenCalledExactlyOnceWith(eightTop);
    });
  });

  describe("決められた本数を動かし終えた場合", () => {
    beforeEach(() => {
      renderBoard({ board: movedBoard });
    });

    test("まだ動かしていない棒を引っ張っても、置かないこと", () => {
      dragTo(eightUpperRight, getFingerPoint(eightTop));

      expect(onMoveStick).not.toHaveBeenCalled();
    });

    test("動かした棒は、引っ張って元の場所に戻せること", () => {
      dragTo(firstTop, getFingerPoint(eightTop));

      expect(onMoveStick).toHaveBeenCalledExactlyOnceWith(firstTop, eightTop);
    });
  });

  describe("本数を使い切った後に、ほかの棒を持とうとした場合", () => {
    const animate = vi.fn<Element["animate"]>(
      () => ({ cancel: vi.fn() }) as unknown as Animation,
    );

    function renderRefusals(refusalIds: readonly (number | null)[]) {
      const [first, ...rest] = refusalIds.map((id) => (
        <MatchstickBoard
          key="board"
          puzzle={puzzle}
          board={movedBoard}
          liftedStick={null}
          refusal={id === null ? null : { id, stick: eightUpperRight }}
          interactionDisabled={false}
          onLiftStick={onLiftStick}
          onReleaseStick={onReleaseStick}
          onMoveStick={onMoveStick}
        />
      ));
      const { rerender } = render(first);
      for (const board of rest) {
        rerender(board);
      }
    }

    beforeEach(() => {
      animate.mockClear();
      Element.prototype.animate = animate;
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("押すたびに、その棒を1度揺らすこと", () => {
      renderRefusals([null, 1, 2]);

      const shakeCount = animate.mock.calls.length;

      expect(shakeCount).toBe(2);
    });

    test("開き直したときは、前に押した棒を揺らさないこと", () => {
      renderRefusals([1]);

      const shakeCount = animate.mock.calls.length;

      expect(shakeCount).toBe(0);
    });
  });

  describe("「−」に棒を足した場合", () => {
    const belowMinus: MatchstickPlace = {
      cellIndex: 1,
      slot: matchstickOperatorSlots.indexOf("parallel"),
    };
    const equalsBoard = moveMatchstick(
      puzzle,
      startBoard,
      eightTop,
      belowMinus,
    );
    const animate = vi.fn<Element["animate"]>();

    beforeEach(() => {
      animate.mockClear();
      Element.prototype.animate = animate;
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("2本とも、置く前に見えていた位置から同じだけ滑らせること", () => {
      const props = {
        puzzle,
        interactionDisabled: false,
        onLiftStick,
        onReleaseStick,
        onMoveStick,
      };
      const { rerender } = render(
        <MatchstickBoard
          {...props}
          board={startBoard}
          liftedStick={eightTop}
        />,
      );
      rerender(
        <MatchstickBoard {...props} board={equalsBoard} liftedStick={null} />,
      );

      const starts = animate.mock.calls.map(
        ([keyframes]) => (keyframes as Keyframe[])[0]?.transform,
      );

      expect(starts).toEqual([
        "translate(0px, 0.27px)",
        "translate(0px, 0.27px)",
      ]);
    });
  });

  describe("操作できない場合", () => {
    beforeEach(() => {
      renderBoard({ interactionDisabled: true });
    });

    test("棒を押しても持たず、ボタンも押せないこと", () => {
      tap(eightTop);
      const targets = within(getBoard()).getAllByRole<HTMLButtonElement>(
        "button",
      );

      expect(onLiftStick).not.toHaveBeenCalled();
      expect(targets.every(({ disabled }) => disabled)).toBe(true);
    });
  });
});
