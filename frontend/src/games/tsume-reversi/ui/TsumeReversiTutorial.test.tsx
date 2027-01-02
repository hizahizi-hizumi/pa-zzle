import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { TSUME_REVERSI_WHITE_MOVE_DELAY_MS } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import {
  type TsumeReversiTutorialAction,
  type TsumeReversiTutorialBoardState,
  type TsumeReversiTutorialRuleId,
  tsumeReversiTutorial,
} from "@/games/tsume-reversi/tutorial/tutorial";
import {
  _private,
  TsumeReversiTutorial,
} from "@/games/tsume-reversi/ui/TsumeReversiTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playSound: vi.fn<typeof playSound>(),
}));

type Progress = TutorialProgress<
  TsumeReversiTutorialRuleId,
  TsumeReversiTutorialBoardState
>;

const { PASS_SETTLE_MS } = _private;
const { intro, steps, freePlay, completion } = tsumeReversiTutorial;

/** 残った白の揺れを知らせるのは、最後の石が裏返り終えてから。 */
const STUCK_SETTLED_MS = 2000;

function perform(
  progress: Progress,
  ...actions: readonly TsumeReversiTutorialAction[]
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(tsumeReversiTutorial, current, action),
    progress,
  );
}

const playingProgress = finishTutorialIntro(
  startTutorial(tsumeReversiTutorial),
);
const replyProgress = perform(
  playingProgress,
  { type: "press", cellIndex: 13 },
  { type: "proceed" },
);
const passProgress = perform(
  replyProgress,
  { type: "press", cellIndex: 6 },
  { type: "proceed" },
);
const releasedProgress = perform(
  passProgress,
  { type: "press", cellIndex: 5 },
  { type: "proceed" },
);
const completedProgress = completeTutorial(
  perform(
    releasedProgress,
    { type: "press", cellIndex: 2 },
    { type: "press", cellIndex: 0 },
  ),
);

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "詰めリバーシ" });
}

/** 一言は改行で折り返して見せるので、画面の文字としては空白に読む。 */
function queryShownText(text = ""): HTMLElement | null {
  return within(getScreen()).queryByText(text.replaceAll("\n", " "));
}

function getButton(name: string): HTMLButtonElement {
  return within(getScreen()).getByRole<HTMLButtonElement>("button", { name });
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(playSound).mockClear();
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
      fireEvent.click(getButton("はじめる"));

      const headline = queryShownText(steps[0]?.message.headline);

      expect(headline).not.toBeNull();
    });
  });

  describe("黒を置く手順の場合", () => {
    beforeEach(() => {
      renderTutorial(playingProgress);
    });

    test("指したマスに置くと音が鳴り、間を置いて白が打ち返してから、次の一言に替えること", () => {
      fireEvent.click(getButton("3行2列 空き"));
      const soundCountOnPlaced = vi.mocked(playSound).mock.calls.length;
      const headlineOnPlaced = queryShownText(steps[0]?.message.headline);
      advance(TSUME_REVERSI_WHITE_MOVE_DELAY_MS);

      expect(soundCountOnPlaced).toBeGreaterThan(0);
      expect(headlineOnPlaced).not.toBeNull();
      expect(getButton("3行1列 白")).toBeDefined();
      expect(queryShownText(steps[1]?.message.headline)).not.toBeNull();
    });
  });

  describe("白が休みになる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(replyProgress);
    });

    test("白が休みになる手を見届けてから、次の一言に替えること", () => {
      fireEvent.click(getButton("2行1列 空き"));
      const headlineOnPlaced = queryShownText(steps[1]?.message.headline);
      advance(PASS_SETTLE_MS);

      expect(headlineOnPlaced).not.toBeNull();
      expect(queryShownText(steps[2]?.message.headline)).not.toBeNull();
    });
  });

  describe("読みを使う手順の場合", () => {
    beforeEach(() => {
      renderTutorial(passProgress);
    });

    test("白に角を取られると、白が続けて打つ間も、角のことを言い続けること", () => {
      const cornerHeadline = "角の白ははさめないので\nもう黒にできません";
      fireEvent.click(getButton("2行2列 空き"));
      advance(TSUME_REVERSI_WHITE_MOVE_DELAY_MS);
      const shownOnCornerTaken = queryShownText(cornerHeadline);
      advance(TSUME_REVERSI_WHITE_MOVE_DELAY_MS);

      expect(shownOnCornerTaken).not.toBeNull();
      expect(queryShownText(cornerHeadline)).not.toBeNull();
    });

    test("白に角を取られると待ったを押せるようになり、押すと手順の始めに戻ること", () => {
      const disabledOnStart = getButton("待った").disabled;
      fireEvent.click(getButton("2行2列 空き"));
      advance(TSUME_REVERSI_WHITE_MOVE_DELAY_MS);
      const disabledOnLost = getButton("待った").disabled;
      fireEvent.click(getButton("待った"));

      expect([disabledOnStart, disabledOnLost]).toEqual([true, false]);
      expect(getButton("2行2列 空き")).toBeDefined();
      expect(queryShownText(steps[2]?.message.headline)).not.toBeNull();
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("黒を置いて白も打った後でも、まだ打てる間は残りを解かせる一言のままにすること", () => {
      fireEvent.click(getButton("2行2列 空き"));
      advance(TSUME_REVERSI_WHITE_MOVE_DELAY_MS);

      const headline = queryShownText(freePlay.headline);

      expect(headline).not.toBeNull();
    });

    test("白が残って行き詰まると、裏返り終えてから、そのことを言うこと", () => {
      const stuckHeadline = "白が残ったまま\n黒も白も打てなくなりました";
      fireEvent.click(getButton("2行2列 空き"));
      advance(TSUME_REVERSI_WHITE_MOVE_DELAY_MS);
      fireEvent.click(getButton("1行1列 空き"));
      const shownOnPlaced = queryShownText(stuckHeadline);
      advance(STUCK_SETTLED_MS);

      expect(shownOnPlaced).toBeNull();
      expect(queryShownText(stuckHeadline)).not.toBeNull();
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
