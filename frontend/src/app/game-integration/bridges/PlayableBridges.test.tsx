import { createProblemId } from "@pa-zzle/shared/problem-id";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import {
  _private,
  PlayableBridges,
} from "@/app/game-integration/bridges/PlayableBridges";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import { BRIDGES_DISPLAY_NAME } from "@/games/bridges/display-name";
import { createBridgesResult } from "@/games/bridges/play/use-bridges-play";
import { createBridgesProblemIdentity } from "@/games/bridges/problem/problem";
import { measureBridgesSolveWorkload } from "@/games/bridges/problem/workload";
import { selectBridgesProblemForDifficulty } from "@/games/bridges/problem-selection";
import {
  bridgesDirections,
  findBridgesEdgeToward,
  getBridgesNetwork,
} from "@/games/bridges/puzzle/board";
import {
  createBridgesSession,
  cycleBridgesSessionEdge,
} from "@/games/bridges/session/session";
import { createBoardView } from "@/games/bridges/ui/board/board-geometry";
import type { DifficultyLevel } from "@/games/difficulty";
import { savePlayState } from "@/games/play-state-persistence";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));
const problemSeed = "bridges-play-view";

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

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayableBridges, "bridges", {
    difficulty,
    problemId: createProblemId(
      selectBridgesProblemForDifficulty(difficulty, problemSeed).identity,
    ),
  });
}

function openMenu(): void {
  fireEvent.pointerDown(screen.getByRole("button", { name: "その他の操作" }), {
    button: 0,
    ctrlKey: false,
  });
}

const pooledProblem = selectBridgesProblemForDifficulty("5", problemSeed);
const { problem, identity } = pooledProblem;
const network = getBridgesNetwork(problem);
const { margin: boardMargin } = createBoardView(problem);
const cellPixels = 100;
const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };

type CellPosition = readonly [row: number, column: number];
type EdgeEnds = readonly [CellPosition, CellPosition];

function getEdgeEnds(edge: number): EdgeEnds {
  const { from, to } = network.edges[edge]!;
  const a = problem.islands[from]!;
  const b = problem.islands[to]!;
  return [
    [a.row, a.column],
    [b.row, b.column],
  ];
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", {
    name: `${BRIDGES_DISPLAY_NAME}盤面 ${problem.height}行${problem.width}列`,
  });
}

function pointToward(from: CellPosition, to: CellPosition, reach: number) {
  const [fromRow, fromColumn] = from;
  const [toRow, toColumn] = to;
  return {
    clientX:
      (boardMargin +
        fromColumn +
        0.5 +
        Math.sign(toColumn - fromColumn) * reach) *
      cellPixels,
    clientY:
      (boardMargin + fromRow + 0.5 + Math.sign(toRow - fromRow) * reach) *
      cellPixels,
  };
}

function tapBetween([from, to]: EdgeEnds): void {
  const board = getBoard();
  // 島の的のすぐ外の線の上を押す。交わる線は島から1マス以上離れるので、交点のそばの押し（どちらの橋も回さない）にならない。
  fireEvent.pointerDown(board, { ...touch, ...pointToward(from, to, 0.65) });
  fireEvent.pointerUp(board, { ...touch, ...pointToward(from, to, 0.65) });
}

function readIslands(): string[] {
  return within(getBoard())
    .getAllByRole("listitem")
    .map((item) => item.textContent ?? "");
}

function countPlacedBridges(): number {
  const total = readIslands().reduce(
    (sum, text) => sum + Number(/橋(\d+)本/.exec(text)?.[1]),
    0,
  );
  // 島ごとの橋の本数の合計は、橋1本を両端の島で2回数える。
  return total / 2;
}

function readIsland([row, column]: CellPosition): string {
  return readIslands().find((text) =>
    text.startsWith(`${row + 1}行${column + 1}列の島`),
  )!;
}

const firstEdge = getEdgeEnds(0);

function placeBoard(): void {
  vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(
    new DOMRect(
      0,
      0,
      (problem.width + 2 * boardMargin) * cellPixels,
      (problem.height + 2 * boardMargin) * cellPixels,
    ),
  );
}

describe("PlayableBridges", () => {
  describe("定義済みの難易度の場合", () => {
    beforeEach(() => {
      renderPlay("5");
      placeBoard();
    });

    test("橋の無い盤面を示すこと", () => {
      const bridgeCount = countPlacedBridges();

      expect(bridgeCount).toBe(0);
    });

    test("島と島の間を押すと橋を1本架けること", () => {
      tapBetween(firstEdge);

      const bridgeCount = countPlacedBridges();

      expect(bridgeCount).toBe(1);
    });

    test("島の丸の中で離すと橋を架けないこと", () => {
      fireEvent.pointerDown(getBoard(), {
        ...touch,
        ...pointToward(...firstEdge, 0),
      });
      fireEvent.pointerUp(getBoard(), {
        ...touch,
        ...pointToward(...firstEdge, 0.3),
      });

      const bridgeCount = countPlacedBridges();

      expect(bridgeCount).toBe(0);
    });

    describe("キーボードで島を選んだ場合", () => {
      const direction = bridgesDirections.find(
        (candidate) => findBridgesEdgeToward(problem, 0, candidate) !== null,
      )!;
      const arrowKey = {
        up: "ArrowUp",
        right: "ArrowRight",
        down: "ArrowDown",
        left: "ArrowLeft",
      }[direction];
      const first = problem.islands[0]!;
      const firstLabel = `${first.row + 1}行${first.column + 1}列の島`;

      beforeEach(() => {
        within(getBoard())
          .getByRole("button", { name: new RegExp(`^${firstLabel}`) })
          .focus();
      });

      test("Shift と矢印キーで、その向きの辺の橋を架けること", () => {
        fireEvent.keyDown(document.activeElement!, {
          key: arrowKey,
          shiftKey: true,
        });

        const island = readIsland([first.row, first.column]);

        expect(island).toContain("橋1本");
      });

      test("矢印キーで、その向きの隣の島へ移ること", () => {
        fireEvent.keyDown(document.activeElement!, { key: arrowKey });

        const focused = document.activeElement?.textContent ?? "";

        expect(focused.startsWith(firstLabel)).toBe(false);
      });
    });
  });

  describe("橋を1本架けたプレイを読み戻した場合", () => {
    beforeEach(() => {
      const startedAt = Date.now();
      const { session } = cycleBridgesSessionEdge(
        createBridgesSession(problem, startedAt),
        0,
        startedAt + 1_000,
      );
      savePlayState("bridges", createProblemId(identity), {
        problemIdentity: identity,
        workload: measureBridgesSolveWorkload(pooledProblem),
        session,
        progress: "playing",
        edgeNotice: null,
      });
      renderPlay("5");
    });

    test("待ったを押すと、架けた橋を取り消すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      const bridgeCount = countPlacedBridges();

      expect(bridgeCount).toBe(0);
    });
  });

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderPlay("3");
      openMenu();
    });

    test("メニューの検証情報から、出題中の問題を分析し直した検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = within(screen.getByRole("dialog", { name: "検証情報" }));

      expect(dialog.getAllByText("レベル 3")).toHaveLength(2);
      expect(dialog.getByText(/^一意（探索 \d+局面）$/)).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    islandCount: 24,
    edgeCount: 32,
    bridgeCount: 26,
    countRoundCount: 3,
    connectivityRoundCount: 3,
    countReasoningUndecidedEdgeCount: 26,
  };
  const completed = {
    difficulty: "5",
    problemIdentity: createBridgesProblemIdentity(
      {
        size: 10,
        islandDensity: 0.26,
        doubleBridgeRate: 0.65,
        extraBridgeRate: 0.25,
        splitRate: 0.45,
        refinementSteps: 500,
        refinementGoal: "lookahead",
        layoutSymmetry: "none",
      },
      16,
    ),
    startedAt: 1_000,
    completedAt: 288_000,
    result: createBridgesResult(
      {
        elapsedMs: 287_000,
        undoCount: 2,
        restartCount: 0,
        inputCount: 40,
        blockedCount: 1,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});
