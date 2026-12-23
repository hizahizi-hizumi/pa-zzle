import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { listKotobaAteMarkedWords } from "@/games/kotoba-ate/puzzle/rules";
import { REVEAL_SETTLED_MS } from "@/games/kotoba-ate/ui/board/board-timing";
import { KotobaAtePlay } from "@/games/kotoba-ate/ui/KotobaAtePlay";

type PlayProps = ComponentProps<typeof KotobaAtePlay>;

const problem = { opener: "けんしゅう", answer: "かいじゅう" };
const answerSpelling = "怪獣";
const onReplay = vi.fn();
const onStartNewProblem = vi.fn();

function renderPlay(
  guesses: readonly string[],
  overrides: Partial<PlayProps> = {},
): void {
  render(
    <KotobaAtePlay
      difficulty="4"
      progress="playing"
      elapsedMs={0}
      result={null}
      recordFeedback={{ kind: "none" }}
      markedWords={listKotobaAteMarkedWords(problem, { guesses, draft: "" })}
      draft=""
      exhausted={false}
      answerSpelling={answerSpelling}
      operation={null}
      latestSubmissionId={null}
      waitingForDictionary={false}
      draftReplaceable={false}
      onPrepareForKana={vi.fn()}
      onAppendKana={vi.fn()}
      onEraseKana={vi.fn()}
      onChangeLastKanaForm={vi.fn()}
      onSubmitDraft={vi.fn()}
      onReplay={onReplay}
      onClearAnimationComplete={vi.fn()}
      onStartNewProblem={onStartNewProblem}
      onOpenGameHome={vi.fn()}
      onBackToAppHome={vi.fn()}
      onOpenHowToPlay={vi.fn()}
      renderSettingsDialog={() => null}
      {...overrides}
    />,
  );
}

function getBoard() {
  return within(screen.getByRole("group", { name: "盤面" }));
}

function readKeyName(kana: string): string | null {
  return screen
    .getByRole("button", { name: new RegExp(`^${kana}`) })
    .getAttribute("aria-label");
}

beforeEach(() => {
  onReplay.mockClear();
  onStartNewProblem.mockClear();
});

afterEach(cleanup);

describe("KotobaAtePlay", () => {
  describe("始めた場合", () => {
    beforeEach(() => {
      renderPlay([]);
    });

    test("最初の言葉の文字ごとに、調べた結果を伝えること", () => {
      const names = getBoard()
        .getAllByRole("img", { name: /^最初の言葉/ })
        .map((flap) => flap.getAttribute("aria-label"));

      expect(names).toEqual([
        "最初の言葉 1文字目 け、入っていない",
        "最初の言葉 2文字目 ん、入っていない",
        "最初の言葉 3文字目 し、入っていない",
        "最初の言葉 4文字目 ゅ、場所も合っている",
        "最初の言葉 5文字目 う、場所も合っている",
      ]);
    });
  });

  describe("2文字入れた場合", () => {
    beforeEach(() => {
      renderPlay([], { draft: "かい" });
    });

    test("入力中の言葉を次の行に出すこと", () => {
      const kana = getBoard().getByRole("img", {
        name: "1回目 2文字目 い",
      }).textContent;

      expect(kana).toBe("い");
    });
  });

  describe("言葉を決定した直後の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderPlay(["かんきょう"], { latestSubmissionId: 1 });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("板がめくれるまで、その言葉の結果をキーに出さないこと", () => {
      const nameBefore = readKeyName("か");
      act(() => vi.advanceTimersByTime(REVEAL_SETTLED_MS));
      const nameAfter = readKeyName("か");

      expect([nameBefore, nameAfter]).toEqual(["か", "か、場所も合っている"]);
    });
  });

  describe("回数を使い切った場合", () => {
    beforeEach(() => {
      renderPlay(["しょうとう"], { exhausted: true });
    });

    test("終わったことを知らせ、答えの言葉も表記も出さないこと", () => {
      const notice = getBoard().getByRole("status").textContent;
      const text = document.body.textContent;

      expect(notice).toBe("回数切れ");
      expect(text).not.toContain(problem.answer);
      expect(text).not.toContain(answerSpelling);
    });

    test.each([
      ["リセット", onReplay],
      ["別の問題", onStartNewProblem],
    ])("その場の「%s」で始め直せること", (name, onStart) => {
      fireEvent.click(screen.getByRole("button", { name }));

      expect(onStart).toHaveBeenCalledOnce();
    });
  });

  describe("クリアした場合", () => {
    beforeEach(() => {
      renderPlay([problem.answer], { progress: "clearing" });
    });

    test("答えの表記を盤面に出すこと", () => {
      const spelling = getBoard().queryByText(answerSpelling);

      expect(spelling).not.toBeNull();
    });
  });
});
