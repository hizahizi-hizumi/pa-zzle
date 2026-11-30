import {
  cleanup,
  fireEvent,
  render as renderWithoutRouter,
  screen,
  within,
} from "@testing-library/react";
import { type ComponentProps, type ReactElement, useState } from "react";
import { MemoryRouter } from "react-router";

import { FUKUMENZAN_DISPLAY_NAME } from "@/games/fukumenzan/display-name";
import {
  createFukumenzanResult,
  type FukumenzanSelection,
} from "@/games/fukumenzan/play/use-fukumenzan-play";
import type { FukumenzanProblem } from "@/games/fukumenzan/problem/problem";
import type { FukumenzanPuzzleState } from "@/games/fukumenzan/puzzle/state";
import type { FukumenzanSessionResult } from "@/games/fukumenzan/session/session";
import { FukumenzanPlay } from "@/games/fukumenzan/ui/FukumenzanPlay";

/** 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。 */
function render(ui: ReactElement) {
  return renderWithoutRouter(ui, { wrapper: MemoryRouter });
}

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, "elementFromPoint");
});

// 文字は B Y K T H の順。
const problem: FukumenzanProblem = { addends: ["BYK", "KTK"], result: "TKHH" };
const emptyState: FukumenzanPuzzleState = {
  placedDigits: [null, null, null, null, null],
  crossedDigits: [[], [], [], [], []],
};
// 基準時間は 105秒。
const performance: FukumenzanSessionResult = {
  elapsedMs: 126_000,
  undoCount: 2,
  restartCount: 1,
  placeCount: 7,
  returnCount: 1,
  crossToggleCount: 12,
};
const result = createFukumenzanResult(performance, {
  letterCount: 5,
  letterCellCount: 10,
  splitCount: 0,
});
const touch = { pointerType: "touch", button: 0, isPrimary: true };

type PlayProps = Omit<
  ComponentProps<typeof FukumenzanPlay>,
  "selection" | "onSelectionChange"
> & { initialSelection?: FukumenzanSelection };

/** 選びは本番と同じく、プレイの状態として画面の外で持って渡す。 */
function PlayWithSelection({ initialSelection = null, ...props }: PlayProps) {
  const [selection, setSelection] = useState(initialSelection);
  return (
    <FukumenzanPlay
      {...props}
      selection={selection}
      onSelectionChange={setSelection}
    />
  );
}

describe("FukumenzanPlay", () => {
  const callbacks = {
    onPlaceDigit: vi.fn(),
    onReturnDigit: vi.fn(),
    onToggleCross: vi.fn(),
    onToggleNotesMode: vi.fn(),
    onUndo: vi.fn(),
    onRestart: vi.fn(),
    onReplay: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    renderSettingsDialog: () => null,
    onStartNewProblem: vi.fn(),
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
  };
  const baseProps: PlayProps = {
    difficulty: "1",
    progress: "playing",
    elapsedMs: performance.elapsedMs,
    result: null,
    recordFeedback: { kind: "none" },
    problem,
    letters: ["B", "Y", "K", "T", "H"],
    puzzleState: emptyState,
    leadingZeroLetters: [],
    miscalculatedColumns: [],
    undoCount: performance.undoCount,
    operation: null,
    notesMode: false,
    canUndo: true,
    canRestart: true,
    ...callbacks,
  };

  function renderPlay(props: Partial<PlayProps>) {
    return render(<PlayWithSelection {...baseProps} {...props} />);
  }

  function getEquation() {
    return within(screen.getByRole("group", { name: "式" }));
  }

  function getCardRow() {
    return within(screen.getByRole("group", { name: "札" }));
  }

  function pressLetter(name: string) {
    fireEvent.click(getEquation().getAllByRole("button", { name })[0]!);
  }

  function pressCard(name: string) {
    fireEvent.click(getCardRow().getByRole("button", { name }));
  }

  /** 指で運んで、指の下の文字の上で離す。 */
  function dragByTouch(source: HTMLElement, target: HTMLElement) {
    document.elementFromPoint = vi.fn((x: number, y: number) =>
      x === 100 && y === 200 ? target : null,
    );
    fireEvent.pointerDown(source, {
      ...touch,
      pointerId: 1,
      clientX: 100,
      clientY: 500,
    });
    fireEvent.pointerMove(source, {
      ...touch,
      pointerId: 1,
      clientX: 100,
      clientY: 300,
    });
    fireEvent.pointerUp(source, {
      ...touch,
      pointerId: 1,
      clientX: 100,
      clientY: 200,
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("完成演出中の場合", () => {
    beforeEach(() => {
      renderPlay({ progress: "clearing", result });
    });

    test("式を見せ、結果画面をまだ出さないこと", () => {
      const equation = screen.queryByRole("group", { name: "式" });
      const resultScreen = screen.queryByRole("region", { name: "プレイ結果" });

      expect(equation).not.toBeNull();
      expect(resultScreen).toBeNull();
    });

    test("札と文字を押しても札を入れる操作を通知しないこと", () => {
      fireEvent.click(getCardRow().getByRole("button", { name: "5 の札" }));
      fireEvent.click(getEquation().getAllByRole("button", { name: "K" })[0]!);

      expect(callbacks.onPlaceDigit).not.toHaveBeenCalled();
    });
  });

  describe.each([
    ["オフ", false],
    ["オン", true],
  ])("文字を選んだまま、メモが%sで完成演出に入った場合", (_, notesMode) => {
    beforeEach(() => {
      renderPlay({
        progress: "clearing",
        result,
        notesMode,
        initialSelection: { kind: "letter", letter: 2 },
      });
    });

    test("数字キーを押しても、札を入れる操作も × の操作も通知しないこと", () => {
      fireEvent.keyDown(document.body, { key: "5" });

      expect([
        callbacks.onPlaceDigit.mock.calls,
        callbacks.onToggleCross.mock.calls,
      ]).toEqual([[], []]);
    });
  });

  describe("式の欄の大きさ", () => {
    test("式の行の数だけ下限のマスを並べる高さを持たせ、収まらないときはプレイの中身を縦に送れること", () => {
      // 足す数2つと答えの3行で、3 × 1.5rem に罫線と余白の 3rem を足す。
      renderPlay({});
      const main = screen.getByRole("main");

      expect([
        main.style.minHeight,
        main.parentElement?.classList.contains("overflow-y-auto"),
        main.parentElement?.contains(screen.getByRole("group", { name: "札" })),
      ]).toEqual(["calc(7.5rem)", true, true]);
    });
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPlay({});
    });

    test("見出しに時間と待ったの回数を表示すること", () => {
      const header = screen.getByRole("heading", {
        name: FUKUMENZAN_DISPLAY_NAME,
      }).parentElement!;
      const metrics = within(header)
        .getAllByText(/^(時間|待った)$/)
        .map(
          (label) => `${label.textContent} ${label.nextSibling?.textContent}`,
        );

      expect(metrics).toEqual(["時間 02:06", "待った 2"]);
    });

    describe("札を運んで指を離した場合", () => {
      beforeEach(() => {
        // 指の下の文字だけを落とし先として返す。描いた札の下（指より上）には文字が無い。
        dragByTouch(
          getCardRow().getByRole("button", { name: "8 の札" }),
          getEquation().getByRole("button", { name: "Y" }),
        );
      });

      test("指の下の文字に札を入れる操作を通知すること", () => {
        expect(callbacks.onPlaceDigit).toHaveBeenCalledWith(1, 8);
      });
    });

    test("札を押してから文字を押すと、その文字に札を入れること", () => {
      pressCard("8 の札");
      pressLetter("K");

      expect(callbacks.onPlaceDigit).toHaveBeenCalledWith(2, 8);
    });

    test("文字を押してから札を押しても、その文字に札を入れ、× は付けないこと", () => {
      pressLetter("K");
      pressCard("8 の札");

      expect([
        callbacks.onPlaceDigit.mock.calls,
        callbacks.onToggleCross.mock.calls,
      ]).toEqual([[[2, 8]], []]);
    });

    test("待ったとメモの切り替えを、本番のナンプレと同じ入力の段のボタンで出し、メモはオフで始めること", () => {
      const notes = screen.getByRole("button", { name: "メモ" });

      expect([
        screen.getByRole<HTMLButtonElement>("button", { name: "待った" })
          .disabled,
        notes.getAttribute("aria-pressed"),
      ]).toEqual([false, null]);
    });

    test("メモを押すと、切り替えを通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "メモ" }));

      expect(callbacks.onToggleNotesMode).toHaveBeenCalledTimes(1);
    });

    describe("札を運ぶ途中で2本目の指を離した場合", () => {
      beforeEach(() => {
        const card = getCardRow().getByRole("button", { name: "8 の札" });
        const otherCard = getCardRow().getByRole("button", { name: "3 の札" });
        document.elementFromPoint = vi.fn(() => null);
        fireEvent.pointerDown(card, {
          ...touch,
          pointerId: 1,
          clientX: 100,
          clientY: 500,
        });
        fireEvent.pointerMove(card, {
          ...touch,
          pointerId: 1,
          clientX: 100,
          clientY: 300,
        });
        fireEvent.pointerDown(otherCard, {
          ...touch,
          pointerId: 2,
          isPrimary: false,
        });
        fireEvent.pointerUp(otherCard, {
          ...touch,
          pointerId: 2,
          isPrimary: false,
        });
        fireEvent.pointerCancel(otherCard, {
          ...touch,
          pointerId: 2,
          isPrimary: false,
        });
      });

      test("1本目の指で運んでいる札を残し、元の場所を薄く描いたままにすること", () => {
        const draggedCards = screen.getAllByText("8");

        // 列に残す薄い姿と、運んでいる札。
        expect(draggedCards).toHaveLength(2);
        expect(callbacks.onPlaceDigit).not.toHaveBeenCalled();
      });
    });
  });

  describe("札の入った文字を選んだ場合", () => {
    beforeEach(() => {
      renderPlay({
        puzzleState: {
          ...emptyState,
          placedDigits: [8, null, null, null, null],
        },
      });
      pressLetter("B に 8");
    });

    test("別の文字を押すと、札をその文字へ移すこと", () => {
      pressLetter("Y");

      expect(callbacks.onPlaceDigit).toHaveBeenCalledWith(1, 8);
    });

    test("札の並びの空いた所を押すと、札を元の所へ戻すこと", () => {
      fireEvent.click(
        getCardRow().getByRole("button", { name: "8 の札の場所" }),
      );

      expect(callbacks.onReturnDigit).toHaveBeenCalledWith(0);
    });

    test("別の札を押すと、その札に入れ替えること", () => {
      pressCard("3 の札");

      expect(callbacks.onPlaceDigit).toHaveBeenCalledWith(0, 3);
    });
  });

  describe("キーボードで操作した場合", () => {
    describe("文字を選んでいる場合", () => {
      beforeEach(() => {
        renderPlay({});
        pressLetter("K");
      });

      test("数字キーを押すと、その札を文字に入れること", () => {
        fireEvent.keyDown(document.body, { key: "8" });

        expect(callbacks.onPlaceDigit.mock.calls).toEqual([[2, 8]]);
      });

      test("Escape を押すと、選びを外すこと", () => {
        fireEvent.keyDown(document.body, { key: "Escape" });
        const pressed = getEquation().queryAllByRole("button", {
          pressed: true,
        });

        expect(pressed).toEqual([]);
      });
    });

    describe("メモがオンで文字を選んでいる場合", () => {
      beforeEach(() => {
        renderPlay({ notesMode: true });
        pressLetter("K");
      });

      test("数字キーを押すと、札を入れずにその文字に × を付け外しすること", () => {
        fireEvent.keyDown(document.body, { key: "3" });

        expect([
          callbacks.onToggleCross.mock.calls,
          callbacks.onPlaceDigit.mock.calls,
        ]).toEqual([[[2, 3]], []]);
      });
    });

    describe("ほかの文字に入っている札がある場合", () => {
      beforeEach(() => {
        renderPlay({
          puzzleState: {
            ...emptyState,
            placedDigits: [8, null, null, null, null],
          },
        });
        pressLetter("K");
      });

      test("その札の数字キーは、押さなかったことにすること", () => {
        fireEvent.keyDown(document.body, { key: "8" });

        expect(callbacks.onPlaceDigit).not.toHaveBeenCalled();
      });
    });

    describe("札の入った文字を選んでいる場合", () => {
      beforeEach(() => {
        renderPlay({
          puzzleState: {
            ...emptyState,
            placedDigits: [null, null, 8, null, null],
          },
        });
        pressLetter("K に 8");
      });

      test.each(["Backspace", "Delete"])(
        "%s を押すと、札を列へ戻すこと",
        (key) => {
          fireEvent.keyDown(document.body, { key });

          expect(callbacks.onReturnDigit.mock.calls).toEqual([[2]]);
        },
      );

      describe("見出しのメニューを開いている場合", () => {
        beforeEach(() => {
          fireEvent.pointerDown(
            screen.getByRole("button", { name: "その他の操作" }),
          );
        });

        test("メニューで押した数字キーと Backspace を、盤面へ流さないこと", () => {
          const menu = screen.getByRole("menu");
          fireEvent.keyDown(menu, { key: "3" });
          fireEvent.keyDown(menu, { key: "Backspace" });

          expect([
            callbacks.onPlaceDigit.mock.calls,
            callbacks.onReturnDigit.mock.calls,
          ]).toEqual([[], []]);
        });
      });
    });
  });

  describe("文字を選んでメモの切り替えを押した場合", () => {
    function pressNotesToggle() {
      const notes = screen.getByRole("button", { name: "メモ" });
      fireEvent.pointerDown(notes);
      fireEvent.click(notes);
    }

    test("メモをオフにしたら、選びを保ち、続けて押した札をその文字に入れること", () => {
      const { rerender } = renderPlay({ notesMode: true });
      pressLetter("K");
      pressNotesToggle();
      rerender(<PlayWithSelection {...baseProps} notesMode={false} />);
      pressCard("8 の札");

      expect([
        callbacks.onToggleNotesMode.mock.calls.length,
        callbacks.onPlaceDigit.mock.calls,
      ]).toEqual([1, [[2, 8]]]);
    });

    test("メモをオンにしたら、選びを保ち、続けて押した札でその文字に × を付けること", () => {
      const { rerender } = renderPlay({ notesMode: false });
      pressLetter("K");
      pressNotesToggle();
      rerender(<PlayWithSelection {...baseProps} notesMode />);
      pressCard("8 の札");

      expect([
        callbacks.onToggleCross.mock.calls,
        callbacks.onPlaceDigit.mock.calls,
      ]).toEqual([[[2, 8]], []]);
    });
  });

  describe("メモの切り替えがオンの場合", () => {
    beforeEach(() => {
      renderPlay({ notesMode: true });
    });

    test("メモのボタンを押した状態で見せること", () => {
      expect(
        screen
          .getByRole("button", { name: "メモ" })
          .getAttribute("aria-pressed"),
      ).toBe("true");
    });

    test("文字を押してから札を押すと、× を付け外しし、札は入れないこと", () => {
      pressLetter("K");
      pressCard("8 の札");
      pressCard("3 の札");

      expect([
        callbacks.onToggleCross.mock.calls,
        callbacks.onPlaceDigit.mock.calls,
      ]).toEqual([
        [
          [2, 8],
          [2, 3],
        ],
        [],
      ]);
    });

    test("札を押してから文字を押すと、× を付け外しし、その文字を選ぶこと", () => {
      pressCard("8 の札");
      pressLetter("K");

      expect([
        callbacks.onToggleCross.mock.calls,
        callbacks.onPlaceDigit.mock.calls,
        getEquation()
          .getAllByRole("button", { pressed: true })
          .map((tile) => tile.getAttribute("aria-label")),
      ]).toEqual([[[2, 8]], [], ["K", "K", "K", "K"]]);
    });

    test("札を文字へ運ぶと、札を入れること", () => {
      dragByTouch(
        getCardRow().getByRole("button", { name: "8 の札" }),
        getEquation().getByRole("button", { name: "Y" }),
      );

      expect(callbacks.onPlaceDigit).toHaveBeenCalledWith(1, 8);
    });
  });

  describe("× を付けた空の文字がある場合", () => {
    beforeEach(() => {
      renderPlay({
        puzzleState: { ...emptyState, crossedDigits: [[0, 7], [], [], [], []] },
      });
    });

    test("選んでいないときも、式のマスに残りの候補の数を示すこと", () => {
      const tile = getEquation().getByRole("button", { name: "B（候補 8）" });

      expect(tile.textContent).toBe("B8");
    });
  });

  describe("文字を選んだ場合", () => {
    beforeEach(() => {
      renderPlay({});
      fireEvent.click(getEquation().getAllByRole("button", { name: "K" })[0]!);
    });

    test("プレイの中身で式と札の列の外を押すと、選びを外すこと", () => {
      fireEvent.pointerDown(screen.getByRole("main"));

      expect(getEquation().queryAllByRole("button", { pressed: true })).toEqual(
        [],
      );
    });

    test("縦に続く同じ文字のマスは、間の辺を描かずに1つの輪郭で囲むこと", () => {
      // BYK と KTK の一の位の K は縦に続き、答えの K は罫線をはさむので続かない。
      const frames = getEquation()
        .getAllByRole("button", { pressed: true })
        .map((tile) => {
          const { style } = tile.querySelector<HTMLElement>(
            "span[style*='border-top-width']",
          )!;
          return [style.borderTopWidth, style.borderBottomWidth];
        });

      expect(frames).toEqual([
        ["3px", "0px"],
        ["3px", "3px"],
        ["0px", "3px"],
        ["3px", "3px"],
      ]);
    });

    test("見出しのメニューを押しても、選びを保ち、続けて押した札をその文字に入れること", () => {
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
      );
      fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
      pressCard("8 の札");

      expect(callbacks.onPlaceDigit.mock.calls).toEqual([[2, 8]]);
    });

    test("遊び方などプレイ画面の外に描かれた所を押しても、選びを保つこと", () => {
      fireEvent.pointerDown(document.body);

      expect(
        getEquation().getAllByRole("button", { pressed: true }).length,
      ).toBeGreaterThan(0);
    });

    test("札の列を押しても、選びを外さないこと", () => {
      fireEvent.pointerDown(
        getCardRow().getByRole("button", { name: "2 の札" }),
      );

      expect(
        getEquation().getAllByRole("button", { pressed: true }).length,
      ).toBeGreaterThan(0);
    });
  });

  describe("× の付いた文字を選んだ状態を受けた場合", () => {
    test("その文字を選び、札の上に付いた × を見せること", () => {
      renderPlay({
        puzzleState: { ...emptyState, crossedDigits: [[], [], [2], [], []] },
        notesMode: true,
        initialSelection: { kind: "letter", letter: 2 },
      });
      const selectedTiles = getEquation()
        .getAllByRole("button", { pressed: true })
        .map((tile) => tile.getAttribute("aria-label"));
      const crossedCard = getCardRow().queryByRole("button", {
        name: "2 の札（×）",
      });

      expect(selectedTiles).toEqual([
        "K（候補 9）",
        "K（候補 9）",
        "K（候補 9）",
        "K（候補 9）",
      ]);
      expect(crossedCard).not.toBeNull();
    });
  });
});
