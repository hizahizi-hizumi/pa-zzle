import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";
import {
  type WaterSortTutorialBoardState,
  type WaterSortTutorialRejection,
  type WaterSortTutorialRuleId,
  waterSortTutorial,
} from "@/games/water-sort/tutorial/tutorial";
import { CLEAR_FINALE_REDUCED_MOTION_HOLD_MS } from "@/games/water-sort/ui/board/clear-finale-timing";
import { WaterSortTutorial } from "@/games/water-sort/ui/WaterSortTutorial";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
}));

type Progress = TutorialProgress<
  WaterSortTutorialRuleId,
  WaterSortTutorialBoardState
>;

const { intro, steps, freePlay, completion } = waterSortTutorial;

/** 手順ごとに、注ぎ元、注ぎ先の順に印を付ける試験管（1始まり）。 */
const stepBottles = steps.map(({ move }) => [
  move.sourceBottleIndex + 1,
  move.destinationBottleIndex + 1,
]);
const [firstSource = 0, firstDestination = 0] = stepBottles[0] ?? [];
const [secondSource = 0, secondDestination = 0] = stepBottles[1] ?? [];

/** 手を離した後、青を空の試験管へよけて、最短の5手でそろえる試験管（1始まり）。 */
const solvingBottles = [3, 5, 3, 4, 3, 5, 1, 5, 2, 1] as const;
const lastSolvingBottle = solvingBottles.at(-1) ?? 0;

/** 手を離した後に止まっていても、手がかりを勝手に出さないことを確かめる長さ。 */
const longIdleMs = 60_000;

const goalFirstBottle = "試験管 1: 赤、赤、赤、赤";
const startFirstBottle = "試験管 1: 赤、赤、赤、青";

/** 試験管（1始まり）を順にタップした進行。 */
function tapAll(
  progress: Progress,
  bottleNumbers: readonly number[],
): Progress {
  return bottleNumbers.reduce(
    (current, bottleNumber) =>
      performTutorialAction(waterSortTutorial, current, {
        bottleIndex: bottleNumber - 1,
      }),
    progress,
  );
}

const playingProgress = finishTutorialIntro(startTutorial(waterSortTutorial));
const firstSourceSelectedProgress = tapAll(playingProgress, [firstSource]);
const secondStepProgress = tapAll(firstSourceSelectedProgress, [
  firstDestination,
]);
const secondSourceSelectedProgress = tapAll(secondStepProgress, [secondSource]);
/** 注げる先のルールを示した手順で、違う色の上を押してわけを言われた進行。 */
const secondStepViolatedProgress = tapAll(secondSourceSelectedProgress, [4]);
const releasedProgress = tapAll(playingProgress, stepBottles.flat());
/** 手を離した後、注ぎ元を選んだまま違う色の上を押してわけを言われた進行。 */
const releasedViolatedProgress = tapAll(releasedProgress, [2, 4]);
const beforeOneColorProgress = tapAll(
  releasedProgress,
  solvingBottles.slice(0, 3),
);
/** 緑を4へ集め、そろった4に栓をした進行。 */
const stopperedProgress = tapAll(beforeOneColorProgress, [4]);
const beforeSolvedProgress = tapAll(
  releasedProgress,
  solvingBottles.slice(0, -1),
);
const completedProgress = completeTutorial(
  tapAll(beforeSolvedProgress, [lastSolvingBottle]),
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (HTMLElement.prototype as { animate?: Element["animate"] }).animate;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** 一言は改行（`\n`）で折り返して見せるので、画面の文字としては空白に読む。 */
function toShownText(text: string): string {
  return text.replaceAll("\n", " ");
}

function queryShownText(text: string): HTMLElement | null {
  return within(getScreen()).queryByText(toShownText(text));
}

function getViolationHeadline(rejection: WaterSortTutorialRejection): string {
  return waterSortTutorial.describeViolation(
    { step: null, earnedRuleIds: [] },
    {
      ...waterSortTutorial.start(),
      lastMove: { type: "rejected", bottleIndex: 0, rejection },
    },
  ).headline;
}

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "ウォーターソート" });
}

function getBottle(bottleNumber: number): HTMLElement {
  return within(getScreen()).getByRole("button", {
    name: new RegExp(`^試験管 ${bottleNumber}:`),
  });
}

function getBottleLabel(bottleNumber: number): string | null {
  return getBottle(bottleNumber).getAttribute("aria-label");
}

function tapBottle(bottleNumber: number): void {
  fireEvent.click(getBottle(bottleNumber));
}

function queryHintButton(): HTMLElement | null {
  return within(getScreen()).queryByRole("button", { name: "ヒント" });
}

function pressHint(): void {
  fireEvent.click(within(getScreen()).getByRole("button", { name: "ヒント" }));
}

function pressStart(): void {
  fireEvent.click(
    within(getScreen()).getByRole("button", { name: "はじめる" }),
  );
}

function stubReducedMotion(): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true }) as MediaQueryList),
  );
}

const pointerSelector =
  '[data-bottle-cue="hint"] [data-tutorial-cue="pointer"]';
const recallSelector = '[data-tutorial-cue="recall"]';
const completedSelector = '[data-bottle-cue="completed"]';

/** 合図を重ねている試験管（1始まり）。 */
function getCuedBottles(selector: string = pointerSelector): number[] {
  return [1, 2, 3, 4, 5].filter((bottleNumber) =>
    getBottle(bottleNumber).querySelector(selector),
  );
}

function getProgressValue(): string | null {
  return within(getScreen())
    .getByRole("progressbar", { name: "チュートリアルの進み具合" })
    .getAttribute("aria-valuenow");
}

/** 流れが注ぎ先の液面に届く水の音は、1回の注ぎに1つ鳴らす。 */
function countPouredSounds(): number {
  return vi
    .mocked(playSound)
    .mock.calls.filter(([sound]) =>
      (sound as SoundEffect).url.includes("pour-drop-"),
    ).length;
}

function getPlayedSoundNames(): string[] {
  return vi.mocked(playSound).mock.calls.map(
    ([sound]) =>
      String((sound as { url?: string }).url)
        .split("/")
        .at(-1) ?? "",
  );
}

/** 注ぐ動きを、`finishAnimations` を呼ぶまで終えない。 */
function installPendingAnimations(): () => void {
  const resolvers: (() => void)[] = [];
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value: vi.fn(
      () =>
        ({
          cancel: vi.fn(),
          finished: new Promise<void>((resolve) => {
            resolvers.push(resolve);
          }),
        }) as unknown as Animation,
    ),
  });
  return () => {
    for (const resolve of resolvers.splice(0)) {
      resolve();
    }
  };
}

describe("WaterSortTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(initialProgress?: Progress) {
    return render(
      <WaterSortTutorial
        open={true}
        playStart={playStart}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onClose = vi.fn<() => void>();
    playStart = { difficulty: "2", onStart: vi.fn<() => void>() };
  });

  describe("開いた場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("入口で、名前と、何をするパズルかとゴールの一言を、ゴールの盤面と一緒に見せること", () => {
      const title = within(getScreen()).getByRole("heading", {
        name: "ウォーターソート",
      });
      const purpose = queryShownText(intro.purpose);
      const caption = queryShownText(intro.goalCaption);
      const progress = getProgressValue();

      expect(title).toBeTruthy();
      expect(purpose).not.toBeNull();
      expect(caption).not.toBeNull();
      expect(getBottleLabel(1)).toBe(goalFirstBottle);
      expect(progress).toBe("0");
    });

    test("入口で試験管を押しても、ゴールの盤面を見せたまま、はじめるを待つこと", () => {
      tapBottle(1);

      const startButton = within(getScreen()).queryByRole("button", {
        name: "はじめる",
      });

      expect(getBottleLabel(1)).toBe(goalFirstBottle);
      expect(startButton).not.toBeNull();
    });

    test("はじめるを押すと、始めの盤面に替え、すぐ最初の手順の一言と指さしを出すこと", () => {
      pressStart();

      const headline = queryShownText(steps[0]?.message.headline ?? "");
      const startButton = within(getScreen()).queryByRole("button", {
        name: "はじめる",
      });

      expect(getBottleLabel(1)).toBe(startFirstBottle);
      expect(headline).not.toBeNull();
      expect(getCuedBottles()).toEqual([firstSource]);
      expect(startButton).toBeNull();
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(playingProgress);
    });

    test("印の無い試験管を押すと、選ばず、一言を変えず、鳴らさずに、印の線を濃くし直すこと", () => {
      tapBottle(1);

      const recalled = getCuedBottles(recallSelector);
      const headline = queryShownText(steps[0]?.message.headline ?? "");

      expect(getBottle(1).getAttribute("aria-pressed")).toBe("false");
      expect(headline).not.toBeNull();
      expect(recalled).toEqual([firstSource]);
      expect(playSound).not.toHaveBeenCalled();
    });

    test("印の試験管を選ぶと、鳴らさずに、注ぎ先を指さし、注ぎ先の一言に替えること", () => {
      tapBottle(firstSource);

      const headline = queryShownText(
        steps[0]?.destinationMessage?.headline ?? "",
      );

      expect(getBottle(firstSource).getAttribute("aria-pressed")).toBe("true");
      expect(getCuedBottles()).toEqual([firstDestination]);
      expect(headline).not.toBeNull();
      expect(playSound).not.toHaveBeenCalled();
    });

    describe("印の無い試験管を押した後の場合", () => {
      let firstRecall: Element | null;

      beforeEach(() => {
        tapBottle(1);
        firstRecall = getBottle(firstSource).querySelector(recallSelector);
      });

      test("また印の無い試験管を押すと、印の線をもう一度濃くし直すこと", () => {
        tapBottle(2);

        const secondRecall =
          getBottle(firstSource).querySelector(recallSelector);

        expect(firstRecall).not.toBeNull();
        expect(secondRecall).not.toBeNull();
        expect(secondRecall).not.toBe(firstRecall);
      });
    });
  });

  describe("最初の手順で注ぎ元を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(firstSourceSelectedProgress);
    });

    test("印の注ぎ先を押すと、注いで鳴らし、進み具合を進めて次の手順の一言と指さしを出すこと", () => {
      tapBottle(firstDestination);

      const headline = queryShownText(steps[1]?.message.headline ?? "");

      expect(getBottleLabel(firstDestination)).toBe("試験管 4: 緑");
      expect(countPouredSounds()).toBe(1);
      expect(Number(getProgressValue())).toBeGreaterThan(0);
      expect(headline).not.toBeNull();
      expect(getCuedBottles()).toEqual([secondSource]);
    });
  });

  describe("最初の手順を終えた場合", () => {
    let view: ReturnType<typeof renderTutorial>;

    beforeEach(() => {
      view = renderTutorial(secondStepProgress);
    });

    test("手を引いている間は、ヒントを出さないこと", () => {
      const hintButton = queryHintButton();

      expect(hintButton).toBeNull();
    });

    test("閉じるを押すと、閉じる操作を知らせること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "閉じる" }),
      );

      expect(onClose).toHaveBeenCalledOnce();
    });

    describe("閉じた場合", () => {
      beforeEach(() => {
        fireEvent.click(
          within(getScreen()).getByRole("button", { name: "閉じる" }),
        );
        view.rerender(
          <WaterSortTutorial
            open={false}
            playStart={playStart}
            initialProgress={secondStepProgress}
            onClose={onClose}
          />,
        );
      });

      test("開き直すと、入口から始めること", () => {
        view.rerender(
          <WaterSortTutorial
            open={true}
            playStart={playStart}
            initialProgress={secondStepProgress}
            onClose={onClose}
          />,
        );

        const purpose = queryShownText(intro.purpose);

        expect(purpose).not.toBeNull();
        expect(getBottleLabel(1)).toBe(goalFirstBottle);
        expect(getProgressValue()).toBe("0");
      });
    });
  });

  describe("注げる先のルールを示した手順で注ぎ元を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(secondSourceSelectedProgress);
    });

    test("違う色の上を押すと、注がずに鳴らし、注ぎ元を選んだまま注げないわけを言うこと", () => {
      tapBottle(4);

      const violation = queryShownText(getViolationHeadline("different-color"));

      expect(getBottleLabel(secondSource)).toBe("試験管 2: 赤、緑、緑、青");
      expect(getBottle(secondSource).getAttribute("aria-pressed")).toBe("true");
      expect(violation).not.toBeNull();
      expect(getPlayedSoundNames().at(-1)).toBe("tube-rattle.flac");
      expect(getCuedBottles()).toEqual([secondDestination]);
    });
  });

  describe("注げる先のルールを示した手順で、注げないわけを言われた場合", () => {
    beforeEach(() => {
      renderTutorial(secondStepViolatedProgress);
    });

    test("印の無い注げる先を押すと、印の線を濃くし直して手順の一言に戻すこと", () => {
      tapBottle(5);

      const headline = queryShownText(steps[1]?.message.headline ?? "");

      expect(headline).not.toBeNull();
      expect(getCuedBottles(recallSelector)).toEqual([secondDestination]);
    });
  });

  describe("手順をすべて終えた場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("手を離して残りを自分でそろえる一言にし、手が止まっても指ささずに、ヒントを出しておくこと", () => {
      advanceTime(longIdleMs);

      const headline = queryShownText(freePlay.headline);
      const hintButton = queryHintButton();

      expect(headline).not.toBeNull();
      expect(getCuedBottles()).toEqual([]);
      expect(hintButton).not.toBeNull();
    });

    test("ヒントを押すと、最も早くそろう注ぎの注ぎ元を指さし、ヒントを下げること", () => {
      pressHint();

      const cuedBottles = getCuedBottles();
      const hintButton = queryHintButton();

      expect(cuedBottles).toEqual([1]);
      expect(hintButton).toBeNull();
    });

    describe("ヒントを押した後の場合", () => {
      beforeEach(() => {
        pressHint();
      });

      test("次の手を入れると、指さしを消し、またヒントを出すこと", () => {
        tapBottle(1);

        const cuedBottles = getCuedBottles();
        const hintButton = queryHintButton();

        expect(cuedBottles).toEqual([]);
        expect(hintButton).not.toBeNull();
      });
    });
  });

  describe("手を離した後、1色そろう手の前の場合", () => {
    beforeEach(() => {
      renderTutorial(beforeOneColorProgress);
    });

    test("1色そろえると、その試験管にだけ応え、そろった数と残りの数を言うこと", () => {
      tapBottle(4);

      const headline = queryShownText("1色そろいました\nあと2色です");

      expect(getBottleLabel(4)).toBe("試験管 4: 緑、緑、緑、緑");
      expect(getCuedBottles(completedSelector)).toEqual([4]);
      expect(headline).not.toBeNull();
    });
  });

  describe("手を離した後、そろった試験管に栓をした場合", () => {
    beforeEach(() => {
      renderTutorial(stopperedProgress);
    });

    test("栓をした試験管を押すと、鳴らして、盤面の栓を手がかりに注げないわけを言うこと", () => {
      tapBottle(4);

      const violation = queryShownText("栓をした試験管からは注げません");

      expect(violation).not.toBeNull();
      expect(getPlayedSoundNames().at(-1)).toBe("tube-rattle.flac");
    });
  });

  describe("手を離した後、注ぎ元を選んだまま注げないわけを言われた場合", () => {
    beforeEach(() => {
      renderTutorial(releasedViolatedProgress);
    });

    test("手が止まっても、指ささずに違反の一言を残すこと", () => {
      advanceTime(longIdleMs);

      const violation = queryShownText(getViolationHeadline("different-color"));

      expect(getCuedBottles()).toEqual([]);
      expect(violation).not.toBeNull();
    });

    test("ヒントを押すと、そこから注ぐ注ぎ先を指さし、違反の一言を下げること", () => {
      pressHint();

      const violation = queryShownText(getViolationHeadline("different-color"));
      const headline = queryShownText(freePlay.headline);

      expect(getCuedBottles()).toEqual([5]);
      expect(violation).toBeNull();
      expect(headline).not.toBeNull();
    });
  });

  describe("残りが1手の場合", () => {
    beforeEach(() => {
      renderTutorial(beforeSolvedProgress);
    });

    test("そろえると、本番と同じ完成の音を1回鳴らし、完成の演出を終えて完成を伝えること", () => {
      tapBottle(lastSolvingBottle);
      advanceTime(CLEAR_FINALE_REDUCED_MOTION_HOLD_MS);

      const clearedSounds = getPlayedSoundNames().filter(
        (name) => name === "rack-chime.flac",
      );
      const headline = queryShownText(completion.home.headline);

      expect(clearedSounds).toHaveLength(1);
      expect(headline).not.toBeNull();
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("完成を伝え、覚えたルールを並べ、進み具合を満たすこと", () => {
      const headline = queryShownText(completion.home.headline);
      const detail = queryShownText(completion.home.detail ?? "");
      const recap = within(
        within(getScreen()).getByRole("list", { name: "覚えたルール" }),
      )
        .getAllByRole("listitem")
        .map((item) => item.textContent);

      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(recap).toEqual(waterSortTutorial.rules.map(({ label }) => label));
      expect(getProgressValue()).toBe("100");
    });

    test("ゲームのホームで開いているレベルを始められること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", {
          name: "レベル 2を遊ぶ",
        }),
      );

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });

    test("もう一度を押すと、入口を通さずに、始めの盤面で最初の手順から始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "もう一度" }),
      );

      const headline = queryShownText(steps[0]?.message.headline ?? "");
      const startButton = within(getScreen()).queryByRole("button", {
        name: "はじめる",
      });

      expect(getBottleLabel(1)).toBe(startFirstBottle);
      expect(headline).not.toBeNull();
      expect(getCuedBottles()).toEqual([firstSource]);
      expect(startButton).toBeNull();
      expect(getProgressValue()).toBe("0");
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    beforeEach(() => {
      render(
        <WaterSortTutorial
          open={true}
          initialProgress={completedProgress}
          onClose={onClose}
        />,
      );
    });

    test("いまの問題も同じルールだと伝え、プレイに戻れること", () => {
      const detail = queryShownText(completion.play.detail ?? "");
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "プレイに戻る" }),
      );

      expect(detail).not.toBeNull();
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  describe("注ぐ動きを見せる場合", () => {
    let finishAnimations: () => void;

    beforeEach(() => {
      finishAnimations = installPendingAnimations();
    });

    describe("最初の手順で注ぎ元を選んだ場合", () => {
      beforeEach(() => {
        renderTutorial(firstSourceSelectedProgress);
      });

      test("印の注ぎ先を押すと、注ぎ終えるまでは、一言と進み具合を替えず、指さしを出さず、次の手順の手を受け付けないこと", () => {
        tapBottle(firstDestination);

        const headline = queryShownText(
          steps[0]?.destinationMessage?.headline ?? "",
        );
        const secondSourceDisabled =
          getBottle(secondSource).hasAttribute("disabled");

        expect(headline).not.toBeNull();
        expect(getProgressValue()).toBe("0");
        expect(getCuedBottles()).toEqual([]);
        expect(secondSourceDisabled).toBe(true);
      });

      test("印の注ぎ先を押して注ぎ終えると、次の手順の一言と指さしを出すこと", async () => {
        tapBottle(firstDestination);
        await act(async () => {
          finishAnimations();
        });

        const headline = queryShownText(steps[1]?.message.headline ?? "");

        expect(headline).not.toBeNull();
        expect(getCuedBottles()).toEqual([secondSource]);
      });
    });

    describe("注げる先のルールを示した手順で、注げないわけを言われた場合", () => {
      beforeEach(() => {
        renderTutorial(secondStepViolatedProgress);
      });

      test("印の注ぎ先を押すと、注ぐ動きの間、前の違反の一言を残さず、手順の一言を出すこと", () => {
        tapBottle(secondDestination);

        const violation = queryShownText(
          getViolationHeadline("different-color"),
        );
        const headline = queryShownText(steps[1]?.message.headline ?? "");

        expect(violation).toBeNull();
        expect(headline).not.toBeNull();
      });
    });
  });

  describe("動きを減らす設定で開いた場合", () => {
    beforeEach(() => {
      stubReducedMotion();
      installPendingAnimations();
      renderTutorial();
    });

    test("はじめるを押すと、動きを待たずに始めの盤面で最初の手順を指さすこと", () => {
      pressStart();

      const headline = queryShownText(steps[0]?.message.headline ?? "");

      expect(getBottleLabel(1)).toBe(startFirstBottle);
      expect(headline).not.toBeNull();
      expect(getCuedBottles()).toEqual([firstSource]);
    });
  });

  describe("動きを減らす設定で最初の手順の場合", () => {
    beforeEach(() => {
      stubReducedMotion();
      installPendingAnimations();
      renderTutorial(playingProgress);
    });

    test("印の無い試験管を押すと、印の線を濃くし直すこと", () => {
      tapBottle(1);

      const recalled = getCuedBottles(recallSelector);

      expect(recalled).toEqual([firstSource]);
    });
  });

  describe("動きを減らす設定で最初の手順の注ぎ元を選んだ場合", () => {
    beforeEach(() => {
      stubReducedMotion();
      installPendingAnimations();
      renderTutorial(firstSourceSelectedProgress);
    });

    test("印の注ぎ先を押すと、注ぐ動きを待たずに次の手順を指さすこと", () => {
      tapBottle(firstDestination);

      const headline = queryShownText(steps[1]?.message.headline ?? "");

      expect(headline).not.toBeNull();
      expect(getCuedBottles()).toEqual([secondSource]);
    });
  });
});
