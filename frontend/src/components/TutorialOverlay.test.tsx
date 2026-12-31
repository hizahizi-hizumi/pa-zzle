import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { CLEAR_SKIP_GUARD_MS } from "@/components/ClearSkipButton";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import { useTutorialMusicState } from "@/components/tutorial-music-state";
import type { TutorialMessage, TutorialPhase } from "@/games/tutorial";
import { sampleGameIdentity } from "@/testing/sample-game-identity";

vi.mock("@/components/tutorial-music-state", () => ({
  useTutorialMusicState: vi.fn(),
}));

const intro = {
  purpose: "テスト用のパズル",
  goalCaption: "この形がゴール",
};

const recap = ["1つ目のルール", "2つ目のルール"];

const defaultMessage: TutorialMessage = {
  headline: "最初の一言",
  detail: "補う一文",
};

afterEach(cleanup);

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "テストパズル" });
}

describe("TutorialOverlay", () => {
  let onIntroEnd: ReturnType<typeof vi.fn<() => void>>;
  let onSkipClear: ReturnType<typeof vi.fn<() => void>>;
  let onRestart: ReturnType<typeof vi.fn<() => void>>;
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let onRequestHint: ReturnType<typeof vi.fn<() => void>>;
  let onAdvance: ReturnType<typeof vi.fn<() => void>>;
  let boardIntro: TutorialStageBoardIntro | undefined;

  beforeEach(() => {
    vi.mocked(useTutorialMusicState).mockClear();
    onIntroEnd = vi.fn<() => void>();
    onSkipClear = vi.fn<() => void>();
    onRestart = vi.fn<() => void>();
    onClose = vi.fn<() => void>();
    onRequestHint = vi.fn<() => void>();
    onAdvance = vi.fn<() => void>();
    boardIntro = undefined;
  });

  function renderOverlay({
    open = true,
    phase = "intro",
    progress = 0,
    spotlighting = false,
    finish = { entry: "play", onReturnToPlay: vi.fn() },
    hintRequestable = false,
    advanceable = false,
    howToPlay = false,
    renderPhrase,
  }: {
    open?: boolean;
    phase?: TutorialPhase;
    progress?: number;
    spotlighting?: boolean;
    finish?: TutorialFinish;
    hintRequestable?: boolean;
    advanceable?: boolean;
    howToPlay?: boolean;
    renderPhrase?: (phrase: string) => ReactNode;
  } = {}): (nextPhase: TutorialPhase) => void {
    function createOverlay(shownPhase: TutorialPhase) {
      return (
        <TutorialOverlay
          open={open}
          game={sampleGameIdentity}
          intro={intro}
          recap={recap}
          message={defaultMessage}
          phase={shownPhase}
          spotlighting={spotlighting}
          progress={progress}
          progressStepCount={6}
          finish={finish}
          renderBoard={(currentIntro) => {
            boardIntro = currentIntro;
            return <div role="group" aria-label="盤面" />;
          }}
          onSkipClear={onSkipClear}
          onIntroEnd={onIntroEnd}
          onRestart={onRestart}
          onRequestHint={hintRequestable ? onRequestHint : null}
          onAdvance={advanceable ? onAdvance : null}
          renderHowToPlayDialog={
            howToPlay
              ? ({ open: shown, onClose: onCloseHowToPlay }) =>
                  shown && (
                    <div role="region" aria-label="遊び方の説明">
                      <button type="button" onClick={onCloseHowToPlay}>
                        遊び方を閉じる
                      </button>
                    </div>
                  )
              : undefined
          }
          renderPhrase={renderPhrase}
          onClose={onClose}
        />
      );
    }
    const { rerender } = render(createOverlay(phase));
    return (nextPhase) => rerender(createOverlay(nextPhase));
  }

  describe("入口を見せる場合", () => {
    beforeEach(() => {
      renderOverlay();
    });

    test("ゴールの盤面に、何をするパズルかとゴールの一言を添え、はじめるだけを出すこと", () => {
      const purpose = within(getScreen()).queryByText(intro.purpose);
      const caption = within(getScreen()).queryByText(intro.goalCaption);
      const message = within(getScreen()).queryByText(defaultMessage.headline);
      const buttons = within(getScreen())
        .getAllByRole("button")
        .map(
          (button) => button.textContent || button.getAttribute("aria-label"),
        );

      expect(purpose).not.toBeNull();
      expect(caption).not.toBeNull();
      expect(message).toBeNull();
      expect(boardIntro?.scene).toBe("goal");
      expect(boardIntro?.playing).toBe(false);
      expect(buttons).toEqual(["閉じる", "はじめる"]);
    });

    test("はじめるを押すと、入口を終えたと知らせ、始めの盤面へ替える動きを盤面に任せて一言を出すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );

      const message = within(getScreen()).queryByText(defaultMessage.headline);
      const startButton = within(getScreen()).queryByRole("button", {
        name: "はじめる",
      });

      expect(onIntroEnd).toHaveBeenCalledOnce();
      expect(boardIntro?.scene).toBe("start");
      expect(boardIntro?.playing).toBe(true);
      expect(message).not.toBeNull();
      expect(startButton).toBeNull();
    });

    test("始めの盤面へ替える動きを終えると、盤面に解いている盤面を見せさせること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );
      act(() => boardIntro?.onSceneEnd());

      const scene = boardIntro?.scene;

      expect(scene).toBeNull();
      expect(boardIntro?.playing).toBe(false);
    });
  });

  describe("盤面を解いている場合", () => {
    beforeEach(() => {
      renderOverlay({ phase: "playing", progress: 0.5 });
    });

    test("達成を返す輪を出さないこと", () => {
      const celebration = getScreen().querySelector(
        "[data-tutorial-celebration]",
      );

      expect(celebration).toBeNull();
    });

    test("入口を見せず、一言の見出しと補う一文を出すこと", () => {
      const headline = within(getScreen()).queryByText(defaultMessage.headline);
      const detail = within(getScreen()).queryByText(
        defaultMessage.detail ?? "",
      );
      const startButton = within(getScreen()).queryByRole("button", {
        name: "はじめる",
      });

      expect(boardIntro?.scene).toBeNull();
      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(startButton).toBeNull();
    });

    test("進み具合を百分率で示すこと", () => {
      const progressbar = within(getScreen()).getByRole("progressbar", {
        name: "チュートリアルの進み具合",
      });

      const value = progressbar.getAttribute("aria-valuenow");

      expect(value).toBe("50");
    });

    test("画面を覆わず、終えたときの操作を出さないこと", () => {
      const scrim = document.querySelector("[data-tutorial-focus-scrim]");
      const restartButton = within(getScreen()).queryByRole("button", {
        name: "もう一度",
      });

      expect(scrim).toBeNull();
      expect(restartButton).toBeNull();
    });

    test("閉じるを押すと、閉じる操作を知らせること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "閉じる" }),
      );

      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  describe("盤面が決め手を示している場合", () => {
    function getScrim(): Element | null {
      return document.querySelector("[data-tutorial-focus-scrim]");
    }

    describe("盤面を解いている間", () => {
      beforeEach(() => {
        renderOverlay({ phase: "playing", spotlighting: true });
      });

      test("盤面の中を覆い、一言を覆いから抜くこと", () => {
        const scrim = getScrim();
        const spotlit = within(getScreen())
          .getByText(defaultMessage.headline)
          .closest("[data-tutorial-spotlight]");

        expect(scrim).not.toBeNull();
        expect(spotlit).not.toBeNull();
      });
    });

    const hiddenCases = [
      ["入口を見せている", "intro"],
      ["解き終えて完成演出を見せている", "solved"],
    ] as const;

    test.each(hiddenCases)("%s間は、覆わないこと", (_, phase) => {
      renderOverlay({ phase, spotlighting: true });

      const scrim = getScrim();

      expect(scrim).toBeNull();
    });

    describe("はじめるを押して、始めの盤面へ替える場面を見せている間", () => {
      beforeEach(() => {
        const rerenderOverlay = renderOverlay({ spotlighting: true });
        fireEvent.click(
          within(getScreen()).getByRole("button", { name: "はじめる" }),
        );
        rerenderOverlay("playing");
      });

      test("覆わず、場面を終えると覆うこと", () => {
        const scrimDuringScene = getScrim();
        act(() => boardIntro?.onSceneEnd());

        const scrim = getScrim();

        expect(scrimDuringScene).toBeNull();
        expect(scrim).not.toBeNull();
      });
    });
  });

  describe("一言を先へ進める操作を渡した場合", () => {
    function queryAdvanceButton(): HTMLElement | null {
      return within(getScreen()).queryByRole("button", { name: "次へ" });
    }

    describe("盤面を解いている間", () => {
      beforeEach(() => {
        renderOverlay({ phase: "playing", advanceable: true });
      });

      test("次へを押すと、先へ進める操作を知らせること", () => {
        fireEvent.click(
          within(getScreen()).getByRole("button", { name: "次へ" }),
        );

        expect(onAdvance).toHaveBeenCalledOnce();
      });
    });

    test("解き終えた後は、次へを出さないこと", () => {
      renderOverlay({ phase: "solved", advanceable: true });

      const advanceButton = queryAdvanceButton();

      expect(advanceButton).toBeNull();
    });
  });

  describe("手がかりを求める操作を渡した場合", () => {
    function queryHintButton(): HTMLElement | null {
      return within(getScreen()).queryByRole("button", { name: "ヒント" });
    }

    describe("盤面を解いている間", () => {
      beforeEach(() => {
        renderOverlay({ phase: "playing", hintRequestable: true });
      });

      test("ヒントを出すこと", () => {
        const hintButton = queryHintButton();

        expect(hintButton).not.toBeNull();
      });

      test("ヒントを押すと、手がかりを求める操作を知らせること", () => {
        fireEvent.click(
          within(getScreen()).getByRole("button", { name: "ヒント" }),
        );

        expect(onRequestHint).toHaveBeenCalledOnce();
      });
    });

    const hiddenCases = [
      ["入口を見せている", "intro"],
      ["解き終えて完成演出を見せている", "solved"],
    ] as const;

    test.each(hiddenCases)("%s間は、ヒントを出さないこと", (_, phase) => {
      renderOverlay({ phase, hintRequestable: true });

      const hintButton = queryHintButton();

      expect(hintButton).toBeNull();
    });

    describe("はじめるを押して、始めの盤面へ替える場面を見せている間", () => {
      beforeEach(() => {
        const rerenderOverlay = renderOverlay({ hintRequestable: true });
        fireEvent.click(
          within(getScreen()).getByRole("button", { name: "はじめる" }),
        );
        rerenderOverlay("playing");
      });

      test("ヒントを出さず、場面を終えると出すこと", () => {
        const hintButtonDuringScene = queryHintButton();
        act(() => boardIntro?.onSceneEnd());

        const hintButton = queryHintButton();

        expect(hintButtonDuringScene).toBeNull();
        expect(hintButton).not.toBeNull();
      });
    });
  });

  describe("手がかりを求める操作を渡さずに盤面を解いている場合", () => {
    beforeEach(() => {
      renderOverlay({ phase: "playing" });
    });

    test("ヒントを出さないこと", () => {
      const hintButton = within(getScreen()).queryByRole("button", {
        name: "ヒント",
      });

      expect(hintButton).toBeNull();
    });
  });

  describe("解き終えて完成演出を見せている場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["performance"] });
      renderOverlay({ phase: "solved" });
      vi.advanceTimersByTime(CLEAR_SKIP_GUARD_MS);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("盤面を押すと、演出を飛ばすこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "演出を飛ばす" }),
      );

      expect(onSkipClear).toHaveBeenCalledOnce();
    });

    test("ダイアログの中で Enter を押しても、演出を飛ばすこと", () => {
      fireEvent.keyDown(getScreen(), { key: "Enter" });

      expect(onSkipClear).toHaveBeenCalledOnce();
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    let onStartPlay: ReturnType<typeof vi.fn<() => void>>;

    beforeEach(() => {
      onStartPlay = vi.fn<() => void>();
      renderOverlay({
        phase: "completed",
        progress: 1,
        finish: { entry: "home", difficulty: "4", onStartPlay },
      });
    });

    test("完成の一言の後ろに、達成を返す輪を出すこと", () => {
      const celebration = getScreen().querySelector(
        "[data-tutorial-celebration]",
      );

      expect(celebration).not.toBeNull();
    });

    test("覚えたルールを並べること", () => {
      const items = within(
        within(getScreen()).getByRole("list", { name: "覚えたルール" }),
      )
        .getAllByRole("listitem")
        .map((item) => item.textContent);

      expect(items).toEqual(recap);
    });

    test("ゲームのホームで開いているレベルを遊ぶ操作を出し、押すとそのプレイを始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "レベル 4を遊ぶ" }),
      );

      expect(onStartPlay).toHaveBeenCalledOnce();
    });
  });

  describe("文節の描き方を渡して解き終えた場合", () => {
    beforeEach(() => {
      renderOverlay({
        phase: "completed",
        progress: 1,
        renderPhrase: (phrase) => <b data-phrase="">{phrase}</b>,
      });
    });

    test("完成の一言と補足と覚えたルールを、渡した描き方で描き、文字は元の文のまま読めること", () => {
      const drawn = Array.from(
        getScreen().querySelectorAll("[data-phrase]"),
        (element) => element.textContent,
      ).join("");
      const items = within(
        within(getScreen()).getByRole("list", { name: "覚えたルール" }),
      )
        .getAllByRole("listitem")
        .map((item) => item.textContent);

      expect(drawn).toBe(
        `${defaultMessage.headline}${defaultMessage.detail}${recap.join("")}`,
      );
      expect(items).toEqual(recap);
    });
  });

  describe("プレイ中のメニューから開いて解き終えた場合", () => {
    let onReturnToPlay: ReturnType<typeof vi.fn<() => void>>;

    beforeEach(() => {
      onReturnToPlay = vi.fn<() => void>();
      renderOverlay({
        phase: "completed",
        progress: 1,
        finish: { entry: "play", onReturnToPlay },
      });
    });

    test("プレイに戻る操作を出し、押すとプレイへ戻ること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "プレイに戻る" }),
      );

      expect(onReturnToPlay).toHaveBeenCalledOnce();
    });

    test("もう一度を押すと、入口を見せずに、もう一度始める操作を知らせること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "もう一度" }),
      );

      const startButton = within(getScreen()).queryByRole("button", {
        name: "はじめる",
      });

      expect(onRestart).toHaveBeenCalledOnce();
      expect(startButton).toBeNull();
      expect(boardIntro?.scene).toBeNull();
    });
  });

  describe("遊び方の説明を渡した場合", () => {
    const phases = ["intro", "completed"] as const;

    test.each(phases)("%s の間も、上部に「遊び方」を出すこと", (phase) => {
      renderOverlay({
        phase,
        progress: phase === "completed" ? 1 : 0,
        howToPlay: true,
      });

      const button = within(getScreen()).queryByRole("button", {
        name: "遊び方",
      });

      expect(button).not.toBeNull();
    });

    describe("盤面を解いている間", () => {
      beforeEach(() => {
        renderOverlay({ phase: "playing", howToPlay: true });
      });

      test("「遊び方」を押すまでは、遊び方の説明を開かないこと", () => {
        const howToPlay = screen.queryByRole("region", {
          name: "遊び方の説明",
        });

        expect(howToPlay).toBeNull();
      });

      test("「遊び方」を押すと遊び方の説明を開き、閉じるとチュートリアルに戻ること", () => {
        fireEvent.click(
          within(getScreen()).getByRole("button", { name: "遊び方" }),
        );
        const opened = screen.queryByRole("region", { name: "遊び方の説明" });
        fireEvent.click(screen.getByRole("button", { name: "遊び方を閉じる" }));

        const closed = screen.queryByRole("region", { name: "遊び方の説明" });

        expect(opened).not.toBeNull();
        expect(closed).toBeNull();
        expect(onClose).not.toHaveBeenCalled();
      });
    });
  });

  describe("遊び方の説明を渡さずに盤面を解いている場合", () => {
    beforeEach(() => {
      renderOverlay({ phase: "playing" });
    });

    test("「遊び方」を出さないこと", () => {
      const button = within(getScreen()).queryByRole("button", {
        name: "遊び方",
      });

      expect(button).toBeNull();
    });
  });

  describe("BGM の場面", () => {
    const cases = [
      ["閉じている", false, "playing", "closed"],
      ["入口を見せている", true, "intro", "solving"],
      ["盤面を解いている", true, "playing", "solving"],
      ["解き終えて完成演出を見せている", true, "solved", "solved"],
      ["終えたときの操作を待っている", true, "completed", "solved"],
    ] as const;

    test.each(cases)(
      "%s間は、%s の段で %s を知らせること",
      (_, open, phase, expected) => {
        renderOverlay({ open, phase });

        const state = vi.mocked(useTutorialMusicState).mock.lastCall?.[0];

        expect(state).toBe(expected);
      },
    );
  });
});
