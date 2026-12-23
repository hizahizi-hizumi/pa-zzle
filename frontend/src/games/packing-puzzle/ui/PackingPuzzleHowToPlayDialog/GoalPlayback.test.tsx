import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { isPackingPuzzleSolved } from "@/games/packing-puzzle/puzzle/rules";
import { CLEAR_ANIMATION_MS } from "@/games/packing-puzzle/ui/board/clear/clear-timing";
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
  return screen.getAllByRole("button", { name: /手元$/, hidden: true }).length;
}

function queryPiecesInTray(): number {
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
  test("開いた直後は、どのピースも手元にあり、見せ直すボタンを出さないこと", () => {
    render(<GoalPlayback />);

    const trayCount = countPiecesInTray();

    expect(trayCount).toBe(pieceCount);
    expect(getReplayButton().disabled).toBe(true);
  });

  test("蓋を閉めて見せた後、詰め終わった姿と見せ直すボタンを出し、音は鳴らさないこと", () => {
    render(<GoalPlayback />);
    playToEnd();

    advance(CLEAR_ANIMATION_MS);

    expect(queryPiecesInTray()).toBe(0);
    expect(getReplayButton().disabled).toBe(false);
    expect(playSound).not.toHaveBeenCalled();
  });

  test("途中で押すと、詰め終わった姿まで飛ばすこと", () => {
    render(<GoalPlayback />);

    fireEvent.click(screen.getByLabelText("詰め終わった姿まで飛ばす"));

    expect(queryPiecesInTray()).toBe(0);
    expect(getReplayButton().disabled).toBe(false);
  });

  test("見せ直すと、すべてのピースが手元にある始まりから流すこと", () => {
    render(<GoalPlayback />);
    fireEvent.click(screen.getByLabelText("詰め終わった姿まで飛ばす"));

    fireEvent.click(getReplayButton());

    expect(countPiecesInTray()).toBe(pieceCount);
  });

  test("動きを減らす設定では、始まりの次に詰め終わった姿を見せること", () => {
    vi.mocked(prefersReducedMotion).mockReturnValue(true);
    render(<GoalPlayback />);

    advance(getSceneDurationMs(0));

    expect(queryPiecesInTray()).toBe(0);
    expect(getReplayButton().disabled).toBe(false);
  });
});
