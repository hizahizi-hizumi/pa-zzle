import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import {
  type ShikakuTutorialBoardState,
  type ShikakuTutorialRuleId,
  shikakuTutorial,
  shikakuTutorialBoard,
} from "@/games/shikaku/tutorial/tutorial";
import { ShikakuTutorial } from "@/games/shikaku/ui/ShikakuTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  ShikakuTutorialRuleId,
  ShikakuTutorialBoardState
>;

const firstStepProgress = finishTutorialIntro(startTutorial(shikakuTutorial));
const completedProgress = completeTutorial(
  shikakuTutorial.goal().rectangles.reduce(
    (progress, rectangle) =>
      performTutorialAction(shikakuTutorial, progress, {
        type: "draw",
        rectangle,
      }),
    firstStepProgress,
  ),
);

const playStart: TutorialPlayStart = { difficulty: "1", onStart: vi.fn() };

afterEach(cleanup);

function renderTutorial(progress?: Progress, start?: TutorialPlayStart) {
  const onClose = vi.fn();
  render(
    <ShikakuTutorial
      open
      playStart={start}
      initialProgress={progress}
      onClose={onClose}
    />,
  );
  return onClose;
}

function listCues(): Element[] {
  return Array.from(document.querySelectorAll('[data-tutorial-cue="mark"]'));
}

describe("ShikakuTutorial", () => {
  describe("開いた場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("何をするパズルかと、切り分け終えた盤面を見せること", () => {
      const tutorial = within(
        screen.getByRole("dialog", { name: "四角に切れ" }),
      );
      const cells = tutorial.getAllByRole("button", { name: /の四角$/ });

      expect(tutorial.getByText(shikakuTutorial.intro.purpose)).toBeTruthy();
      expect(cells).toHaveLength(shikakuTutorialBoard.clues.length);
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(firstStepProgress);
    });

    test("引く四角の始めと終わりのマスに印を付けること", () => {
      const cues = listCues();

      expect(cues).toHaveLength(2);
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress, playStart);
    });

    test("覚えた決まりを振り返ること", () => {
      const labels = shikakuTutorial.rules.map(({ label }) =>
        screen.queryByText(label),
      );

      expect(labels.every((label) => label !== null)).toBe(true);
    });

    test("遊び始める操作で、選んでいた難易度のプレイを始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: /を遊ぶ$/ }));

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });
  });

  describe("プレイ中のメニューから開いて解き終えた場合", () => {
    let onClose: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      onClose = renderTutorial(completedProgress);
    });

    test("プレイに戻る操作で閉じること", () => {
      fireEvent.click(screen.getByRole("button", { name: /戻る$/ }));

      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
