import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import {
  _private,
  GoalPlayback,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/GoalPlayback";
import { goalPaintOrder } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/goal-frames";
import { prefersReducedMotion } from "@/lib/motion";

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  prefersReducedMotion: vi.fn(() => false),
}));

const { GOAL_START_HOLD_MS, GOAL_PAINT_INTERVAL_MS } = _private;

/** クリア演出の動きが終わってから完了するまでの間より長い時間。 */
const CLEAR_ANIMATION_HOLD_MS = 1_000;

const seaCount = goalPaintOrder.length;
const paintingMs = GOAL_START_HOLD_MS + seaCount * GOAL_PAINT_INTERVAL_MS;

const clearStepSelector = "[data-clear-wave-step], [data-bloom-step]";

const cancel = vi.fn();
const animate = vi.fn<() => Animation>();

function countPaintedSea(): number {
  return screen
    .getByRole("img", { name: "ゴールの盤面" })
    .querySelectorAll("[data-nurikabe-sea]").length;
}

function countAnimated(selector: string): number {
  return animate.mock.contexts.filter((element) =>
    (element as unknown as Element).matches(selector),
  ).length;
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  });
}

/** 読み上げ対象外なので role ではなくラベルで検索する。 */
function querySkipTarget(): HTMLElement | null {
  return screen.queryByLabelText("塗り終えた姿まで飛ばす");
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  cancel.mockClear();
  animate.mockReset();
  animate.mockImplementation(
    () => ({ finished: new Promise(() => {}), cancel }) as unknown as Animation,
  );
  Element.prototype.animate = animate as unknown as Element["animate"];
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("GoalPlayback", () => {
  describe("動きを減らす設定でない場合", () => {
    beforeEach(() => {
      vi.mocked(prefersReducedMotion).mockReturnValue(false);
      render(<GoalPlayback />);
    });

    test("始まりは数字だけの盤面を見せ、見せ直すボタンを出さないこと", () => {
      const painted = countPaintedSea();

      expect(painted).toBe(0);
      expect(getReplayButton().disabled).toBe(true);
    });

    test("始まりの盤面を見せた後、海を1マスずつ塗っていくこと", () => {
      advance(GOAL_START_HOLD_MS + GOAL_PAINT_INTERVAL_MS);

      expect(countPaintedSea()).toBe(1);
      expect(countAnimated(clearStepSelector)).toBe(0);
    });

    describe("塗り終えてクリア演出が流れている場合", () => {
      beforeEach(() => {
        advance(paintingMs);
      });

      test("塗った海のすべてに、本番のクリア演出を流すこと", () => {
        const animated = countAnimated("[data-clear-wave-step]");

        expect(animated).toBe(seaCount);
        expect(countAnimated("[data-bloom-step]")).toBeGreaterThan(0);
        expect(getReplayButton().disabled).toBe(true);
      });

      test("盤面を押すと、演出を止め、塗り終えた姿のまま見せ直すボタンを出すこと", () => {
        fireEvent.click(querySkipTarget() as HTMLElement);

        expect(cancel).toHaveBeenCalledTimes(countAnimated(clearStepSelector));
        expect(countPaintedSea()).toBe(seaCount);
        expect(querySkipTarget()).toBeNull();
        expect(getReplayButton().disabled).toBe(false);
      });
    });

    describe("クリア演出を見終えた場合", () => {
      beforeEach(async () => {
        animate.mockImplementation(
          () =>
            ({ finished: Promise.resolve(), cancel }) as unknown as Animation,
        );
        advance(paintingMs);
        await act(async () => {});
        advance(CLEAR_ANIMATION_HOLD_MS);
      });

      test("塗り終えた姿のまま、盤面を押す所を消し、見せ直すボタンを残すこと", () => {
        const skipTarget = querySkipTarget();

        expect(skipTarget).toBeNull();
        expect(countPaintedSea()).toBe(seaCount);
        expect(getReplayButton().disabled).toBe(false);
      });

      test("見せ直すと、数字だけの盤面に戻り、盤面を押して飛ばせるようになること", () => {
        fireEvent.click(getReplayButton());

        expect(countPaintedSea()).toBe(0);
        expect(querySkipTarget()).not.toBeNull();
      });
    });

    describe("塗っている途中の場合", () => {
      beforeEach(() => {
        advance(GOAL_START_HOLD_MS + GOAL_PAINT_INTERVAL_MS);
      });

      test("盤面を押すと、クリア演出を流さずに塗り終えた姿にすること", () => {
        fireEvent.click(querySkipTarget() as HTMLElement);

        expect(countPaintedSea()).toBe(seaCount);
        expect(countAnimated(clearStepSelector)).toBe(0);
        expect(getReplayButton().disabled).toBe(false);
      });
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.mocked(prefersReducedMotion).mockReturnValue(true);
      render(<GoalPlayback />);
    });

    test("始まりの盤面を見せている間に盤面を押すと、塗り終えた姿にすること", () => {
      fireEvent.click(querySkipTarget() as HTMLElement);

      expect(countPaintedSea()).toBe(seaCount);
      expect(getReplayButton().disabled).toBe(false);
    });

    test("始まりの盤面を短く見せてから、塗り終えた姿を一度に見せること", () => {
      advance(GOAL_START_HOLD_MS - 1);
      const beforeHold = countPaintedSea();

      advance(1);

      expect(beforeHold).toBe(0);
      expect(countPaintedSea()).toBe(seaCount);
      expect(getReplayButton().disabled).toBe(false);
    });
  });
});
