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
  KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING,
  kotobaAteTutorial,
} from "@/games/kotoba-ate/tutorial/tutorial";
import { KotobaAteTutorial } from "@/games/kotoba-ate/ui/KotobaAteTutorial";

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
const guidedKeys = ["た", "か", "な", "み", "決定", "か"] as const;
const HOLD_MS = 3_000;
const SEARCH_IDLE_MS = 12_000;
const CLEAR_MS = 5_000;
const onClose = vi.fn();
const onStart = vi.fn();
const playStart: TutorialPlayStart = { difficulty: "2", onStart };

async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function openTutorial(start?: TutorialPlayStart): Promise<void> {
  render(<KotobaAteTutorial open playStart={start} onClose={onClose} />);
  await advance(0);
  fireEvent.click(screen.getByRole("button", { name: "はじめる" }));
  await advance(1_000);
}

function getKey(name: string): HTMLElement {
  return screen.getByRole("button", {
    name: new RegExp(`^${name}($|、|。)`),
  });
}

async function press(...names: readonly string[]): Promise<void> {
  for (const name of names) {
    fireEvent.click(getKey(name));
    await advance(HOLD_MS);
  }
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

function countRows(name: string): number {
  return screen.queryAllByRole("img", { name: new RegExp(`^${name} `) }).length;
}

beforeEach(() => {
  vi.useFakeTimers();
  onClose.mockClear();
  onStart.mockClear();
  loadKotobaAteAcceptedWords.mockResolvedValue({
    has: (word: string) => word !== "かみなな",
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("KotobaAteTutorial", () => {
  test("開くと、別の言葉を当てた盤面と、何をするパズルかを見せること", async () => {
    render(<KotobaAteTutorial open onClose={onClose} />);
    await advance(0);

    const answerRow = screen
      .getAllByRole("img", { name: /^2回目 /, hidden: true })
      .map((flap) => flap.getAttribute("aria-label")?.split(" ")[2]?.[0]);

    expect(answerRow.join("")).toBe("ひまわり");
    expect(hasMessage(intro.purpose)).toBe(true);
    expect(screen.queryByRole("group", { name: "文字のキー" })).toBeNull();
  });

  describe("はじめた場合", () => {
    beforeEach(() => openTutorial());

    test("最初の手順の一言を見せ、押すキー1つに印を付けること", () => {
      const cued = listCuedKeys();

      expect(cued).toEqual(["た"]);
      expect(hasMessage(steps[0]!.message.headline)).toBe(true);
    });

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
      const dialog = screen.getByRole("dialog");
      fireEvent.keyDown(dialog, { key: "t" });
      fireEvent.keyDown(dialog, { key: "a" });
      await advance(HOLD_MS);

      const cued = listCuedKeys();

      expect(new Set(cued)).toEqual(new Set(["ま", "か", "な"]));
    });
  });

  describe("続けて押した場合", () => {
    beforeEach(async () => {
      await openTutorial();
      await press("た");
      fireEvent.click(getKey("か"));
      fireEvent.click(getKey("か"));
      await advance(HOLD_MS);
    });

    test("次の手順の一言を見せる前の手は、その手順の手として受けないこと", () => {
      const told = hasMessage(steps[2]!.message.headline);

      expect(told).toBe(true);
    });
  });

  describe("辞書を読めない場合", () => {
    beforeEach(async () => {
      loadKotobaAteAcceptedWords.mockRejectedValue(new Error());
      await openTutorial();
    });

    test("「決定」を押す手順でなければ、一言を替えないこと", async () => {
      await press("決定");

      const told = hasMessage(steps[0]!.message.headline);

      expect(told).toBe(true);
      expect(listCuedKeys()).toEqual(["た"]);
    });

    test("わけを伝え、読めたらもう一度の「決定」で進めること", async () => {
      await press(...guidedKeys.slice(0, 5));
      const toldFailure = hasMessage("辞書を読めませんでした");
      loadKotobaAteAcceptedWords.mockResolvedValue({ has: () => true });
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
      loadKotobaAteAcceptedWords.mockReturnValue(
        new Promise((resolve) => {
          finishLoading = () => resolve({ has: () => true });
        }),
      );
      await openTutorial();
      await press(...guidedKeys.slice(0, 4));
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
    beforeEach(async () => {
      await openTutorial();
      await press(...guidedKeys.slice(0, 5));
    });

    test("印を付けず、手が止まったら次に押すキーを示すこと", async () => {
      const before = listCuedKeys();
      await advance(SEARCH_IDLE_MS);

      const after = listCuedKeys();

      expect(before).toEqual([]);
      expect(after).toEqual(["か"]);
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(async () => {
      await openTutorial(playStart);
      await press(...guidedKeys);
    });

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
      const dialog = screen.getByRole("dialog");
      for (const key of [..."misan", "Enter"]) {
        fireEvent.keyDown(dialog, { key });
      }
      await advance(HOLD_MS);

      const submitted = screen
        .getAllByRole("img", { name: /^2回目 / })
        .map((flap) => flap.getAttribute("aria-label")?.split(" ")[2]?.[0]);

      expect(submitted.join("")).toBe("かみさん");
    });

    test("PC のキーボードでも、4文字の後に打つとわけを返すこと", async () => {
      await press("み", "な", "り");
      fireEvent.keyDown(screen.getByRole("dialog"), { key: "k" });
      await advance(HOLD_MS);

      const told = hasMessage("もう4文字入っています");

      expect(told).toBe(true);
    });

    test("回数を使い切ると、6回目の色を見せてから手を離した所へ戻ること", async () => {
      for (const last of ["さ", "た", "ま", "や", "ら"]) {
        await press("消す", "消す", "消す", "消す");
        await press("か", "み", "な", last);
        fireEvent.click(getKey("決定"));
        await advance(last === "ら" ? 1_000 : HOLD_MS);
      }
      const sixth = screen
        .getAllByRole("img", { name: /^6回目 / })
        .map((flap) => flap.getAttribute("aria-label"));
      const told = hasMessage("「回数切れ」で終わります");
      await advance(HOLD_MS);

      const returned = screen
        .getAllByRole("img", { name: /^2回目 / })
        .map((flap) => flap.getAttribute("aria-label")?.split(" ")[2]);

      expect(sixth[3]).toBe("6回目 4文字目 ら、入っていない");
      expect(told).toBe(true);
      expect(returned).toEqual(["か", "空き", "空き", "空き"]);
      expect(hasMessage("「回数切れ」で終わります")).toBe(true);
    });

    test("当てると、色が付き終わってから当たりを伝え、振り返りと遊び始める操作を出すこと", async () => {
      await press("み", "な", "り");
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

  describe("プレイ中から開いて解き終えた場合", () => {
    beforeEach(async () => {
      await openTutorial();
      await press(...guidedKeys, ...["み", "な", "り", "決定"]);
      await advance(CLEAR_MS);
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

      expect(cued).toEqual(["た"]);
      expect(countRows("1回目")).toBe(4);
      expect(within(document.body).queryByText("はじめる")).toBeNull();
    });
  });
});
