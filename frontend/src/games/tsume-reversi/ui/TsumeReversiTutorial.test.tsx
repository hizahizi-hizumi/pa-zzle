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

const { STEP_REST_MS } = _private;
/** 白の休みの揺れが終わるまでを含めて、次の一言へ替わるまで。 */
const STEP_SETTLED_MS = 1000 + STEP_REST_MS;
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
  { type: "press", cellIndex: 28 },
  { type: "proceed" },
  { type: "proceed" },
);
const replyResultProgress = perform(
  replyProgress,
  { type: "press", cellIndex: 35 },
  { type: "proceed" },
);
const unplaceableProgress = perform(replyProgress, {
  type: "press",
  cellIndex: 24,
});
const passProgress = perform(replyResultProgress, { type: "advance" });
const releasedProgress = perform(
  passProgress,
  { type: "press", cellIndex: 19 },
  { type: "proceed" },
  { type: "advance" },
);
/** はずれの手を置き、白が置いた後。もう1手で行き詰まる。 */
const hopelessProgress = perform(
  releasedProgress,
  { type: "press", cellIndex: 30 },
  { type: "proceed" },
);
const cornerTakenProgress = perform(
  passProgress,
  { type: "press", cellIndex: 24 },
  { type: "proceed" },
  { type: "proceed" },
);
const lastMoveProgress = perform(releasedProgress, {
  type: "press",
  cellIndex: 24,
});
const completedProgress = completeTutorial(
  perform(lastMoveProgress, { type: "press", cellIndex: 31 }),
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

function listCuedCells(kind: string): (string | null | undefined)[] {
  return Array.from(
    getScreen().querySelectorAll(`[data-tutorial-cue="${kind}"]`),
  ).map((cue) =>
    (
      cue.closest("button") ?? cue.closest(".relative")?.querySelector("button")
    )?.getAttribute("aria-label"),
  );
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

    test("置くマスに輪郭と指を出すこと", () => {
      const marks = listCuedCells("mark");

      expect(marks).toEqual(["5行5列 空き"]);
      expect(listCuedCells("pointer")).toEqual(["5行5列 空き"]);
    });

    test("印の無いマスを押すと、印を濃くし直すこと", () => {
      fireEvent.click(getButton("5行1列 空き"));

      const recalled = listCuedCells("recall");

      expect(recalled).toEqual(["5行5列 空き"]);
    });

    test("指したマスに置くと音が鳴り、白が置いて裏返り終えてから、次の一言と印に替えること", () => {
      fireEvent.click(getButton("5行5列 空き"));
      const soundCountOnPlaced = vi.mocked(playSound).mock.calls.length;
      advance(TSUME_REVERSI_WHITE_MOVE_DELAY_MS);
      const headlineOnReplied = queryShownText(steps[0]?.message.headline);
      const marksOnReplied = listCuedCells("mark");
      advance(STEP_SETTLED_MS);

      expect(soundCountOnPlaced).toBeGreaterThan(0);
      expect(getButton("5行6列 白")).toBeDefined();
      expect(headlineOnReplied).not.toBeNull();
      expect(marksOnReplied).toEqual([]);
      expect(queryShownText(steps[1]?.message.headline)).not.toBeNull();
    });
  });

  describe("はさめるマスを選ぶ手順の場合", () => {
    beforeEach(() => {
      renderTutorial(replyProgress);
    });

    test("選ばせる2つのマスに、指を出さずに輪郭だけを付けること", () => {
      const marks = listCuedCells("mark");

      expect(marks).toEqual(["5行1列 空き", "6行6列 空き"]);
      expect(listCuedCells("pointer")).toEqual([]);
    });

    test("白が休みになる手を見届けてから、結果の一言を見せること", () => {
      fireEvent.click(getButton("6行6列 空き"));
      const headlineOnPlaced = queryShownText(steps[1]?.message.headline);
      advance(STEP_SETTLED_MS);

      expect(headlineOnPlaced).not.toBeNull();
      expect(queryShownText(steps[1]?.resultMessage?.headline)).not.toBeNull();
    });
  });

  describe("はさめないマスを押した後の場合", () => {
    beforeEach(() => {
      renderTutorial(unplaceableProgress);
    });

    test("正しいマスに置いても、結果の一言を見せるまで、置くことを促す一言へ戻さないこと", () => {
      fireEvent.click(getButton("6行6列 空き"));

      const instruction = queryShownText(steps[1]?.message.headline);

      expect(instruction).toBeNull();
      expect(
        queryShownText("そのマスに置いても\n白をはさめません"),
      ).not.toBeNull();
    });
  });

  describe("結果の一言を読む間の場合", () => {
    beforeEach(() => {
      renderTutorial(replyResultProgress);
    });

    test("次へを押すと、次の手順の一言に替えること", () => {
      fireEvent.click(getButton("次へ"));

      const headline = queryShownText(steps[2]?.message.headline);

      expect(headline).not.toBeNull();
    });
  });

  describe("読みを使う手順の場合", () => {
    beforeEach(() => {
      renderTutorial(passProgress);
    });

    test("始めは待ったを押せず、白に角を取られて裏返り終えてから、そのことを言うこと", () => {
      const cornerHeadline = "角の白ははさめないので\n最後まで白のまま残ります";
      const disabledOnStart = getButton("待った").disabled;
      fireEvent.click(getButton("5行1列 空き"));
      advance(TSUME_REVERSI_WHITE_MOVE_DELAY_MS);
      const shownOnCornerTaken = queryShownText(cornerHeadline);
      advance(STEP_SETTLED_MS);

      expect(disabledOnStart).toBe(true);
      expect(shownOnCornerTaken).toBeNull();
      expect(queryShownText(cornerHeadline)).not.toBeNull();
    });
  });

  describe("白に角を取られた後の場合", () => {
    beforeEach(() => {
      renderTutorial(cornerTakenProgress);
    });

    test("待っただけに指を出し、押すと手順の始めに戻ること", () => {
      const pointed = listCuedCells("pointer");
      fireEvent.click(getButton("待った"));

      expect(pointed).toEqual(["待った"]);
      expect(getButton("5行1列 空き")).toBeDefined();
      expect(queryShownText(steps[2]?.message.headline)).not.toBeNull();
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("求められるまで印を出さず、手を離したときの盤では待ったを押せないこと", () => {
      const marks = listCuedCells("mark");

      expect(marks).toEqual([]);
      expect(getButton("待った").disabled).toBe(true);
    });

    test("ヒントを押すと、置くマスに輪郭だけを付けて、わけを言うこと", () => {
      fireEvent.click(getButton("ヒント"));

      const marks = listCuedCells("mark");

      expect(marks).toEqual(["5行1列 空き"]);
      expect(listCuedCells("pointer")).toEqual([]);
      expect(
        queryShownText("このマスに黒を置くと\n白が休みになります"),
      ).not.toBeNull();
    });
  });

  describe("ヒントを出している場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
      fireEvent.click(getButton("ヒント"));
    });

    test("次の手を置くと、印を消して元の一言に戻すこと", () => {
      fireEvent.click(getButton("5行1列 空き"));

      const marks = listCuedCells("mark");

      expect(marks).toEqual([]);
      expect(queryShownText(freePlay.headline)).not.toBeNull();
    });
  });

  describe("もう全部黒にできない盤の場合", () => {
    beforeEach(() => {
      renderTutorial(hopelessProgress);
    });

    test("ヒントを押すまで何も言わず、押すと待ったを指すこと", () => {
      const headlineBefore = queryShownText(freePlay.headline);
      const pointersBefore = listCuedCells("pointer");
      fireEvent.click(getButton("ヒント"));

      expect(headlineBefore).not.toBeNull();
      expect(pointersBefore).toEqual([]);
      expect(listCuedCells("pointer")).toEqual(["待った"]);
      expect(
        queryShownText("この盤面からは\n全部黒に変えられません"),
      ).not.toBeNull();
    });

    test("白が残って行き詰まると、裏返り終えてから、そのことを言い、待ったを指すこと", () => {
      const stuckHeadline = "白が残っているのに\n黒も白も置けなくなりました";
      fireEvent.click(getButton("6行2列 空き"));
      const shownOnPlaced = queryShownText(stuckHeadline);
      advance(STUCK_SETTLED_MS);

      expect(shownOnPlaced).toBeNull();
      expect(queryShownText(stuckHeadline)).not.toBeNull();
      expect(listCuedCells("pointer")).toEqual(["待った"]);
    });
  });

  describe("最後の1手の場合", () => {
    beforeEach(() => {
      Element.prototype.animate = vi.fn<Element["animate"]>(
        () =>
          ({
            cancel: vi.fn(),
            finished: new Promise(() => {}),
          }) as unknown as Animation,
      );
      renderTutorial(lastMoveProgress);
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    function isCelebrated(): boolean {
      return (
        getScreen().querySelector("[data-tutorial-celebration]") !== null &&
        queryShownText(completion.home.headline) !== null
      );
    }

    test("石が裏返り終えてから、完成の一言を見せて祝うこと", () => {
      fireEvent.click(getButton("6行2列 空き"));
      const headlineOnPlaced = queryShownText(freePlay.headline);
      const celebratedOnPlaced = isCelebrated();
      advance(STEP_SETTLED_MS);

      expect(headlineOnPlaced).not.toBeNull();
      expect(celebratedOnPlaced).toBe(false);
      expect(isCelebrated()).toBe(true);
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
