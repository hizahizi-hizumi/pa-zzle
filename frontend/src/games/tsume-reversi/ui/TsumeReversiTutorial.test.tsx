import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import {
  type TsumeReversiTutorialBoardState,
  type TsumeReversiTutorialRuleId,
  tsumeReversiTutorial,
} from "@/games/tsume-reversi/tutorial/tutorial";
import { TsumeReversiTutorial } from "@/games/tsume-reversi/ui/TsumeReversiTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  TsumeReversiTutorialRuleId,
  TsumeReversiTutorialBoardState
>;

const { intro, steps, freePlay, completion } = tsumeReversiTutorial;

function press(progress: Progress, cellIndex: number): Progress {
  return performTutorialAction(tsumeReversiTutorial, progress, { cellIndex });
}

const playingProgress = finishTutorialIntro(
  startTutorial(tsumeReversiTutorial),
);
const releasedProgress = press(playingProgress, 32);
const completedProgress = completeTutorial(press(releasedProgress, 23));

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "詰めリバーシ" });
}

/** 一言は改行で折り返して見せるので、画面の文字としては空白に読む。 */
function queryShownText(text = ""): HTMLElement | null {
  return within(getScreen()).queryByText(text.replaceAll("\n", " "));
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("TsumeReversiTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(initialProgress?: Progress) {
    render(
      <TsumeReversiTutorial
        open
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

    test("何をするパズルかを、全部黒の盤と一緒に見せること", () => {
      const purpose = queryShownText(intro.purpose);
      const whiteStones = within(getScreen()).queryAllByRole("button", {
        name: /白$/,
      });

      expect(purpose).not.toBeNull();
      expect(whiteStones).toEqual([]);
    });

    test("はじめるを押すと、最初の盤面と一言に替えること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );

      const headline = queryShownText(steps[0]?.message.headline);

      expect(headline).not.toBeNull();
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(playingProgress);
    });

    test("指したマスに置くと、次の一言に替えること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "6行3列 空き" }),
      );

      const headline = queryShownText(freePlay.headline);

      expect(headline).not.toBeNull();
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("置けないマスを押すと、置けないことを言うこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "2行6列 空き" }),
      );

      const headline = queryShownText("そのマスには置けません");

      expect(headline).not.toBeNull();
    });
  });

  describe("解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("完成の一言を見せ、遊び始めるボタンで問題を始めること", () => {
      const headline = queryShownText(completion.home.headline);
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: /レベル 2/ }),
      );

      expect(headline).not.toBeNull();
      expect(playStart.onStart).toHaveBeenCalledOnce();
    });
  });
});
