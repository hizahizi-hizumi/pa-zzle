import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { fukumenzanTutorial } from "@/games/fukumenzan/tutorial/tutorial";
import { FukumenzanTutorial } from "@/games/fukumenzan/ui/FukumenzanTutorial";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  playLayeredSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
}));

const { steps, freePlay, completion } = fukumenzanTutorial;

/** 手順を終えた手の後、次の印と一言に替わるまでより長い間。 */
const nextCueMs = 1_000;

const playStart: TutorialPlayStart = { difficulty: "1", onStart: vi.fn() };
const onClose = vi.fn();

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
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

function pressLetter(letterText: string): void {
  fireEvent.click(getLetterTiles(letterText)[0]!);
}

function pressCard(digit: number): void {
  fireEvent.click(
    within(within(getScreen()).getByRole("group", { name: "札" })).getByRole(
      "button",
      { name: new RegExp(`^${digit} の札`) },
    ),
  );
}

function pressNotes(): void {
  fireEvent.click(within(getScreen()).getByRole("button", { name: "メモ" }));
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

/** 手順ごとの、手順どおりの押し方。最後の手順は、終えた後に待たない。 */
const stepPresses: readonly (() => void)[] = [
  () => {
    pressLetter("T");
    pressCard(1);
  },
  () => {
    pressLetter("U");
    pressCard(2);
  },
  () => {
    pressLetter("M");
    pressCard(0);
  },
  () => {
    pressNotes();
    pressLetter("Y");
    pressCard(8);
    pressCard(9);
  },
  () => {
    pressNotes();
    pressLetter("Y");
    pressCard(8);
  },
];

/** 最初から `count` 個の手順を終え、次の手順の印が出るまで待つ。 */
function playSteps(count: number): void {
  for (const press of stepPresses.slice(0, count)) {
    press();
    advanceTime(nextCueMs);
  }
}

function playGuidedSteps(): void {
  playSteps(stepPresses.length);
}

function getNoteToggle(): HTMLElement {
  return within(getScreen()).getByRole("button", { name: "メモ" });
}

describe("ゲームのホームから開いた場合", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    render(
      <FukumenzanTutorial
        open={true}
        playStart={playStart}
        onClose={onClose}
      />,
    );
    fireEvent.click(
      within(getScreen()).getByRole("button", { name: "はじめる" }),
    );
  });

  test("最初の手順の一言を出し、入れる文字に指の印を付けること", () => {
    const headline = queryShownText(steps[0]!.message.headline);

    expect(headline).not.toBeNull();
    expect(getPointedLetters()).toEqual(["T"]);
  });

  test("印の無い文字を押しても選ばず、印を濃くし直すこと", () => {
    pressLetter("U");

    const selected = getLetterTiles("U")[0]!.getAttribute("aria-pressed");
    const recall = getLetterTiles("T").some((tile) =>
      tile.querySelector('[data-tutorial-cue="recall"]'),
    );

    expect(selected).toBe("false");
    expect(recall).toBe(true);
  });

  test("T を選んで1でない札を押しても、T の選びを保ったまま1の札の印を濃くし直すこと", () => {
    pressLetter("T");
    pressCard(5);

    const selected = getLetterTiles("T")[0]!.getAttribute("aria-pressed");
    const card = within(
      within(getScreen()).getByRole("group", { name: "札" }),
    ).getByRole("button", { name: "1 の札" });

    expect(selected).toBe("true");
    expect(card.querySelector('[data-tutorial-cue="recall"]')).not.toBeNull();
  });

  test("札を自分で選ぶ手順では、印の文字を選ぶと指を消して輪郭だけを残すこと", () => {
    pressLetter("T");
    pressCard(1);
    advanceTime(nextCueMs);
    pressLetter("U");

    const marked = getLetterTiles("U")[0]!.querySelector(
      '[data-tutorial-cue="mark"]',
    );

    expect(getPointedLetters()).toEqual([]);
    expect(marked).not.toBeNull();
  });

  test("M を選んでほかの文字に入っている札の空いた所を押すと、選びを保ってその札の在りかを言うこと", () => {
    pressLetter("T");
    pressCard(1);
    advanceTime(nextCueMs);
    pressLetter("U");
    pressCard(2);
    advanceTime(nextCueMs);
    pressLetter("M");
    fireEvent.click(
      within(within(getScreen()).getByRole("group", { name: "札" })).getByRole(
        "button",
        { name: /^1 の札の場所/ },
      ),
    );

    const selected = getLetterTiles("M")[0]!.getAttribute("aria-pressed");

    expect(selected).toBe("true");
    expect(queryShownText("1の札はもうTに入っています")).not.toBeNull();
  });

  test("候補を書く手順でメモをオンにせずに札を入れようとすると、選びを保ってメモで書くことを言うこと", () => {
    pressLetter("T");
    pressCard(1);
    advanceTime(nextCueMs);
    pressLetter("U");
    pressCard(2);
    advanceTime(nextCueMs);
    pressLetter("M");
    pressCard(0);
    advanceTime(nextCueMs);
    pressLetter("Y");
    pressCard(8);

    const selected = getLetterTiles("Y")[0]!.getAttribute("aria-pressed");
    const notice = queryShownText(
      "札を入れる前にメモをオンにして\nYに入るかもしれない数字を書きます",
    );

    expect(selected).toBe("true");
    expect(notice).not.toBeNull();
  });

  test("候補を書く手順の前は、メモを切り替えないこと", () => {
    pressNotes();

    const notes = within(getScreen()).getByRole("button", { name: "メモ" });

    expect(notes.getAttribute("aria-pressed")).toBeNull();
  });

  test("札を入れると、決め手を見せる間は一言を保ち、その後に次の手順へ替えること", () => {
    pressLetter("T");
    pressCard(1);
    const heldHeadline = queryShownText(steps[0]!.message.headline);
    advanceTime(nextCueMs);
    const nextHeadline = queryShownText(steps[1]!.message.headline);

    expect(getLetterTiles("T").map((tile) => tile.ariaLabel)).toEqual(
      Array(4).fill("T に 1"),
    );
    expect(heldHeadline).not.toBeNull();
    expect(nextHeadline).not.toBeNull();
    expect(getPointedLetters()).toEqual(["U"]);
  });

  test("候補を書く手順では、メモの切り替えに指の印を付けること", () => {
    pressLetter("T");
    pressCard(1);
    advanceTime(nextCueMs);
    pressLetter("U");
    pressCard(2);
    advanceTime(nextCueMs);
    pressLetter("M");
    pressCard(0);
    advanceTime(nextCueMs);

    const notes = within(getScreen()).getByRole("button", { name: "メモ" });

    expect(notes.querySelector('[data-tutorial-cue="pointer"]')).not.toBeNull();
    expect(getPointedLetters()).toEqual([]);
  });

  test("最後の手順を終えた手も、決め手を見せる間は一言を保ってから手を離すこと", () => {
    playSteps(stepPresses.length - 1);
    stepPresses.at(-1)!();
    const held = queryShownText(steps.at(-1)!.message.headline);
    const freePlayBeforeDelay = queryShownText(freePlay.headline);
    advanceTime(nextCueMs);

    expect(held).not.toBeNull();
    expect(freePlayBeforeDelay).toBeNull();
    expect(queryShownText(freePlay.headline)).not.toBeNull();
  });

  test("メモをオンにせずに札を入れようとした一言は、メモをオンにすると消えること", () => {
    playSteps(3);
    pressLetter("Y");
    pressCard(8);
    pressNotes();

    const notice = queryShownText(
      "札を入れる前にメモをオンにして\nYに入るかもしれない数字を書きます",
    );
    const headline = queryShownText(steps[3]!.message.headline);

    expect(notice).toBeNull();
    expect(headline).not.toBeNull();
  });

  test("手順の文字に答えと違う札を入れても、その文字を選んだままにし、次に押した札で入れ替えること", () => {
    playSteps(2);
    pressLetter("M");
    pressCard(3);
    const selected = getLetterTiles("M")[0]!.getAttribute("aria-pressed");
    pressCard(0);
    advanceTime(nextCueMs);

    expect(selected).toBe("true");
    expect(queryShownText(steps[3]!.message.headline)).not.toBeNull();
  });

  test.each([
    [
      "文字を先に押した",
      () => {
        pressLetter("Y");
        pressCard(7);
      },
    ],
    [
      "札を先に押した",
      () => {
        pressCard(7);
        pressLetter("Y");
      },
    ],
  ] as const)(
    "%s流れで入らない候補を書いても、同じ札をもう一度押すと消せること",
    (_, writeSeven) => {
      playSteps(3);
      pressNotes();
      writeSeven();
      const written = getLetterTiles("Y")[0]!.getAttribute("aria-label");
      pressCard(7);

      expect(written).toBe("Y（候補 7）");
      expect(getLetterTiles("Y")[0]!.getAttribute("aria-label")).toBe("Y");
    },
  );

  describe("手順を終えた場合", () => {
    beforeEach(() => {
      playGuidedSteps();
    });

    test("足し算が合わない間にヒントを押しても、指を出さず輪郭だけにすること", () => {
      pressLetter("A");
      pressCard(9);
      pressLetter("E");
      pressCard(7);
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      // 手がかりは、答えと違う札の入った A を示す。
      const marked = getLetterTiles("A")[0]!.querySelector(
        '[data-tutorial-cue="mark"]',
      );

      expect(getPointedLetters()).toEqual([]);
      expect(marked).not.toBeNull();
    });

    test("残りを解かせる一言を出し、ヒントを出せること", () => {
      const headline = queryShownText(freePlay.headline);
      const hintButton = within(getScreen()).queryByRole("button", {
        name: "ヒント",
      });

      expect(headline).not.toBeNull();
      expect(hintButton).not.toBeNull();
      expect(getPointedLetters()).toEqual([]);
    });

    test("ヒントを押すと、候補を書いて決める文字に印を付けること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      const headline = queryShownText(
        "Aに入るのは4か9です\n百の位を見てどちらかに決めます",
      );

      expect(headline).not.toBeNull();
      expect(getPointedLetters()).toEqual(["A"]);
    });

    test("残りを入れると、完成を伝えてゲームのホームで開いているレベルを始められること", () => {
      pressLetter("A");
      pressCard(4);
      pressLetter("E");
      pressCard(6);
      advanceTime(nextCueMs);

      const detail = queryShownText(completion.home.detail ?? "");
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "レベル 1を遊ぶ" }),
      );

      expect(detail).not.toBeNull();
      expect(playStart.onStart).toHaveBeenCalledOnce();
    });
  });
});
