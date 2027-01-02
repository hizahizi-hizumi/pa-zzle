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
  type RopeUntangleTutorialAction,
  type RopeUntangleTutorialBoardState,
  type RopeUntangleTutorialRuleId,
  ropeUntangleTutorial,
} from "@/games/rope-untangle/tutorial/tutorial";
import { RopeUntangleTutorial } from "@/games/rope-untangle/ui/RopeUntangleTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  RopeUntangleTutorialRuleId,
  RopeUntangleTutorialBoardState
>;

const { intro, steps, freePlay, completion } = ropeUntangleTutorial;
const nextStepDelayMs = 900;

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
const movingProgress = perform(playingProgress, { type: "press", hole: 3 });
const releasedProgress = perform(
  movingProgress,
  { type: "drop", fromHole: 6, toHole: 8 },
  { type: "drop", fromHole: 3, toHole: 6 },
);
const completedProgress = completeTutorial(
  perform(releasedProgress, { type: "drop", fromHole: 0, toHole: 3 }),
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

function listCuedHoles(): (string | undefined)[] {
  return within(getScreen())
    .getAllByRole("button", { name: /^穴/ })
    .filter((button) => button.querySelector("[data-tutorial-cue]"))
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

afterEach(() => {
  cleanup();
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

    test("はじめるを押すと、最初の一言に替え、押す端を指すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );

      const headline = queryShownText(steps[0]?.message.headline);

      expect(headline).not.toBeNull();
      expect(listCuedHoles()).toEqual(["穴4"]);
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(playingProgress);
    });

    test("指した端を押すと、乗っているロープを赤くして見せてから、次の一言に替えること", () => {
      fireEvent.click(getHole(3));
      const blockingCount = getScreen().querySelectorAll(
        '[data-rope-tone="blocking"]',
      ).length;
      const heldHeadline = queryShownText(steps[0]?.message.headline);
      act(() => {
        vi.advanceTimersByTime(nextStepDelayMs);
      });

      const headline = queryShownText(steps[1]?.message.headline);

      expect(blockingCount).toBe(1);
      expect(heldHeadline).not.toBeNull();
      expect(headline).not.toBeNull();
      expect(listCuedHoles()).toEqual(["穴7", "穴9"]);
    });
  });

  describe("ロープをどける手順の場合", () => {
    beforeEach(() => {
      renderTutorial(movingProgress);
    });

    test("手順に無い端を押しても選ばず、指している所の枠を濃くし直すこと", () => {
      fireEvent.click(getHole(0));

      const recall = getHole(6).querySelector('[data-tutorial-cue="recall"]');

      expect(getHole(0).getAttribute("aria-pressed")).toBe("false");
      expect(recall).not.toBeNull();
    });
  });

  describe("手を離した場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("ヒントを押したときだけ、次に動かす端と行き先を示すこと", () => {
      const freePlayHeadline = queryShownText(freePlay.headline);
      const cuesBefore = listCuedHoles();
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      const cues = listCuedHoles();

      expect(freePlayHeadline).not.toBeNull();
      expect(cuesBefore).toEqual([]);
      expect(cues).toHaveLength(2);
    });

    test("最後の重なりをほどくと、完成の一言に替えること", () => {
      fireEvent.click(getHole(0));
      fireEvent.click(getHole(3));

      const headline = queryShownText(completion.home.headline);

      expect(headline).not.toBeNull();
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
      const detail = queryShownText(completion.play.detail ?? "");
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "プレイに戻る" }),
      );

      expect(detail).not.toBeNull();
      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
