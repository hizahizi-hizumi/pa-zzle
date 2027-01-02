import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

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

const [liftStep, placeStep] = matchstickTutorial.steps;
const started = finishTutorialIntro(startTutorial(matchstickTutorial));
const lifted = performTutorialAction(matchstickTutorial, started, {
  kind: "lift",
  stick: liftStep!.target,
});
const handedOver = performTutorialAction(matchstickTutorial, lifted, {
  kind: "move",
  stick: liftStep!.target,
  destination: placeStep!.target,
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

function pressTarget(name: string): void {
  fireEvent.click(
    within(screen.getByRole("group", { name: "マッチ棒パズル盤面" })).getByRole(
      "button",
      { name },
    ),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(cleanup);

describe("MatchstickTutorial", () => {
  describe("始めの手順の場合", () => {
    beforeEach(() => {
      renderTutorial(started);
    });

    test("示した棒を押すと、置く手順へ進むこと", () => {
      pressTarget("2文字目 縦の棒");

      const message = screen.getByText(placeStep!.message.headline);

      expect(message).toBeTruthy();
    });

    test("ほかの棒を押しても、手順を進めないこと", () => {
      pressTarget("1文字目 上の棒");

      const message = screen.getByText(liftStep!.message.headline);

      expect(message).toBeTruthy();
    });
  });

  describe("置く手順の場合", () => {
    beforeEach(() => {
      renderTutorial(lifted);
    });

    test("示した場所を押すと、残りの1本を任せること", () => {
      pressTarget("5文字目 左上の置き場所");

      const message = screen.getByText(matchstickTutorial.freePlay.headline);

      expect(message).toBeTruthy();
    });
  });

  describe("残りの1本を任せた場合", () => {
    beforeEach(() => {
      renderTutorial(handedOver);
    });

    test("ヒントを押すと、次に動かす棒を指すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));

      const message = screen.getByText("この棒を動かします");

      expect(message).toBeTruthy();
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
