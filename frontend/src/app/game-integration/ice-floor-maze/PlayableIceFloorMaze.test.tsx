import { createProblemId } from "@pa-zzle/shared/problem-id";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { PlayableIceFloorMaze } from "@/app/game-integration/ice-floor-maze/PlayableIceFloorMaze";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import { isIceFloorMazeBoardShapeOfDifficulty } from "@/games/ice-floor-maze/difficulty";
import { ICE_FLOOR_MAZE_DISPLAY_NAME } from "@/games/ice-floor-maze/display-name";
import type { IceFloorMazeBoardShape } from "@/games/ice-floor-maze/problem/problem";
import { selectIceFloorMazeProblemForDifficulty } from "@/games/ice-floor-maze/problem-selection";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));
const problemSeed = "ice-floor-maze-play";

vi.mock("@/lib/internal-diagnostics", () => ({
  get internalDiagnosticsAvailable() {
    return internalDiagnostics.available;
  },
  buildRevision: null,
}));

afterEach(() => {
  cleanup();
  internalDiagnostics.available = false;
  window.localStorage.clear();
});

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayableIceFloorMaze, "ice-floor-maze", {
    difficulty,
    problemId: createProblemId(
      selectIceFloorMazeProblemForDifficulty(difficulty, problemSeed).identity,
    ),
  });
}

function readBoardShape(): IceFloorMazeBoardShape {
  const board = screen.getByRole("img", { name: "盤面" });
  const [, , viewWidth, viewHeight] = (board.getAttribute("viewBox") ?? "")
    .split(" ")
    .map(Number);
  return {
    width: Math.round(viewWidth ?? 0),
    height: Math.round(viewHeight ?? 0),
  };
}

function openMenu(): void {
  fireEvent.pointerDown(screen.getByRole("button", { name: "その他の操作" }), {
    button: 0,
    ctrlKey: false,
  });
}

describe("PlayableIceFloorMaze", () => {
  describe("レベル 3 の問題集の問題で開いた場合", () => {
    const difficulty = "3";

    beforeEach(() => {
      renderPlay(difficulty);
    });

    test("そのレベルの盤面の形に収まる盤面を持つプレイ画面を表示すること", () => {
      const heading = screen.getByRole("heading", {
        name: ICE_FLOOR_MAZE_DISPLAY_NAME,
      });
      const shape = readBoardShape();

      expect(heading).toBeTruthy();
      expect(isIceFloorMazeBoardShapeOfDifficulty(shape, difficulty)).toBe(
        true,
      );
    });
  });

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderPlay("3");
      openMenu();
    });

    test("メニューの検証情報から出題中の問題の盤面の形と分類・要素の種類を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = within(screen.getByRole("dialog", { name: "検証情報" }));

      expect(dialog.getAllByText("レベル 3")).toHaveLength(2);
      expect(dialog.getByText(/^\d+×\d+$/)).toBeTruthy();
      expect(
        dialog.getByText(/^(もろい岩|薄い氷|雪|滑る氷の塊)$/),
      ).toBeTruthy();
    });
  });
});
