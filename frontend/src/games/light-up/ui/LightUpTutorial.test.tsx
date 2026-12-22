import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
import {
  type LightUpTutorialAction,
  type LightUpTutorialBoardState,
  type LightUpTutorialRuleId,
  lightUpTutorial,
} from "@/games/light-up/tutorial/tutorial";
import { LightUpTutorial } from "@/games/light-up/ui/LightUpTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const { intro, rules, steps, freePlay, completion } = lightUpTutorial;

type Progress = TutorialProgress<
  LightUpTutorialRuleId,
  LightUpTutorialBoardState
>;

type CellPosition = readonly [row: number, column: number];

/** 手順ごとに電球を置くマス。 */
const stepCells: readonly (readonly CellPosition[])[] = [
  [[2, 2]],
  [[1, 5]],
  [
    [3, 4],
    [4, 5],
  ],
  [[1, 1]],
];

/** 手順を終えた後に残る電球のマス。最後の1マスで解き終える。 */
const remainingCells: readonly CellPosition[] = [
  [4, 2],
  [5, 1],
];

/** 手順を終えてから、置いた電球の光を見せて次の一言に替えるまでの間。 */
const nextStepCueDelayMs = 900;

/** 置く所を探させる手順で、手が止まってから指を出すまでの間。 */
const idlePointerDelayMs = 4000;

function tapAction([row, column]: CellPosition): LightUpTutorialAction {
  return {
    type: "cycle",
    cellIndex: (row - 1) * 5 + (column - 1),
    direction: "forward",
  };
}

function tapAll(progress: Progress, cells: readonly CellPosition[]): Progress {
  return cells.reduce(
    (current, cell) =>
      performTutorialAction(lightUpTutorial, current, tapAction(cell)),
    progress,
  );
}

const firstStepProgress = finishTutorialIntro(startTutorial(lightUpTutorial));

function progressAfterSteps(count: number): Progress {
  return tapAll(firstStepProgress, stepCells.slice(0, count).flat());
}

const freePlayProgress = progressAfterSteps(stepCells.length);

const completedProgress = completeTutorial(
  tapAll(freePlayProgress, remainingCells),
);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: LIGHT_UP_DISPLAY_NAME });
}

/** 一言は改行（`\n`）で折り返して見せるので、画面の文字としては空白に読む。 */
function queryMessage(
  message: TutorialMessage | undefined,
): HTMLElement | null {
  return within(getScreen()).queryByText(
    (message?.headline ?? "").replaceAll("\n", " "),
  );
}

function queryText(text: string): HTMLElement | null {
  return within(getScreen()).queryByText(text);
}

function queryHintButton(): HTMLElement | null {
  return within(getScreen()).queryByRole("button", { name: "ヒント" });
}

function getCell(row: number, column: number): HTMLElement {
  return within(
    within(getScreen()).getByRole("group", {
      name: `${LIGHT_UP_DISPLAY_NAME}盤面`,
    }),
  ).getByRole("button", { name: new RegExp(`^${row}行${column}列 `) });
}

function getCellLabel(row: number, column: number): string | null {
  return getCell(row, column).getAttribute("aria-label");
}

function tapCell(row: number, column: number): void {
  fireEvent.click(getCell(row, column));
}

function listCuedCells(): string[] {
  return Array.from(
    getScreen().querySelectorAll('[data-cell-cue="hint"]'),
    (cue) =>
      cue.closest("button")?.getAttribute("aria-label")?.split(" ")[0] ?? "",
  );
}

function getRecallCue(): Element | null {
  return getScreen().querySelector('[data-tutorial-cue="recall"]');
}

describe("LightUpTutorial", () => {
  const playStart: TutorialPlayStart = { difficulty: "1", onStart: vi.fn() };

  function renderTutorial(
    initialProgress?: Progress,
    { fromHome = true }: { fromHome?: boolean } = {},
  ) {
    render(
      <LightUpTutorial
        open
        playStart={fromHome ? playStart : undefined}
        initialProgress={initialProgress}
        onClose={vi.fn()}
      />,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  describe("入口を見せる場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("何をするパズルかの一文と、解き終えた盤面を押せないまま見せること", () => {
      const purpose = queryText(intro.purpose);
      const label = getCellLabel(1, 1);
      const disabled = (getCell(5, 5) as HTMLButtonElement).disabled;

      expect(purpose).not.toBeNull();
      expect(label).toContain("電球");
      expect(disabled).toBe(true);
    });

    test("はじめるを押すと、始めの盤面と最初の手順の一言を見せ、押す所に指を添えること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );
      advanceTime(0);

      const label = getCellLabel(1, 1);
      const message = queryMessage(steps[0]?.message);

      expect(label).toContain("空白");
      expect(message).not.toBeNull();
      expect(listCuedCells()).toEqual(["2行2列"]);
    });
  });

  describe("操作を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(firstStepProgress);
    });

    test("印の無いマスを押しても、盤面を変えずに印を濃くし直すこと", () => {
      tapCell(5, 5);

      const label = getCellLabel(5, 5);

      expect(label).toContain("空白");
      expect(getRecallCue()).not.toBeNull();
    });

    test("印のマスに電球を置くと、置いた電球を見せる間は今の一言を保つこと", () => {
      tapCell(2, 2);

      const message = queryMessage(steps[0]?.message);

      expect(message).not.toBeNull();
    });
  });

  describe("操作を教える手順を終えた直後の場合", () => {
    let animate: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }));
      Element.prototype.animate = animate as unknown as Element["animate"];
      renderTutorial(firstStepProgress);
      tapCell(2, 2);
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    function countBulbAnimations(): number {
      return animate.mock.contexts.filter(
        (element) =>
          element instanceof Element && element.hasAttribute("data-bulb"),
      ).length;
    }

    test("置いた電球を見せ終えると、照らし合わないことの一言と2つの候補の印に替えること", () => {
      advanceTime(nextStepCueDelayMs);

      const message = queryMessage(steps[1]?.message);

      expect(message).not.toBeNull();
      expect(listCuedCells()).toEqual(["1行5列", "2行5列"]);
    });

    test("次の一言に替えて描き直しても、置いた電球をふくらませ直さないこと", () => {
      const placed = countBulbAnimations();
      advanceTime(nextStepCueDelayMs);

      const redrawn = countBulbAnimations();

      expect(placed).toBe(1);
      expect(redrawn).toBe(1);
    });
  });

  describe("照らし合わないことを伝える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(1));
    });

    test("照らされた床を選ぶと、照らし合う電球を本番と同じに赤くし、何に当たったかと直し方を返すこと", () => {
      tapCell(2, 5);

      const violated = getCell(2, 5).hasAttribute("data-violated");

      expect(violated).toBe(true);
      expect(queryText("照らし合う電球があります")).not.toBeNull();
    });

    test("数字の柱にちょうどの薄さをまだ付けないこと", () => {
      const exact = getCell(1, 4).hasAttribute("data-exact");

      expect(exact).toBe(false);
    });
  });

  describe("照らし合いを残したまま手順の床に置いた場合", () => {
    beforeEach(() => {
      renderTutorial(
        tapAll(progressAfterSteps(1), [
          [2, 5],
          [1, 5],
        ]),
      );
    });

    test("照らし合いを直して手順を終えると、結果を見せる間は終えた手順の一言を見せること", () => {
      tapCell(2, 5);

      const label = getCellLabel(2, 5);

      expect(label).toContain("置かない印");
      expect(queryMessage(steps[1]?.message)).not.toBeNull();
      expect(queryText("照らし合う電球があります")).toBeNull();
    });
  });

  describe("置く所を探させる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(3));
    });

    test("手順に無い所に置こうとすると、置かずに今の手順で何をするかを返すこと", () => {
      tapCell(4, 1);

      const label = getCellLabel(4, 1);

      expect(label).toContain("空白");
      expect(
        queryMessage(steps[3]?.offStepMessage ?? undefined),
      ).not.toBeNull();
    });

    test("手が止まるまで印を付けず、止まったら押す所に指を添えること", () => {
      const before = listCuedCells();
      advanceTime(idlePointerDelayMs);

      const after = listCuedCells();

      expect(before).toEqual([]);
      expect(after).toEqual(["1行1列"]);
    });

    test("最後の手順を終えると、結果を見せる間は、ヒントを出さずに終えた手順の一言を保つこと", () => {
      tapCell(1, 1);

      const message = queryMessage(steps[3]?.message);

      expect(queryHintButton()).toBeNull();
      expect(message).not.toBeNull();
    });
  });

  describe("置く所を探させる手順で照らし合う電球を置いた場合", () => {
    beforeEach(() => {
      renderTutorial(tapAll(progressAfterSteps(3), [[1, 2]]));
    });

    test("手順に無い所を押すと、置かずに照らし合いの直し方を見せ続け、直す電球の指を濃くし直すこと", () => {
      tapCell(5, 1);

      const label = getCellLabel(5, 1);

      expect(label).toContain("空白");
      expect(queryText("照らし合う電球があります")).not.toBeNull();
      expect(queryMessage(steps[3]?.offStepMessage ?? undefined)).toBeNull();
      expect(getRecallCue()).not.toBeNull();
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      renderTutorial(freePlayProgress);
    });

    test("手がかりを出さずにヒントのボタンを見せること", () => {
      const cued = listCuedCells();

      expect(cued).toEqual([]);
      expect(queryHintButton()).not.toBeNull();
    });

    test("ヒントを押すと、決まる床に指を添え、決め手の読みを返すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      const cued = listCuedCells();

      expect(queryMessage(freePlay)).toBeNull();
      expect(cued).toEqual(["4行2列"]);
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("ゲームのホームから開いたときの一言と、覚えたルールの振り返りを見せること", () => {
      const message = queryMessage(completion.home);
      const labels = rules.map(({ label }) => queryText(label));

      expect(message).not.toBeNull();
      expect(labels.every((label) => label !== null)).toBe(true);
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress, { fromHome: false });
    });

    test("プレイ中に開いたときの一言を見せること", () => {
      const detail = queryText(completion.play.detail ?? "");

      expect(detail).not.toBeNull();
    });
  });
});
