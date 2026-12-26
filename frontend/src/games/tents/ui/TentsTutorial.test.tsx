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
  type TentsTutorialBoardState,
  type TentsTutorialRuleId,
  tentsTutorial,
} from "@/games/tents/tutorial/tutorial";
import { STATE_MARK_DELAY_MS } from "@/games/tents/ui/board/state-mark-timing";
import { TentsTutorial } from "@/games/tents/ui/TentsTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

type Progress = TutorialProgress<TentsTutorialRuleId, TentsTutorialBoardState>;

const nextStepDelayMs = 900;
const clearEnoughMs = 5000;

const { completion, intro, rules } = tentsTutorial;
const introProgress = startTutorial(tentsTutorial);
const freeTargets = [21, 9, 5] as const;

function pitch(
  progress: Progress,
  cellIndices: readonly number[],
  placement: "tent" | "grass" = "tent",
): Progress {
  return cellIndices.reduce<Progress>(
    (current, cellIndex) =>
      performTutorialAction(tentsTutorial, current, {
        type: "place",
        cellIndex,
        placement,
      }),
    progress,
  );
}

function progressAtStep(stepIndex: number): Progress {
  return pitch(
    finishTutorialIntro(introProgress),
    tentsTutorial.steps
      .slice(0, stepIndex)
      .map(({ targetCellIndex }) => targetCellIndex),
  );
}

const freePlayProgress = progressAtStep(tentsTutorial.steps.length);
const beforeLastTentProgress = pitch(
  freePlayProgress,
  freeTargets.slice(0, -1),
);
const completedProgress = completeTutorial(
  pitch(freePlayProgress, freeTargets),
);

const onClose = vi.fn();
const playStart = {
  difficulty: "3",
  onStart: vi.fn(),
} as const satisfies TutorialPlayStart;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
  vi.useRealTimers();
  vi.clearAllMocks();
});

function renderTutorial(
  initialProgress: Progress,
  { fromHome = true }: { fromHome?: boolean } = {},
) {
  render(
    <TentsTutorial
      open
      playStart={fromHome ? playStart : undefined}
      initialProgress={initialProgress}
      onClose={onClose}
    />,
  );
}

function getCell(name: string): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: new RegExp(`^${name}`),
  });
}

function pressCell(name: string) {
  fireEvent.click(getCell(name));
}

function pressButton(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function wait(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

function hasText(text: string): boolean {
  return text
    .split("\n")
    .every((line) => document.body.textContent?.includes(line));
}

function listCues(): string[] {
  return Array.from(document.querySelectorAll("[data-tutorial-cue]"), (cue) =>
    [
      cue.closest("button")?.getAttribute("aria-label")?.split(" ")[0],
      cue.getAttribute("data-tutorial-cue"),
    ].join(" "),
  );
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

describe("TentsTutorial", () => {
  describe("入口を見せる場合", () => {
    beforeEach(() => {
      HTMLElement.prototype.animate = vi.fn(
        () =>
          ({
            finished: new Promise(() => {}),
            cancel: vi.fn(),
          }) as unknown as Animation,
      );
      renderTutorial(introProgress);
    });

    test("何をするパズルかの一文と、解き終えた盤面を押せないまま見せること", () => {
      const cells = [getCell("4行6列"), getCell("1行1列")];

      expect(hasText(intro.purpose)).toBe(true);
      expect(cells[0]?.getAttribute("aria-label")).toBe("4行6列 テント");
      expect(cells.every((cell) => cell.disabled)).toBe(true);
    });

    test("「はじめる」で盤面を替える間は、まだ印を出さないこと", () => {
      pressButton("はじめる");

      const cues = listCues();

      expect(hasText("このマスを押してテントを張ります")).toBe(true);
      expect(cues).toEqual([]);
    });
  });

  describe("操作を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAtStep(0));
    });

    test("押すマスを指で示すこと", () => {
      const cues = listCues();

      expect(cues).toContain("4行6列 pointer");
    });

    test("張ったテントを見せてから、次の一言と印へ替えること", () => {
      pressCell("4行6列");
      const shownAtOnce = hasText("どの木にも上下左右のどこかに");
      wait(nextStepDelayMs);

      expect(shownAtOnce).toBe(false);
      expect(hasText("どの木にも上下左右のどこかに")).toBe(true);
      expect(listCues()).toEqual(["4行2列 mark", "4行3列 mark"]);
    });

    test("続けて手順を終えても、2つ目の手の結果を同じ時間だけ見せること", () => {
      pressCell("4行6列");
      wait(nextStepDelayMs - 100);
      pressCell("4行2列");
      wait(nextStepDelayMs - 100);
      const shownEarly = hasText("テントどうしは縦・横・斜めとも");
      wait(100);

      expect(shownEarly).toBe(false);
      expect(hasText("テントどうしは縦・横・斜めとも")).toBe(true);
    });
  });

  describe("テントどうしを離す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAtStep(2));
    });

    test("外れのマスを選ぶと、赤くなるのを待って、直し方の一言と指に替えること", () => {
      pressCell("4行1列");
      const shownAtOnce = hasText("テントがくっついています");
      wait(STATE_MARK_DELAY_MS);

      expect(shownAtOnce).toBe(false);
      expect(hasText("テントがくっついています")).toBe(true);
      expect(listCues()).toContain("4行1列 pointer");
    });
  });

  describe("外れのテントを残したまま、正しいマスに張った場合", () => {
    beforeEach(() => {
      renderTutorial(pitch(progressAtStep(2), [18, 30]));
    });

    test("外れのテントを張らない印にすると、合図を正しいテントに付けること", () => {
      pressCell("4行1列");

      const cues = listCues();

      expect(cues).toEqual(["6行1列 acknowledgement"]);
    });
  });

  describe("外の数字の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAtStep(3));
    });

    test("テントの数がそろった列でも、注目させる数字は薄くしないこと", () => {
      const line = document.querySelector('[aria-label^="2列目"]');

      expect(line?.hasAttribute("data-exact")).toBe(false);
      expect(line?.hasAttribute("data-dimmed")).toBe(false);
    });

    test("外れのマスを選ぶと、多すぎる列の数字を薄くせずに、注目しない数字を薄くすること", () => {
      pressCell("1行2列");
      wait(STATE_MARK_DELAY_MS);

      const dimmedNames = Array.from(
        document.querySelectorAll("[data-dimmed]"),
        (element) => element.getAttribute("aria-label"),
      );

      expect(dimmedNames).toContainEqual(expect.stringMatching(/^5列目/));
      expect(dimmedNames).not.toContainEqual(expect.stringMatching(/^2列目/));
    });
  });

  describe("手順を終えた手の結果を見せている間の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAtStep(3));
      pressCell("2行1列");
    });

    test("次の手順の外れを押すと、張らずに、正しい手の合図をもう一度見せること", () => {
      const cueAtFirst = document.querySelector("[data-tutorial-cue]");
      pressCell("2行3列");
      const cueAfterPress = document.querySelector("[data-tutorial-cue]");

      const label = getCell("2行3列").getAttribute("aria-label");

      expect(label).toBe("2行3列 空き地");
      expect(listCues()).toEqual(["2行1列 acknowledgement"]);
      expect(cueAfterPress).not.toBe(cueAtFirst);
    });

    test("同じマスを押しても、次の手順の印を目立たせないこと", () => {
      pressCell("2行1列");
      wait(nextStepDelayMs);

      const cues = listCues();

      expect(hasText("テントの隣に木が2本あっても")).toBe(true);
      expect(cues).toEqual(["2行3列 mark", "6行3列 mark"]);
    });
  });

  describe("組の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAtStep(4));
    });

    test("木を押すと、枝葉の音を鳴らすこと", () => {
      pressCell("5行1列");

      expect(listPlayedSounds()).toEqual(["tree-rustled"]);
    });

    test("木を押すと、印を目立たせ直すこと", () => {
      pressCell("5行1列");

      const cues = listCues();

      expect(cues).toEqual([
        "2行3列 mark",
        "2行3列 recall",
        "6行3列 mark",
        "6行3列 recall",
      ]);
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      renderTutorial(freePlayProgress);
    });

    test("手がかりを出さずに、張るテントの残りの数を言うこと", () => {
      const cues = listCues();

      expect(cues).toEqual([]);
      expect(hasText("テントをあと3つ張ります")).toBe(true);
    });

    test("ヒントを押したときだけ手がかりを出し、次の手で消すこと", () => {
      pressButton("ヒント");
      const hintedCues = listCues();
      pressCell("4行4列");

      const cues = listCues();

      expect(hintedCues).toContain("4行4列 pointer");
      expect(cues).toEqual([]);
      expect(hasText("テントをあと2つ張ります")).toBe(true);
    });

    test("赤くなるテントを張っても、赤くなるまでは一言を替えないこと", () => {
      pressCell("1行3列");
      const shownAtOnce = hasText("テントをあと3つ張ります");
      wait(STATE_MARK_DELAY_MS);

      expect(shownAtOnce).toBe(true);
      expect(hasText("隣に木が無いテントがあります")).toBe(true);
    });
  });

  describe("最後の1つを残した場合", () => {
    beforeEach(() => {
      HTMLElement.prototype.animate = vi.fn(
        () =>
          ({
            finished: Promise.resolve(),
            cancel: vi.fn(),
          }) as unknown as Animation,
      );
      renderTutorial(beforeLastTentProgress);
    });

    test("最後のテントを張ると、本番と同じクリアの音を鳴らし、演出を終えて完成と、終えたときの操作を見せること", async () => {
      pressCell("1行6列");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(clearEnoughMs);
      });

      const finish = screen.queryByRole("button", { name: "レベル 3を遊ぶ" });

      expect(listPlayedSounds()).toEqual([
        "tent-pitched",
        "clear-step",
        "clear-step",
        "clear-step",
        "clear-chord",
      ]);
      expect(hasText(completion.home.headline)).toBe(true);
      expect(finish).not.toBeNull();
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("ホームから開いたときの一言と、覚えたルールの振り返りを見せること", () => {
      const recap = within(screen.getByRole("list", { name: "覚えたルール" }))
        .getAllByRole("listitem")
        .map((item) => item.textContent);

      expect(hasText(completion.home.detail ?? "")).toBe(true);
      expect(recap).toEqual(rules.map(({ label }) => label));
    });

    test("ホームで開いていたレベルを遊ぶ操作で、本番を始めること", () => {
      pressButton("レベル 3を遊ぶ");

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });

    test("もう一度を押すと、入口を通さずに、始まりの盤面で最初の手順から始めること", () => {
      pressButton("もう一度");

      const startButton = screen.queryByRole("button", { name: "はじめる" });

      expect(startButton).toBeNull();
      expect(getCell("4行6列").getAttribute("aria-label")).toBe(
        "4行6列 空き地",
      );
      expect(listCues()).toContain("4行6列 pointer");
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress, { fromHome: false });
    });

    test("プレイ中に開いたときの一言を見せ、プレイに戻る操作で閉じること", () => {
      const detailShown = hasText(completion.play.detail ?? "");
      pressButton("プレイに戻る");

      expect(detailShown).toBe(true);
      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
