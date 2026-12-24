import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import {
  KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING,
  type KotobaAteTutorialAction,
  kotobaAteTutorial,
} from "@/games/kotoba-ate/tutorial/tutorial";
import { KotobaAteTutorial } from "@/games/kotoba-ate/ui/KotobaAteTutorial";
import { findKotobaAteRowIndex } from "@/games/kotoba-ate/ui/keyboard/key-layout";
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
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
}));

const { steps, freePlay, completion, intro } = kotobaAteTutorial;
const REPLY_MS = 3_000;
const REPLY_READ_MS = 900;
const HOLD_MS = 4_000;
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
  return Array.from(word, (kana) => ({
    type: "kana",
    kana,
    source: "key",
  }));
}

const submitAction: KotobaAteTutorialAction = { type: "submit", acceptedWords };
const firstStepProgress = finishTutorialIntro(startTutorial(kotobaAteTutorial));
const beforeSubmitProgress = performAll(firstStepProgress, typeWord("たかみ"));
const searchingProgress = performAll(beforeSubmitProgress, [submitAction]);
const freePlayProgress = performAll(searchingProgress, typeWord("か"));
const filledProgress = performAll(freePlayProgress, typeWord("みなり"));
const missProgress = performAll(freePlayProgress, typeWord("みなさ"));
const eraseAll = Array.from(
  { length: 4 },
  (): KotobaAteTutorialAction => ({ type: "erase" }),
);
const beforeExhaustedProgress = performAll(freePlayProgress, [
  ...eraseAll,
  ...typeWord("かみなさ"),
  submitAction,
  // 場所まで分かった「かみな」は、次の言葉に残る。
  ...["た", "ま", "や"].flatMap((last) => [...typeWord(last), submitAction]),
  ...typeWord("ら"),
]);
const completedProgress = completeTutorial(
  performAll(filledProgress, [submitAction]),
);

async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

/** 次の一言までの待ちは、返事が出そろった描画の後に始まるので、分けて進める。 */
async function advanceThroughReply(): Promise<void> {
  await advance(REPLY_MS);
  await advance(REPLY_READ_MS);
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
  return within(screen.getByRole("group", { name: "文字のキー" })).getByRole(
    "button",
    {
      name: new RegExp(`^${name}($|、|。)`),
    },
  );
}

async function press(name: string): Promise<void> {
  fireEvent.click(getKey(name));
  await advance(HOLD_MS);
}

async function pressKana(kana: string): Promise<void> {
  const row = "あかさたなはまやらわ"[findKotobaAteRowIndex(kana)]!;
  await press(`${row}行`);
  await press(kana);
}

function stubMediaQuery(matches: (query: string) => boolean): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: matches(query),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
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
    .map((place) => place.getAttribute("aria-label")!.split(" ")[2]!);
}

function readCurrentWord(): string[] {
  return screen
    .getAllByRole("button", { name: /^[1-4]文字目 /, hidden: true })
    .map((slot) => slot.getAttribute("aria-label")!.split(" ")[1]!);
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
    const place =
      mark.closest("button") ??
      mark.closest('[role="group"][aria-label="行"]') ??
      mark.closest(".grid")?.querySelector<HTMLElement>("button");
    return (
      (place?.getAttribute("aria-label") ?? place?.textContent)?.split(
        "、",
      )[0] ?? null
    );
  });
}

function countRecalls(): number {
  return document.querySelectorAll('[data-tutorial-cue="recall"]').length;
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

    test("はじめると、最初の手順の一言を見せ、先に押す行に印を付けること", async () => {
      fireEvent.click(screen.getByRole("button", { name: "はじめる" }));
      await advance(1_000);

      const cued = listCuedKeys();

      expect(cued).toEqual(["た行"]);
      expect(hasMessage(steps[0]!.message.headline)).toBe(true);
      expect(hasMessage(steps[0]!.rowDetail!)).toBe(true);
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => renderTutorial(firstStepProgress));

    test("行を選ぶと、手順を進めずに、印と補足を文字へ移すこと", async () => {
      await press("た行");

      const cued = listCuedKeys();

      expect(cued).toEqual(["た"]);
      expect(hasMessage(steps[0]!.message.headline)).toBe(true);
      expect(hasMessage(steps[0]!.message.detail!)).toBe(true);
    });

    test("違う行を選んでも、押す行に印を付けたままにすること", async () => {
      await press("さ行");

      const cued = listCuedKeys();

      expect(cued).toEqual(["た行"]);
      expect(hasMessage(steps[0]!.rowDetail!)).toBe(true);
    });

    test("手の結果を見せてから、次の一言と、行を選ばせる印に替えること", async () => {
      await press("た行");
      fireEvent.click(getKey("た"));
      const cuedJustAfter = listCuedKeys();
      const changedJustAfter = hasMessage(steps[1]!.message.headline);
      await advance(HOLD_MS);

      const cued = listCuedKeys();

      expect(cuedJustAfter).toEqual([]);
      expect(changedJustAfter).toBe(false);
      expect(hasMessage(steps[1]!.message.headline)).toBe(true);
      expect(cued).toEqual(["行"]);
    });

    test("PC のキーボードのローマ字でも進められること", async () => {
      await typeKeys("t", "a");

      const told = hasMessage(steps[1]!.message.headline);

      expect(told).toBe(true);
    });
  });

  describe.each([
    ["", "た行", "た"],
    ["た", "行", "か"],
    ["たか", "ま行", "ま"],
  ])("「%s」まで入れた手順の場合", (typed, rowCue, kanaCue) => {
    beforeEach(() =>
      renderTutorial(performAll(firstStepProgress, typeWord(typed))),
    );

    test("行を選ぶ所を1つだけ示し、選ぶと文字を押す所へ移すこと", async () => {
      const before = listCuedKeys();
      await press(`${kanaCue}行`);

      const after = listCuedKeys();

      expect(before).toEqual([rowCue]);
      expect(after).toEqual([kanaCue]);
    });
  });

  describe("2番目の手順で、答えでない文字を押した場合", () => {
    beforeEach(async () => {
      await renderTutorial(performAll(firstStepProgress, typeWord("た")));
      await pressKana("ま");
    });

    test("わけと、先に押す行を伝えること", () => {
      const told = hasMessage("「ま」は丸で囲まれた文字ではありません");

      expect(told).toBe(true);
      expect(hasMessage(steps[1]!.rowDetail!)).toBe(true);
      expect(listCuedKeys()).toEqual(["行"]);
    });
  });

  describe("最初の手順で、印の無いキーを押した場合", () => {
    beforeEach(async () => {
      await renderTutorial(firstStepProgress);
      await press("い");
    });

    test("盤面を変えずに印を濃くし直し、行を選び直すと濃くし直しを消すこと", async () => {
      const recalled = countRecalls();
      const typed = readCurrentWord();
      await press("さ行");

      const remaining = countRecalls();

      expect(recalled).toBe(1);
      expect(typed).toEqual(["空き", "空き", "な、場所も合っている", "空き"]);
      expect(remaining).toBe(0);
      expect(listCuedKeys()).toEqual(["た行"]);
    });
  });

  describe("広い画面の場合", () => {
    beforeEach(() => {
      stubMediaQuery((query) => query.includes("orientation"));
      return renderTutorial(firstStepProgress);
    });

    test("行を挟まず、選ばせる3つの文字に印を付けて進めること", async () => {
      const first = listCuedKeys();
      await press("た");

      const cued = listCuedKeys();

      expect(first).toEqual(["た"]);
      expect(new Set(cued)).toEqual(new Set(["ま", "か", "な"]));
      expect(hasMessage(steps[1]!.message.detail!)).toBe(true);
    });
  });

  describe("2番目の手順で続けて押した場合", () => {
    beforeEach(() =>
      renderTutorial(performAll(firstStepProgress, typeWord("た"))),
    );

    test("次の手順の一言を見せる前の手は、その手順の手として受けないこと", async () => {
      await press("か行");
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
      expect(listCuedKeys()).toEqual(["た行"]);
    });

    test("わけを伝え、読めたらもう一度の「決定」で進めること", async () => {
      await renderTutorial(beforeSubmitProgress);
      await press("決定");
      const toldFailure = hasMessage("辞書を読めませんでした");
      loadKotobaAteAcceptedWords.mockResolvedValue(acceptedWords);
      await press("決定");
      await advanceThroughReply();

      const toldNext = hasMessage(steps.at(-1)!.message.headline);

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
      await advance(0);
      await advanceThroughReply();

      const toldNext = hasMessage(steps.at(-1)!.message.headline);

      expect(toldWaiting).toBe(true);
      expect(toldNext).toBe(true);
    });
  });

  describe("押す所を自分で探す手順の場合", () => {
    beforeEach(() => renderTutorial(searchingProgress));

    test("行を選び直すと、手が止まるまでの待ちを数え直すこと", async () => {
      await advance(SEARCH_IDLE_MS - HOLD_MS);
      await press("さ行");
      const beforeIdle = listCuedKeys();
      await advance(SEARCH_IDLE_MS - HOLD_MS);

      const afterIdle = listCuedKeys();

      expect(beforeIdle).toEqual([]);
      expect(afterIdle).toEqual(["か行"]);
    });

    test("印を付けず、手が止まったら次に押す行と文字を順に示すこと", async () => {
      const before = listCuedKeys();
      await advance(SEARCH_IDLE_MS);
      const row = listCuedKeys();
      await press("か行");

      const kana = listCuedKeys();

      expect(before).toEqual([]);
      expect(row).toEqual(["か行"]);
      expect(kana).toEqual(["か"]);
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
      const hinted = hasMessage("丸で囲まれた「み」は");
      await press("ま行");
      const hintedAfterRow = hasMessage("丸で囲まれた「み」は");
      await press("み");

      const stillHinted = hasMessage("丸で囲まれた「み」は");

      expect(hinted).toBe(true);
      expect(hintedAfterRow).toBe(true);
      expect(stillHinted).toBe(false);
    });

    test("PC のキーボードで、最後の「ん」を n の1打のまま「決定」できること", async () => {
      await typeKeys(..."min", "Enter");

      const submitted = readWord("2回目");

      expect(submitted).toBe("かみなん");
    });

    test("1打で2文字になるローマ字を打つと、1文字ずつ別の場所に入れること", async () => {
      await typeKeys(..."sya");

      const word = readCurrentWord();

      expect(word).toEqual(["か", "し", "な、場所も合っている", "ゃ"]);
    });
  });

  describe("4文字入っている場合", () => {
    beforeEach(() => renderTutorial(filledProgress, playStart));

    test("PC のキーボードで続けて打つと、わけを返すこと", async () => {
      await typeKeys("k");

      const told = hasMessage("もう4文字入っています");

      expect(told).toBe(true);
    });

    test("当てると、返事が出そろってから表記と当たりを伝え、遊び始める操作を出すこと", async () => {
      fireEvent.click(getKey("決定"));
      const spellingJustAfter = screen.queryByText(
        KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING,
      );
      const toldJustAfter = hasMessage(completion.home.headline);
      await advance(REPLY_MS);
      const spelling = screen.queryByText(KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING);
      await advance(CLEAR_MS);
      fireEvent.click(screen.getByRole("button", { name: "レベル 2を遊ぶ" }));

      expect(spellingJustAfter).toBeNull();
      expect(spelling).not.toBeNull();
      expect(toldJustAfter).toBe(false);
      expect(onStart).toHaveBeenCalledOnce();
    });
  });

  describe("手を離した後に、合わない言葉を決定した直後の場合", () => {
    beforeEach(async () => {
      await renderTutorial(missProgress);
      fireEvent.click(getKey("決定"));
    });

    test("もう一度「決定」を押すと、断らずに残りの返事をすぐに見せること", () => {
      fireEvent.click(getKey("決定"));

      const [, , , last] = readRow("2回目");

      expect(last).toBe("さ、入っていない");
      expect(hasMessage("4文字に足りません")).toBe(false);
    });
  });

  describe("「決定」を押す手順で、決定した直後の場合", () => {
    beforeEach(async () => {
      await renderTutorial(beforeSubmitProgress);
      fireEvent.click(getKey("決定"));
    });

    test("返事をキーで飛ばすと、返事を読むための短い間だけ待って、次の一言に替えること", async () => {
      fireEvent.keyDown(document.body, { key: "Enter" });
      const toldJustAfter = hasMessage(steps.at(-1)!.message.headline);
      await advance(REPLY_READ_MS);

      const told = hasMessage(steps.at(-1)!.message.headline);

      expect(toldJustAfter).toBe(false);
      expect(told).toBe(true);
    });
  });

  describe("動きを減らす設定で、「決定」を押す手順の場合", () => {
    beforeEach(() => {
      stubMediaQuery((query) => query.includes("prefers-reduced-motion"));
      return renderTutorial(beforeSubmitProgress);
    });

    test("決定すると、返事を読むための短い間だけ待って、次の一言に替えること", async () => {
      fireEvent.click(getKey("決定"));
      const toldJustAfter = hasMessage(steps.at(-1)!.message.headline);
      await advance(REPLY_READ_MS);

      const told = hasMessage(steps.at(-1)!.message.headline);

      expect(toldJustAfter).toBe(false);
      expect(told).toBe(true);
    });
  });

  describe("動きを減らす設定で、4文字入っている場合", () => {
    beforeEach(() => {
      stubMediaQuery((query) => query.includes("prefers-reduced-motion"));
      return renderTutorial(filledProgress);
    });

    test("同じわけで続けて断るときは、知らせが変わらないので音を鳴らさないこと", async () => {
      await pressKana("か");
      const firstCount = vi.mocked(playSound).mock.calls.length;
      await press("か");

      const secondCount = vi.mocked(playSound).mock.calls.length;

      expect(firstCount).toBe(1);
      expect(secondCount).toBe(1);
    });
  });

  describe("最後の1回に答えと違う言葉がそろっている場合", () => {
    beforeEach(() => renderTutorial(beforeExhaustedProgress));

    test("決定すると、6回目の返事を見せてから手を離した所へ戻ること", async () => {
      fireEvent.click(getKey("決定"));
      await advanceThroughReply();
      const sixth = readRow("6回目");
      const told = hasMessage("「回数切れ」で終わります");
      await advance(HOLD_MS);

      const returned = readCurrentWord();

      expect(sixth[3]).toBe("ら、入っていない");
      expect(told).toBe(true);
      expect(returned).toEqual(["か", "空き", "な、場所も合っている", "空き"]);
      expect(hasMessage("「回数切れ」で終わります")).toBe(true);
    });
  });

  describe("合わない文字の後に、合う文字を入れている場合", () => {
    beforeEach(async () => {
      await renderTutorial(performAll(freePlayProgress, typeWord("さなり")));
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
      await advance(0);
    });

    test("ヒントが示した場所を押すと、続けて「消す」を示すこと", async () => {
      const cuedSlots = listCuedKeys();
      fireEvent.click(
        screen.getByRole("button", { name: "2文字目 さ", hidden: true }),
      );
      await advance(0);

      const cued = listCuedKeys();

      expect(cuedSlots).toEqual(["2文字目 さ"]);
      expect(cued).toEqual(["消す"]);
    });
  });

  describe("プレイ中から開いて解き終えた場合", () => {
    beforeEach(() => renderTutorial(completedProgress));

    test("当てた言葉を、読みを添えたふだん書く形のまま見せること", () => {
      const spelling = screen.queryByText(KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING);

      expect(spelling).not.toBeNull();
      expect(
        screen.queryAllByRole("button", { name: /^[1-4]文字目 / }),
      ).toEqual([]);
    });

    test("プレイに戻る操作で閉じること", () => {
      const told = hasMessage(completion.play.detail!);
      fireEvent.click(screen.getByRole("button", { name: "プレイに戻る" }));

      expect(told).toBe(true);
      expect(onClose).toHaveBeenCalledOnce();
    });

    test("もう一度では、入口を見せずに最初の手順から始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: "もう一度" }));

      const cued = listCuedKeys();

      expect(cued).toEqual(["た行"]);
      expect(readCurrentWord()).toEqual([
        "空き",
        "空き",
        "な、場所も合っている",
        "空き",
      ]);
      expect(screen.queryByText("はじめる")).toBeNull();
    });
  });
});
