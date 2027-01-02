import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { createNumberPyramidResult } from "@/games/number-pyramid/play/use-number-pyramid-play";
import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidDigit } from "@/games/number-pyramid/puzzle/number-entry";
import { findNumberPyramidViolations } from "@/games/number-pyramid/puzzle/rules";
import type { NumberPyramidInputMode } from "@/games/number-pyramid/session/session";
import { NumberPyramidPlay } from "@/games/number-pyramid/ui/NumberPyramidPlay";
import type { GameProgress } from "@/games/play";

const clues = parseNumberPyramidBoard([".", "12 .", ". . 5", "5 . . ."]);
const board = parseNumberPyramidBoard([".", "12 .", ". . 5", "5 3 . ."]);
const solved = parseNumberPyramidBoard(["21", "12 9", "8 4 5", "5 3 1 4"]);
const noMemo = { numbers: [], draft: null };
const memos = clues.cells.map((_, cellIndex) =>
  cellIndex === 2 ? { numbers: [1, 2], draft: null } : noMemo,
);
const result = createNumberPyramidResult(
  { elapsedMs: 80_000, correctionCount: 2, undoCount: 3, restartCount: 0 },
  {
    readingCount: 1,
    triedCount: 10,
    sumCount: 3,
    enteredCellCount: 4,
    keyPressCount: 30,
  },
);

afterEach(cleanup);

describe("NumberPyramidPlay", () => {
  const callbacks = {
    onSelectCell: vi.fn(),
    onInputDigit: vi.fn(),
    onErase: vi.fn(),
    onToggleMemoInput: vi.fn(),
    onUndo: vi.fn(),
    onRestart: vi.fn(),
    onReplay: vi.fn(),
    onStartNewProblem: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    renderSettingsDialog: () => null,
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
    onOpenHowToPlay: vi.fn(),
  };

  function renderPlay({
    progress = "playing",
    selectedCellIndex = 1,
    inputMode = "value",
    inputDigits = [1, 2, 3, 4, 5, 6, 7, 8, 9],
  }: {
    progress?: GameProgress;
    selectedCellIndex?: number | null;
    inputMode?: NumberPyramidInputMode;
    inputDigits?: readonly NumberPyramidDigit[];
  } = {}) {
    const playing = progress === "playing";
    const shown = playing ? board : solved;
    render(
      <NumberPyramidPlay
        difficulty="3"
        progress={progress}
        clues={clues}
        board={shown}
        memos={memos}
        sumCellIndices={[]}
        operation={null}
        selectedCellIndex={playing ? selectedCellIndex : null}
        violations={findNumberPyramidViolations(shown, null)}
        inputMode={inputMode}
        inputDigits={playing ? inputDigits : []}
        correctionCount={2}
        elapsedMs={65_000}
        canErase={playing}
        canUndo={playing}
        canRestart={playing}
        result={playing ? null : result}
        recordFeedback={{ kind: "none" }}
        {...callbacks}
      />,
      { wrapper: MemoryRouter },
    );
  }

  function getDigitPad(): HTMLElement {
    return screen.getByRole("group", { name: "数字入力" });
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("数を入れたマスを選んでいる場合", () => {
    beforeEach(() => {
      renderPlay();
    });

    test("ゲーム名と、入れ直しの回数と、経過時間を見出しに出すこと", () => {
      const summary = screen.getByRole("heading", {
        name: "数字ピラミッド",
      }).parentElement;

      expect(summary?.textContent).toBe("数字ピラミッド入れ直し2時間01:05");
    });

    test("入っている数字のキーだけを、選んだ状態にすること", () => {
      const picked = within(getDigitPad()).getAllByRole("button", {
        pressed: true,
      });

      expect(picked.map(({ textContent }) => textContent)).toEqual(["3"]);
    });

    test("今は押せない 0 のキーを押せなくすること", () => {
      const zero = within(getDigitPad()).getByRole<HTMLButtonElement>(
        "button",
        { name: "0" },
      );
      fireEvent.click(zero);

      expect(zero.ariaDisabled ?? zero.getAttribute("aria-disabled")).toBe(
        "true",
      );
      expect(callbacks.onInputDigit).not.toHaveBeenCalled();
    });

    const buttonCases = [
      ["待った", "onUndo"],
      ["消す", "onErase"],
      ["メモ", "onToggleMemoInput"],
    ] as const;

    test.each(buttonCases)(
      "%sのボタンで対応する操作を知らせること",
      (name, callbackName) => {
        fireEvent.click(screen.getByRole("button", { name }));

        expect(callbacks[callbackName]).toHaveBeenCalledOnce();
      },
    );

    test("押した数字を知らせること", () => {
      fireEvent.click(within(getDigitPad()).getByRole("button", { name: "7" }));

      expect(callbacks.onInputDigit).toHaveBeenCalledExactlyOnceWith(7);
    });
  });

  describe("マスを選んで、キーボードを押した場合", () => {
    beforeEach(() => {
      renderPlay();
    });

    const keyCases = [
      ["数字", { key: "7" }, "onInputDigit", [7]],
      ["Backspace", { key: "Backspace" }, "onErase", []],
      ["M", { key: "m" }, "onToggleMemoInput", []],
      ["Ctrl と Z", { key: "z", ctrlKey: true }, "onUndo", []],
      ["右の矢印", { key: "ArrowRight" }, "onSelectCell", [2]],
    ] as const;

    test.each(keyCases)(
      "%sのキーで、対応する操作を知らせること",
      (_, key, callbackName, args) => {
        fireEvent.keyDown(document.body, key);

        expect(callbacks[callbackName]).toHaveBeenCalledExactlyOnceWith(
          ...args,
        );
      },
    );

    test("押し続けた数字を、2回目からは受けないこと", () => {
      fireEvent.keyDown(document.body, { key: "7", repeat: true });

      expect(callbacks.onInputDigit).not.toHaveBeenCalled();
    });
  });

  describe("メモを書いた下の段のマスを、メモの入力で選んでいる場合", () => {
    beforeEach(() => {
      renderPlay({ selectedCellIndex: 2, inputMode: "memo" });
    });

    test("書いてあるメモの数字のキーを、選んだ状態にすること", () => {
      const picked = within(getDigitPad()).getAllByRole("button", {
        pressed: true,
      });

      expect(picked.map(({ textContent }) => textContent)).toEqual(["1", "2"]);
    });
  });

  describe("完成演出中の場合", () => {
    beforeEach(() => {
      renderPlay({ progress: "clearing" });
    });

    test("キーボードの操作を受けないこと", () => {
      fireEvent.keyDown(document.body, { key: "7" });

      expect(callbacks.onInputDigit).not.toHaveBeenCalled();
    });

    test("完成した盤を見せたまま、マスも数字も押せなくし、結果をまだ出さないこと", () => {
      const controls = [
        screen.getByRole("group", { name: "数字ピラミッド盤面" }),
        getDigitPad(),
      ].flatMap((group) =>
        within(group).getAllByRole<HTMLButtonElement>("button"),
      );
      const resultHeading = screen.queryByRole("heading", {
        name: "プレイ結果",
      });

      expect(controls.every(({ disabled }) => disabled)).toBe(true);
      expect(resultHeading).toBeNull();
    });
  });

  describe("完成演出が終わった場合", () => {
    beforeEach(() => {
      renderPlay({ progress: "result" });
    });

    test("スコアと時間と入れ直しの回数を表示すること", () => {
      const score = screen.getByText("90点（100点満点）");
      const elapsedTime = screen.getByText("01:20");
      const correctionCount = screen.getByText("2回");

      expect(score).toBeTruthy();
      expect(elapsedTime).toBeTruthy();
      expect(correctionCount).toBeTruthy();
    });
  });
});
