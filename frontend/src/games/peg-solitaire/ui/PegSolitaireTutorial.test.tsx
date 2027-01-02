import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { findPegSolitaireHole } from "@/games/peg-solitaire/puzzle/board";
import {
  findPegSolitaireTutorialHint,
  type PegSolitaireTutorialAction,
  type PegSolitaireTutorialBoardState,
  type PegSolitaireTutorialRuleId,
  pegSolitaireTutorial,
  pegSolitaireTutorialBoard,
} from "@/games/peg-solitaire/tutorial/tutorial";
import { JUMP_END_MS } from "@/games/peg-solitaire/ui/board/jump-timing";
import { PegSolitaireTutorial } from "@/games/peg-solitaire/ui/PegSolitaireTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

type Progress = TutorialProgress<
  PegSolitaireTutorialRuleId,
  PegSolitaireTutorialBoardState
>;

const { intro, steps, freePlay, completion } = pegSolitaireTutorial;
const nextStepDelayMs = 900;
const stuckHeadline = "隣り合うペグが無くなって\n跳べなくなりました";

function operate(
  progress: Progress,
  ...actions: readonly PegSolitaireTutorialAction[]
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(pegSolitaireTutorial, current, action),
    progress,
  );
}

const playingProgress = finishTutorialIntro(
  startTutorial(pegSolitaireTutorial),
);
const [pressJump, dragJump] = steps.flatMap(({ guide }) => guide?.jump ?? []);
const choosingProgress = operate(
  playingProgress,
  { type: "drop", ...pressJump! },
  { type: "drop", ...dragJump! },
);
const releasedProgress = followHint(choosingProgress);
const pegSelectedProgress = operate(playingProgress, {
  type: "press",
  holeIndex: pressJump!.from,
});
/** 離れたペグを残す手で跳んで、どのペグも跳べなくなった所。 */
const stuckProgress = operate(choosingProgress, {
  type: "drop",
  from: findTutorialHole(1, 2),
  to: findTutorialHole(1, 4),
});
const solvedProgress = followHint(followHint(releasedProgress));

function findTutorialHole(row: number, column: number): number {
  return findPegSolitaireHole(pegSolitaireTutorialBoard, { row, column })!;
}

function followHint(progress: Progress): Progress {
  const { from, to } = findPegSolitaireTutorialHint(progress.boardState)!;
  return operate(progress, { type: "drop", from, to });
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "ペグソリティア" });
}

/** 一言は改行で折り返して見せるので、画面の文字としては空白に読む。 */
function queryShownText(text = ""): HTMLElement | null {
  return within(getScreen()).queryByText(text.replaceAll("\n", " "));
}

function press(position: string): void {
  fireEvent.click(
    within(getScreen()).getByRole("button", {
      name: new RegExp(`^${position} `),
    }),
  );
}

function getCuedHole(): string | undefined {
  return within(getScreen())
    .getAllByRole("button")
    .find((button) =>
      button.querySelector("[data-hole-cue] [data-tutorial-cue-hand]"),
    )
    ?.getAttribute("aria-label")
    ?.split(" ")[0];
}

const intervalPx = 100;

function point(type: "Down" | "Move" | "Up", position: string): void {
  const [row, column] = position.match(/\d/g)!.map(Number);
  fireEvent[`pointer${type}`](
    within(getScreen()).getByRole("group", { name: "ペグソリティア盤面" }),
    {
      pointerId: 1,
      pointerType: "mouse",
      buttons: 1,
      clientX: (column! - 0.5) * intervalPx,
      clientY: (row! - 0.5) * intervalPx,
    },
  );
}

function pressUndo(): void {
  fireEvent.click(within(getScreen()).getByRole("button", { name: "待った" }));
}

function getUndoCue(): Element | null {
  return getScreen().querySelector("[data-undo-cue]");
}

function finishJump(): void {
  act(() => {
    vi.advanceTimersByTime(JUMP_END_MS);
  });
}

function listPlayedSounds(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) =>
        (sound as SoundEffect).url.match(/([a-z-]+)\.flac/)?.[1] ?? "",
    );
}

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("PegSolitaireTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(initialProgress?: Progress) {
    render(
      <PegSolitaireTutorial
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

    test("何をするパズルかを言い、はじめるを押すと、最初の一言に替えて押すペグを指すこと", () => {
      const purpose = queryShownText(intro.purpose);
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );

      const headline = queryShownText(steps[0]?.message.headline);

      expect(purpose).not.toBeNull();
      expect(headline).not.toBeNull();
      expect(getCuedHole()).toBe("2行2列");
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(playingProgress);
    });

    test("指したペグを押すと、跳ぶ先の穴を指すこと", () => {
      press("2行2列");

      const cuedHole = getCuedHole();

      expect(cuedHole).toBe("2行4列");
    });

    test("手本と違う跳べる穴を押すと、印の無い穴へも跳べると言い、指している穴の枠を濃くし直すこと", () => {
      press("2行2列");
      press("4行2列");

      const headline = queryShownText("印の無い穴へも跳ばせます");

      expect(headline).not.toBeNull();
      expect(getCuedHole()).toBe("2行4列");
      expect(
        getScreen().querySelector('[data-tutorial-cue="recall"]'),
      ).not.toBeNull();
    });

    test("ほかのペグを押しても盤面を変えず、指しているペグの枠を濃くし直すこと", () => {
      press("4行3列");

      const recall = getScreen().querySelector('[data-tutorial-cue="recall"]');

      expect(getCuedHole()).toBe("2行2列");
      expect(recall).not.toBeNull();
    });

    test("跳ぶと、結果を見せてから次の一言に替えること", () => {
      press("2行2列");
      press("2行4列");
      const heldHeadline = queryShownText(steps[0]?.message.headline);
      act(() => {
        vi.advanceTimersByTime(nextStepDelayMs);
      });

      const headline = queryShownText(steps[1]?.message.headline);

      expect(heldHeadline).not.toBeNull();
      expect(headline).not.toBeNull();
      expect(getCuedHole()).toBe("4行3列");
    });
  });

  describe("最初の手順を終えてすぐの場合", () => {
    beforeEach(() => {
      renderTutorial(pegSelectedProgress);
      press("2行4列");
    });

    test("結果を見せ終わるのを待たずに次のペグを押しても、次の一言に替えること", () => {
      press("4行3列");

      const headline = queryShownText(steps[1]?.message.headline);

      expect(headline).not.toBeNull();
      expect(getCuedHole()).toBe("2行3列");
    });
  });

  describe("引く手順の場合", () => {
    beforeEach(() => {
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 5 * intervalPx, 5 * intervalPx),
      );
      renderTutorial(operate(playingProgress, { type: "drop", ...pressJump! }));
    });

    test("引き始めるペグを指で指し、着く穴に枠を付けること", () => {
      const cuedHoles = [
        ...getScreen().querySelectorAll("[data-hole-cue]"),
      ].map((cue) => cue.closest("button")?.getAttribute("aria-label"));

      expect(getCuedHole()).toBe("4行3列");
      expect(cuedHoles).toEqual(["2行3列 空いた穴", "4行3列 ペグ"]);
    });

    test("違う穴で離すと、ペグを戻して音で断り、印を濃くし直すこと", () => {
      point("Down", "4行3列");
      point("Move", "4行5列");
      point("Up", "4行5列");

      const peg = within(getScreen()).queryByRole("button", {
        name: "4行3列 ペグ",
      });

      expect(peg).not.toBeNull();
      expect(listPlayedSounds()).toEqual(["refused"]);
      expect(
        getScreen().querySelector('[data-tutorial-cue="recall"]'),
      ).not.toBeNull();
    });
  });

  describe("最初の手順の結果を見せている間の場合", () => {
    beforeEach(() => {
      renderTutorial(pegSelectedProgress);
      press("2行4列");
    });

    test("次の手順も終えると、その結果も同じ長さだけ見せてから、次の一言に替えること", () => {
      act(() => {
        vi.advanceTimersByTime(nextStepDelayMs - 100);
      });
      press("4行3列");
      press("2行3列");
      act(() => {
        vi.advanceTimersByTime(nextStepDelayMs - 1);
      });
      const heldHeadline = queryShownText(steps[1]?.message.headline);
      act(() => {
        vi.advanceTimersByTime(1);
      });

      const headline = queryShownText(steps[2]?.message.headline);

      expect(heldHeadline).not.toBeNull();
      expect(headline).not.toBeNull();
    });
  });

  describe("跳ばすペグを選ぶ手順の場合", () => {
    beforeEach(() => {
      renderTutorial(choosingProgress);
    });

    test("跳ばすペグを指さず、離れたペグを残す手を跳ぶと、動きが終わってからわけを言って待ったを指すこと", () => {
      const cueBefore = getCuedHole();
      press("2行3列");
      press("2行5列");
      const headlineWhileJumping = queryShownText(stuckHeadline);
      const undoCueWhileJumping = getUndoCue();
      finishJump();

      const headline = queryShownText(stuckHeadline);

      expect(cueBefore).toBeUndefined();
      expect(headlineWhileJumping).toBeNull();
      expect(undoCueWhileJumping).toBeNull();
      expect(headline).not.toBeNull();
      expect(getUndoCue()).not.toBeNull();
    });
  });

  describe("跳ばすペグを選ぶ手順で行き詰まった場合", () => {
    beforeEach(() => {
      renderTutorial(stuckProgress);
      finishJump();
    });

    test("盤を指かマウスで押すと、待ったの枠を濃くし直すこと", () => {
      point("Down", "2行5列");
      point("Up", "2行5列");
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: /^2行5列 / }),
        { detail: 1 },
      );

      const recall = getUndoCue()?.querySelector(
        '[data-tutorial-cue="recall"]',
      );

      expect(recall).not.toBeNull();
    });

    test("待ったを押すと、跳ぶ前に戻って手順の一言に戻すこと", () => {
      pressUndo();

      const restored = within(getScreen()).queryByRole("button", {
        name: "2行3列 ペグ",
      });

      expect(restored).not.toBeNull();
      expect(queryShownText(steps[2]?.message.headline)).not.toBeNull();
      expect(getUndoCue()).toBeNull();
    });
  });

  describe("手を離した場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("ヒントを押したときだけ、次に跳ばすペグを指すこと", () => {
      const headline = queryShownText(freePlay.headline);
      const cueBefore = getCuedHole();
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      const hintedHole = getCuedHole();

      expect(headline).not.toBeNull();
      expect(cueBefore).toBeUndefined();
      expect(hintedHole).toBe("2行2列");
      expect(
        queryShownText("このペグを跳ばすと\n離れたペグが減ります"),
      ).not.toBeNull();
    });

    test("跳ぶと、本番と同じ音を鳴らすこと", () => {
      press("2行2列");
      press("4行2列");

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["landed", "removed"]);
    });
  });

  describe("跳べない穴へ跳ばそうとしてすぐの場合", () => {
    beforeEach(() => {
      renderTutorial(choosingProgress);
      press("2行3列");
      press("4行3列");
    });

    test("ヒントを押すと、跳べないわけをヒントのわけに替えること", () => {
      const refusal = queryShownText("間に跳び越えるペグがありません");
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      const hint = queryShownText("このペグを跳ばすと\n離れたペグが減ります");

      expect(refusal).not.toBeNull();
      expect(hint).not.toBeNull();
      expect(getCuedHole()).toBe("2行4列");
    });
  });

  describe("手を離して、ヒントを見ている場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );
    });

    test("指したペグを押すと、ヒントを残したまま、跳ぶ先の穴を指すこと", () => {
      press("2行2列");

      const cuedHole = getCuedHole();

      expect(cuedHole).toBe("4行2列");
    });

    test("指したペグと違う手で行き詰まり、1手前へ戻しても、ヒントを出し直さないこと", () => {
      press("3行2列");
      press("1行2列");
      pressUndo();
      const restored = within(getScreen()).queryByRole("button", {
        name: "3行2列 ペグ",
      });

      const cuedHole = getCuedHole();

      expect(restored).not.toBeNull();
      expect(cuedHole).toBeUndefined();
    });
  });

  describe("最後の1つになった場合", () => {
    beforeEach(() => {
      // 完成の演出が、ペグが着くより先に終わらないようにする。
      Element.prototype.animate = vi.fn(() => ({
        finished: new Promise(() => {}),
        cancel: vi.fn(),
      })) as unknown as Element["animate"];
      renderTutorial(followHint(releasedProgress));
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("ペグが着くまでは前の一言のままにし、着いてから完成を言うこと", () => {
      press("5行2列");
      press("3行2列");
      const headlineWhileJumping = queryShownText(freePlay.headline);
      const completionWhileJumping = queryShownText(completion.home.headline);
      finishJump();

      const completionHeadline = queryShownText(completion.home.headline);

      expect(headlineWhileJumping).not.toBeNull();
      expect(completionWhileJumping).toBeNull();
      expect(completionHeadline).not.toBeNull();
    });

    test("最後の手の音に続けて、完成の音を鳴らすこと", () => {
      press("5行2列");
      press("3行2列");

      const sounds = listPlayedSounds();

      expect(sounds.slice(0, 2)).toEqual(["landed", "removed"]);
      expect(sounds).toContain("clear-chord");
    });
  });

  describe("解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completeTutorial(solvedProgress));
    });

    test("覚えたルールを振り返り、開いた難易度で遊び始められること", () => {
      const headline = queryShownText(completion.home.headline);
      const rules = pegSolitaireTutorial.rules.map(({ label }) =>
        queryShownText(label),
      );
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: /遊ぶ/ }),
      );

      expect(headline).not.toBeNull();
      expect(rules).not.toContain(null);
      expect(playStart.onStart).toHaveBeenCalledOnce();
    });
  });
});
