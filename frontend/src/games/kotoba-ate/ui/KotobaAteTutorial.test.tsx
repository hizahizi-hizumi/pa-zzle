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

vi.mock("@/games/kotoba-ate/problem/accepted-words-loader", () => ({
  loadKotobaAteAcceptedWords: () => Promise.resolve({ has: () => true }),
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

      expect(cued).toEqual(["み"]);
      expect(hasMessage(steps[0]!.message.headline)).toBe(true);
    });

    test("手の結果を見せてから、次の一言と、選ばせる3つの印に替えること", async () => {
      fireEvent.click(getKey("み"));
      const cuedJustAfter = listCuedKeys();
      const changedJustAfter = hasMessage(steps[1]!.message.headline);
      await advance(HOLD_MS);

      const cued = listCuedKeys();

      expect(cuedJustAfter).toEqual([]);
      expect(changedJustAfter).toBe(false);
      expect(hasMessage(steps[1]!.message.headline)).toBe(true);
      expect(new Set(cued)).toEqual(new Set(["あ", "か", "り"]));
    });

    test("PC のキーボードのローマ字でも進められること", async () => {
      const dialog = screen.getByRole("dialog");
      fireEvent.keyDown(dialog, { key: "m" });
      fireEvent.keyDown(dialog, { key: "i" });
      await advance(HOLD_MS);

      const cued = listCuedKeys();

      expect(new Set(cued)).toEqual(new Set(["あ", "か", "り"]));
    });
  });

  describe("押す所を自分で探す手順の場合", () => {
    beforeEach(async () => {
      await openTutorial();
      await press("み", "か", "え", "り", "決定");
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
      await press("み", "か", "え", "り", "決定", "か");
    });

    test("ヒントを求めるまで、手が止まっても何も示さないこと", async () => {
      await advance(SEARCH_IDLE_MS * 2);

      const cued = listCuedKeys();

      expect(cued).toEqual([]);
      expect(hasMessage(freePlay.headline)).toBe(true);
    });

    test("ヒントは次の手で消えること", async () => {
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
      const hinted = hasMessage("橙の丸の「み」も");
      await press("み");

      const stillHinted = hasMessage("橙の丸の「み」も");

      expect(hinted).toBe(true);
      expect(stillHinted).toBe(false);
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
      await press(
        ...["み", "か", "え", "り", "決定"],
        ...["か", "み", "な", "り", "決定"],
      );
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

      expect(cued).toEqual(["み"]);
      expect(countRows("1回目")).toBe(4);
      expect(within(document.body).queryByText("はじめる")).toBeNull();
    });
  });
});
