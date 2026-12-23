import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { GOAL_BUILDING_COUNT } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/GoalPlayback";

const { getStepDelayMs } = _private;

const animate = vi.fn(() => ({
  cancel: vi.fn(),
  finished: Promise.resolve(),
}));

function countBuildings(): number {
  return within(
    screen.getByRole("img", { name: "ゴールの盤面" }),
  ).queryAllByRole("button", { name: /列 高さ/, hidden: true }).length;
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  });
}

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** 1棟建てた描画で次の1棟の時間を計り始めるので、まとめて進めずに1棟ずつ進める。 */
function advanceUntilBuilt(count: number): void {
  for (let built = 0; built < count; built += 1) {
    advanceTime(getStepDelayMs(built));
  }
}

function countViewedClues(): number {
  return document.querySelectorAll("[data-viewed]").length;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  animate.mockClear();
  Element.prototype.animate = animate as unknown as Element["animate"];
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("GoalPlayback", () => {
  describe("開いた場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("何も建っていない街から始めること", () => {
      const count = countBuildings();

      expect(count).toBe(0);
    });

    test.each([1, 2, GOAL_BUILDING_COUNT])(
      "間を置いて1棟ずつ、%s 棟目まで建てていくこと",
      (expected) => {
        advanceUntilBuilt(expected);

        const count = countBuildings();

        expect(count).toBe(expected);
      },
    );

    test("建てる間は見ている数字を1つ光らせ、始まりと終わりには光らせないこと", () => {
      const start = countViewedClues();
      advanceUntilBuilt(5);
      const building = countViewedClues();
      fireEvent.click(screen.getByLabelText("街ができた姿まで飛ばす"));

      const end = countViewedClues();

      expect([start, building, end]).toEqual([0, 1, 0]);
    });

    describe("最後の1棟まで建てた場合", () => {
      let finishClear: () => void;

      beforeEach(() => {
        const finished = new Promise<void>((resolve) => {
          finishClear = resolve;
        });
        animate.mockImplementation(() => ({
          cancel: vi.fn(),
          finished: finished.then(() => undefined),
        }));
        advanceUntilBuilt(GOAL_BUILDING_COUNT);
        animate.mockClear();
        advanceTime(getStepDelayMs(GOAL_BUILDING_COUNT));
      });

      test("本番のクリア演出を流し、終わるまで見せ直せないこと", () => {
        const played = animate.mock.calls.length;

        expect(played).toBeGreaterThan(0);
        expect(getReplayButton().disabled).toBe(true);
      });

      test("クリア演出が終わると、見せ直せるようにすること", async () => {
        await act(async () => {
          finishClear();
          await vi.advanceTimersByTimeAsync(10_000);
        });

        expect(getReplayButton().disabled).toBe(false);
        expect(countBuildings()).toBe(GOAL_BUILDING_COUNT);
      });

      test("クリア演出の途中で飛ばしても、見せ直せるようにすること", () => {
        fireEvent.click(screen.getByLabelText("街ができた姿まで飛ばす"));

        expect(getReplayButton().disabled).toBe(false);
      });
    });

    test("飛ばすと、全部建った街にして、見せ直せるようにすること", () => {
      // 飛ばす面は指とマウスだけで受け、読み上げには出さないので、名前で探す。
      fireEvent.click(screen.getByLabelText("街ができた姿まで飛ばす"));

      const count = countBuildings();

      expect(count).toBe(GOAL_BUILDING_COUNT);
      expect(getReplayButton().disabled).toBe(false);
    });
  });

  describe("全部建った街まで見せた場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
      fireEvent.click(screen.getByLabelText("街ができた姿まで飛ばす"));
    });

    test("見せ直すと、何も建っていない街から始めること", () => {
      fireEvent.click(getReplayButton());

      const count = countBuildings();

      expect(count).toBe(0);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      render(<GoalPlayback />);
    });

    test("始まりの街を見せてから、全部建った街を動かさず一度に見せること", () => {
      const before = countBuildings();
      advanceTime(getStepDelayMs(0));

      const after = countBuildings();

      expect([before, after]).toEqual([0, GOAL_BUILDING_COUNT]);
      expect(animate).not.toHaveBeenCalled();
      expect(getReplayButton().disabled).toBe(false);
    });
  });
});
