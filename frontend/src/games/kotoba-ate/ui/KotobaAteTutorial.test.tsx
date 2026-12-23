import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import {
  KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING,
  type KotobaAteTutorialAction,
  kotobaAteTutorial,
} from "@/games/kotoba-ate/tutorial/tutorial";
import { KotobaAteTutorial } from "@/games/kotoba-ate/ui/KotobaAteTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";
import { playSound } from "@/lib/audio/sound-effects";

const loadKotobaAteAcceptedWords = vi.hoisted(() => vi.fn());

vi.mock("@/games/kotoba-ate/problem/accepted-words-loader", () => ({
  loadKotobaAteAcceptedWords,
}));

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  playLayeredSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
}));

const { steps, freePlay, completion, intro } = kotobaAteTutorial;
const HOLD_MS = 3_000;
const SEARCH_IDLE_MS = 12_000;
const CLEAR_MS = 5_000;
const unknownWord = "かみなな";
const acceptedWords = { has: (word: string) => word !== unknownWord };
const onClose = vi.fn();
const onStart = vi.fn();
const playStart: TutorialPlayStart = { difficulty: "2", onStart };

type TutorialProps = ComponentProps<typeof KotobaAteTutorial>;
type Progress = NonNullable<TutorialProps["initialProgress"]>;

function performAll(
  progress: Progress,
  actions: readonly KotobaAteTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(kotobaAteTutorial, current, action),
    progress,
  );
}

function typeWord(word: string): KotobaAteTutorialAction[] {
  return Array.from(word, (kana) => ({ type: "kana", kana }));
}

const submitAction: KotobaAteTutorialAction = { type: "submit", acceptedWords };
const firstStepProgress = finishTutorialIntro(startTutorial(kotobaAteTutorial));
const beforeSubmitProgress = performAll(
  firstStepProgress,
  typeWord("たかなみ"),
);
const searchingProgress = performAll(beforeSubmitProgress, [submitAction]);
const freePlayProgress = performAll(searchingProgress, typeWord("か"));
const filledProgress = performAll(freePlayProgress, typeWord("みなり"));
const eraseAll = Array.from(
  { length: 4 },
  (): KotobaAteTutorialAction => ({ type: "erase" }),
);
const beforeExhaustedProgress = performAll(freePlayProgress, [
  ...eraseAll,
  ...["さ", "た", "ま", "や"].flatMap((last) => [
    ...typeWord(`かみな${last}`),
    submitAction,
  ]),
  ...typeWord("かみなら"),
]);
const completedProgress = completeTutorial(
  performAll(filledProgress, [submitAction]),
);

async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function renderTutorial(
  initialProgress?: Progress,
  start?: TutorialPlayStart,
): Promise<void> {
  render(
    <KotobaAteTutorial
      open
      initialProgress={initialProgress}
      playStart={start}
      onClose={onClose}
    />,
  );
  await advance(0);
}

function getKey(name: string): HTMLElement {
  return screen.getByRole("button", {
    name: new RegExp(`^${name}($|、|。)`),
  });
}

async function press(name: string): Promise<void> {
  fireEvent.click(getKey(name));
  await advance(HOLD_MS);
}

async function typeKeys(...keys: readonly string[]): Promise<void> {
  for (const key of keys) {
    fireEvent.keyDown(screen.getByRole("dialog"), { key });
  }
  await advance(HOLD_MS);
}

function readRow(name: string): string[] {
  return screen
    .getAllByRole("img", { name: new RegExp(`^${name} `), hidden: true })
    .map((flap) => flap.getAttribute("aria-label")!.split(" ")[2]!);
}

function readWord(name: string): string {
  return readRow(name)
    .map((kana) => kana[0])
    .join("");
}

function hasMessage(text: string): boolean {
  return (
    screen
      .getByRole("dialog")
      .textContent?.replaceAll("\n", "")
      .includes(text.replaceAll("\n", "")) ?? false
  );
}

function listCuedKeys(): (string | null)[] {
  return [
    ...document.querySelectorAll<HTMLElement>('[data-tutorial-cue="mark"]'),
  ].map((mark) => {
    const key =
      mark.closest("button") ??
      mark.closest(".grid")?.querySelector<HTMLElement>("button");
    return (
      (key?.getAttribute("aria-label") ?? key?.textContent)?.split("、")[0] ??
      null
    );
  });
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"],
  });
  onClose.mockClear();
  onStart.mockClear();
  vi.mocked(playSound).mockClear();
  loadKotobaAteAcceptedWords.mockResolvedValue(acceptedWords);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("KotobaAteTutorial", () => {
  describe("開いた場合", () => {
    beforeEach(() => renderTutorial());

    test("別の言葉を当てた盤面と、何をするパズルかを見せること", () => {
      const answer = readWord("2回目");

      expect(answer).toBe("ひまわり");
      expect(hasMessage(intro.purpose)).toBe(true);
      expect(screen.queryByRole("group", { name: "文字のキー" })).toBeNull();
    });

    test("はじめると、最初の手順の一言を見せ、押すキー1つに印を付けること", async () => {
      fireEvent.click(screen.getByRole("button", { name: "はじめる" }));
      await advance(1_000);

      const cued = listCuedKeys();

      expect(cued).toEqual(["た"]);
      expect(hasMessage(steps[0]!.message.headline)).toBe(true);
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => renderTutorial(firstStepProgress));

    test("手の結果を見せてから、次の一言と、選ばせる3つの印に替えること", async () => {
      fireEvent.click(getKey("た"));
      const cuedJustAfter = listCuedKeys();
      const changedJustAfter = hasMessage(steps[1]!.message.headline);
      await advance(HOLD_MS);

      const cued = listCuedKeys();

      expect(cuedJustAfter).toEqual([]);
      expect(changedJustAfter).toBe(false);
      expect(hasMessage(steps[1]!.message.headline)).toBe(true);
      expect(new Set(cued)).toEqual(new Set(["ま", "か", "な"]));
    });

    test("PC のキーボードのローマ字でも進められること", async () => {
      await typeKeys("t", "a");

      const told = hasMessage(steps[1]!.message.headline);

      expect(told).toBe(true);
    });
  });

  describe("2番目の手順で続けて押した場合", () => {
    beforeEach(() =>
      renderTutorial(performAll(firstStepProgress, typeWord("た"))),
    );

    test("次の手順の一言を見せる前の手は、その手順の手として受けないこと", async () => {
      fireEvent.click(getKey("か"));
      await press("か");

      const told = hasMessage(steps[2]!.message.headline);

      expect(told).toBe(true);
    });
  });

  describe("辞書を読めない場合", () => {
    beforeEach(() => {
      loadKotobaAteAcceptedWords.mockRejectedValue(new Error());
    });

    test("「決定」を押す手順でなければ、一言を替えないこと", async () => {
      await renderTutorial(firstStepProgress);
      await press("決定");

      const told = hasMessage(steps[0]!.message.headline);

      expect(told).toBe(true);
      expect(listCuedKeys()).toEqual(["た"]);
    });

    test("わけを伝え、読めたらもう一度の「決定」で進めること", async () => {
      await renderTutorial(beforeSubmitProgress);
      await press("決定");
      const toldFailure = hasMessage("辞書を読めませんでした");
      loadKotobaAteAcceptedWords.mockResolvedValue(acceptedWords);
      await press("決定");
      await advance(HOLD_MS);

      const toldNext = hasMessage(steps[5]!.message.headline);

      expect(toldFailure).toBe(true);
      expect(toldNext).toBe(true);
    });
  });

  describe("辞書を読み終えていない場合", () => {
    let finishLoading: () => void;

    beforeEach(async () => {
      const loading = Promise.withResolvers<typeof acceptedWords>();
      finishLoading = () => loading.resolve(acceptedWords);
      loadKotobaAteAcceptedWords.mockReturnValue(loading.promise);
      await renderTutorial(beforeSubmitProgress);
    });

    test("待っていることを伝え、読み終えたら「決定」の結果を見せて進むこと", async () => {
      await press("決定");
      const toldWaiting = hasMessage("辞書を読み込んでいます");
      finishLoading();
      await advance(HOLD_MS);
      await advance(HOLD_MS);

      const toldNext = hasMessage(steps[5]!.message.headline);

      expect(toldWaiting).toBe(true);
      expect(toldNext).toBe(true);
    });
  });

  describe("押す所を自分で探す手順の場合", () => {
    beforeEach(() => renderTutorial(searchingProgress));

    test("印を付けず、手が止まったら次に押すキーを示すこと", async () => {
      const before = listCuedKeys();
      await advance(SEARCH_IDLE_MS);

      const after = listCuedKeys();

      expect(before).toEqual([]);
      expect(after).toEqual(["か"]);
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => renderTutorial(freePlayProgress));

    test("ヒントを求めるまで、手が止まっても何も示さないこと", async () => {
      await advance(SEARCH_IDLE_MS * 2);

      const cued = listCuedKeys();

      expect(cued).toEqual([]);
      expect(hasMessage(freePlay.headline)).toBe(true);
    });

    test("ヒントは次の手で消えること", async () => {
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
      const hinted = hasMessage("橙の丸の「み」は");
      await press("み");

      const stillHinted = hasMessage("橙の丸の「み」は");

      expect(hinted).toBe(true);
      expect(stillHinted).toBe(false);
    });

    test("PC のキーボードで、最後の「ん」を n の1打のまま「決定」できること", async () => {
      await typeKeys(..."misan", "Enter");

      const submitted = readWord("2回目");

      expect(submitted).toBe("かみさん");
    });
  });

  describe("4文字入っている場合", () => {
    beforeEach(() => renderTutorial(filledProgress, playStart));

    test("PC のキーボードで続けて打つと、わけを返すこと", async () => {
      await typeKeys("k");

      const told = hasMessage("もう4文字入っています");

      expect(told).toBe(true);
    });

    test("当てると、色が付き終わってから当たりを伝え、遊び始める操作を出すこと", async () => {
      fireEvent.click(getKey("決定"));
      const spelling = screen.queryByText(KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING);
      const toldJustAfter = hasMessage(completion.home.headline);
      await advance(CLEAR_MS);
      fireEvent.click(screen.getByRole("button", { name: "レベル 2を遊ぶ" }));

      expect(spelling).not.toBeNull();
      expect(toldJustAfter).toBe(false);
      expect(onStart).toHaveBeenCalledOnce();
    });
  });

  describe("動きを減らす設定で、4文字入っている場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({
          matches: true,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        })),
      );
      return renderTutorial(filledProgress);
    });

    test("同じわけで続けて断るときは、知らせが変わらないので音を鳴らさないこと", async () => {
      await press("か");
      const firstCount = vi.mocked(playSound).mock.calls.length;
      await press("か");

      const secondCount = vi.mocked(playSound).mock.calls.length;

      expect(firstCount).toBe(1);
      expect(secondCount).toBe(1);
    });
  });

  describe("最後の1回に答えと違う言葉がそろっている場合", () => {
    beforeEach(() => renderTutorial(beforeExhaustedProgress));

    test("決定すると、6回目の色を見せてから手を離した所へ戻ること", async () => {
      fireEvent.click(getKey("決定"));
      await advance(1_000);
      const sixth = readRow("6回目");
      const told = hasMessage("「回数切れ」で終わります");
      await advance(HOLD_MS);

      const returned = readRow("2回目");

      expect(sixth[3]).toBe("ら、入っていない");
      expect(told).toBe(true);
      expect(returned).toEqual(["か", "空き", "空き", "空き"]);
      expect(hasMessage("「回数切れ」で終わります")).toBe(true);
    });
  });

  describe("プレイ中から開いて解き終えた場合", () => {
    beforeEach(() => renderTutorial(completedProgress));

    test("プレイに戻る操作で閉じること", () => {
      const told = hasMessage(completion.play.detail!);
      fireEvent.click(screen.getByRole("button", { name: "プレイに戻る" }));

      expect(told).toBe(true);
      expect(onClose).toHaveBeenCalledOnce();
    });

    test("もう一度では、入口を見せずに最初の手順から始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: "もう一度" }));

      const cued = listCuedKeys();

      expect(cued).toEqual(["た"]);
      expect(readRow("1回目")).toEqual(["空き", "空き", "空き", "空き"]);
      expect(screen.queryByText("はじめる")).toBeNull();
    });
  });
});
