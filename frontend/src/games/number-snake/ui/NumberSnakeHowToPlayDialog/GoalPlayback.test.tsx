import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { goalPlacementCount } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/GoalPlayback";
import { prefersReducedMotion } from "@/lib/motion";

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  prefersReducedMotion: vi.fn(() => false),
}));

const { GOAL_START_HOLD_MS, GOAL_PLACE_INTERVAL_MS } = _private;
const FILLED_MS =
  GOAL_START_HOLD_MS + (goalPlacementCount - 1) * GOAL_PLACE_INTERVAL_MS;

/** 止めるまで終わらない演出。 */
const cancel = vi.fn();
const animate = vi.fn(
  () => ({ finished: new Promise(() => {}), cancel }) as unknown as Animation,
);

function countEmptyCells(): number {
  return within(screen.getByRole("img", { name: "ゴールの盤面" }))
    .getAllByRole("button", { hidden: true })
    .filter((cell) => cell.getAttribute("aria-label")?.endsWith("空き")).length;
}

/** 読み上げの対象にしない所なので、役割でなく名前で探す。 */
function querySkipTarget(): HTMLElement | null {
  return screen.queryByLabelText("つなぎ終えた姿まで飛ばす");
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: /見せ直す/ });
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** 丸と線は数字を置いた反応でも動くので、クリア演出だけが動かす道の順の数字を数える。 */
function countClearedNumbers(): number {
  return new Set(
    animate.mock.contexts.filter(
      (element) =>
        element instanceof Element && element.matches("[data-number]"),
    ),
  ).size;
}

describe("GoalPlayback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    Element.prototype.animate = animate as unknown as Element["animate"];
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    Reflect.deleteProperty(Element.prototype, "animate");
  });

  describe("動きを減らす設定でない場合", () => {
    beforeEach(() => {
      vi.mocked(prefersReducedMotion).mockReturnValue(false);
      render(<GoalPlayback />);
    });

    test("始まりの盤面から、間を置いて数字を1つずつ置いていくこと", () => {
      const emptyAtStart = countEmptyCells();
      advance(GOAL_START_HOLD_MS + GOAL_PLACE_INTERVAL_MS);

      expect(emptyAtStart).toBe(goalPlacementCount);
      expect(countEmptyCells()).toBe(goalPlacementCount - 2);
      expect(getReplayButton().disabled).toBe(true);
    });

    test("全部のマスを埋めると、本番のクリア演出で全部の数字を動かすこと", () => {
      advance(FILLED_MS - 1);
      animate.mockClear();
      advance(1);

      expect(countEmptyCells()).toBe(0);
      expect(countClearedNumbers()).toBe(16);
    });

    test("途中で盤面を押すと、つなぎ終えた姿まで飛ばし、クリア演出を流さないこと", () => {
      fireEvent.click(querySkipTarget() as HTMLElement);
      animate.mockClear();
      advance(FILLED_MS);

      expect(countEmptyCells()).toBe(0);
      expect(countClearedNumbers()).toBe(0);
      expect(querySkipTarget()).toBeNull();
    });

    test("終わった後に見せ直すと、始まりの盤面へ戻ること", () => {
      fireEvent.click(querySkipTarget() as HTMLElement);

      fireEvent.click(getReplayButton());

      expect(countEmptyCells()).toBe(goalPlacementCount);
      expect(getReplayButton().disabled).toBe(true);
      expect(querySkipTarget()).not.toBeNull();
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.mocked(prefersReducedMotion).mockReturnValue(true);
      render(<GoalPlayback />);
    });

    test("始まりの盤面を見せてから、1つずつ置かずにつなぎ終えた姿を見せること", () => {
      advance(GOAL_START_HOLD_MS - 1);
      const emptyBefore = countEmptyCells();
      advance(1);

      expect(emptyBefore).toBe(goalPlacementCount);
      expect(countEmptyCells()).toBe(0);
    });
  });
});
