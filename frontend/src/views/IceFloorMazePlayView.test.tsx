import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import {
  createMemoryRouter,
  type InitialEntry,
  RouterProvider,
} from "react-router";
import { iceFloorMazeCatalogEntry } from "@/app/game-integration/ice-floor-maze/ice-floor-maze-catalog-entry";
import { isIceFloorMazeBoardShapeOfDifficulty } from "@/games/ice-floor-maze/difficulty";
import { ICE_FLOOR_MAZE_DISPLAY_NAME } from "@/games/ice-floor-maze/display-name";
import type { IceFloorMazeBoardShape } from "@/games/ice-floor-maze/problem/problem";
import { selectIceFloorMazeProblemForDifficulty } from "@/games/ice-floor-maze/problem-selection";
import { createProblemId } from "@/games/problem-id";
import * as problemSeed from "@/games/problem-seed";
import { testPlayUrl } from "@/testing/play-url";
import { IceFloorMazePlayView } from "@/views/IceFloorMazePlayView";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));

vi.mock("@/lib/internal-diagnostics", () => ({
  get internalDiagnosticsAvailable() {
    return internalDiagnostics.available;
  },
  buildRevision: null,
}));

afterEach(() => {
  cleanup();
  internalDiagnostics.available = false;
  vi.restoreAllMocks();
  window.localStorage.clear();
});

type PlayRouter = ReturnType<typeof createMemoryRouter>;

function renderAt(entry: InitialEntry): PlayRouter {
  const pathname =
    typeof entry === "string"
      ? entry
      : `${entry.pathname ?? ""}${entry.search ?? ""}`;
  const resolved = testPlayUrl(
    iceFloorMazeCatalogEntry,
    pathname,
    (difficulty) =>
      createProblemId(
        selectIceFloorMazeProblemForDifficulty(
          difficulty,
          problemSeed.createProblemSeed(),
        ).identity,
      ),
  );
  const router = createMemoryRouter(
    [
      {
        path: "/puzzles/ice-floor-maze/play/:problemId",
        element: <IceFloorMazePlayView />,
      },
    ],
    {
      initialEntries: [
        typeof entry === "string"
          ? resolved
          : { ...entry, pathname: resolved, search: "" },
      ],
    },
  );
  render(<RouterProvider router={router} />);
  return router;
}

function readProblemId(router: PlayRouter): string | null {
  return router.state.location.pathname.split("/").at(-1) ?? null;
}

/** 盤面の外壁の枠を除いた列数・行数。 */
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

describe("IceFloorMazePlayView", () => {
  const boardShapeCases = ["1", "3", "5"] as const;

  describe.each(boardShapeCases)("レベル %s の場合", (difficulty) => {
    beforeEach(() => {
      renderAt(`/puzzles/ice-floor-maze/play/${difficulty}`);
    });

    test("問題集からそのレベルの盤面の形に収まる問題を選んでプレイ画面を表示すること", () => {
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
      vi.spyOn(problemSeed, "createProblemSeed").mockReturnValue("diagnostics");
      renderAt("/puzzles/ice-floor-maze/play/3");
      openMenu();
    });

    test("メニューの検証情報から出題中の問題の盤面の形と分類・要素の種類を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = within(screen.getByRole("dialog", { name: "検証情報" }));

      // 出題した難易度と、分析し直した分類。
      expect(dialog.getAllByText("レベル 3")).toHaveLength(2);
      expect(dialog.getByText(/^\d+×\d+$/)).toBeTruthy();
      expect(
        dialog.getByText(/^(もろい岩|薄い氷|雪|滑る氷の塊)$/),
      ).toBeTruthy();
    });
  });

  const invalidDifficultyCases = ["hard", "6"] as const;

  describe.each(invalidDifficultyCases)("レベルでない %s の場合", (value) => {
    beforeEach(() => {
      renderAt(`/puzzles/ice-floor-maze/play/${value}`);
    });

    test("選べない難易度であることを示しゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は現在遊べません");
      const backLink = screen.getByRole("link", { name: "問題選択へ戻る" });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/ice-floor-maze");
    });
  });

  describe("問題IDのクエリ", () => {
    const poolProblem = selectIceFloorMazeProblemForDifficulty(
      "5",
      "problem-id-query",
    );
    const poolProblemId = createProblemId(poolProblem.identity);
    let router: PlayRouter;

    describe("問題集にある問題IDで開いた場合", () => {
      beforeEach(() => {
        router = renderAt(
          `/puzzles/ice-floor-maze/play/5?problem=${poolProblemId}`,
        );
      });

      test("その問題で始めURLを置き換えないこと", () => {
        const problemId = readProblemId(router);

        expect(problemId).toBe(poolProblemId);
        expect(router.state.historyAction).toBe("POP");
      });
    });

    describe("存在しない問題IDで開いた場合", () => {
      beforeEach(() => {
        router = renderAt("/puzzles/ice-floor-maze/play/5?problem=invalid");
      });

      test("別問題へ置き換えず、開けないことを伝えること", () => {
        expect(screen.getByText("この問題は現在遊べません")).toBeTruthy();
        expect(readProblemId(router)).toBe("invalid");
        expect(router.state.historyAction).toBe("POP");
      });
    });
  });
});
