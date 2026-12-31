import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  isHakoiriMusumeCleared,
  moveHakoiriMusumePiece,
} from "@/games/hakoiri-musume/puzzle/rules";
import type { HakoiriMusumeState } from "@/games/hakoiri-musume/puzzle/state";
import { goalFigure } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/GoalPlayback";
import { playLayeredSound, playSound } from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  prefersReducedMotion: vi.fn(() => false),
}));

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const { GOAL_START_HOLD_MS, goalStrokes } = _private;

const goalClearsAtMs = goalStrokes.at(-1)!.startsAtMs;

/** 抜けていく動きの後、空いた箱を見せておく長さより長い時間。 */
const CLEAR_HOLD_MS = 1000;

const animate = vi.fn(function createFinishedAnimation(): Animation {
  return {
    finished: Promise.resolve(),
    cancel: vi.fn(),
    commitStyles: vi.fn(),
  } as unknown as Animation;
});

/** `handCount` 手目までを本番の規則で動かした盤面。 */
function playGoalHands(handCount: number): HakoiriMusumeState {
  let state: HakoiriMusumeState = goalFigure;
  for (const { pieceIndex, directions } of goalFigure.hands.slice(
    0,
    handCount,
  )) {
    for (const direction of directions) {
      state = moveHakoiriMusumePiece(
        goalFigure.layout,
        state,
        pieceIndex,
        direction,
      )!;
    }
  }
  return state;
}

/** 盤面の駒の読み上げ名の、行と列。 */
function listPlaces(): string[] {
  return within(screen.getByRole("img", { name: "ゴールの盤面" }))
    .getAllByRole("button", { hidden: true })
    .map((piece) => piece.getAttribute("aria-label")!.split(" ").at(-1)!);
}

function describePlaces({ pieces }: HakoiriMusumeState): string[] {
  return pieces.map(
    ({ cell }) => `${Math.floor(cell / 4) + 1}行${(cell % 4) + 1}列`,
  );
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  });
}

async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  animate.mockClear();
  Element.prototype.animate = animate as unknown as Element["animate"];
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(prefersReducedMotion).mockReturnValue(false);
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("GoalPlayback", () => {
  const startPlaces = describePlaces(goalFigure);
  const goalPlaces = describePlaces(playGoalHands(goalFigure.hands.length));

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("始まりの盤面を見せてから、1手目を動かすこと", async () => {
      const before = listPlaces();
      await advance(GOAL_START_HOLD_MS);

      const after = listPlaces();

      expect(before).toEqual(startPlaces);
      expect(after).toEqual(describePlaces(playGoalHands(1)));
      expect(animate).not.toHaveBeenCalled();
    });

    test("娘を出口の前へ運んだときに、本番のクリア演出を無音で見せ、見せ直すボタンを出すこと", async () => {
      await advance(goalClearsAtMs - 1);
      const animatedBeforeClear = animate.mock.calls.length;
      const replayableBeforeClear = !getReplayButton().disabled;
      await advance(1);
      const placesAtClear = listPlaces();
      await advance(CLEAR_HOLD_MS);

      const replayable = !getReplayButton().disabled;

      expect(placesAtClear).toEqual(goalPlaces);
      expect(animatedBeforeClear).toBe(0);
      expect(replayableBeforeClear).toBe(false);
      expect(animate).toHaveBeenCalled();
      expect(replayable).toBe(true);
      expect(playSound).not.toHaveBeenCalled();
      expect(playLayeredSound).not.toHaveBeenCalled();
    });

    test("再生中に盤面を押すと、娘が箱から出た姿まで飛ばすこと", () => {
      fireEvent.click(screen.getByLabelText("娘が箱から出た姿まで飛ばす"));

      const places = listPlaces();
      const replayable = !getReplayButton().disabled;

      expect(places).toEqual(goalPlaces.slice(0, -1));
      expect(replayable).toBe(true);
      expect(animate).not.toHaveBeenCalled();
    });

    describe("飛ばした後の場合", () => {
      beforeEach(() => {
        fireEvent.click(screen.getByLabelText("娘が箱から出た姿まで飛ばす"));
      });

      test("見せ直すボタンで、始まりの盤面からもう一度動かすこと", async () => {
        fireEvent.click(getReplayButton());
        const restarted = listPlaces();
        await advance(GOAL_START_HOLD_MS);

        const places = listPlaces();

        expect(restarted).toEqual(startPlaces);
        expect(places).toEqual(describePlaces(playGoalHands(1)));
      });
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.mocked(prefersReducedMotion).mockReturnValue(true);
      render(<GoalPlayback />);
    });

    test("始まりの盤面を見せてから、動かさずに出口の前へ着いた盤面を見せ、見せ直すボタンを出すこと", async () => {
      const before = listPlaces();
      await advance(GOAL_START_HOLD_MS);
      const after = listPlaces();
      await advance(CLEAR_HOLD_MS);

      const replayable = !getReplayButton().disabled;

      expect(before).toEqual(startPlaces);
      expect(after).toEqual(goalPlaces);
      expect(replayable).toBe(true);
      expect(animate).not.toHaveBeenCalled();
    });
  });
});

describe("goalStrokes", () => {
  test("どの手も本番の規則で通り、最後の一筆で初めて完成すること", () => {
    const cleared = goalStrokes.map(({ state }) =>
      isHakoiriMusumeCleared(goalFigure.layout, state),
    );
    const finalPlaces = describePlaces(goalStrokes.at(-1)!.state);

    expect(cleared).toEqual(
      goalStrokes.map((_, index) => index === goalStrokes.length - 1),
    );
    expect(finalPlaces).toEqual(
      describePlaces(playGoalHands(goalFigure.hands.length)),
    );
  });
});
