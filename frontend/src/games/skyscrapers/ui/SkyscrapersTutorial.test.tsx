import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import {
  _private,
  type SkyscrapersTutorialAction,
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

const { solution, steps } = _private;

function perform(
  progress: Progress,
  actions: readonly SkyscrapersTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(skyscrapersTutorial, current, action),
    progress,
  );
}

function build(cellIndex: number): readonly SkyscrapersTutorialAction[] {
  return [
    { type: "select", cellIndex },
    { type: "height", height: solution[cellIndex] ?? 0 },
  ];
}

function buildCells(progress: Progress, cellIndices: readonly number[]) {
  return perform(progress, cellIndices.flatMap(build));
}

const firstStep = finishTutorialIntro(startTutorial(skyscrapersTutorial));
const viewStep = buildCells(firstStep, [0, 1, 3]);
const freePlay = perform(
  firstStep,
  steps.flatMap((step) =>
    step.kind === "view"
      ? [{ type: "view", viewpoint: step.viewpoint } as const]
      : build(step.targetCellIndex),
  ),
);
const lastLot = buildCells(freePlay, [8, 4, 5, 6, 7, 9, 10, 11, 13]);
const completed = completeTutorial(buildCells(lastLot, [14]));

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
      renderTutorial(lastLot);
      getTutorialScreen().getByRole("button", { name: "4行2列 高さ2" }).focus();
    });

    test("矢印キーで選んだ空き地に、数字のキーで建てること", () => {
      fireEvent.keyDown(document.activeElement ?? document.body, {
        key: "ArrowRight",
      });
      fireEvent.keyDown(document.activeElement ?? document.body, {
        key: String(solution[14]),
      });
      const built = getTutorialScreen().queryByRole("button", {
        name: `4行3列 高さ${solution[14]}`,
      });

      expect(built).not.toBeNull();
    });
  });

  describe("外の数字を押す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(viewStep);
    });

    test("示した数字を押すと、そこから見えるビルが光ること", () => {
      fireEvent.click(
        getTutorialScreen().getByRole("button", {
          name: "1行目の左から見える数 2",
        }),
      );

      const lit = getTutorialScreen()
        .getAllByRole("button", { name: /見える$/ })
        .map((element) => element.getAttribute("aria-label"));

      expect(lit).toEqual(["1行1列 高さ1 見える", "1行2列 高さ4 見える"]);
    });
  });

  describe("手順を終えた直後の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      renderTutorial(firstStep);
      fireEvent.click(
        getTutorialScreen().getByRole("button", { name: "1行1列 空き地" }),
      );
      fireEvent.click(
        getTutorialScreen().getByRole("button", { name: "高さ1" }),
      );
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    function queryNextMessage() {
      return getTutorialScreen().queryByText(/同じように印の空き地に/);
    }

    test("建ったビルを見せてから、次の一言に替えること", () => {
      const immediate = queryNextMessage();

      act(() => vi.advanceTimersByTime(1000));
      const settled = queryNextMessage();

      expect(immediate).toBeNull();
      expect(settled).not.toBeNull();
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
        (_, element) =>
          element?.textContent ===
          "左の1から1棟だけ見えるように\n印の空き地にビルを建てます",
      );

      expect(message).not.toBeNull();
    });
  });

  describe("光っている行と関係の無い手がかりを求める場合", () => {
    const viewpoint = { side: "left", index: 0 } as const;

    beforeEach(() => {
      renderTutorial(
        perform(buildCells(freePlay, [8]), [{ type: "view", viewpoint }]),
      );
    });

    test("前の光を消すこと", () => {
      fireEvent.click(
        getTutorialScreen().getByRole("button", { name: "ヒント" }),
      );

      const viewed = getTutorialScreen()
        .getByRole("button", { name: "1行目の左から見える数 2 合った" })
        .getAttribute("aria-pressed");

      expect(viewed).toBe("false");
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
