import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { isPackingPuzzleSolved } from "@/games/packing-puzzle/puzzle/rules";
import { packingPuzzleClearHold } from "@/games/packing-puzzle/ui/board/clear/clear-timing";
import { goalFigure } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/GoalPlayback";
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
const pieceCount = goalFigure.board.pieces.length;

function countPiecesInTray(): number {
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

function playToEnd(): void {
  for (const index of goalScenes.keys()) {
    advance(getSceneDurationMs(index));
  }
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

    expect(operations.every((operation) => operation !== null)).toBe(true);
    expect(operations.map((operation) => operation?.type)).not.toContain(
      "rejected",
    );
    expect(
      isPackingPuzzleSolved(goalFigure.board, goalScenes.at(-1)!.puzzleState),
    ).toBe(true);
  });
});

describe("GoalPlayback", () => {
  describe("開いた場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("どのピースも手元にあり、見せ直すボタンを出さないこと", () => {
      const trayCount = countPiecesInTray();

      expect(trayCount).toBe(pieceCount);
      expect(getReplayButton().disabled).toBe(true);
    });

    test("途中で押すと、詰め終わった姿まで飛ばすこと", () => {
      fireEvent.click(screen.getByLabelText("詰め終わった姿まで飛ばす"));

      expect(countPiecesInTray()).toBe(0);
      expect(getReplayButton().disabled).toBe(false);
    });
  });

  describe("最後のピースまで置き終えた場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
      playToEnd();
    });

    test("クリア演出を終えたら、詰め終わった姿と見せ直すボタンを出し、音は鳴らさないこと", () => {
      advance(packingPuzzleClearHold.animationMs);

      expect(countPiecesInTray()).toBe(0);
      expect(getReplayButton().disabled).toBe(false);
      expect(playSound).not.toHaveBeenCalled();
    });
  });

  describe("詰め終わった姿の場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
      fireEvent.click(screen.getByLabelText("詰め終わった姿まで飛ばす"));
    });

    test("見せ直すと、すべてのピースが手元にある始まりから流すこと", () => {
      fireEvent.click(getReplayButton());

      const trayCount = countPiecesInTray();

      expect(trayCount).toBe(pieceCount);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.mocked(prefersReducedMotion).mockReturnValue(true);
      render(<GoalPlayback />);
      advance(getSceneDurationMs(0));
    });

    test("途中を見せずに、詰め終わった姿にすること", () => {
      const trayCount = countPiecesInTray();

      expect(trayCount).toBe(0);
    });

    test("クリア演出を終えたら、詰め終わった姿と見せ直すボタンを出すこと", () => {
      advance(packingPuzzleClearHold.animationMs);

      expect(getReplayButton().disabled).toBe(false);
    });
  });
});
