import { createProblemId } from "@pa-zzle/shared/problem-id";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import {
  _private,
  PlayableLineConnect,
} from "@/app/game-integration/line-connect/PlayableLineConnect";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import { readPlayAttempts } from "@/features/records/play-attempt-storage";
import { readPlayRecords } from "@/features/records/storage";
import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import { createLineConnectResult } from "@/games/line-connect/play/use-line-connect-play";
import { analyzeLineConnectDifficulty } from "@/games/line-connect/problem/difficulty-analysis";
import {
  listLineConnectPoolEntries,
  toLineConnectPooledProblem,
} from "@/games/line-connect/problem/problem-pool";
import { selectLineConnectProblemForDifficulty } from "@/games/line-connect/problem-selection";
import { getLineConnectCellPosition } from "@/games/line-connect/puzzle/board";
import { createConnectedLineConnectLine } from "@/games/line-connect/puzzle/state";
import { createLineConnectSession } from "@/games/line-connect/session/session";
import { savePlayState } from "@/games/play-state-persistence";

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

function renderPlay() {
  return renderPlayable(PlayableLineConnect, "line-connect", {
    difficulty: "1",
    problemId: createProblemId(identity),
  });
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

describe("PlayableLineConnect", () => {
  describe("レベル1 の問題を開いた場合", () => {
    beforeEach(() => {
      renderPlay();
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
    let router: ReturnType<typeof renderPlay>;

    beforeEach(async () => {
      saveAlmostSolvedPlay();
      router = renderPlay();
      pressLastTerminal();
      await screen.findByText("結果画面");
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
      renderPlay();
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
      renderPlay();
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
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const { identity, workload } = selectLineConnectProblemForDifficulty(
    "4",
    "record",
  );
  const completed = {
    difficulty: "4",
    problemIdentity: identity,
    startedAt: 1_000,
    completedAt: 221_000,
    result: createLineConnectResult(
      {
        elapsedMs: 220_000,
        rerouteCount: 1,
        undoCount: 1,
        restartCount: 0,
        inputCount: 20,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});
