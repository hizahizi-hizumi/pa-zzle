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
import { lightUpTutorial } from "@/games/light-up/tutorial/tutorial";
import { LightUpTutorial } from "@/games/light-up/ui/LightUpTutorial";
import type { TutorialMessage } from "@/games/tutorial";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const { intro, rules, steps, freePlay, completion } = lightUpTutorial;

/** 手順ごとに電球を置くマス（行・列）。 */
const stepCells: readonly (readonly (readonly [number, number])[])[] = [
  [[2, 2]],
  [[1, 5]],
  [
    [3, 4],
    [4, 5],
  ],
  [[1, 1]],
];

/** 手順を終えた後に残る電球のマス。 */
const remainingCells: readonly (readonly [number, number])[] = [
  [4, 2],
  [5, 1],
];

/** 手順を終えてから、置いた電球の光を見せて次の一言に替えるまでの間。 */
const nextStepCueDelayMs = 900;

/** 置く所を探させる手順で、手が止まってから指を出すまでの間。 */
const idlePointerDelayMs = 4000;

beforeEach(() => {
  vi.useFakeTimers();
});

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

function pressStart(): void {
  fireEvent.click(
    within(getScreen()).getByRole("button", { name: "はじめる" }),
  );
  advanceTime(0);
}

function getCell(row: number, column: number): HTMLElement {
  return within(
    within(getScreen()).getByRole("group", {
      name: `${LIGHT_UP_DISPLAY_NAME}盤面`,
    }),
  ).getByRole("button", { name: new RegExp(`^${row}行${column}列 `) });
}

function tapCell(row: number, column: number): void {
  fireEvent.click(getCell(row, column));
}

function listCuedCells(kind: string): string[] {
  return Array.from(
    getScreen().querySelectorAll(`[data-cell-cue="${kind}"]`),
    (cue) =>
      cue.closest("button")?.getAttribute("aria-label")?.split(" ")[0] ?? "",
  );
}

function finishSteps(count: number): void {
  stepCells.slice(0, count).forEach((cells, index) => {
    if (index > 0) {
      advanceTime(nextStepCueDelayMs);
    }
    for (const [row, column] of cells) {
      tapCell(row, column);
    }
  });
}

function renderTutorial(playStart?: TutorialPlayStart) {
  render(<LightUpTutorial open playStart={playStart} onClose={vi.fn()} />);
}

describe("LightUpTutorial", () => {
  describe("ゲームのホームから開いた場合", () => {
    beforeEach(() => {
      renderTutorial({ difficulty: "1", onStart: vi.fn() });
    });

    test("開いたときは、何をするパズルかの一文と、解き終えた盤面を押せないまま見せること", () => {
      const purpose = within(getScreen()).queryByText(intro.purpose);

      expect(purpose).not.toBeNull();
      expect(getCell(1, 1).getAttribute("aria-label")).toContain("電球");
      expect((getCell(5, 5) as HTMLButtonElement).disabled).toBe(true);
    });

    test("はじめると、始めの盤面と最初の手順の一言を見せ、押す所に指を添えること", () => {
      pressStart();

      expect(getCell(1, 1).getAttribute("aria-label")).toContain("空白");
      expect(queryMessage(steps[0]?.message)).not.toBeNull();
      expect(listCuedCells("hint")).toEqual(["2行2列"]);
    });

    test("印の無いマスを押しても、盤面を変えずに印を濃くし直すこと", () => {
      pressStart();
      tapCell(5, 5);

      const recalled = getScreen().querySelector(
        '[data-tutorial-cue="recall"]',
      );

      expect(getCell(5, 5).getAttribute("aria-label")).toContain("空白");
      expect(recalled).not.toBeNull();
    });

    test("操作の手順を終えると、置いた電球を少し見せてから、照らし合わないことの一言に替えること", () => {
      pressStart();
      tapCell(2, 2);
      const lingering = queryMessage(steps[0]?.message);
      advanceTime(nextStepCueDelayMs);

      const next = queryMessage(steps[1]?.message);

      expect(lingering).not.toBeNull();
      expect(next).not.toBeNull();
      expect(listCuedCells("hint")).toEqual(["1行5列", "2行5列"]);
    });

    test("照らされた床を選ぶと、照らし合う電球を本番と同じに赤くし、何に当たったかと直し方を返すこと", () => {
      pressStart();
      finishSteps(1);
      advanceTime(nextStepCueDelayMs);
      tapCell(2, 5);

      const violated = getCell(2, 5).hasAttribute("data-violated");

      expect(violated).toBe(true);
      expect(
        within(getScreen()).queryByText("照らし合う電球があります"),
      ).not.toBeNull();
    });

    test("数字を伝える前は、数字の柱にちょうどの薄さを付けないこと", () => {
      pressStart();
      finishSteps(2);

      const exact = getCell(1, 4).hasAttribute("data-exact");

      expect(exact).toBe(false);
    });

    test("置く所を探させる手順で、手順に無い所に置こうとすると、置かずに今の手順で何をするかを返すこと", () => {
      pressStart();
      finishSteps(3);
      advanceTime(nextStepCueDelayMs);
      tapCell(4, 1);

      expect(getCell(4, 1).getAttribute("aria-label")).toContain("空白");
      expect(
        queryMessage(steps[3]?.offStepMessage ?? undefined),
      ).not.toBeNull();
    });

    test("置く所を探させる手順で、照らし合う電球を残したまま手順に無い所を押すと、置かずに照らし合いの直し方を見せ続けること", () => {
      pressStart();
      finishSteps(3);
      advanceTime(nextStepCueDelayMs);
      tapCell(1, 2);
      tapCell(5, 1);

      expect(getCell(5, 1).getAttribute("aria-label")).toContain("空白");
      expect(
        within(getScreen()).queryByText("照らし合う電球があります"),
      ).not.toBeNull();
      expect(queryMessage(steps[3]?.offStepMessage ?? undefined)).toBeNull();
      expect(
        getScreen().querySelector('[data-tutorial-cue="recall"]'),
      ).not.toBeNull();
    });

    test("照らし合う電球を残したまま手順の床に置き、照らし合いを直して手順を終えると、結果を見せる間は終えた手順の一言を見せること", () => {
      pressStart();
      finishSteps(1);
      advanceTime(nextStepCueDelayMs);
      tapCell(2, 5);
      tapCell(1, 5);
      tapCell(2, 5);

      const fixed = getCell(2, 5).getAttribute("aria-label");

      expect(fixed).toContain("置かない印");
      expect(queryMessage(steps[1]?.message)).not.toBeNull();
      expect(
        within(getScreen()).queryByText("照らし合う電球があります"),
      ).toBeNull();
    });

    test("最後の手順を終えた手の結果を見せる間は、ヒントを出さずに終えた手順の一言を保つこと", () => {
      pressStart();
      finishSteps(4);
      const lingering = within(getScreen()).queryByRole("button", {
        name: "ヒント",
      });
      const message = queryMessage(steps[3]?.message);
      advanceTime(nextStepCueDelayMs);

      const after = within(getScreen()).queryByRole("button", {
        name: "ヒント",
      });

      expect(lingering).toBeNull();
      expect(message).not.toBeNull();
      expect(after).not.toBeNull();
    });

    test("置く所を探させる手順は、手が止まるまで印を付けず、止まったら押す所に指を添えること", () => {
      pressStart();
      finishSteps(3);
      advanceTime(nextStepCueDelayMs);
      const before = listCuedCells("hint");
      advanceTime(idlePointerDelayMs);

      const after = listCuedCells("hint");

      expect(before).toEqual([]);
      expect(after).toEqual(["1行1列"]);
    });

    test("手を離した後は、ヒントを求めたときだけ手がかりを見せること", () => {
      pressStart();
      finishSteps(4);
      advanceTime(nextStepCueDelayMs);
      const before = listCuedCells("hint");
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      const after = listCuedCells("hint");

      expect(queryMessage(freePlay)).toBeNull();
      expect(before).toEqual([]);
      expect(after).toEqual(["4行2列"]);
    });

    test("解き終えると、ゲームのホームから開いたときの一言と、覚えたルールの振り返りを見せること", async () => {
      pressStart();
      finishSteps(4);
      advanceTime(nextStepCueDelayMs);
      for (const [row, column] of remainingCells) {
        tapCell(row, column);
      }
      await act(async () => {
        await vi.runAllTimersAsync();
      });

      expect(queryMessage(completion.home)).not.toBeNull();
      for (const { label } of rules) {
        expect(within(getScreen()).queryByText(label)).not.toBeNull();
      }
    });
  });

  describe("置いた電球の動き", () => {
    let animate: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }));
      Element.prototype.animate = animate as unknown as Element["animate"];
      renderTutorial({ difficulty: "1", onStart: vi.fn() });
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

    test("置いた電球は一度だけふくらませ、手順の切り替わりや受け付けなかった手で描き直しても流し直さないこと", () => {
      pressStart();
      tapCell(2, 2);
      const placed = countBulbAnimations();
      advanceTime(nextStepCueDelayMs);
      tapCell(5, 5);

      const redrawn = countBulbAnimations();

      expect(placed).toBe(1);
      expect(redrawn).toBe(1);
    });

    test("置く所を探させる手順で手が止まり指を出しても、置いた電球をふくらませ直さないこと", () => {
      pressStart();
      finishSteps(3);
      advanceTime(nextStepCueDelayMs);
      const placed = countBulbAnimations();
      advanceTime(idlePointerDelayMs);

      const idle = countBulbAnimations();

      expect(idle).toBe(placed);
    });
  });

  describe("プレイ中に開いた場合", () => {
    test("解き終えると、プレイ中に開いたときの一言を見せること", async () => {
      renderTutorial();
      pressStart();
      finishSteps(4);
      advanceTime(nextStepCueDelayMs);
      for (const [row, column] of remainingCells) {
        tapCell(row, column);
      }
      await act(async () => {
        await vi.runAllTimersAsync();
      });

      expect(
        within(getScreen()).queryByText(completion.play.detail ?? ""),
      ).not.toBeNull();
    });
  });
});
