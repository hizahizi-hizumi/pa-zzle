import { createProblemId } from "@pa-zzle/shared/problem-id";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { lineConnectCatalogEntry } from "@/app/game-integration/line-connect/line-connect-catalog-entry";
import { readPlayAttempts } from "@/features/records/play-attempt-storage";
import { readPlayRecords } from "@/features/records/storage";
import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import { analyzeLineConnectDifficulty } from "@/games/line-connect/problem/difficulty-analysis";
import {
  listLineConnectPoolEntries,
  toLineConnectPooledProblem,
} from "@/games/line-connect/problem/problem-pool";
import { getLineConnectCellPosition } from "@/games/line-connect/puzzle/board";
import { createConnectedLineConnectLine } from "@/games/line-connect/puzzle/state";
import { createLineConnectSession } from "@/games/line-connect/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { testPlayUrl } from "@/testing/play-url";
import { LineConnectPlayView } from "@/views/LineConnectPlayView";
import { PlayResultView } from "@/views/PlayResultView";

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
  window.localStorage.clear();
  window.sessionStorage.clear();
});

type PlayRouter = ReturnType<typeof createMemoryRouter>;

function renderAt(path: string): PlayRouter {
  const router = createMemoryRouter(
    [
      {
        path: "/puzzles/line-connect/play/:problemId",
        element: <LineConnectPlayView />,
      },
      { path: "/puzzles/line-connect", element: <p>ゲームのホーム画面</p> },
      {
        path: "/puzzles/:game/result/:recordId",
        element: <PlayResultView />,
      },
      { path: "/", element: <p>ホーム画面</p> },
    ],
    { initialEntries: [testPlayUrl(lineConnectCatalogEntry, path)] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const [entry] = listLineConnectPoolEntries("1");
const { problem, identity, workload } = toLineConnectPooledProblem(entry!);
const { board } = problem;

function solve(): readonly (readonly number[])[] {
  const analysis = analyzeLineConnectDifficulty(problem);
  if (analysis.status !== "analyzed") {
    throw new Error("The first level 1 problem must be solvable by reading");
  }
  return analysis.lines;
}

const solution = solve();

function getBoard(): HTMLElement {
  return screen.getByRole("group", {
    name: `${LINE_CONNECT_DISPLAY_NAME}盤面 ${board.height}行${board.width}列`,
  });
}

/** 最後の線を、相手の丸の手前まで引いて選んだ盤面を保存する。 */
function saveAlmostSolvedPlay(): void {
  const lastPath = solution.at(-1)!.slice(0, -1);
  savePlayState("line-connect", createProblemId(identity), {
    problemIdentity: identity,
    workload,
    session: {
      ...createLineConnectSession(problem, Date.now()),
      puzzleState: {
        lines: [
          ...solution.slice(0, -1).map(createConnectedLineConnectLine),
          [lastPath, []],
        ],
        bastings: [],
        stroke: null,
        selectedCell: lastPath.at(-1)!,
      },
    },
    progress: "playing",
    notice: null,
  });
}

function pressLastTerminal(): void {
  const { row, column } = getLineConnectCellPosition(
    board,
    solution.at(-1)!.at(-1)!,
  );
  fireEvent.click(
    within(getBoard()).getByRole("button", {
      name: `${row + 1}行${column + 1}列 丸${solution.length}`,
    }),
  );
}

const problemPath = "/puzzles/line-connect/play/1";

describe("LineConnectPlayView", () => {
  describe("レベル1 の問題を開いた場合", () => {
    beforeEach(() => {
      renderAt(problemPath);
    });

    test("ゲーム名の見出しと、丸を並べた盤面を出すこと", () => {
      const heading = screen.getByRole("heading", {
        name: LINE_CONNECT_DISPLAY_NAME,
      });
      const terminals = within(getBoard()).getAllByRole("button", {
        name: /丸/,
      });

      expect(heading).toBeTruthy();
      expect(terminals).toHaveLength(board.pairs.length * 2);
    });
  });

  describe("全部つないで全部のマスを埋めた場合", () => {
    let router: PlayRouter;

    beforeEach(async () => {
      saveAlmostSolvedPlay();
      router = renderAt(problemPath);
      pressLastTerminal();
      await screen.findByRole("region", { name: "プレイ結果" });
    });

    test("記録の結果画面へ移ること", () => {
      const { pathname } = router.state.location;

      expect(pathname).toMatch(/^\/puzzles\/line-connect\/result\//);
    });

    test("遊んだ問題とプレイの事実を記録へ保存すること", () => {
      const records = readPlayRecords();

      expect(records).toHaveLength(1);
      expect(records[0]).toMatchObject({
        gameId: "line-connect",
        payload: {
          difficulty: "1",
          workload,
          performance: { rerouteCount: 0, undoCount: 0, restartCount: 0 },
        },
      });
    });
  });

  describe("途中でプレイを離れた場合", () => {
    beforeEach(() => {
      saveAlmostSolvedPlay();
      renderAt(problemPath);
    });

    test("離れた時点までの進み具合を記録すること", async () => {
      fireEvent.click(screen.getByRole("button", { name: "問題選択へ戻る" }));
      await act(async () => {
        await Promise.resolve();
      });
      const [attempt] = readPlayAttempts();

      expect(attempt).toMatchObject({
        gameId: "line-connect",
        start: { difficulty: "1" },
        abandonment: {
          progress: {
            connectedLineCount: board.pairs.length - 1,
            lineCount: board.pairs.length,
          },
        },
      });
    });
  });

  describe("内部診断を使える環境の場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt(problemPath);
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から、出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("レベル 1")).toBeTruthy();
      expect(within(dialog).getByText(identity.seed)).toBeTruthy();
    });
  });

  describe("問題集に無い問題の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/line-connect/play/6");
    });

    test("遊べないことを示し、ゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は遊べません");
      const backLink = screen.getByRole("link", { name: "問題選択へ戻る" });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/line-connect");
    });
  });
});
