import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import {
  _private,
  type SkyscrapersTutorialBoardState,
  type SkyscrapersTutorialRuleId,
  skyscrapersTutorial,
} from "@/games/skyscrapers/tutorial/tutorial";
import { SkyscrapersTutorial } from "@/games/skyscrapers/ui/SkyscrapersTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  SkyscrapersTutorialRuleId,
  SkyscrapersTutorialBoardState
>;

const { solution } = _private;

function buildCells(progress: Progress, cellIndices: readonly number[]) {
  return cellIndices.reduce((current, cellIndex) => {
    const selected = performTutorialAction(skyscrapersTutorial, current, {
      type: "select",
      cellIndex,
    });
    return performTutorialAction(skyscrapersTutorial, selected, {
      type: "height",
      height: solution[cellIndex] ?? 0,
    });
  }, progress);
}

const firstStep = finishTutorialIntro(startTutorial(skyscrapersTutorial));
const freePlay = buildCells(firstStep, [0, 3, 4, 5, 6]);
const completed = completeTutorial(buildCells(freePlay, [1, 2, 7, 8]));

afterEach(cleanup);

function getTutorialScreen() {
  return within(screen.getByRole("dialog", { name: "ビルディングパズル" }));
}

describe("SkyscrapersTutorial", () => {
  const onClose = vi.fn();
  const onStart = vi.fn();

  function renderTutorial(initialProgress: Progress) {
    render(
      <SkyscrapersTutorial
        open
        playStart={{ difficulty: "1", onStart }}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("1つ目の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(firstStep);
    });

    test("印のマスを選ぶと、高さを押せるようになること", () => {
      fireEvent.click(
        getTutorialScreen().getByRole("button", { name: "1行1列 空き地" }),
      );

      const height = getTutorialScreen().getByRole<HTMLButtonElement>(
        "button",
        { name: "高さ3" },
      );

      expect(height.disabled).toBe(false);
    });
  });

  describe("最後の空き地をキーだけで建てる場合", () => {
    beforeEach(() => {
      renderTutorial(buildCells(freePlay, [1, 2, 7]));
      getTutorialScreen().getByRole("button", { name: "3行2列 高さ3" }).focus();
    });

    test("矢印キーで選んだ空き地に、数字のキーで建てること", () => {
      fireEvent.keyDown(document.activeElement ?? document.body, {
        key: "ArrowRight",
      });
      fireEvent.keyDown(document.activeElement ?? document.body, {
        key: String(solution[8]),
      });
      const built = getTutorialScreen().queryByRole("button", {
        name: `3行3列 高さ${solution[8]}`,
      });

      expect(built).not.toBeNull();
    });
  });

  describe("手順を全部終えた場合", () => {
    beforeEach(() => {
      renderTutorial(freePlay);
    });

    test("ヒントを押すと、次に建てる所のわけを言うこと", () => {
      fireEvent.click(
        getTutorialScreen().getByRole("button", { name: "ヒント" }),
      );

      const message = getTutorialScreen().queryByText(
        "印の空き地に建てられる高さは1つだけです",
      );

      expect(message).not.toBeNull();
    });
  });

  describe("解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completed);
    });

    test("プレイを始められること", () => {
      fireEvent.click(
        getTutorialScreen().getByRole("button", { name: "レベル 1を遊ぶ" }),
      );

      expect(onStart).toHaveBeenCalledOnce();
    });
  });
});
