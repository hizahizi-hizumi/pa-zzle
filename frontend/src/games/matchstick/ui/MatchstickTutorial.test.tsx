import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  getMatchstickPlaceKey,
  type MatchstickDigitSlot,
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import {
  type MatchstickTutorialBoardState,
  type MatchstickTutorialRuleId,
  matchstickTutorial,
} from "@/games/matchstick/tutorial/tutorial";
import { MatchstickTutorial } from "@/games/matchstick/ui/MatchstickTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  MatchstickTutorialRuleId,
  MatchstickTutorialBoardState
>;

const [firstStep] = matchstickTutorial.steps;
const started = finishTutorialIntro(startTutorial(matchstickTutorial));
const lifted = performTutorialAction(matchstickTutorial, started, {
  kind: "lift",
  stick: firstStep!.stick,
});
const handedOver = performTutorialAction(matchstickTutorial, lifted, {
  kind: "move",
  stick: firstStep!.stick,
  destination: firstStep!.destination,
});
const completed = completeTutorial<
  MatchstickTutorialRuleId,
  MatchstickTutorialBoardState
>({
  ...handedOver,
  boardState: matchstickTutorial.goal(),
  phase: "solved",
});

const onClose = vi.fn();
const onStart = vi.fn();

function renderTutorial(progress: Progress, fromHome = true) {
  render(
    <MatchstickTutorial
      open
      initialProgress={progress}
      playStart={fromHome ? { difficulty: "1", onStart } : undefined}
      onClose={onClose}
    />,
  );
}

function listMarkedPlaces(kind: "next" | "placed"): (string | undefined)[] {
  return [
    ...document.querySelectorAll<SVGElement>(
      `[data-matchstick-mark="${kind}"]`,
    ),
  ].map(({ dataset }) => dataset.place);
}

function digitKey(cellIndex: number, slot: MatchstickDigitSlot): string {
  return getMatchstickPlaceKey({
    cellIndex,
    slot: matchstickDigitSlots.indexOf(slot),
  });
}

const firstDestinationKey = digitKey(0, "upper-right");
const plusStickKey = getMatchstickPlaceKey({
  cellIndex: 1,
  slot: matchstickOperatorSlots.indexOf("vertical"),
});

function pressTarget(name: string): void {
  fireEvent.click(
    within(screen.getByRole("group", { name: "マッチ棒パズル盤面" })).getByRole(
      "button",
      { name },
    ),
  );
}

/** 一言は改行の所で要素が分かれるので、画面の文をつないで探す。 */
function hasMessage(text: string): boolean {
  return screen
    .getByRole("dialog")
    .textContent.replaceAll(/\s/g, "")
    .includes(text);
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(cleanup);

describe("MatchstickTutorial", () => {
  describe("始めの棒を持つ前の場合", () => {
    beforeEach(() => {
      renderTutorial(started);
    });

    test("示した棒を押すと、印を消して、置く場所を探させること", () => {
      pressTarget("1文字目 左下の棒");

      const shown = hasMessage("6が9になる場所に置きます");
      const marks = listMarkedPlaces("next");

      expect(shown).toBe(true);
      expect(marks).toEqual([]);
    });

    test("ほかの棒を押しても、手順を進めないこと", () => {
      pressTarget("1文字目 上の棒");

      const shown = hasMessage("印の付いた棒を押して持ちます");

      expect(shown).toBe(true);
    });
  });

  describe("始めの棒を持った場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderTutorial(lifted);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("「9」にならない場所を押すと、盤面を変えずに、置く場所を示すこと", () => {
      pressTarget("3文字目 真ん中のへこんだ場所");

      const shown = hasMessage(
        "6の右上のへこんだ場所を押して棒を置くと9になります",
      );
      const marks = listMarkedPlaces("next");

      expect(shown).toBe(true);
      expect(marks).toEqual([firstDestinationKey]);
    });

    test("手が止まると、置く場所を示すこと", () => {
      act(() => vi.advanceTimersByTime(6000));

      const marks = listMarkedPlaces("next");

      expect(marks).toEqual([firstDestinationKey]);
    });

    test("盤の外を押すと、棒を放して、始めの一言に戻ること", () => {
      fireEvent.pointerDown(screen.getByRole("progressbar"));

      const shown = hasMessage("印の付いた棒を押して持ちます");

      expect(shown).toBe(true);
    });

    test("Esc を押すと、チュートリアルを閉じずに、棒を放すこと", () => {
      const held = screen.getByRole("button", {
        name: "1文字目 左下の持っている棒",
      });
      held.focus();
      fireEvent.keyDown(held, { key: "Escape" });

      const shown = hasMessage("印の付いた棒を押して持ちます");
      const focusedLabel = document.activeElement?.getAttribute("aria-label");

      expect(onClose).not.toHaveBeenCalled();
      expect(shown).toBe(true);
      expect(focusedLabel).toBe("1文字目 左下の棒");
    });

    test("示した場所を押すと、変わった数字を読む間を置いてから、残りの1本を任せること", () => {
      pressTarget("1文字目 右上のへこんだ場所");
      const acknowledged = listMarkedPlaces("placed");
      const shownBefore = hasMessage("あと1本動かして正しい式にします");
      act(() => vi.advanceTimersByTime(900));

      const shownAfter = hasMessage("あと1本動かして正しい式にします");

      expect(acknowledged).toEqual([firstDestinationKey]);
      expect(shownBefore).toBe(false);
      expect(shownAfter).toBe(true);
    });
  });

  describe("残りの1本を任せた場合", () => {
    beforeEach(() => {
      renderTutorial(handedOver);
    });

    test("ヒントを押すと、次に動かす棒を指すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));

      const marks = listMarkedPlaces("next");

      expect(marks).toEqual([plusStickKey]);
    });

    test("違う棒を持ってヒントを押すと、その棒を放して、動かす棒を指すこと", () => {
      pressTarget("3文字目 右上の棒");
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));

      const marks = listMarkedPlaces("next");

      expect(marks).toEqual([plusStickKey]);
    });

    test("正しい式にならない場所へ動かした後に、動かしていない棒を押すと、もとの場所に戻すことを伝えること", () => {
      pressTarget("3文字目 左下の棒");
      pressTarget("3文字目 真ん中のへこんだ場所");
      pressTarget("1文字目 上の棒");

      const shown = hasMessage(
        "動かした棒をもとの場所に戻すとほかの棒を動かせます",
      );

      expect(shown).toBe(true);
    });
  });

  describe("解き終えた場合", () => {
    test("ゲームのホームから開いたら、プレイを始められること", () => {
      renderTutorial(completed);
      fireEvent.click(screen.getByRole("button", { name: /レベル 1/ }));

      expect(onStart).toHaveBeenCalledOnce();
    });

    test("プレイ中に開いたら、プレイへ戻れること", () => {
      renderTutorial(completed, false);
      fireEvent.click(screen.getByRole("button", { name: /プレイに戻る/ }));

      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
