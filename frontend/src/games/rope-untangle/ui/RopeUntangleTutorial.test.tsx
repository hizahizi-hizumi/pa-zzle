import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { ropeUntangleLevelCombinations } from "@/games/rope-untangle/difficulty";
import {
  getHolePoints,
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
} from "@/games/rope-untangle/puzzle/board-geometry";
import {
  type RopeUntangleTutorialAction,
  type RopeUntangleTutorialBoardState,
  type RopeUntangleTutorialRuleId,
  ropeUntangleTutorial,
  ropeUntangleTutorialHintMessage,
} from "@/games/rope-untangle/tutorial/tutorial";
import { RopeUntangleTutorial } from "@/games/rope-untangle/ui/RopeUntangleTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";
import { playSound } from "@/lib/audio/sound-effects";

type Progress = TutorialProgress<
  RopeUntangleTutorialRuleId,
  RopeUntangleTutorialBoardState
>;

const { intro, steps, freePlay, completion } = ropeUntangleTutorial;
const nextStepDelayMs = 900;
const stuckDelayMs = 4_000;
/** 本番の盤で、赤が戻るまで。 */
const redHoldMs = 1_600;

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

function perform(
  progress: Progress,
  ...actions: readonly RopeUntangleTutorialAction[]
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(ropeUntangleTutorial, current, action),
    progress,
  );
}

const playingProgress = finishTutorialIntro(
  startTutorial(ropeUntangleTutorial),
);
const coveredProgress = perform(playingProgress, {
  type: "drop",
  fromHole: 0,
  toHole: 4,
});
const uncoverProgress = perform(coveredProgress, { type: "press", hole: 11 });
const untangleProgress = perform(uncoverProgress, {
  type: "drop",
  fromHole: 2,
  toHole: 5,
});
const releasedProgress = perform(untangleProgress, {
  type: "drop",
  fromHole: 11,
  toHole: 2,
});
const lastMoveProgress = perform(releasedProgress, {
  type: "drop",
  fromHole: 9,
  toHole: 0,
});
const completedProgress = completeTutorial(
  perform(lastMoveProgress, { type: "drop", fromHole: 7, toHole: 9 }),
);

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "ロープほどき" });
}

/** 一言は改行で折り返して見せるので、画面の文字としては空白に読む。 */
function queryShownText(text = ""): HTMLElement | null {
  return within(getScreen()).queryByText(text.replaceAll("\n", " "));
}

function getHole(hole: number): HTMLElement {
  return within(getScreen()).getByRole("button", {
    name: new RegExp(`^穴${hole + 1} `),
  });
}

function countTones(tone: string): number {
  return getScreen().querySelectorAll(`[data-rope-tone="${tone}"]`).length;
}

function hasPointer(hole: number): boolean {
  return getHole(hole).querySelector('[data-tutorial-cue="pointer"]') !== null;
}

function waitFor(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** 端を、隣の穴のほうへ少し引いたまま止める。 */
function startCarrying(hole: number): void {
  const { x, y } = getHolePoints(12)[hole]!;
  const board = within(getScreen()).getByRole("group");
  const pointer = { pointerId: 1, pointerType: "mouse", isPrimary: true };
  fireEvent.pointerDown(board, { ...pointer, clientX: x, clientY: y });
  fireEvent.pointerMove(board, { ...pointer, clientX: x, clientY: y + 20 });
}

function listCuedHoles(): (string | undefined)[] {
  return within(getScreen())
    .getAllByRole("button", { name: /^穴/ })
    .filter((button) => button.querySelector("[data-tutorial-cue]"))
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("RopeUntangleTutorial", () => {
  const onClose = vi.fn<() => void>();
  const playStart: TutorialPlayStart = {
    difficulty: "2",
    onStart: vi.fn<() => void>(),
  };

  function renderTutorial(initialProgress?: Progress) {
    render(
      <RopeUntangleTutorial
        open
        playStart={playStart}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
    // 盤の大きさを返さない jsdom で、盤の座標を画面の位置にそのまま使う。
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, ROPE_UNTANGLE_BOARD_WIDTH, ROPE_UNTANGLE_BOARD_HEIGHT),
    );
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  describe("開いた場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("何をするパズルかを見せ、盤をまだ押せなくすること", () => {
      const purpose = queryShownText(intro.purpose);
      const hole = getHole(3);

      expect(purpose).not.toBeNull();
      expect(hole.hasAttribute("disabled")).toBe(true);
    });

    test("はじめるを押すと、最初の一言に替え、運ぶ端と行き先を指すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );

      const headline = queryShownText(steps[0]?.message.headline);
      const cuedHoles = listCuedHoles();

      expect(headline).not.toBeNull();
      expect(cuedHoles).toEqual(["穴1", "穴5"]);
    });
  });

  describe("端を運ぶ手順の場合", () => {
    beforeEach(() => {
      renderTutorial(playingProgress);
    });

    test("指した端を押すと、行き先の穴だけを指すこと", () => {
      fireEvent.click(getHole(0));

      const cuedHoles = listCuedHoles();

      expect(cuedHoles).toEqual(["穴5"]);
      expect(hasPointer(4)).toBe(true);
    });

    test("指した端を運んでいる間は、元の穴を指さず、行き先に印だけを残すこと", () => {
      startCarrying(0);

      const cuedHoles = listCuedHoles();

      expect(cuedHoles).toEqual(["穴5"]);
      expect(hasPointer(4)).toBe(false);
    });

    test("手順に無い端を押しても選ばず、音も鳴らさずに、印を濃くし直すこと", () => {
      fireEvent.click(getHole(3));

      const recall = getHole(0).querySelector('[data-tutorial-cue="recall"]');

      expect(getHole(3).getAttribute("aria-pressed")).toBe("false");
      expect(recall).not.toBeNull();
      expect(playSound).not.toHaveBeenCalled();
    });
  });

  describe("下になったロープの端を押す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(coveredProgress);
    });

    test("手が止まるまで、どの端かを指さないこと", () => {
      const before = listCuedHoles();
      waitFor(stuckDelayMs);

      const cuedHoles = listCuedHoles();

      expect(before).toEqual([]);
      expect(cuedHoles).toEqual(["穴12"]);
    });
  });

  describe("下になったロープの端を押した場合", () => {
    beforeEach(() => {
      renderTutorial(coveredProgress);
      fireEvent.click(getHole(11));
    });

    test("押すと、乗っているロープを赤くして本番の音を鳴らし、一言はまだ替えないこと", () => {
      const blockingCount = countTones("blocking");
      const headline = queryShownText(steps[1]?.message.headline);

      expect(blockingCount).toBe(1);
      expect(headline).not.toBeNull();
      expect(playSound).toHaveBeenCalledOnce();
    });

    test("見届ける間を置いてから、赤いままで次の一言に替え、どこも指さないこと", () => {
      waitFor(nextStepDelayMs);
      waitFor(redHoldMs);

      const headline = queryShownText(steps[2]?.message.headline);
      const cuedHoles = listCuedHoles();

      expect(headline).not.toBeNull();
      expect(cuedHoles).toEqual([]);
      expect(countTones("blocking")).toBe(1);
    });

    describe("次の手順の一言に替わった後", () => {
      beforeEach(() => {
        waitFor(nextStepDelayMs);
        vi.mocked(playSound).mockClear();
      });

      test("どける端を選んでやめても、赤いロープを残し、音を鳴らし直さないこと", () => {
        fireEvent.click(getHole(2));
        fireEvent.click(getHole(2));

        const blockingCount = countTones("blocking");

        expect(blockingCount).toBe(1);
        expect(playSound).not.toHaveBeenCalled();
      });
    });
  });

  describe("じゃまなロープをどける手順の場合", () => {
    beforeEach(() => {
      renderTutorial(uncoverProgress);
    });

    test("手が止まったら、どけるロープの端を指すこと", () => {
      const before = listCuedHoles();
      waitFor(stuckDelayMs);

      const cuedHoles = listCuedHoles();

      expect(before).toEqual([]);
      expect(cuedHoles).toHaveLength(1);
      expect(hasPointer(4) || hasPointer(2)).toBe(true);
    });

    test("端を運んでいる間は、手が止まったとみなさず、元の穴を指さないこと", () => {
      startCarrying(2);
      waitFor(stuckDelayMs);

      const cuedHoles = listCuedHoles();

      expect(cuedHoles).toEqual([]);
    });

    test("遊び方を開いている間は、手が止まったとみなさないこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "遊び方" }),
      );
      waitFor(stuckDelayMs);

      const pointer = document.querySelector('[data-tutorial-cue="pointer"]');

      expect(pointer).toBeNull();
    });

    test("ほかのロープの端を押すと、わけを一言で返し、どけるロープの両端に印を付けること", () => {
      fireEvent.click(getHole(1));

      const headline = queryShownText(
        "今押したロープの上に\n赤くなったロープが乗っています",
      );
      const cuedHoles = listCuedHoles();

      expect(headline).not.toBeNull();
      expect(cuedHoles).toEqual(["穴3", "穴5"]);
      expect(hasPointer(2)).toBe(false);
    });
  });

  describe("外れた手の後に、どける端を選んでいる場合", () => {
    beforeEach(() => {
      renderTutorial(
        perform(
          uncoverProgress,
          { type: "press", hole: 1 },
          { type: "press", hole: 2 },
        ),
      );
    });

    test("正しく動かすと、見届ける間は、外れた手への一言をその手順の一言に戻し、着いた穴に印を出すこと", () => {
      fireEvent.click(getHole(5));

      const headline = queryShownText(steps[2]?.message.headline);
      const cuedHoles = listCuedHoles();

      expect(headline).not.toBeNull();
      expect(cuedHoles).toEqual(["穴6"]);
    });

    test("見届ける間に打った次の手には、手順を終えた印を付けないこと", () => {
      fireEvent.click(getHole(5));
      fireEvent.click(getHole(3));
      fireEvent.click(getHole(2));

      const cuedHoles = listCuedHoles();

      expect(getHole(2).getAttribute("aria-label")).toContain("の端");
      expect(cuedHoles).toEqual([]);
    });
  });

  describe("ほかのロープと重ならない穴へ動かす手順の場合", () => {
    beforeEach(() => {
      renderTutorial(untangleProgress);
    });

    test("動かすロープの両端に、指の無い印を付けること", () => {
      const cuedHoles = listCuedHoles();

      expect(cuedHoles).toEqual(["穴4", "穴12"]);
      expect(hasPointer(3)).toBe(false);
    });
  });

  describe("端を選んでいる場合", () => {
    beforeEach(() => {
      renderTutorial(perform(releasedProgress, { type: "press", hole: 9 }));
    });

    test("Esc では、チュートリアルを閉じずに選びを外すこと", () => {
      fireEvent.keyDown(getHole(9), { key: "Escape" });

      const pressed = getHole(9).getAttribute("aria-pressed");

      expect(pressed).toBe("false");
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  describe("手を離した場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("手を離したことを言い、どこも指さないこと", () => {
      const headline = queryShownText(freePlay.headline);
      const cuedHoles = listCuedHoles();

      expect(headline).not.toBeNull();
      expect(cuedHoles).toEqual([]);
    });

    test("ヒントを押すと、次に動かす端と行き先を示すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      const cuedHoles = listCuedHoles();

      expect(cuedHoles).toHaveLength(2);
    });

    test("外れた手への一言が出ている間にヒントを押しても、手がかりの一言に替えて赤を消すこと", () => {
      fireEvent.click(getHole(7));
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      const headline = queryShownText(ropeUntangleTutorialHintMessage.headline);

      expect(headline).not.toBeNull();
      expect(countTones("blocking")).toBe(0);
    });

    test("外れた手で手がかりが消えたら、動かせる端を選んでも戻さないこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );
      fireEvent.click(getHole(7));
      fireEvent.click(getHole(9));

      const headline = queryShownText(ropeUntangleTutorialHintMessage.headline);

      expect(headline).toBeNull();
    });
  });

  describe("最後の手を残す場合", () => {
    beforeEach(() => {
      renderTutorial(perform(lastMoveProgress, { type: "press", hole: 7 }));
    });

    test("最後の重なりをほどくと、完成の一言に替えること", () => {
      fireEvent.click(getHole(9));

      const headline = queryShownText(completion.home.headline);

      expect(headline).not.toBeNull();
    });
  });

  describe("完成の演出を見せている場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({
        toFake: ["setTimeout", "clearTimeout", "performance"],
      });
      renderTutorial(perform(lastMoveProgress, { type: "press", hole: 7 }));
      fireEvent.click(getHole(9));
      waitFor(800);
      vi.mocked(playSound).mockClear();
    });

    test("盤を押して飛ばすと、残りの音の代わりに仕上げの音だけを鳴らすこと", () => {
      fireEvent.pointerDown(within(getScreen()).getByRole("group"));
      waitFor(3_000);

      const playedCount = vi.mocked(playSound).mock.calls.length;

      expect(playedCount).toBe(1);
    });
  });

  describe("解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("覚えたルールを振り返り、開いた難易度で遊び始められること", () => {
      const rules = ropeUntangleTutorial.rules.map(({ label }) =>
        queryShownText(label),
      );
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: /遊ぶ/ }),
      );

      expect(rules).not.toContain(null);
      expect(playStart.onStart).toHaveBeenCalledOnce();
    });
  });

  test("完成の一言が、留めた端の出始めるレベルを、難易度の決まりのとおりに言うこと", () => {
    const firstLevel = Object.entries(ropeUntangleLevelCombinations).find(
      ([, { pinnedEndCount }]) => pinnedEndCount.maximum > 0,
    )?.[0];

    const details = Object.values(completion).map(({ detail }) => detail);

    expect(
      details.every((detail) => detail?.startsWith(`レベル${firstLevel}から`)),
    ).toBe(true);
  });

  describe("プレイ中のメニューから開いて解き終えた場合", () => {
    beforeEach(() => {
      render(
        <RopeUntangleTutorial
          open
          initialProgress={completedProgress}
          onClose={onClose}
        />,
      );
    });

    test("プレイ中の盤面へのつながりを言い、プレイに戻れること", () => {
      const headline = queryShownText(completion.play.headline);
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "プレイに戻る" }),
      );

      expect(headline).not.toBeNull();
      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
