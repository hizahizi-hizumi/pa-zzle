import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { type ComponentProps, createElement } from "react";
import {
  collectKotobaAteKanaMarks,
  listKotobaAteMarkedWords,
} from "@/games/kotoba-ate/puzzle/rules";
import { KotobaAtePlay } from "@/games/kotoba-ate/ui/KotobaAtePlay";

const problem = { opener: "けんしゅう", answer: "かいじゅう" };
const answerSpelling = "怪獣";

function createProps(
  guesses: readonly string[],
  overrides: Partial<ComponentProps<typeof KotobaAtePlay>> = {},
): ComponentProps<typeof KotobaAtePlay> {
  const markedWords = listKotobaAteMarkedWords(problem, { guesses, draft: "" });
  return {
    difficulty: "4",
    progress: "playing",
    elapsedMs: 0,
    result: null,
    recordFeedback: { kind: "none" },
    markedWords,
    kanaMarks: collectKotobaAteKanaMarks(markedWords),
    draft: "",
    exhausted: false,
    answerSpelling,
    operation: null,
    waitingForDictionary: false,
    onAppendKana: vi.fn(),
    onEraseKana: vi.fn(),
    onChangeLastKanaForm: vi.fn(),
    onSubmitDraft: vi.fn(),
    onReplay: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    onStartNewProblem: vi.fn(),
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
    onOpenHowToPlay: vi.fn(),
    renderSettingsDialog: () => null,
    ...overrides,
  };
}

function getBoard() {
  return within(screen.getByRole("group", { name: "盤面" }));
}

afterEach(cleanup);

describe("KotobaAtePlay", () => {
  test("最初の言葉の文字ごとに、調べた結果を伝えること", () => {
    render(createElement(KotobaAtePlay, createProps([])));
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

  test("入力中の言葉を次の行に出すこと", () => {
    render(createElement(KotobaAtePlay, createProps([], { draft: "かい" })));
    const second = getBoard().getByRole("img", { name: "1回目 2文字目 い" });

    expect(second.textContent).toBe("い");
  });

  describe("回数を使い切った場合", () => {
    const props = createProps(["しょうとう"], { exhausted: true });

    beforeEach(() => {
      render(createElement(KotobaAtePlay, props));
    });

    test("答えの言葉も表記も出さないこと", () => {
      const text = document.body.textContent;

      expect(text).not.toContain(problem.answer);
      expect(text).not.toContain(answerSpelling);
    });

    test.each([
      ["リセット", props.onReplay],
      ["別の問題", props.onStartNewProblem],
    ])("その場の「%s」で始め直せること", (name, onStart) => {
      const notice = screen
        .getAllByRole("status")
        .find((status) => status.textContent?.includes("回数切れ"));
      fireEvent.click(within(notice!).getByRole("button", { name }));

      expect(onStart).toHaveBeenCalledOnce();
    });
  });

  test("クリアすると、答えの表記を盤面に出すこと", () => {
    render(
      createElement(
        KotobaAtePlay,
        createProps([problem.answer], { progress: "clearing" }),
      ),
    );
    const status = getBoard().getByRole("status");

    expect(status.textContent).toBe(answerSpelling);
  });
});
