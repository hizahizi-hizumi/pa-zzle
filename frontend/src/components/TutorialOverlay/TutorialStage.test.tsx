import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import type { PlayGroundTone } from "@/components/play-ground-tone";
import type { TutorialFinish } from "@/components/TutorialOverlay/TutorialScreen";
import {
  TutorialStage,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay/TutorialStage";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { useTutorialMusicState } from "@/components/tutorial-music-state";
import type { TutorialMessage, TutorialPhase } from "@/games/tutorial";

vi.mock("@/components/tutorial-music-state", () => ({
  useTutorialMusicState: vi.fn(),
}));

// jsdom はキャンバスから色を読めない。
vi.mock("@/lib/css-color", () => ({
  readCssColorRgba: () => [56, 74, 133, 255],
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

describe("TutorialStage", () => {
  let onIntroEnd: ReturnType<typeof vi.fn<() => void>>;
  let onRestart: ReturnType<typeof vi.fn<() => void>>;
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let onRequestHint: ReturnType<typeof vi.fn<() => void>>;
  let onAdvance: ReturnType<typeof vi.fn<() => void>>;
  let boardIntro: TutorialStageBoardIntro | undefined;

  beforeEach(() => {
    vi.mocked(useTutorialMusicState).mockClear();
    onIntroEnd = vi.fn<() => void>();
    onRestart = vi.fn<() => void>();
    onClose = vi.fn<() => void>();
    onRequestHint = vi.fn<() => void>();
    onAdvance = vi.fn<() => void>();
    boardIntro = undefined;
  });

  function renderStage({
    open = true,
    phase = "intro",
    progress = 0,
    spotlighting = false,
    finish = { entry: "play", onReturnToPlay: vi.fn() },
    hintRequestable = false,
    advanceable = false,
    howToPlay = false,
    groundTone,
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
    groundTone?: PlayGroundTone;
    renderPhrase?: (phrase: string) => ReactNode;
  } = {}): (nextPhase: TutorialPhase) => void {
    function createStage(shownPhase: TutorialPhase) {
      return (
        <TutorialStage
          open={open}
          title="テストパズル"
          pictogramSvg="<svg></svg>"
          background={<div />}
          groundTone={groundTone}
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
            return (
              <div
                role="group"
                aria-label="盤面"
                {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
              />
            );
          }}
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
    const { rerender } = render(createStage(phase));
    return (nextPhase) => rerender(createStage(nextPhase));
  }

  describe("地の明るさを渡した場合", () => {
    beforeEach(() => {
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 100, 100),
      );
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test.each([
      [
        "明るい地では、文字を明るい配色のままにし、覆いを盤面の色から離す",
        "light",
        false,
        "rgb(116, 128, 170)",
      ],
      [
        "暗い地では、文字を暗い配色にし、覆いを盤面の色に近づける",
        "dark",
        true,
        "rgb(76, 92, 145)",
      ],
    ] as const)("%sこと", async (_, groundTone, darkText, wash) => {
      renderStage({ phase: "playing", spotlighting: true, groundTone });
      const washPath = await waitFor(function findWashPath() {
        const path = getScreen().querySelector(
          "[data-tutorial-focus-scrim] > path",
        );
        expect(path).not.toBeNull();
        return path;
      });
      const shown = {
        darkText: screen.getByText("最初の一言").closest(".dark") !== null,
        wash: washPath?.getAttribute("fill"),
      };

      expect(shown).toEqual({ darkText, wash });
    });
  });

  describe("入口を見せる場合", () => {
    beforeEach(() => {
      renderStage();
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
      renderStage({ phase: "playing", progress: 0.5 });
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
        renderStage({ phase: "playing", spotlighting: true });
      });

      test("盤面の中を覆うこと", () => {
        const scrim = getScrim();

        expect(scrim).not.toBeNull();
      });
    });

    const hiddenCases = [
      ["入口を見せている", "intro"],
      ["解き終えて完成演出を見せている", "solved"],
    ] as const;

    test.each(hiddenCases)("%s間は、覆わないこと", (_, phase) => {
      renderStage({ phase, spotlighting: true });

      const scrim = getScrim();

      expect(scrim).toBeNull();
    });

    describe("はじめるを押して、始めの盤面へ替える場面を見せている間", () => {
      beforeEach(() => {
        const rerenderStage = renderStage({ spotlighting: true });
        fireEvent.click(
          within(getScreen()).getByRole("button", { name: "はじめる" }),
        );
        rerenderStage("playing");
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
        renderStage({ phase: "playing", advanceable: true });
      });

      test("次へを押すと、先へ進める操作を知らせること", () => {
        fireEvent.click(
          within(getScreen()).getByRole("button", { name: "次へ" }),
        );

        expect(onAdvance).toHaveBeenCalledOnce();
      });
    });

    test("解き終えた後は、次へを出さないこと", () => {
      renderStage({ phase: "solved", advanceable: true });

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
        renderStage({ phase: "playing", hintRequestable: true });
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
      renderStage({ phase, hintRequestable: true });

      const hintButton = queryHintButton();

      expect(hintButton).toBeNull();
    });

    describe("はじめるを押して、始めの盤面へ替える場面を見せている間", () => {
      beforeEach(() => {
        const rerenderStage = renderStage({ hintRequestable: true });
        fireEvent.click(
          within(getScreen()).getByRole("button", { name: "はじめる" }),
        );
        rerenderStage("playing");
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
      renderStage({ phase: "playing" });
    });

    test("ヒントを出さないこと", () => {
      const hintButton = within(getScreen()).queryByRole("button", {
        name: "ヒント",
      });

      expect(hintButton).toBeNull();
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    let onStartPlay: ReturnType<typeof vi.fn<() => void>>;

    beforeEach(() => {
      onStartPlay = vi.fn<() => void>();
      renderStage({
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
      renderStage({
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
      renderStage({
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
      renderStage({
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
        renderStage({ phase: "playing", howToPlay: true });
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
      renderStage({ phase: "playing" });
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
        renderStage({ open, phase });

        const state = vi.mocked(useTutorialMusicState).mock.lastCall?.[0];

        expect(state).toBe(expected);
      },
    );
  });
});
