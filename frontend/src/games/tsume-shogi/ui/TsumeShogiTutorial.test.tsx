import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import type { TsumeShogiSquare } from "@/games/tsume-shogi/puzzle/position";
import {
  type TsumeShogiTutorialAction,
  type TsumeShogiTutorialBoardState,
  type TsumeShogiTutorialRuleId,
  type TsumeShogiTutorialStep,
  tsumeShogiTutorial,
} from "@/games/tsume-shogi/tutorial/tutorial";
import { TsumeShogiTutorial } from "@/games/tsume-shogi/ui/TsumeShogiTutorial";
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
  playSound: vi.fn(),
}));

type Progress = TutorialProgress<
  TsumeShogiTutorialRuleId,
  TsumeShogiTutorialBoardState
>;

const { steps } = tsumeShogiTutorial;

const defenderReplyDelayMs = 600;

const nextStepCueDelayMs = 450;

/** 詰みの演出を見せ終えるのに十分な間。 */
const clearEnoughMs = 8000;

/** 入口の、始めの盤面へ替える場面を見せ終えるのに十分な間。 */
const introEnoughMs = 1000;

function square(file: number, rank: number): TsumeShogiSquare {
  return { file, rank };
}

const selectHandRook: TsumeShogiTutorialAction = {
  type: "hand",
  pieceType: "rook",
};

function selectSquare(file: number, rank: number): TsumeShogiTutorialAction {
  return { type: "square", square: square(file, rank) };
}

function performAll(
  progress: Progress,
  actions: readonly TsumeShogiTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(tsumeShogiTutorial, current, action),
    progress,
  );
}

function playStep(progress: Progress, step: TsumeShogiTutorialStep): Progress {
  const { target } = step;
  if (target.type === "undo") {
    return performAll(progress, [{ type: "undo" }]);
  }
  const { move } = target;
  const played = performAll(progress, [
    move.kind === "drop"
      ? { type: "hand", pieceType: move.pieceType }
      : { type: "square", square: move.from },
    { type: "square", square: move.to },
  ]);
  return performAll(played, [
    ...(played.boardState.promotionChoice
      ? [
          {
            type: "promotion",
            promote: move.kind === "board" && move.promote,
          } as const,
        ]
      : []),
    { type: "defender-reply" },
  ]);
}

const firstStepProgress = finishTutorialIntro(
  startTutorial(tsumeShogiTutorial),
);

function progressAfterSteps(count: number): Progress {
  return steps.slice(0, count).reduce(playStep, firstStepProgress);
}

const checkStepProgress = progressAfterSteps(1);

const captureStepProgress = progressAfterSteps(2);

const handStepProgress = progressAfterSteps(4);

const replyPendingHandStepProgress = performAll(handStepProgress, [
  selectSquare(7, 3),
  selectSquare(6, 2),
]);

const refutedHandStepProgress = performAll(replyPendingHandStepProgress, [
  { type: "defender-reply" },
]);

const releasedProgress = progressAfterSteps(steps.length);

const completedProgress = completeTutorial(
  performAll(releasedProgress, [selectHandRook, selectSquare(7, 3)]),
);

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  vi.useRealTimers();
});

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function advanceThroughReply(): void {
  advanceTime(defenderReplyDelayMs);
  advanceTime(nextStepCueDelayMs);
}

function getProgressValue(): string | null {
  return screen
    .getByRole("progressbar", { name: "チュートリアルの進み具合" })
    .getAttribute("aria-valuenow");
}

function getSquare(name: string): HTMLElement {
  return within(screen.getByRole("group", { name: "盤" })).getByRole("button", {
    name: new RegExp(`^${name}`),
  });
}

function getHandRook(): HTMLElement {
  return within(screen.getByRole("group", { name: "攻方の持駒" })).getByRole(
    "button",
    { name: /^飛/ },
  );
}

function getUndo(): HTMLElement {
  return screen.getByRole("button", { name: "待った" });
}

function tapSquare(name: string): void {
  fireEvent.click(getSquare(name));
}

function getCueOwners(cue: string): string[] {
  return Array.from(
    document.querySelectorAll(`[data-tutorial-cue="${cue}"]`),
    (element) => {
      const owner = element.closest("button") ?? element.parentElement;
      return owner?.getAttribute("aria-label") ?? "待った";
    },
  );
}

function getSpotlit(): string[] {
  return Array.from(
    document.querySelectorAll("[data-tutorial-spotlight]"),
    (spotlight) => spotlight.parentElement?.getAttribute("aria-label") ?? "",
  ).filter((label) => label !== "");
}

function isBoardCovered(): boolean {
  return screen
    .getByRole("group", { name: "盤" })
    .hasAttribute("data-tutorial-spotlight-area");
}

function getMessageText(): string {
  return screen.getByRole("dialog").textContent ?? "";
}

function getPlayedSoundNames(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => sound.url.split("/").at(-1) ?? "");
}

describe("TsumeShogiTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(
    initialProgress?: Progress,
    { fromHome = true }: { fromHome?: boolean } = {},
  ): void {
    render(
      <TsumeShogiTutorial
        open={true}
        playStart={fromHome ? playStart : undefined}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onClose = vi.fn<() => void>();
    playStart = { difficulty: "1", onStart: vi.fn<() => void>() };
  });

  describe("玉方の応手を動かして見せる場合", () => {
    const animate = vi.fn(() => ({ cancel: vi.fn() }));

    function countPieceMoves(): number {
      return animate.mock.contexts.filter((element) =>
        (element as unknown as Element).matches("[data-piece-motion]"),
      ).length;
    }

    beforeEach(() => {
      animate.mockClear();
      Object.defineProperty(Element.prototype, "animate", {
        configurable: true,
        value: animate,
      });
      renderTutorial(replyPendingHandStepProgress);
    });

    afterEach(() => {
      cleanup();
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("次に押す所でない升を押して印を描き直しても、同じ応手を動かし直さないこと", () => {
      advanceTime(defenderReplyDelayMs);
      const movesAtReply = countPieceMoves();

      tapSquare("9一");

      expect([movesAtReply, countPieceMoves()]).toEqual([1, 1]);
    });
  });

  describe("入口を見せる場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("はじめるを押すと、始めの盤面で、持駒の飛車に指を添えた印を付け、盤を覆わず、進み具合を空にしておくこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "はじめる" }));
      advanceTime(introEnoughMs);

      const marked = getCueOwners("mark");
      const pointed = getCueOwners("pointer");
      const progress = getProgressValue();

      expect(getMessageText()).toContain("印の駒を押してから");
      expect(marked).toEqual(["飛車 1枚"]);
      expect(pointed).toEqual(["飛車 1枚"]);
      expect(isBoardCovered()).toBe(false);
      expect(progress).toBe("0");
    });
  });

  describe("操作を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(firstStepProgress);
    });

    test("印の無い金を押しても選ばず、音も鳴らさずに、印の線を濃くし直すこと", () => {
      tapSquare("7三");

      const gold = getSquare("7三");
      const recalled = getCueOwners("recall");

      expect(gold.getAttribute("aria-pressed")).toBe("false");
      expect(recalled).toEqual(["飛車 1枚"]);
      expect(playSound).not.toHaveBeenCalled();
    });

    test("持駒の飛車を選ぶと、打つ升へ指の無い印を移すこと", () => {
      fireEvent.click(getHandRook());

      const marked = getCueOwners("mark");
      const pointed = getCueOwners("pointer");

      expect(marked).toEqual(["8三"]);
      expect(pointed).toEqual([]);
    });
  });

  describe("操作を教える手順で、持駒の飛車を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(firstStepProgress, [selectHandRook]));
    });

    test("印の升へ打つと、本番と同じ音で指し、間を置いて玉が応じてから、王手を伝えて銀に印を付けること", () => {
      tapSquare("8三");
      const markedBeforeReply = getCueOwners("mark");
      advanceThroughReply();

      const king = getSquare("7一");
      const marked = getCueOwners("mark");
      const sounds = getPlayedSoundNames();

      expect(markedBeforeReply).toEqual([]);
      expect(king.getAttribute("aria-label")).toBe("7一 玉方の玉");
      expect(getMessageText()).toContain("自分の番はいつも王手をかけます");
      expect(marked).toEqual(["6一 攻方の銀"]);
      expect(sounds.length).toBeGreaterThanOrEqual(2);
      expect(getProgressValue()).not.toBe("0");
    });
  });

  describe("王手を伝える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(checkStepProgress);
    });

    test("盤の中を覆い、印の銀と王手をかける玉を元の明るさで残すこと", () => {
      const spotlit = getSpotlit();

      expect(isBoardCovered()).toBe(true);
      expect(new Set(spotlit)).toEqual(
        new Set(["7一 玉方の玉", "6一 攻方の銀"]),
      );
    });

    test("銀を選ぶと、行き先に印を付けず、王手の升を自分で選ぶことを伝え、覆いは残すこと", () => {
      tapSquare("6一");

      const marked = getCueOwners("mark");

      expect(marked).toEqual([]);
      expect(getMessageText()).toContain("王手になる升を選びます");
      expect(isBoardCovered()).toBe(true);
    });
  });

  describe("王手を伝える手順で、銀を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(checkStepProgress, [selectSquare(6, 1)]));
    });

    test("王手にならない升へ動かそうとすると、本番と同じく着手させずに音を鳴らし、わけを伝え、銀の行き先の升にも印を付けること", () => {
      tapSquare("5二");

      const silver = getSquare("6一");
      const sounds = getPlayedSoundNames();
      const marked = getCueOwners("mark");

      expect(getMessageText()).toContain("王手になっていません");
      expect(silver.getAttribute("aria-label")).toBe("6一 攻方の銀");
      expect(sounds).toEqual(["rejected.flac"]);
      expect(marked).toEqual(["7二"]);
    });

    test("王手になる升へ動かすと、成・不成を選ぶ間に成ることを伝えること", () => {
      tapSquare("7二");

      expect(getMessageText()).toContain("成ると裏返って");
    });

    test("王手になる升へ動かすと、成・不成の選択肢を覆いから抜くこと", () => {
      tapSquare("7二");

      const spotlit = getSpotlit();

      expect(spotlit).toContain("成・不成");
    });
  });

  describe("王手を伝える手順で、成・不成を選んでいる場合", () => {
    beforeEach(() => {
      renderTutorial(
        performAll(checkStepProgress, [selectSquare(6, 1), selectSquare(7, 2)]),
      );
    });

    test("本番と同じくEscで選択肢だけを閉じ、チュートリアルは閉じないこと", () => {
      fireEvent.keyDown(screen.getByRole("button", { name: "成" }), {
        key: "Escape",
      });

      const picker = screen.queryByRole("group", { name: "成・不成" });
      const silver = getSquare("6一").getAttribute("aria-pressed");

      expect(picker).toBeNull();
      expect(silver).toBe("true");
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  describe("王手した駒を取られて詰まなくなることを伝える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(captureStepProgress);
    });

    test("印の金と、金を取る相手の飛車を覆いから抜くこと", () => {
      const spotlit = getSpotlit();

      expect(getMessageText()).toContain("次に金で王手をかけると");
      expect(new Set(spotlit)).toEqual(
        new Set(["7二 玉方の飛車", "7三 攻方の金"]),
      );
    });
  });

  describe("王手した駒を取られて詰まなくなることを伝える手順で、金を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(captureStepProgress, [selectSquare(7, 3)]));
    });

    test("印の無い飛車を押すと、何をする手順かを言い直し、印の線を濃くし直すこと", () => {
      tapSquare("7二");

      const rook = getSquare("7二");
      const recalled = getCueOwners("recall");

      expect(rook.getAttribute("aria-label")).toBe("7二 玉方の飛車");
      expect(getMessageText()).toContain("先に取られる王手を");
      expect(recalled).toEqual(["8二"]);
    });

    test("印の升へ動かすと、金を取られて逃れられ、待ったに覆いの無い印を付けること", () => {
      tapSquare("8二");
      advanceThroughReply();

      const rook = getSquare("8二");
      const status = screen.getByRole("status");
      const marked = getCueOwners("mark");

      expect(rook.getAttribute("aria-label")).toBe("8二 玉方の飛車");
      expect(status.textContent).toContain("逃れる");
      expect(getMessageText()).toContain(
        "詰まなくなったら待ったボタンを押して",
      );
      expect(marked).toEqual(["待った"]);
      expect(isBoardCovered()).toBe(false);
    });
  });

  describe("持駒を伝える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(handStepProgress);
    });

    test("金に印を付け、取られなかった飛車を取る王手を自分で選ばせること", () => {
      const marked = getCueOwners("mark");

      expect(getMessageText()).toContain("自分の持駒になります");
      expect(marked).toEqual(["7三 攻方の金"]);
    });
  });

  describe("持駒を伝える手順で、金でほかの王手を指して逃れられ、待ったで戻した場合", () => {
    beforeEach(() => {
      renderTutorial(replyPendingHandStepProgress);
      advanceThroughReply();
      fireEvent.click(getUndo());
    });

    test("金を選ぶと、取る飛車の升へ行き先の印を移すこと", () => {
      tapSquare("7三");

      const marked = getCueOwners("mark");

      expect(marked).toEqual(["7二 玉方の飛車"]);
    });
  });

  describe("持駒を伝える手順で、ほかの王手を指して逃れられた場合", () => {
    beforeEach(() => {
      renderTutorial(refutedHandStepProgress);
    });

    test("盤を押しても、取られたわけの一言を残すこと", () => {
      tapSquare("8三");

      expect(getMessageText()).toContain("詰まなくなりました");
    });

    test("待ったを押すと、同じ手順に戻して金に印を付けること", () => {
      fireEvent.click(getUndo());

      const marked = getCueOwners("mark");

      expect(marked).toEqual(["7三 攻方の金"]);
    });
  });

  describe("手を離した場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("取った飛車を駒台に置き、印を付けず、盤を覆わず、「ヒント」を出すこと", () => {
      const rook = getHandRook();
      const marked = getCueOwners("mark");

      expect(rook.getAttribute("aria-label")).toBe("飛車 1枚");
      expect(marked).toEqual([]);
      expect(isBoardCovered()).toBe(false);
      expect(screen.getByRole("button", { name: "ヒント" })).toBeTruthy();
    });

    test("手が止まっても、求められるまで手がかりを出さないこと", () => {
      advanceTime(10000);

      const marked = getCueOwners("mark");

      expect(marked).toEqual([]);
    });

    test("「ヒント」を押すと、持駒の飛車に印を付けて玉を覆いから抜くこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));

      const hinted = getCueOwners("mark");
      const spotlit = getSpotlit();

      expect(hinted).toEqual(["飛車 1枚"]);
      expect(spotlit).toEqual(["7二 玉方の玉"]);
    });

    describe("「ヒント」を押した場合", () => {
      beforeEach(() => {
        fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
      });

      test("飛車を選ぶと、打つ升へ印を移すこと", () => {
        fireEvent.click(getHandRook());

        const marked = getCueOwners("mark");

        expect(marked).toEqual(["7三"]);
      });
    });
  });

  describe("手を離した後に、持駒の飛車を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(releasedProgress, [selectHandRook]));
    });

    test("逃れられる王手を指すと、待ったで戻せることを伝え、直す所として待ったに印を付けて「ヒント」を下げること", () => {
      tapSquare("7四");
      advanceThroughReply();

      const marked = getCueOwners("mark");
      const hint = screen.queryByRole("button", { name: "ヒント" });

      expect(getMessageText()).toContain(
        "待ったボタンを押して王手の前に戻します",
      );
      expect(marked).toEqual(["待った"]);
      expect(hint).toBeNull();
    });

    test("詰ませる升へ打つと、詰みの演出の後に、本番と同じクリア音を鳴らして詰みを伝え、終えたときの操作を出すこと", () => {
      tapSquare("7三");
      advanceTime(clearEnoughMs);

      const message = getMessageText();
      const finish = screen.queryByRole("button", { name: "レベル 1を遊ぶ" });

      expect(message).toContain("詰みです");
      expect(
        getPlayedSoundNames().filter((name) => name.startsWith("cleared-")),
      ).toHaveLength(1);
      expect(finish).not.toBeNull();
    });
  });

  describe("ゲームのホームから開いて詰ませた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("覚えたルールを並べ、進み具合を満たすこと", () => {
      const recap = within(screen.getByRole("list", { name: "覚えたルール" }))
        .getAllByRole("listitem")
        .map((item) => item.textContent);
      const progress = getProgressValue();

      expect(recap).toEqual([
        "自分の番はいつも王手をかけます",
        "取られて詰まなくなる王手もあります",
        "相手の駒を取ると自分の持駒になります",
      ]);
      expect(progress).toBe("100");
    });

    test("ゲームのホームで開いているレベルを遊ぶ操作で、そのレベルを始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: "レベル 1を遊ぶ" }));

      expect(playStart.onStart).toHaveBeenCalledTimes(1);
    });

    test("もう一度を押すと、入口を通さずに、始めの盤面で最初の手順から始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: "もう一度" }));
      advanceTime(0);

      const startButton = screen.queryByRole("button", {
        name: "はじめる",
      });
      const king = getSquare("8一");
      const marked = getCueOwners("mark");
      const progress = getProgressValue();

      expect(startButton).toBeNull();
      expect(king.getAttribute("aria-label")).toBe("8一 玉方の玉");
      expect(marked).toEqual(["飛車 1枚"]);
      expect(progress).toBe("0");
    });
  });

  describe("プレイ中に開いて詰ませた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress, { fromHome: false });
    });

    test("プレイに戻る操作で閉じること", () => {
      fireEvent.click(screen.getByRole("button", { name: "プレイに戻る" }));

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
