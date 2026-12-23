import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";
import { goalFigure } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/GoalPlayback";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playSound: vi.fn(),
}));

const { GOAL_START_HOLD_MS, GOAL_EXTEND_INTERVAL_MS } = _private;

function countLines(): number {
  return screen
    .getByRole("img", { name: "ゴールの盤面" })
    .querySelectorAll("[data-shown-lines] > [data-line]").length;
}

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole("button", { name: "始まりの盤面から見せ直す" });
}

function getClearedCellCount(): number {
  return document.querySelectorAll(`[${lineConnectFigureParts.clearCell}]`)
    .length;
}

describe("GoalPlayback", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("始まりの盤面を見せてから、最初の線を引き始めること", () => {
      const before = countLines();
      advanceTime(GOAL_START_HOLD_MS);
      advanceTime(GOAL_EXTEND_INTERVAL_MS);
      const after = countLines();

      expect([before, after]).toEqual([0, 1]);
    });

    test("最後まで引くと、クリア演出を見せてから見せ直せるようにし、音は鳴らさないこと", () => {
      const steps = goalFigure.routes.flat().length;
      const disabledStates: boolean[] = [];
      for (let step = 0; step <= steps; step += 1) {
        advanceTime(GOAL_START_HOLD_MS);
        disabledStates.push(getReplayButton().disabled);
      }

      expect(disabledStates[0]).toBe(true);
      expect(disabledStates.at(-1)).toBe(false);
      expect(countLines()).toBe(goalFigure.routes.length);
      expect(getClearedCellCount()).toBe(36);
      expect(playSound).not.toHaveBeenCalled();
    });

    test("飛ばすと、全部つないだ姿にして見せ直せるようにすること", () => {
      // 飛ばす面は指とマウスだけで受け、読み上げには出さないので、名前で探す。
      fireEvent.click(screen.getByLabelText("つなぎ終えた姿まで飛ばす"));

      expect(countLines()).toBe(goalFigure.routes.length);
      expect(getReplayButton().disabled).toBe(false);
    });

    test("見せ直すと、始まりの盤面へ戻すこと", () => {
      fireEvent.click(screen.getByLabelText("つなぎ終えた姿まで飛ばす"));
      fireEvent.click(getReplayButton());

      expect(countLines()).toBe(0);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal("matchMedia", () => ({ matches: true }));
      render(<GoalPlayback />);
    });

    test("間を置いてから、全部つないだ姿を一度に見せること", () => {
      advanceTime(GOAL_START_HOLD_MS);
      const lineCount = countLines();

      expect(lineCount).toBe(goalFigure.routes.length);
    });
  });
});
