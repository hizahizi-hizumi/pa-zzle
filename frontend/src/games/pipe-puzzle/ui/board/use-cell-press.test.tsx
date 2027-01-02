import {
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { useCellPress } from "@/games/pipe-puzzle/ui/board/use-cell-press";

const CELL_SIZE_PX = 44;

type CellRowProps = {
  onPressCell: (cellIndex: number) => void;
  onSecondaryPressCell?: (cellIndex: number) => void;
};

/** 横に2つ並べたマス。 */
function CellRow(callbacks: CellRowProps) {
  const { getCellPressHandlers } = useCellPress(callbacks);
  return [0, 1].map((cellIndex) => (
    <button
      key={cellIndex}
      type="button"
      ref={(element) => {
        if (element) {
          element.getBoundingClientRect = () =>
            new DOMRect(
              cellIndex * CELL_SIZE_PX,
              0,
              CELL_SIZE_PX,
              CELL_SIZE_PX,
            );
        }
      }}
      {...getCellPressHandlers(cellIndex)}
    >
      {cellIndex}
    </button>
  ));
}

type PointerEventName =
  | "pointerDown"
  | "pointerMove"
  | "pointerUp"
  | "pointerCancel";

type TouchInput = {
  x: number;
  atMs: number;
  pointerId?: number;
  pointerType?: "touch" | "pen";
};

describe("useCellPress", () => {
  const onPressCell = vi.fn<(cellIndex: number) => void>();
  const onSecondaryPressCell = vi.fn<(cellIndex: number) => void>();

  function touch(
    name: PointerEventName,
    cellIndex: number,
    { x, atMs, pointerId = 1, pointerType = "touch" }: TouchInput,
  ): void {
    const cell = screen.getByText(String(cellIndex));
    const event = createEvent[name](cell, {
      pointerType,
      pointerId,
      clientX: x,
      clientY: CELL_SIZE_PX / 2,
    });
    Object.defineProperty(event, "timeStamp", { value: atMs });
    fireEvent(cell, event);
  }

  function tap(cellIndex: number, input: TouchInput): void {
    touch("pointerDown", cellIndex, input);
    touch("pointerUp", cellIndex, { ...input, atMs: input.atMs + 50 });
  }

  beforeEach(() => {
    onPressCell.mockClear();
    onSecondaryPressCell.mockClear();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  describe("長押しを受ける盤の場合", () => {
    beforeEach(() => {
      render(
        <CellRow
          onPressCell={onPressCell}
          onSecondaryPressCell={onSecondaryPressCell}
        />,
      );
    });

    test("前の指を離す前に次のマスへ触れても、2つとも押した順に知らせること", () => {
      touch("pointerDown", 0, { x: 10, atMs: 1_000 });
      touch("pointerDown", 1, { x: 60, atMs: 1_050, pointerId: 2 });
      touch("pointerUp", 0, { x: 10, atMs: 1_080 });
      touch("pointerUp", 1, { x: 60, atMs: 1_120, pointerId: 2 });

      expect(onPressCell.mock.calls).toEqual([[0], [1]]);
    });

    test("同じマスの中で指がずれて離れても、押したことにすること", () => {
      touch("pointerDown", 0, { x: 4, atMs: 1_000 });
      touch("pointerMove", 0, { x: 40, atMs: 1_050 });
      touch("pointerUp", 0, { x: 40, atMs: 1_100 });

      expect(onPressCell).toHaveBeenCalledExactlyOnceWith(0);
    });

    const repeatedCases = [
      ["300ms 以内に12px 以内", { x: 50, atMs: 1_300 }, [[0], [0]]],
      ["300ms 以内に12px より離れた所", { x: 53, atMs: 1_300 }, [[0], [1]]],
      ["300ms より後に12px 以内", { x: 50, atMs: 1_301 }, [[0], [1]]],
    ] as const;

    test.each(repeatedCases)(
      "続けて%sの隣のマスを押したときに、どちらのマスを押したかを決めること",
      (_, second, expected) => {
        tap(0, { x: 40, atMs: 1_000 });
        tap(1, second);

        expect(onPressCell.mock.calls).toEqual(expected);
      },
    );

    test("長押しでは、離す前に1回だけ知らせ、離しても押したことにしないこと", () => {
      touch("pointerDown", 0, { x: 10, atMs: 1_000 });
      vi.advanceTimersByTime(450);
      const calledWhileHeld = onSecondaryPressCell.mock.calls.length;
      touch("pointerUp", 0, { x: 10, atMs: 1_700 });

      expect(calledWhileHeld).toBe(1);
      expect(onSecondaryPressCell).toHaveBeenCalledExactlyOnceWith(0);
      expect(onPressCell).not.toHaveBeenCalled();
    });

    const interruptedCases = [
      ["早く離した", "pointerUp", 10],
      ["マスの外へずれた", "pointerMove", 60],
      ["ブラウザに取られた", "pointerCancel", 10],
    ] as const;

    test.each(interruptedCases)(
      "%s指では、長押しを知らせないこと",
      (_, name, x) => {
        touch("pointerDown", 0, { x: 10, atMs: 1_000 });
        touch(name, 0, { x, atMs: 1_200 });
        vi.advanceTimersByTime(450);

        expect(onSecondaryPressCell).not.toHaveBeenCalled();
      },
    );

    const previousFingerCases = [
      ["離れて", "pointerUp", 10],
      ["マスの外へずれて", "pointerMove", 100],
      ["ブラウザに取られて", "pointerCancel", 10],
    ] as const;

    test.each(previousFingerCases)(
      "前の指が%sも、次の指の長押しを1回知らせ、離しても押したことにしないこと",
      (_, name, x) => {
        const next = { x: 60, pointerId: 2 };
        touch("pointerDown", 0, { x: 10, atMs: 1_000 });
        touch("pointerDown", 1, { ...next, atMs: 1_100 });
        touch(name, 0, { x, atMs: 1_200 });
        vi.advanceTimersByTime(450);
        touch("pointerUp", 1, { ...next, atMs: 1_700 });

        expect(onSecondaryPressCell).toHaveBeenCalledExactlyOnceWith(1);
        expect(onPressCell.mock.calls).toEqual([[0]]);
      },
    );

    describe("ペンのとき", () => {
      const pen = { x: 10, pointerType: "pen" } as const;

      test("長押しを知らせた後に届く contextmenu では、メニューを出さず、もう一度知らせないこと", () => {
        touch("pointerDown", 0, { ...pen, atMs: 1_000 });
        vi.advanceTimersByTime(450);
        const menuAllowed = fireEvent.contextMenu(screen.getByText("0"));
        touch("pointerUp", 0, { ...pen, atMs: 1_700 });

        expect(menuAllowed).toBe(false);
        expect(onSecondaryPressCell).toHaveBeenCalledExactlyOnceWith(0);
        expect(onPressCell).not.toHaveBeenCalled();
      });

      test("長押しより先に contextmenu が届いたら、そこで1回だけ知らせ、離しても押したことにしないこと", () => {
        touch("pointerDown", 0, { ...pen, atMs: 1_000 });
        fireEvent.contextMenu(screen.getByText("0"));
        vi.advanceTimersByTime(450);
        touch("pointerUp", 0, { ...pen, atMs: 1_700 });

        expect(onSecondaryPressCell).toHaveBeenCalledExactlyOnceWith(0);
        expect(onPressCell).not.toHaveBeenCalled();
      });
    });

    test("右クリックを知らせ、ブラウザのメニューを出さないこと", () => {
      const cell = screen.getByText("1");
      fireEvent.pointerDown(cell, { pointerType: "mouse", button: 2 });
      const menuAllowed = fireEvent.contextMenu(cell);

      expect(menuAllowed).toBe(false);
      expect(onSecondaryPressCell).toHaveBeenCalledExactlyOnceWith(1);
      expect(onPressCell).not.toHaveBeenCalled();
    });

    describe("マウスのとき", () => {
      const mouse = { pointerType: "mouse", button: 0 };
      // キーボードからの click と違い、押した回数を持つ。
      const click = { detail: 1 };

      test("長押しでは、離す前に1回だけ知らせ、離しても押したことにしないこと", () => {
        const cell = screen.getByText("0");
        fireEvent.pointerDown(cell, mouse);
        vi.advanceTimersByTime(450);
        const calledWhileHeld = onSecondaryPressCell.mock.calls.length;
        fireEvent.pointerUp(cell, mouse);
        fireEvent.click(cell, click);

        expect(calledWhileHeld).toBe(1);
        expect(onSecondaryPressCell).toHaveBeenCalledExactlyOnceWith(0);
        expect(onPressCell).not.toHaveBeenCalled();
      });

      test("長押しの次のクリックを、押したことにすること", () => {
        const cell = screen.getByText("0");
        fireEvent.pointerDown(cell, mouse);
        vi.advanceTimersByTime(450);
        fireEvent.pointerUp(cell, mouse);
        fireEvent.click(cell, click);
        fireEvent.pointerDown(cell, mouse);
        fireEvent.pointerUp(cell, mouse);
        fireEvent.click(cell, click);

        expect(onPressCell).toHaveBeenCalledExactlyOnceWith(0);
      });

      test("長押しの途中でマスの外へ出たら、知らせないこと", () => {
        const cell = screen.getByText("0");
        fireEvent.pointerDown(cell, mouse);
        fireEvent.pointerLeave(cell, mouse);
        vi.advanceTimersByTime(450);

        expect(onSecondaryPressCell).not.toHaveBeenCalled();
      });

      test("左ボタンの押しに続く contextmenu では、1回だけ知らせること", () => {
        const cell = screen.getByText("0");
        fireEvent.pointerDown(cell, { ...mouse, ctrlKey: true });
        fireEvent.contextMenu(cell);
        vi.advanceTimersByTime(450);

        expect(onSecondaryPressCell).toHaveBeenCalledExactlyOnceWith(0);
      });
    });

    test("長押しの間に届く contextmenu を、右クリックと取り違えないこと", () => {
      touch("pointerDown", 0, { x: 10, atMs: 1_000 });
      fireEvent.contextMenu(screen.getByText("0"));

      expect(onSecondaryPressCell).not.toHaveBeenCalled();
    });
  });

  describe("長押しを受けない盤の場合", () => {
    beforeEach(() => {
      render(<CellRow onPressCell={onPressCell} />);
    });

    test("長く押しても、離したときに押したことにすること", () => {
      touch("pointerDown", 0, { x: 10, atMs: 1_000 });
      vi.advanceTimersByTime(450);
      touch("pointerUp", 0, { x: 10, atMs: 1_700 });

      expect(onPressCell).toHaveBeenCalledExactlyOnceWith(0);
    });
  });
});
