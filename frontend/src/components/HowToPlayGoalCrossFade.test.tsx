import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import {
  _private,
  HowToPlayGoalCrossFade,
} from "@/components/HowToPlayGoalCrossFade";
import { CLEAR_CHANGE_MS, CLEAR_LEAD_MS } from "@/games/play-motion";

const { GOAL_START_HOLD_MS } = _private;
const skipLabel = "完成した姿まで飛ばす";

function listShownBoards(): string[] {
  return ["始まり", "完成"].filter((name) => screen.queryByText(name) !== null);
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  });
}

/** 読み上げの対象外なので、role ではなくラベルで探す。 */
function querySkipTarget(): HTMLElement | null {
  return screen.queryByLabelText(skipLabel);
}

function advance(ms: number): void {
  act(() => vi.advanceTimersByTime(ms));
}

function renderCrossFade(): void {
  render(
    <HowToPlayGoalCrossFade
      start={<p>始まり</p>}
      goal={<p>完成</p>}
      skipLabel={skipLabel}
    />,
  );
}

describe("HowToPlayGoalCrossFade", () => {
  let finishAnimations: () => void;
  const cancel = vi.fn();
  const animate = vi.fn(
    (_keyframes: Keyframe[], _options: KeyframeAnimationOptions) => ({
      finished: new Promise<void>((resolve) => {
        const finishOthers = finishAnimations;
        finishAnimations = () => {
          finishOthers();
          resolve();
        };
      }),
      cancel,
    }),
  );

  beforeEach(() => {
    finishAnimations = () => {};
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    animate.mockClear();
    cancel.mockClear();
    Element.prototype.animate = animate as unknown as Element["animate"];
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(Element.prototype, "animate");
  });

  describe("動かす設定の場合", () => {
    beforeEach(renderCrossFade);

    test("始まりの盤面だけを見せ、見せ直すボタンを押せなくすること", () => {
      advance(GOAL_START_HOLD_MS - 1);

      expect(listShownBoards()).toEqual(["始まり"]);
      expect(getReplayButton().disabled).toBe(true);
    });

    describe("始まりの盤面を見せ終えた場合", () => {
      beforeEach(() => advance(GOAL_START_HOLD_MS));

      test("2つの盤面を重ね、同じ時刻に始めて同じ時刻に終える動きで替えること", () => {
        const changes = animate.mock.calls.map(
          ([keyframes, { delay, duration }]) => ({
            opacities: keyframes.map(({ opacity }) => opacity),
            delay,
            duration,
          }),
        );

        const timing = { delay: CLEAR_LEAD_MS, duration: CLEAR_CHANGE_MS };
        expect(listShownBoards()).toEqual(["始まり", "完成"]);
        expect(changes).toEqual([
          { opacities: [1, 0], ...timing },
          { opacities: [0, 1], ...timing },
        ]);
      });

      test("替え終えると、完成した盤面だけを残し、見せ直せるようにすること", async () => {
        await act(async () => finishAnimations());

        expect(listShownBoards()).toEqual(["完成"]);
        expect(getReplayButton().disabled).toBe(false);
        expect(querySkipTarget()).toBeNull();
      });

      test("盤面を押すと、動きを止めて、すぐ完成した盤面にすること", () => {
        fireEvent.click(querySkipTarget() as HTMLElement);

        expect(listShownBoards()).toEqual(["完成"]);
        expect(cancel).toHaveBeenCalledTimes(2);
      });
    });

    test("完成した盤面から見せ直すと、始まりの盤面に戻ること", () => {
      fireEvent.click(querySkipTarget() as HTMLElement);
      fireEvent.click(getReplayButton());

      expect(listShownBoards()).toEqual(["始まり"]);
      expect(querySkipTarget()).not.toBeNull();
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      renderCrossFade();
    });

    test("始まりの盤面を見せた後、重ねずに完成した盤面を見せること", () => {
      advance(GOAL_START_HOLD_MS);

      expect(listShownBoards()).toEqual(["完成"]);
      expect(animate).not.toHaveBeenCalled();
    });
  });
});
