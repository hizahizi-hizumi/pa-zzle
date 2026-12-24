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
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playSound: vi.fn(),
}));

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

  describe("手の結果を伝える一言を見せている場合", () => {
    function queryMessage(text: RegExp) {
      return getTutorialScreen().queryByText(text);
    }

    beforeEach(() => {
      vi.useFakeTimers();
      renderTutorial(viewStep);
      fireEvent.click(
        getTutorialScreen().getByRole("button", {
          name: "1行目の左から見える数 2",
        }),
      );
      act(() => vi.advanceTimersByTime(60_000));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("時間が経っても、次の一言に替えないこと", () => {
      const result = queryMessage(/2棟が見えます/);

      expect(result).not.toBeNull();
    });

    test("次へを押すと、次の一言に替えること", () => {
      fireEvent.click(
        getTutorialScreen().getByRole("button", { name: "次へ" }),
      );

      const next = queryMessage(/どの行もどの列も/);

      expect(next).not.toBeNull();
    });

    test("街を押すと、手を打たずに次の一言へ替えること", () => {
      fireEvent.click(
        getTutorialScreen().getByRole("button", { name: "1行3列 空き地" }),
      );

      const next = queryMessage(/どの行もどの列も/);
      const selected = getTutorialScreen()
        .getByRole("button", { name: "1行3列 空き地" })
        .getAttribute("aria-pressed");

      expect(next).not.toBeNull();
      expect(selected).toBe("false");
    });
  });

  describe("間違えた高さ4を後から消して手順を終えた場合", () => {
    const lots = { wrong: 7, right: 15 };

    beforeEach(() => {
      const uniqueDone = buildCells(
        perform(viewStep, [
          { type: "view", viewpoint: { side: "left", index: 0 } },
        ]),
        [2],
      );
      renderTutorial(
        perform(uniqueDone, [
          { type: "select", cellIndex: lots.wrong },
          { type: "height", height: 4 },
          ...build(lots.right),
          { type: "select", cellIndex: lots.wrong },
        ]),
      );
      fireEvent.click(
        getTutorialScreen().getByRole("button", { name: "高さ4" }),
      );
    });

    test("正しい手の合図を、消したマスではなく、建てたマスに付けること", () => {
      const achieved = getTutorialScreen()
        .getAllByRole("button")
        .filter((button) =>
          button.querySelector("[data-tutorial-cue=achievement]"),
        )
        .map((button) => button.getAttribute("aria-label"));

      expect(achieved).toEqual(["4行4列 高さ4"]);
    });
  });

  describe("空き地を選んだ後に手順に無い所を押す場合", () => {
    beforeEach(() => {
      renderTutorial(
        perform(viewStep, [
          { type: "view", viewpoint: { side: "left", index: 0 } },
          { type: "select", cellIndex: 2 },
        ]),
      );
    });

    test("次に押す高さのボタンの印を濃くし直すこと", () => {
      fireEvent.click(
        getTutorialScreen().getByRole("button", { name: "3行1列 空き地" }),
      );

      const recalled = getTutorialScreen()
        .getByRole("button", { name: "高さ3" })
        .querySelector("[data-tutorial-cue=recall]");

      expect(recalled).not.toBeNull();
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

  describe("高さの違うビルを選んで手がかりを求めた後、ほかの空き地を選ぶ場合", () => {
    beforeEach(() => {
      renderTutorial(
        perform(freePlay, [
          { type: "select", cellIndex: 5 },
          { type: "height", height: 2 },
        ]),
      );
      fireEvent.click(
        getTutorialScreen().getByRole("button", { name: "ヒント" }),
      );
    });

    test("選んでいないビルを、印のビルと言い直すこと", () => {
      fireEvent.click(
        getTutorialScreen().getByRole("button", { name: "3行1列 空き地" }),
      );

      const message = getTutorialScreen().queryByText(
        "印のビルの高さが間違っています",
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

  describe("自分で建てたビルを選んでいる場合", () => {
    beforeEach(() => {
      renderTutorial(buildCells(freePlay, [8]));
    });

    test("消すキーを押すと、音を鳴らさずにビルを消すこと", () => {
      const lot = getTutorialScreen().getByRole("button", {
        name: `3行1列 高さ${solution[8]}`,
      });
      fireEvent.keyDown(lot, { key: "Delete" });

      const cleared = getTutorialScreen().queryByRole("button", {
        name: "3行1列 空き地",
      });

      expect(cleared).not.toBeNull();
      expect(playSound).not.toHaveBeenCalled();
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
