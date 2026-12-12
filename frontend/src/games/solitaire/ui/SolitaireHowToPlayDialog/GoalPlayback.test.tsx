import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { goalFigure } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/GoalPlayback";
import { playSound } from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  prefersReducedMotion: vi.fn(() => false),
}));

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

const { GOAL_START_HOLD_MS, getMoveDelayMs, getMoveOperation } = _private;

const moveCount = goalFigure.moves.length;

/** 最後の札を動かし始めるまで。 */
const lastMoveAtMs = getMoveDelayMs(moveCount);

/** 盤面に描かれた組札。本番の盤面部品で描くので、本番と同じ読み上げ名を持つ。 */
function readFoundations(): (string | null)[] {
  return within(screen.getByRole("img", { name: "ゴールの盤面" }))
    .getAllByRole("button", { name: /の組札、/ })
    .map((button) => button.getAttribute("aria-label"));
}

const startFoundations = [
  "♠の組札、なし",
  "♥の組札、なし",
  "♦の組札、なし",
  "♣の組札、なし",
];
const goalFoundations = [
  "♠の組札、♠K",
  "♥の組札、♥K",
  "♦の組札、♦K",
  "♣の組札、♣K",
];

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  });
}

/** 運んでいる途中にだけ盤面に重ねる、最後の姿まで飛ばす所。読み上げには出さないので、名前で探す。 */
function querySkipTarget(): HTMLElement | null {
  return screen.queryByLabelText("運び終えた姿まで飛ばす");
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.mocked(prefersReducedMotion).mockReturnValue(false);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(playSound).mockClear();
});

describe("GoalPlayback", () => {
  describe("開いた場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("始まりの盤面を見せ、見せ直すボタンはまだ使えないこと", () => {
      const foundations = readFoundations();

      expect(foundations).toEqual(startFoundations);
      expect(getReplayButton().disabled).toBe(true);
    });

    test("始まりの盤面を見せた後、1枚目の ♠A を組札へ運ぶこと", () => {
      advance(GOAL_START_HOLD_MS);

      expect(readFoundations()).toEqual([
        "♠の組札、♠A",
        "♥の組札、なし",
        "♦の組札、なし",
        "♣の組札、なし",
      ]);
    });

    test("手と手の間を、終盤ほど短くすること", () => {
      const intervals = [2, moveCount].map(
        (step) => getMoveDelayMs(step) - getMoveDelayMs(step - 1),
      );

      expect(intervals[1]).toBeLessThan(intervals[0]!);
    });

    test("最後の札を運び終えるまでに、音を鳴らさないこと", () => {
      advance(lastMoveAtMs + 5_000);

      expect(vi.mocked(playSound)).not.toHaveBeenCalled();
    });

    test("最後の札を運ぶと、組札がどれも K になること", () => {
      advance(lastMoveAtMs);

      expect(readFoundations()).toEqual(goalFoundations);
    });

    describe("運んでいる途中の場合", () => {
      beforeEach(() => {
        advance(GOAL_START_HOLD_MS);
      });

      test("盤面を押すと、運び終えた姿へ飛ばすこと", () => {
        fireEvent.click(querySkipTarget()!);

        expect(readFoundations()).toEqual(goalFoundations);
        expect(getReplayButton().disabled).toBe(false);
      });

      test("飛ばす所を盤面の全体に重ね、盤面の大きさと同じ所を押せるようにすること", () => {
        const board = screen.getByRole("img", { name: "ゴールの盤面" });
        const skipTarget = querySkipTarget()!;

        const sharesBoardArea = skipTarget.parentElement?.contains(board);

        expect(sharesBoardArea).toBe(true);
      });
    });

    describe("運び終えてクリアの動きを終えた場合", () => {
      beforeEach(() => {
        advance(lastMoveAtMs);
        advance(5_000);
      });

      test("見せ直すボタンを使えるようにすること", () => {
        const disabled = getReplayButton().disabled;

        expect(disabled).toBe(false);
      });

      test("見せ直すボタンを押すと、始まりの盤面に戻して、また飛ばせるようにすること", () => {
        fireEvent.click(getReplayButton());

        expect(readFoundations()).toEqual(startFoundations);
        expect(querySkipTarget()).not.toBeNull();
      });
    });
  });

  describe("札が移る動きを流して運び終えた場合", () => {
    const keyframes: Keyframe[][] = [];

    beforeEach(async () => {
      keyframes.length = 0;
      Object.defineProperty(HTMLElement.prototype, "animate", {
        configurable: true,
        value(frames: Keyframe[]) {
          keyframes.push(frames);
          return {
            finished: Promise.resolve(),
            finish() {},
            cancel() {},
          } as unknown as Animation;
        },
      });
      render(<GoalPlayback />);
      advance(GOAL_START_HOLD_MS);
      for (let step = 2; step <= moveCount; step += 1) {
        advance(getMoveDelayMs(step) - getMoveDelayMs(step - 1));
      }
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5_000);
      });
    });

    afterEach(() => {
      Reflect.deleteProperty(HTMLElement.prototype, "animate");
    });

    test("札を組札へ運ぶ動きを手の数だけ流し、見せ直すボタンを出した後に流し直さないこと", () => {
      const moves = keyframes.filter(([first]) =>
        /^translate\(-?[\d.]+px/.test(String(first?.transform)),
      );

      expect(getReplayButton().disabled).toBe(false);
      expect(moves).toHaveLength(moveCount);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.mocked(prefersReducedMotion).mockReturnValue(true);
      render(<GoalPlayback />);
    });

    test("始まりの盤面を見せてから、運び終えた姿を動かさずに見せること", () => {
      advance(GOAL_START_HOLD_MS);

      expect(readFoundations()).toEqual(goalFoundations);
      expect(getReplayButton().disabled).toBe(false);
    });
  });

  describe("getMoveOperation", () => {
    const steps = goalFigure.moves.map((_, index) => index + 1);

    test("最後の手だけをクリアの手として知らせること", () => {
      const operations = steps.map((step) => getMoveOperation(step, 0));

      expect(
        operations.map((operation) =>
          operation?.type === "moved" ? operation.isClearingMove : null,
        ),
      ).toEqual([...Array(moveCount - 1).fill(false), true]);
    });
  });
});
