import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import {
  GOAL_BUILDING_COUNT,
  goalFrames,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/GoalPlayback";

const { goalFrameHoldMs } = _private;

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

/** 1コマの描画で次のコマまでの時間を計り始めるので、まとめて進めずに1コマずつ進める。 */
function advanceFrames(count: number): void {
  for (const { kind } of goalFrames.slice(0, count)) {
    advanceTime(goalFrameHoldMs[kind]);
  }
}

function advanceUntilBuilt(count: number): void {
  advanceFrames(goalFrames.findIndex(({ builtCount }) => builtCount === count));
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

    test("始まりの街を見せた後、最初の数字を光らせてから、間を置いて1棟目を建てること", () => {
      const shown = [];
      for (const { kind } of goalFrames.slice(0, 2)) {
        shown.push([countViewedClues(), countBuildings()]);
        advanceTime(goalFrameHoldMs[kind]);
      }
      shown.push([countViewedClues(), countBuildings()]);

      expect(shown).toEqual([
        [0, 0],
        [1, 0],
        [1, 1],
      ]);
    });

    test("飛ばすと、光らせた数字を消すこと", () => {
      advanceUntilBuilt(5);
      fireEvent.click(screen.getByLabelText("街ができた姿まで飛ばす"));

      const viewed = countViewedClues();

      expect(viewed).toBe(0);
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
        advanceFrames(goalFrames.length - 1);
        animate.mockClear();
        advanceTime(goalFrameHoldMs.end);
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
      advanceTime(goalFrameHoldMs.start);

      const after = countBuildings();

      expect([before, after]).toEqual([0, GOAL_BUILDING_COUNT]);
      expect(animate).not.toHaveBeenCalled();
      expect(getReplayButton().disabled).toBe(false);
    });
  });
});
