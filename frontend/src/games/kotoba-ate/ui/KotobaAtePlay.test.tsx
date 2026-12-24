import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { createKotobaAteDraft } from "@/games/kotoba-ate/puzzle/draft";
import {
  listKotobaAteMarkedWords,
  listKotobaAteOpenedKana,
} from "@/games/kotoba-ate/puzzle/rules";
import { planKotobaAteReply } from "@/games/kotoba-ate/ui/board/reply-timing";
import { KotobaAtePlay } from "@/games/kotoba-ate/ui/KotobaAtePlay";

type PlayProps = ComponentProps<typeof KotobaAtePlay>;

const problem = { answer: "かいがん", openedIndex: 3 };
const answerSpelling = "海岸";
const onReplay = vi.fn();
const onStartNewProblem = vi.fn();
const onSelectRow = vi.fn();
const onPlaceKana = vi.fn();
const onChooseSlot = vi.fn();
const onSubmitDraft = vi.fn();
const onReplyShown = vi.fn();

function renderPlay(
  guesses: readonly string[],
  overrides: Partial<PlayProps> = {},
): HTMLElement {
  return render(
    <KotobaAtePlay
      difficulty="4"
      progress="playing"
      elapsedMs={0}
      result={null}
      recordFeedback={{ kind: "none" }}
      openedKana={listKotobaAteOpenedKana(problem)}
      markedWords={listKotobaAteMarkedWords(problem, { guesses })}
      draft={createKotobaAteDraft(4)}
      exhausted={false}
      answerSpelling={answerSpelling}
      operation={null}
      latestSubmissionId={null}
      waitingForDictionary={false}
      draftReplaceable={false}
      selectedRowKana="あ"
      onSelectRow={onSelectRow}
      onPrepareForKana={vi.fn()}
      onPlaceKana={onPlaceKana}
      onEraseKana={vi.fn()}
      onChangeKanaForm={vi.fn()}
      onChooseSlot={onChooseSlot}
      onSubmitDraft={onSubmitDraft}
      onSubmitUnfinishedDraft={vi.fn()}
      onReplyShown={onReplyShown}
      onReplay={onReplay}
      onClearAnimationComplete={vi.fn()}
      onStartNewProblem={onStartNewProblem}
      onOpenGameHome={vi.fn()}
      onBackToAppHome={vi.fn()}
      onOpenHowToPlay={vi.fn()}
      renderSettingsDialog={() => null}
      {...overrides}
    />,
  ).container;
}

function getBoard() {
  return within(screen.getByRole("group", { name: "盤面" }));
}

function readCurrentWord(): (string | null)[] {
  return within(screen.getByRole("group", { name: "今の言葉" }))
    .getAllByRole("button")
    .map((slot) => slot.getAttribute("aria-label"));
}

function readKeyName(kana: string): string | null {
  return within(screen.getByRole("group", { name: "文字のキー" }))
    .getByRole("button", { name: new RegExp(`^${kana}`) })
    .getAttribute("aria-label");
}

beforeEach(() => {
  onReplay.mockClear();
  onStartNewProblem.mockClear();
  onSelectRow.mockClear();
  onPlaceKana.mockClear();
  onChooseSlot.mockClear();
  onSubmitDraft.mockClear();
  onReplyShown.mockClear();
});

afterEach(cleanup);

describe("KotobaAtePlay", () => {
  describe("始めた場合", () => {
    beforeEach(() => {
      renderPlay([]);
    });

    test("前の言葉を並べず、1文字だけ開いた言葉と6回の残りを見せること", () => {
      const previousKana = getBoard().queryAllByRole("img");
      const notice = getBoard().getByRole("status", { name: "お知らせ" });

      expect(previousKana).toEqual([]);
      expect(notice.textContent).toBe("あと6回");
      expect(readCurrentWord()).toEqual([
        "1文字目 空き",
        "2文字目 空き",
        "3文字目 空き",
        "4文字目 ん、場所も合っている",
      ]);
    });
  });

  describe("言葉を1つ入れた場合", () => {
    beforeEach(() => {
      renderPlay(["げんかん"]);
    });

    test("入れた言葉の文字ごとに、調べた結果を伝えること", () => {
      const names = getBoard()
        .getAllByRole("img", { name: /^1回目/ })
        .map((kana) => kana.getAttribute("aria-label"));

      expect(names).toEqual([
        "1回目 1文字目 げ、入っていない",
        "1回目 2文字目 ん、入っていない",
        "1回目 3文字目 か、場所が違う",
        "1回目 4文字目 ん、場所も合っている",
      ]);
    });
  });

  describe("2文字入れた場合", () => {
    beforeEach(() => {
      renderPlay(["げんかん"], { draft: createKotobaAteDraft(4, "かい") });
    });

    test("入れた文字に、場所まで分かった文字を並べて見せること", () => {
      const word = readCurrentWord();

      expect(word).toEqual([
        "1文字目 か",
        "2文字目 い",
        "3文字目 空き",
        "4文字目 ん、場所も合っている",
      ]);
    });

    test("場所を押すと、その場所を選ぶこと", () => {
      fireEvent.click(screen.getByRole("button", { name: /^1文字目/ }));

      expect(onChooseSlot.mock.calls).toEqual([[0]]);
    });

    test("場所の決まらない文字を押すと、今の言葉に入れること", () => {
      fireEvent.click(
        screen.getByRole("button", { name: "か、答えのどこかに入る" }),
      );

      expect(onPlaceKana.mock.calls).toEqual([["か", "unlocatedKana"]]);
    });
  });

  describe("外れた言葉を決定した直後の場合", () => {
    const guesses = ["かいだん"];
    const { settledMs } = planKotobaAteReply(
      listKotobaAteMarkedWords(problem, { guesses }),
      listKotobaAteOpenedKana(problem),
    );

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderPlay(guesses, { latestSubmissionId: 1 });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("文字の返事が出るまで、その結果をキーに出さないこと", () => {
      const nameBefore = readKeyName("い");
      act(() => vi.advanceTimersByTime(settledMs));
      const nameAfter = readKeyName("い");

      expect([nameBefore, nameAfter]).toEqual(["い", "い、場所も合っている"]);
    });

    test.each([
      [
        "文字を打つ",
        () => fireEvent.click(screen.getByRole("button", { name: /^う/ })),
      ],
      [
        "ローマ字を打ち始める",
        () => fireEvent.keyDown(document.body, { key: "k" }),
      ],
      ["決定する", () => fireEvent.keyDown(document.body, { key: "Enter" })],
      [
        "言葉を押す",
        () => fireEvent.click(screen.getByRole("button", { name: /^1文字目/ })),
      ],
    ])("%sと、残りの返事をすぐに見せること", (_, interrupt) => {
      interrupt();
      const name = readKeyName("い");

      expect(name).toBe("い、場所も合っている");
      expect(onReplyShown).toHaveBeenCalledOnce();
      expect(onSubmitDraft).not.toHaveBeenCalled();
      expect(onChooseSlot).not.toHaveBeenCalled();
    });
  });

  describe("最後の1回を決定した直後の場合", () => {
    const missed = ["しんぶん", "てんねん", "おんせん", "けんきゅ", "せんせん"];

    let answeredArea: HTMLElement;
    let missedArea: HTMLElement;

    beforeEach(() => {
      answeredArea = renderPlay([...missed, problem.answer], {
        latestSubmissionId: 1,
      });
      missedArea = renderPlay([...missed, "ふんすん"], {
        latestSubmissionId: 1,
        exhausted: true,
      });
    });

    function readClues(area: HTMLElement): (string | null | boolean)[] {
      return [
        within(area).getByRole("status", { name: "お知らせ" }).textContent,
        ...within(area)
          .getAllByRole<HTMLButtonElement>("button")
          .flatMap((button) => [button.disabled, button.className]),
      ];
    }

    test("当たりでも外れでも、返事の前の見え方が同じであること", () => {
      const cluesOfAnswer = readClues(answeredArea);
      const cluesOfMiss = readClues(missedArea);

      expect(cluesOfAnswer).toEqual(cluesOfMiss);
    });
  });

  describe("回数を使い切った場合", () => {
    beforeEach(() => {
      renderPlay(["しんぶん"], { exhausted: true });
    });

    test("終わったことを知らせ、答えの言葉も表記も出さないこと", () => {
      const notice = getBoard().getByRole("status", {
        name: "お知らせ",
      }).textContent;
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

  describe("か行を選んでいる場合", () => {
    beforeEach(() => {
      renderPlay([], { selectedRowKana: "か" });
    });

    test("その行を選んだ形で出し、押した行をいちばん上の文字で伝えること", () => {
      const selected = screen.getByRole("button", { pressed: true });
      fireEvent.click(screen.getByRole("button", { name: "ま行" }));

      expect(selected.getAttribute("aria-label")).toBe("か行");
      expect(onSelectRow.mock.calls).toEqual([["ま"]]);
    });
  });

  describe("クリアした場合", () => {
    beforeEach(() => {
      renderPlay([problem.answer], { progress: "clearing" });
    });

    test("答えの表記を、読みを付けて盤面に出すこと", () => {
      const spelling = getBoard().queryByText(answerSpelling);

      expect(spelling).not.toBeNull();
      expect(getBoard().queryAllByText(problem.answer)).toHaveLength(1);
    });
  });
});
