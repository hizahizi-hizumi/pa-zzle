import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { isTangramSolved } from "@/games/tangram/puzzle/rules";
import { tangramClearHold } from "@/games/tangram/ui/board/clear/clear-timing";
import { goalFigure } from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/tangram/ui/TangramHowToPlayDialog/GoalPlayback";
import { playSound } from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  prefersReducedMotion: vi.fn(() => false),
}));

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const { goalScenes, getSceneDurationMs } = _private;
const pieceCount = goalFigure.handPieces.length;

function countPiecesInHand(): number {
  return screen.queryAllByRole("button", { name: /手元$/, hidden: true })
    .length;
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
    hidden: true,
  });
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(prefersReducedMotion).mockReturnValue(false);
});

describe("ゴールの盤面の場面", () => {
  test("置けない手を挟まずに進み、本番の判定で完成して終わること", () => {
    const operations = goalScenes.slice(1).map(({ operation }) => operation);

    expect(operations.map((operation) => operation?.type)).not.toContain(
      "rejected",
    );
    expect(new Set(operations).size).toBe(operations.length);
    expect(
      isTangramSolved(goalFigure.board, goalScenes.at(-1)!.puzzleState),
    ).toBe(true);
  });
});

describe("GoalPlayback", () => {
  describe("開いた場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("どのピースも手元にあり、見せ直すボタンを出さないこと", () => {
      const handCount = countPiecesInHand();

      expect(handCount).toBe(pieceCount);
      expect(getReplayButton().disabled).toBe(true);
    });

    test("最後のピースを置いてクリア演出を終えたら、見せ直すボタンを出し、音は鳴らさないこと", () => {
      for (const index of goalScenes.keys()) {
        advance(getSceneDurationMs(index));
      }
      advance(tangramClearHold.animationMs);

      expect(countPiecesInHand()).toBe(0);
      expect(getReplayButton().disabled).toBe(false);
      expect(playSound).not.toHaveBeenCalled();
    });

    test("途中で押すと埋め終わった姿まで飛ばし、見せ直すと始まりに戻ること", () => {
      fireEvent.click(screen.getByLabelText("埋め終わった姿まで飛ばす"));
      const skippedCount = countPiecesInHand();

      fireEvent.click(getReplayButton());

      expect([skippedCount, countPiecesInHand()]).toEqual([0, pieceCount]);
    });
  });

  test("動きを減らす設定では、途中を見せずに埋め終わった姿にすること", () => {
    vi.mocked(prefersReducedMotion).mockReturnValue(true);
    render(<GoalPlayback />);

    advance(getSceneDurationMs(0));

    expect(countPiecesInHand()).toBe(0);
  });
});
