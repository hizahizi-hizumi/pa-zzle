import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import type { FukumenzanSelection } from "@/games/fukumenzan/play/fukumenzan-play-state";
import type { FukumenzanDigit } from "@/games/fukumenzan/puzzle/state";
import {
  FUKUMENZAN_TUTORIAL_LETTERS,
  type FukumenzanTutorialAction,
  type FukumenzanTutorialBoardState,
  type FukumenzanTutorialRuleId,
  fukumenzanTutorial,
} from "@/games/fukumenzan/tutorial/tutorial";
import { FukumenzanTutorial } from "@/games/fukumenzan/ui/FukumenzanTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  playLayeredSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
}));

const { steps, freePlay, completion } = fukumenzanTutorial;

type Progress = TutorialProgress<
  FukumenzanTutorialRuleId,
  FukumenzanTutorialBoardState
>;

/** 手順を終えた手の後、次の印と一言に替わるまでより長い間。 */
const nextCueMs = 1_000;

function letterOf(letterText: string): number {
  return FUKUMENZAN_TUTORIAL_LETTERS.indexOf(letterText);
}

function selectLetter(letterText: string): FukumenzanSelection {
  return { kind: "letter", letter: letterOf(letterText) };
}

function place(
  letterText: string,
  digit: FukumenzanDigit,
): FukumenzanTutorialAction {
  return { type: "place", letter: letterOf(letterText), digit };
}

function writeCandidate(
  letterText: string,
  digit: FukumenzanDigit,
): FukumenzanTutorialAction {
  return { type: "candidate", letter: letterOf(letterText), digit };
}

function performAll(
  progress: Progress,
  actions: readonly FukumenzanTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(fukumenzanTutorial, current, action),
    progress,
  );
}

/** 手順ごとの、手順どおりの手。 */
const stepActions: readonly (readonly FukumenzanTutorialAction[])[] = [
  [place("T", 1)],
  [place("U", 2)],
  [place("M", 0)],
  [writeCandidate("Y", 8), writeCandidate("Y", 9)],
  [place("Y", 8)],
];

const firstStepProgress = finishTutorialIntro(
  startTutorial(fukumenzanTutorial),
);

function progressAfterSteps(count: number): Progress {
  return performAll(firstStepProgress, stepActions.slice(0, count).flat());
}

const freePlayProgress = progressAfterSteps(stepActions.length);

const beforeLastMoveProgress = performAll(freePlayProgress, [place("A", 4)]);

const completedProgress = completeTutorial(
  performAll(beforeLastMoveProgress, [place("E", 6)]),
);

const notesRequiredNotice =
  "札を入れる前にメモをオンにして\nYに入るかもしれない数字を書きます";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** 一言は改行（`\n`）で折り返して見せるので、画面の文字としては空白に読む。 */
function queryShownText(text: string): HTMLElement | null {
  return within(getScreen()).queryByText(text.replaceAll("\n", " "));
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "覆面算" });
}

function getLetterTiles(letterText: string): HTMLElement[] {
  return within(
    within(getScreen()).getByRole("group", { name: "式" }),
  ).getAllByRole("button", { name: new RegExp(`^${letterText}($| |（)`) });
}

function isLetterSelected(letterText: string): boolean {
  return getLetterTiles(letterText)[0]!.getAttribute("aria-pressed") === "true";
}

function pressLetter(letterText: string): void {
  fireEvent.click(getLetterTiles(letterText)[0]!);
}

function getCardRow(): HTMLElement {
  return within(getScreen()).getByRole("group", { name: "札" });
}

function pressCard(digit: number): void {
  fireEvent.click(
    within(getCardRow()).getByRole("button", {
      name: new RegExp(`^${digit} の札`),
    }),
  );
}

function getNotesButton(): HTMLElement {
  return within(getScreen()).getByRole("button", { name: "メモ" });
}

function pressNotes(): void {
  fireEvent.click(getNotesButton());
}

function pressHint(): void {
  fireEvent.click(within(getScreen()).getByRole("button", { name: "ヒント" }));
}

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** 指の印が付いている文字。 */
function getPointedLetters(): string[] {
  return within(within(getScreen()).getByRole("group", { name: "式" }))
    .getAllByRole("button")
    .filter((tile) => tile.querySelector('[data-tutorial-cue="pointer"]'))
    .map((tile) => tile.getAttribute("aria-label") ?? "");
}

function isLetterMarked(letterText: string): boolean {
  return (
    getLetterTiles(letterText)[0]!.querySelector(
      '[data-tutorial-cue="mark"]',
    ) !== null
  );
}

describe("FukumenzanTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  /** 手順を終えた手の後の進行は、決め手を見せ終えて次の印が出るまで待つ。 */
  function renderTutorial(
    initialProgress?: Progress,
    {
      selection,
      notesMode,
    }: { selection?: FukumenzanSelection; notesMode?: boolean } = {},
  ): void {
    render(
      <FukumenzanTutorial
        open={true}
        playStart={playStart}
        initialProgress={initialProgress}
        initialSelection={selection}
        initialNotesMode={notesMode}
        onClose={onClose}
      />,
    );
    if (initialProgress?.boardState.lastMove?.fitsStep) {
      advanceTime(nextCueMs);
    }
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onClose = vi.fn<() => void>();
    playStart = { difficulty: "1", onStart: vi.fn<() => void>() };
  });

  describe("入口を見せる場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("はじめるを押すと、最初の手順の一言を出し、入れる文字に指の印を付けること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );
      advanceTime(0);

      const headline = queryShownText(steps[0]!.message.headline);
      const pointedLetters = getPointedLetters();

      expect(headline).not.toBeNull();
      expect(pointedLetters).toEqual(["T"]);
    });
  });

  describe("札の入れ方を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(firstStepProgress);
    });

    test("印の無い文字を押しても選ばず、印を濃くし直すこと", () => {
      pressLetter("U");

      const selected = isLetterSelected("U");
      const recall = getLetterTiles("T").some((tile) =>
        tile.querySelector('[data-tutorial-cue="recall"]'),
      );

      expect(selected).toBe(false);
      expect(recall).toBe(true);
    });

    test("メモを押しても切り替えないこと", () => {
      pressNotes();

      const pressed = getNotesButton().getAttribute("aria-pressed");

      expect(pressed).toBeNull();
    });
  });

  describe("札の入れ方を教える手順で、T を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(firstStepProgress, { selection: selectLetter("T") });
    });

    test("1でない札を押しても、T の選びを保ったまま1の札の印を濃くし直すこと", () => {
      pressCard(5);

      const selected = isLetterSelected("T");
      const recall = within(getCardRow())
        .getByRole("button", { name: "1 の札" })
        .querySelector('[data-tutorial-cue="recall"]');

      expect(selected).toBe(true);
      expect(recall).not.toBeNull();
    });

    test("1の札を入れると、決め手を見せる間は一言を保ち、その後に次の手順へ替えること", () => {
      pressCard(1);
      const heldHeadline = queryShownText(steps[0]!.message.headline);
      advanceTime(nextCueMs);

      const nextHeadline = queryShownText(steps[1]!.message.headline);
      const tLabels = getLetterTiles("T").map((tile) => tile.ariaLabel);
      const pointedLetters = getPointedLetters();

      expect(tLabels).toEqual(Array(4).fill("T に 1"));
      expect(heldHeadline).not.toBeNull();
      expect(nextHeadline).not.toBeNull();
      expect(pointedLetters).toEqual(["U"]);
    });
  });

  describe("札を自分で選ぶ手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(1));
    });

    test("印の文字を選ぶと指を消して輪郭だけを残すこと", () => {
      pressLetter("U");

      const marked = isLetterMarked("U");
      const pointedLetters = getPointedLetters();

      expect(pointedLetters).toEqual([]);
      expect(marked).toBe(true);
    });
  });

  describe("違う文字には違う数字を示す手順で、M を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(2), { selection: selectLetter("M") });
    });

    test("ほかの文字に入っている札の空いた所を押すと、選びを保ってその札の在りかを言うこと", () => {
      fireEvent.click(
        within(getCardRow()).getByRole("button", { name: /^1 の札の場所/ }),
      );

      const selected = isLetterSelected("M");
      const notice = queryShownText("1の札はもうTに入っています");

      expect(selected).toBe(true);
      expect(notice).not.toBeNull();
    });

    test("答えと違う札を入れても、M を選んだままにすること", () => {
      pressCard(3);

      const selected = isLetterSelected("M");

      expect(selected).toBe(true);
    });
  });

  describe("違う文字には違う数字を示す手順で、M に答えと違う札を入れて選んだままの場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(progressAfterSteps(2), [place("M", 3)]), {
        selection: selectLetter("M"),
      });
    });

    test("答えの札を押すと入れ替え、次の手順へ進むこと", () => {
      pressCard(0);
      advanceTime(nextCueMs);

      const headline = queryShownText(steps[3]!.message.headline);

      expect(headline).not.toBeNull();
    });
  });

  describe("候補を書く手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(3));
    });

    test("メモの切り替えに指の印を付けること", () => {
      const pointer = getNotesButton().querySelector(
        '[data-tutorial-cue="pointer"]',
      );
      const pointedLetters = getPointedLetters();

      expect(pointer).not.toBeNull();
      expect(pointedLetters).toEqual([]);
    });
  });

  describe("候補を書く手順で、Y を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(3), { selection: selectLetter("Y") });
    });

    test("メモをオンにせずに札を入れようとすると、選びを保ってメモで書くことを言うこと", () => {
      pressCard(8);

      const selected = isLetterSelected("Y");
      const notice = queryShownText(notesRequiredNotice);

      expect(selected).toBe(true);
      expect(notice).not.toBeNull();
    });

    describe("メモをオンにせずに札を入れようとした場合", () => {
      beforeEach(() => {
        pressCard(8);
      });

      test("メモをオンにすると、メモで書くことを言う一言を消すこと", () => {
        pressNotes();

        const notice = queryShownText(notesRequiredNotice);
        const headline = queryShownText(steps[3]!.message.headline);

        expect(notice).toBeNull();
        expect(headline).not.toBeNull();
      });
    });
  });

  const writeCases = [
    ["Y", selectLetter("Y"), () => pressCard(7)],
    ["7 の札", { kind: "card", digit: 7 }, () => pressLetter("Y")],
  ] as const satisfies readonly (readonly [
    string,
    FukumenzanSelection,
    () => void,
  ])[];

  describe.each(writeCases)(
    "候補を書く手順で、メモをオンにして %s を選んだ場合",
    (_, selection, pressOther) => {
      beforeEach(() => {
        renderTutorial(progressAfterSteps(3), { selection, notesMode: true });
      });

      test("入らない候補を書いても、同じ札をもう一度押して消せるよう Y を選んだままにすること", () => {
        pressOther();

        const label = getLetterTiles("Y")[0]!.getAttribute("aria-label");
        const selected = isLetterSelected("Y");

        expect(label).toBe("Y（候補 7）");
        expect(selected).toBe(true);
      });
    },
  );

  describe("最後の手順で、Y を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(stepActions.length - 1), {
        selection: selectLetter("Y"),
      });
    });

    test("札を入れて手順を終えても、決め手を見せる間は一言を保ってから手を離すこと", () => {
      pressCard(8);
      const held = queryShownText(steps.at(-1)!.message.headline);
      const freePlayBeforeDelay = queryShownText(freePlay.headline);
      advanceTime(nextCueMs);

      const freePlayHeadline = queryShownText(freePlay.headline);

      expect(held).not.toBeNull();
      expect(freePlayBeforeDelay).toBeNull();
      expect(freePlayHeadline).not.toBeNull();
    });
  });

  describe("手順を終えた場合", () => {
    beforeEach(() => {
      renderTutorial(freePlayProgress);
    });

    test("残りを解かせる一言を出し、ヒントを出せること", () => {
      const headline = queryShownText(freePlay.headline);
      const hintButton = within(getScreen()).queryByRole("button", {
        name: "ヒント",
      });
      const pointedLetters = getPointedLetters();

      expect(headline).not.toBeNull();
      expect(hintButton).not.toBeNull();
      expect(pointedLetters).toEqual([]);
    });

    test("ヒントを押すと、候補を書いて決める文字に印を付けること", () => {
      pressHint();

      const headline = queryShownText(
        "Aに入るのは4か9です\n百の位を見てどちらかに決めます",
      );
      const pointedLetters = getPointedLetters();

      expect(headline).not.toBeNull();
      expect(pointedLetters).toEqual(["A"]);
    });
  });

  describe("手順を終えた後に、足し算が合わない札を入れた場合", () => {
    beforeEach(() => {
      renderTutorial(
        performAll(freePlayProgress, [place("A", 9), place("E", 7)]),
      );
    });

    test("ヒントを押しても、答えと違う札の入った A に指を出さず輪郭だけにすること", () => {
      pressHint();

      const marked = isLetterMarked("A");
      const pointedLetters = getPointedLetters();

      expect(pointedLetters).toEqual([]);
      expect(marked).toBe(true);
    });
  });

  describe("最後の文字を残して E を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(beforeLastMoveProgress, { selection: selectLetter("E") });
    });

    test("最後の札を入れると、完成を伝え、ゲームのホームで開いているレベルを遊ぶ操作を出すこと", () => {
      pressCard(6);
      advanceTime(nextCueMs);

      const detail = queryShownText(completion.home.detail ?? "");
      const finish = within(getScreen()).queryByRole("button", {
        name: "レベル 1を遊ぶ",
      });

      expect(detail).not.toBeNull();
      expect(finish).not.toBeNull();
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("ゲームのホームで開いているレベルを遊ぶ操作で、本番を始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "レベル 1を遊ぶ" }),
      );

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });
  });
});
