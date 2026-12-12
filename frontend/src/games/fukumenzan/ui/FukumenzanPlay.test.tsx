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
import type { FukumenzanSelection } from "@/games/fukumenzan/play/fukumenzan-play-state";
import { createFukumenzanResult } from "@/games/fukumenzan/play/use-fukumenzan-play";
import type { FukumenzanProblem } from "@/games/fukumenzan/problem/problem";
import type { FukumenzanPuzzleState } from "@/games/fukumenzan/puzzle/state";
import type { FukumenzanSessionResult } from "@/games/fukumenzan/session/session";
import { FukumenzanPlay } from "@/games/fukumenzan/ui/FukumenzanPlay";
import { fukumenzanToneClassNames } from "@/games/fukumenzan/ui/fukumenzan-tone";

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
  candidateDigits: [[], [], [], [], []],
};
// 基準時間は 105秒。
const performance: FukumenzanSessionResult = {
  elapsedMs: 126_000,
  undoCount: 2,
  restartCount: 1,
  placeCount: 7,
  returnCount: 1,
  noteToggleCount: 12,
};
const result = createFukumenzanResult(performance, {
  letterCount: 5,
  letterCellCount: 10,
  splitCount: 0,
});
const touch = { pointerType: "touch", button: 0, isPrimary: true };

/** 要素の中に、クラスを全部持つ要素があるか。 */
function hasClassTokens(element: Element, classNames: string): boolean {
  const selector = classNames
    .split(" ")
    .map((token) => `[class~="${token}"]`)
    .join("");
  return element.querySelector(selector) !== null;
}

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
    onToggleCandidate: vi.fn(),
    onToggleNotesMode: vi.fn(),
    onUndo: vi.fn(),
    onRestart: vi.fn(),
    onReplay: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    renderSettingsDialog: () => null,
    onStartNewProblem: vi.fn(),
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
    onOpenHowToPlay: vi.fn(),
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
  });

  describe("札を選んだまま完成演出に入った場合", () => {
    beforeEach(() => {
      renderPlay({
        progress: "clearing",
        result,
        initialSelection: { kind: "card", digit: 5 },
      });
    });

    test("文字を押しても札を入れる操作を通知しないこと", () => {
      pressLetter("K");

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

    test("数字キーを押しても、札を入れる操作も候補の操作も通知しないこと", () => {
      fireEvent.keyDown(document.body, { key: "5" });

      expect(callbacks.onPlaceDigit).not.toHaveBeenCalled();
      expect(callbacks.onToggleCandidate).not.toHaveBeenCalled();
    });
  });

  describe("式の欄の大きさ", () => {
    beforeEach(() => {
      renderPlay({});
    });

    test("式の行の数だけ下限のマスを並べる高さを持たせ、収まらないときはプレイの中身を縦に送れること", () => {
      // 足す数2つと答えの3行で、3 × 1.5rem に罫線と余白の 3rem を足す。
      const main = screen.getByRole("main");

      const minHeight = main.style.minHeight;
      const scrollable =
        main.parentElement?.classList.contains("overflow-y-auto");
      const scrollsCards = main.parentElement?.contains(
        screen.getByRole("group", { name: "札" }),
      );

      expect(minHeight).toBe("calc(7.5rem)");
      expect(scrollable).toBe(true);
      expect(scrollsCards).toBe(true);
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

    describe("その他の操作を開いた場合", () => {
      beforeEach(() => {
        fireEvent.pointerDown(
          screen.getByRole("button", { name: "その他の操作" }),
        );
      });

      const menuCases = [
        ["盤面を戻す", callbacks.onRestart],
        ["リセット", callbacks.onReplay],
      ] as const;

      test.each(menuCases)(
        "%sを押すと、それを通知すること",
        (name, callback) => {
          fireEvent.click(screen.getByRole("menuitem", { name }));

          expect(callback).toHaveBeenCalledOnce();
        },
      );
    });

    test("待ったとメモの切り替えを入力の段のボタンで出し、メモはオフで始めること", () => {
      const undoDisabled = screen.getByRole<HTMLButtonElement>("button", {
        name: "待った",
      }).disabled;
      const notesPressed = screen
        .getByRole("button", { name: "メモ" })
        .getAttribute("aria-pressed");

      expect(undoDisabled).toBe(false);
      expect(notesPressed).toBeNull();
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

  describe("札を選んだ場合", () => {
    beforeEach(() => {
      renderPlay({ initialSelection: { kind: "card", digit: 8 } });
    });

    test("文字を押すと、その文字に札を入れること", () => {
      pressLetter("K");

      expect(callbacks.onPlaceDigit).toHaveBeenCalledWith(2, 8);
    });
  });

  describe("空の文字を選んだ場合", () => {
    beforeEach(() => {
      renderPlay({ initialSelection: { kind: "letter", letter: 2 } });
    });

    test("札を押すと、その文字に札を入れ、候補は書かないこと", () => {
      pressCard("8 の札");

      expect(callbacks.onPlaceDigit.mock.calls).toEqual([[2, 8]]);
      expect(callbacks.onToggleCandidate).not.toHaveBeenCalled();
    });
  });

  describe("札の入った文字を選んだ場合", () => {
    beforeEach(() => {
      renderPlay({
        puzzleState: {
          ...emptyState,
          placedDigits: [8, null, null, null, null],
        },
        initialSelection: { kind: "letter", letter: 0 },
      });
    });

    test("別の文字を押すと、札は移さず、選びをその文字へ移すこと", () => {
      pressLetter("Y");

      const selected = getEquation()
        .getAllByRole("button", { pressed: true })
        .map((tile) => tile.getAttribute("aria-label"));

      expect(callbacks.onPlaceDigit).not.toHaveBeenCalled();
      expect(selected).toEqual(["Y"]);
    });

    test("札を別の文字へ運ぶと、札をその文字へ移すこと", () => {
      dragByTouch(
        getEquation().getByRole("button", { name: "B に 8" }),
        getEquation().getByRole("button", { name: "Y" }),
      );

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
        renderPlay({ initialSelection: { kind: "letter", letter: 2 } });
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
        renderPlay({
          notesMode: true,
          initialSelection: { kind: "letter", letter: 2 },
        });
      });

      test("数字キーを押すと、札を入れずにその文字に候補を書くこと", () => {
        fireEvent.keyDown(document.body, { key: "3" });

        expect(callbacks.onToggleCandidate.mock.calls).toEqual([[2, 3]]);
        expect(callbacks.onPlaceDigit).not.toHaveBeenCalled();
      });
    });

    describe("ほかの文字に入っている札がある場合", () => {
      beforeEach(() => {
        renderPlay({
          puzzleState: {
            ...emptyState,
            placedDigits: [8, null, null, null, null],
          },
          initialSelection: { kind: "letter", letter: 2 },
        });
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
          initialSelection: { kind: "letter", letter: 2 },
        });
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

        test.each(["3", "Backspace"])(
          "メニューで押した %s を、盤面へ流さないこと",
          (key) => {
            fireEvent.keyDown(screen.getByRole("menu"), { key });

            expect(callbacks.onPlaceDigit).not.toHaveBeenCalled();
            expect(callbacks.onReturnDigit).not.toHaveBeenCalled();
          },
        );

        test("メニューで押した Escape で、選びを外さないこと", () => {
          fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });

          // メニューが閉じ切る前は、メニューの外が支援技術から隠れているので、隠れた要素も探す。
          const selected = within(
            screen.getByRole("group", { name: "式", hidden: true }),
          ).getAllByRole("button", { pressed: true, hidden: true }).length;

          expect(selected).toBe(4);
        });
      });
    });
  });

  describe.each([
    ["オン", true],
    ["オフ", false],
  ])("メモが%sで文字を選んだ場合", (_, notesMode) => {
    beforeEach(() => {
      renderPlay({
        notesMode,
        initialSelection: { kind: "letter", letter: 2 },
      });
    });

    test("メモの切り替えを押すと、切り替えを通知し、選びを保つこと", () => {
      const notes = screen.getByRole("button", { name: "メモ" });
      fireEvent.pointerDown(notes);
      fireEvent.click(notes);

      const selected = getEquation()
        .getAllByRole("button", { pressed: true })
        .map((tile) => tile.getAttribute("aria-label"));

      expect(callbacks.onToggleNotesMode).toHaveBeenCalledOnce();
      expect(selected).toEqual(Array(4).fill("K"));
    });
  });

  describe("メモの切り替えがオンの場合", () => {
    beforeEach(() => {
      renderPlay({ notesMode: true });
    });

    test("メモのボタンを押した状態で見せること", () => {
      const pressed = screen
        .getByRole("button", { name: "メモ" })
        .getAttribute("aria-pressed");

      expect(pressed).toBe("true");
    });

    test("札を、刷った面でなく点線の縁の鉛筆の数字で描くこと", () => {
      const card = getCardRow().getByRole("button", { name: "8 の札" });

      const pencil = hasClassTokens(card, "border-dashed font-medium");
      const printed = hasClassTokens(card, "border-2 font-semibold");

      expect(pencil).toBe(true);
      expect(printed).toBe(false);
    });

    test("札を文字へ運ぶと、札を入れること", () => {
      dragByTouch(
        getCardRow().getByRole("button", { name: "8 の札" }),
        getEquation().getByRole("button", { name: "Y" }),
      );

      expect(callbacks.onPlaceDigit).toHaveBeenCalledWith(1, 8);
    });
  });

  describe("メモがオンで空の文字を選んだ場合", () => {
    beforeEach(() => {
      renderPlay({
        notesMode: true,
        initialSelection: { kind: "letter", letter: 2 },
      });
    });

    test("札を押すと、候補を書くか消し、札は入れず、続けて書けるよう文字を選んだままにすること", () => {
      pressCard("8 の札");

      const selected = getEquation()
        .getAllByRole("button", { pressed: true })
        .map((tile) => tile.getAttribute("aria-label"));

      expect(callbacks.onToggleCandidate.mock.calls).toEqual([[2, 8]]);
      expect(callbacks.onPlaceDigit).not.toHaveBeenCalled();
      expect(selected).toEqual(Array(4).fill("K"));
    });
  });

  describe("メモがオンで札を選んだ場合", () => {
    beforeEach(() => {
      renderPlay({
        notesMode: true,
        initialSelection: { kind: "card", digit: 8 },
      });
    });

    test("文字を押すと、候補を書き、続けてほかの文字にも書けるよう札を選んだままにすること", () => {
      pressLetter("K");

      const cardPressed = getCardRow()
        .getByRole("button", { name: "8 の札" })
        .getAttribute("aria-pressed");

      expect(callbacks.onToggleCandidate.mock.calls).toEqual([[2, 8]]);
      expect(callbacks.onPlaceDigit).not.toHaveBeenCalled();
      expect(cardPressed).toBe("true");
    });
  });

  describe("空の文字に候補を書いてある場合", () => {
    beforeEach(() => {
      renderPlay({
        puzzleState: {
          ...emptyState,
          placedDigits: [null, null, null, 7, null],
          candidateDigits: [[], [], [0, 2, 4, 5, 7, 8], [], []],
        },
      });
    });

    test("選んでいないときも、その文字の全部のマスに候補を小さい順に書くこと", () => {
      const tiles = getEquation().getAllByRole("button", {
        name: "K（候補 0 2 4 5 7 8）",
      });

      expect(tiles.map((tile) => tile.textContent)).toEqual(
        Array(4).fill("K024578"),
      );
    });

    test("5つを超える候補は、2段に分けて書くこと", () => {
      const [tile] = getEquation().getAllByRole("button", {
        name: "K（候補 0 2 4 5 7 8）",
      });
      const rows = [...tile!.querySelectorAll("[data-fukumenzan-candidate]")]
        .map((mark) => mark.parentElement)
        .filter((row, index, all) => all.indexOf(row) === index)
        .map((row) => row?.textContent);

      expect(rows).toEqual(["024", "578"]);
    });

    test("ほかの文字に入っている数字の候補だけを、打ち消し線を引かずに淡く描くこと", () => {
      const [tile] = getEquation().getAllByRole("button", {
        name: "K（候補 0 2 4 5 7 8）",
      });
      const marks = [...tile!.querySelectorAll("[data-fukumenzan-candidate]")];
      const used = marks
        .filter((mark) => mark.hasAttribute("data-fukumenzan-used"))
        .map((mark) => mark.textContent);
      const struck = marks.filter((mark) =>
        mark.classList.contains("line-through"),
      );

      expect(used).toEqual(["7"]);
      expect(struck).toEqual([]);
    });

    test("候補のある文字は上寄りに小さく書き、候補の無い文字はマスの中央に元の大きさで書くこと", () => {
      const [written] = getEquation().getAllByRole("button", {
        name: "K（候補 0 2 4 5 7 8）",
      });
      const [plain] = getEquation().getAllByRole("button", { name: "B" });

      expect([
        written!.firstElementChild?.classList.contains("[font-size:42cqh]"),
        written!.firstElementChild?.classList.contains("top-[4%]"),
        plain!.firstElementChild?.classList.contains("[font-size:58cqh]"),
        plain!.firstElementChild?.classList.contains("absolute"),
      ]).toEqual([true, true, true, false]);
    });
  });

  describe("メモがオンで、札の入った文字を選んだ場合", () => {
    beforeEach(() => {
      renderPlay({
        notesMode: true,
        puzzleState: {
          ...emptyState,
          placedDigits: [8, null, null, null, null],
        },
        initialSelection: { kind: "letter", letter: 0 },
      });
    });

    test("候補を書けないので、列の札を押せない姿にし、押しても何もしないこと", () => {
      const card = getCardRow().getByRole("button", { name: "3 の札" });
      fireEvent.click(card);

      const disabled = card.getAttribute("aria-disabled");
      const faded = card.firstElementChild?.classList.contains("opacity-35");

      expect(disabled).toBe("true");
      expect(faded).toBe(true);
      expect(callbacks.onToggleCandidate).not.toHaveBeenCalled();
      expect(callbacks.onPlaceDigit).not.toHaveBeenCalled();
    });

    test("空の文字に選びを移すと、列の札をまた押せる姿に戻すこと", () => {
      pressLetter("K");

      const card = getCardRow().getByRole("button", { name: "3 の札" });
      const disabled = card.getAttribute("aria-disabled");
      const faded = card.firstElementChild?.classList.contains("opacity-35");

      expect(disabled).toBe("false");
      expect(faded).toBe(false);
    });
  });

  describe("メモがオンで、ほかの文字に入っている数字がある場合", () => {
    beforeEach(() => {
      renderPlay({
        notesMode: true,
        puzzleState: {
          ...emptyState,
          placedDigits: [8, null, null, null, null],
          candidateDigits: [[], [], [8], [], []],
        },
        initialSelection: { kind: "letter", letter: 2 },
      });
    });

    test("空いた所に淡く数字を書き、押すと選んだ文字のその数字の候補を消すこと", () => {
      const slot = getCardRow().getByRole("button", {
        name: "8 の札の場所（候補に書いた）",
      });
      const shown = slot.querySelector(".opacity-30")?.textContent;
      fireEvent.click(slot);

      expect(shown).toBe("8");
      expect(callbacks.onToggleCandidate.mock.calls).toEqual([[2, 8]]);
      expect(callbacks.onReturnDigit).not.toHaveBeenCalled();
    });

    test("その数字のキーを押すと、選んだ文字のその数字の候補を消すこと", () => {
      fireEvent.keyDown(document.body, { key: "8" });

      expect(callbacks.onToggleCandidate.mock.calls).toEqual([[2, 8]]);
    });
  });

  describe("文字を選んだ場合", () => {
    beforeEach(() => {
      renderPlay({ initialSelection: { kind: "letter", letter: 2 } });
    });

    function countSelectedTiles(): number {
      return getEquation().queryAllByRole("button", { pressed: true }).length;
    }

    test("プレイの中身で式と札の列の外を押すと、選びを外すこと", () => {
      fireEvent.pointerDown(screen.getByRole("main"));

      const selected = countSelectedTiles();

      expect(selected).toBe(0);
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

    test("見出しのメニューを押しても、選びを保つこと", () => {
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
      );

      // 開いたメニューの外は支援技術から隠れるので、隠れた要素も探す。
      const selected = within(
        screen.getByRole("group", { name: "式", hidden: true }),
      ).getAllByRole("button", { pressed: true, hidden: true }).length;

      expect(selected).toBe(4);
    });

    test("遊び方などプレイ画面の外に描かれた所を押しても、選びを保つこと", () => {
      fireEvent.pointerDown(document.body);

      const selected = countSelectedTiles();

      expect(selected).toBe(4);
    });

    test("札の列を押しても、選びを外さないこと", () => {
      fireEvent.pointerDown(
        getCardRow().getByRole("button", { name: "2 の札" }),
      );

      const selected = countSelectedTiles();

      expect(selected).toBe(4);
    });
  });

  describe("メモがオンで、候補を書いた文字を選んだ状態を受けた場合", () => {
    beforeEach(() => {
      renderPlay({
        puzzleState: { ...emptyState, candidateDigits: [[], [], [2], [], []] },
        notesMode: true,
        initialSelection: { kind: "letter", letter: 2 },
      });
    });

    test("その文字を選び、書いた候補の札に盤面の候補と同じ地を敷くこと", () => {
      const selectedTiles = getEquation()
        .getAllByRole("button", { pressed: true })
        .map((tile) => tile.getAttribute("aria-label"));
      const writtenCard = getCardRow().getByRole("button", {
        name: "2 の札（候補に書いた）",
      });

      expect(selectedTiles).toEqual(Array(4).fill("K（候補 2）"));
      expect(
        hasClassTokens(writtenCard, fukumenzanToneClassNames.candidateFill),
      ).toBe(true);
    });
  });
});
