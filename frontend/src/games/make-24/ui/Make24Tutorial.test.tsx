import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Make24Combination } from "@/games/make-24/puzzle/transitions";
import { make24Tutorial } from "@/games/make-24/tutorial/tutorial";
import { Make24Tutorial } from "@/games/make-24/ui/Make24Tutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

type Progress = ReturnType<typeof startInSteps>;

function startInSteps() {
  return finishTutorialIntro(startTutorial(make24Tutorial));
}

function combineAll(combinations: readonly Make24Combination[]): Progress {
  return combinations.reduce(
    (progress, combination) =>
      performTutorialAction(make24Tutorial, progress, {
        type: "combine",
        combination,
      }),
    startInSteps(),
  );
}

const stepCombinations = make24Tutorial.steps.map(
  ({ combination }) => combination,
);
const wrongProgress = combineAll([
  ...stepCombinations,
  { firstIndex: 0, operator: "add", secondIndex: 1 },
]);
const completedProgress = completeTutorial(
  combineAll([
    ...stepCombinations,
    { firstIndex: 0, operator: "multiply", secondIndex: 1 },
  ]),
);

afterEach(cleanup);

describe("Make24Tutorial", () => {
  const onClose = vi.fn();
  const onStart = vi.fn();

  function renderTutorial(initialProgress: Progress) {
    render(
      <Make24Tutorial
        open
        playStart={{ difficulty: "2", onStart }}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(startInSteps());
    });

    test("押す順を言い、待ったを見せないこと", () => {
      const message = screen.getByText("10・−・2の順に押します");
      const undoButton = screen.queryByRole("button", { name: "待った" });

      expect(message).toBeTruthy();
      expect(undoButton).toBeNull();
    });
  });

  describe("最後の数が24にならなかった場合", () => {
    beforeEach(() => {
      renderTutorial(wrongProgress);
    });

    test("待ったを押すと、残った2つの数で24を作る所へ戻ること", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      const message = screen.getByText("残った2つの数で24を作りましょう");

      expect(message).toBeTruthy();
    });

    test("待ったを押すと、間違えた計算で初めに押した数を選んでおくこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      const pressed = screen
        .getAllByRole("button", { pressed: true })
        .map((button) => button.getAttribute("aria-label"));

      expect(pressed).toEqual(["3、4−1"]);
    });
  });

  describe("解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("遊び始める操作で、開いていた難易度のプレイを始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: "レベル 2を遊ぶ" }));

      expect(onStart).toHaveBeenCalledOnce();
      expect(onClose).not.toHaveBeenCalled();
    });
  });
});
