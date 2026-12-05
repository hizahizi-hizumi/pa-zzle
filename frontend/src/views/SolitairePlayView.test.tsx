import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { solitaireCatalogEntry } from "@/app/game-integration/solitaire/solitaire-catalog-entry";
import { readPlayAttempts } from "@/features/records/play-attempt-storage";
import { readPlayRecords } from "@/features/records/storage";
import { SOLITAIRE_DISPLAY_NAME } from "@/games/solitaire/display-name";
import { useSolitairePlay } from "@/games/solitaire/play/use-solitaire-play";
import { selectSolitaireProblemById } from "@/games/solitaire/problem-selection";
import { solitaireSuitSymbols } from "@/games/solitaire/puzzle/card-text";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import {
  applySolitaireMove,
  listSolitaireMoves,
  type SolitaireMove,
} from "@/games/solitaire/puzzle/rules";
import {
  createSolitaireInitialState,
  findSolitaireRunStart,
  isSolitaireCleared,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import { PlayResultView } from "@/views/PlayResultView";
import { SolitairePlayView } from "@/views/SolitairePlayView";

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

const [level1ProblemId] = solitaireCatalogEntry.listPoolProblemIds("1");
const level1Problem = selectSolitaireProblemById("1", level1ProblemId!)!;

function renderAt(pathname: string): PlayRouter {
  const router = createMemoryRouter(
    [
      {
        path: "/puzzles/solitaire/play/:problemId",
        element: <SolitairePlayView />,
      },
      { path: "/puzzles/solitaire", element: <p>ゲームのホーム画面</p> },
      {
        path: "/puzzles/:game/result/:recordId",
        element: <PlayResultView />,
      },
      { path: "/records", element: <p>記録画面</p> },
      { path: "/", element: <p>ホーム画面</p> },
    ],
    { initialEntries: [pathname] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

function openMenu(): void {
  fireEvent.pointerDown(screen.getByRole("button", { name: "その他の操作" }), {
    button: 0,
    ctrlKey: false,
  });
}

/** 盤面の山のボタンの名前の書き出し。札の数や一番上の札で続きが変わるので、書き出しで探す。 */
function getPileNamePattern(pile: SolitairePile): RegExp {
  switch (pile.pile) {
    case "stock":
      return /^山札、/;
    case "waste":
      return /^捨て札、/;
    case "column":
      return new RegExp(`^列${pile.columnIndex + 1}、`);
    case "foundation":
      return new RegExp(`^${solitaireSuitSymbols[pile.suit]}の組札、`);
  }
}

/** 盤面の山の読み上げ名。札の並びと山札の残りを名前で読むので、名前がそろえば盤面も同じ。 */
function readPileNames(): string[] {
  return screen
    .getAllByRole("button", { name: /^(山札|捨て札|列\d|.の組札)、/ })
    .map((pile) => pile.getAttribute("aria-label") ?? "");
}

/** 見出しに出す時間と取り消した手の数。 */
function readMetrics(): string[] {
  const header = screen.getByRole("heading", {
    name: SOLITAIRE_DISPLAY_NAME,
  }).parentElement!;
  return within(header)
    .getAllByText(/^(時間|取り消した手)$/)
    .map((label) => `${label.textContent} ${label.nextSibling?.textContent}`);
}

function selectPiles(piles: readonly SolitairePile[]): void {
  for (const pile of piles) {
    fireEvent.click(
      screen.getByRole("button", { name: getPileNamePattern(pile) }),
    );
  }
}

/** 組札へ置く手は、どのマークの組札を押しても札のマークの組札へ置くので、♠ の組札を押す。 */
const anyFoundation: SolitairePile = { pile: "foundation", suit: "spades" };

function toPresses(move: SolitaireMove): SolitairePile[] {
  if (move.kind !== "transfer") {
    return [{ pile: "stock" }];
  }
  return [
    move.source,
    move.destination.pile === "foundation" ? anyFoundation : move.destination,
  ];
}

/**
 * 組札へ送る手、札をめくり出す列の移動、捨て札から列へ、山札を押す手、列を空ける移動、並びの途中からの移動、組札から戻す手の順に試し、
 * 同じ局面へは戻らずに解く。素朴な手で解けるレベル1 の配り方は、戻らずに1本道で解ける。手ごとに押す山を返す。
 */
function findSolution(start: SolitaireState): SolitairePile[][] {
  const seen = new Set<string>();
  const presses: SolitairePile[][] = [];
  function priority(state: SolitaireState, move: SolitaireMove): number {
    if (move.kind !== "transfer") return 3;
    if (move.source.pile === "foundation") return 6;
    if (move.destination.pile === "foundation") return 0;
    if (move.source.pile === "waste") return 2;
    const column = state.columns[move.source.columnIndex] ?? [];
    if (move.cardCount < column.length - findSolitaireRunStart(column)) {
      return 5;
    }
    return column.length > move.cardCount ? 1 : 4;
  }
  function search(state: SolitaireState): boolean {
    if (isSolitaireCleared(state)) return true;
    const key = JSON.stringify(state);
    if (seen.has(key)) return false;
    seen.add(key);
    const moves = listSolitaireMoves(state).sort(
      (left, right) => priority(state, left) - priority(state, right),
    );
    return moves.some((move) => {
      presses.push(toPresses(move));
      if (search(applySolitaireMove(state, move)!)) return true;
      presses.pop();
      return false;
    });
  }
  search(start);
  return presses;
}

/**
 * レベル1 の問題のプレイを、プレイ画面と同じフックで押す山の順に進め、再読み込みで戻れるよう保存させる。
 * 押すたびに描き直して状態の知らせを判定しないよう、まとめて押す。
 */
function advanceLevel1Play(presses: readonly SolitairePile[]): void {
  const { result, unmount } = renderHook(() =>
    useSolitairePlay("1", level1Problem, undefined, level1ProblemId),
  );
  act(() => {
    for (const pile of presses) {
      result.current.selectPile(pile);
    }
  });
  unmount();
}

describe("SolitairePlayView", () => {
  describe("問題集の問題IDで開いた場合", () => {
    let router: PlayRouter;

    beforeEach(() => {
      router = renderAt(`/puzzles/solitaire/play/${level1ProblemId}`);
    });

    test("ゲーム名の見出しと、配った7列の盤面を表示すること", () => {
      const heading = screen.getByRole("heading", {
        name: SOLITAIRE_DISPLAY_NAME,
      });
      const columns = screen.getAllByRole("button", { name: /^列\d、/ });

      expect(heading).toBeTruthy();
      expect(columns).toHaveLength(7);
    });

    test("戻るボタンで、遊んでいる問題のIDを付けたゲームのホームへ移ること", () => {
      fireEvent.click(screen.getByRole("button", { name: "問題選択へ戻る" }));
      const { location } = router.state;

      expect(location.pathname).toBe("/puzzles/solitaire");
      expect(location.search).toBe(`?problem=${level1ProblemId}`);
    });
  });

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt(`/puzzles/solitaire/play/${level1ProblemId}`);
      openMenu();
    });

    test("メニューの検証情報から、出題中の問題の seed を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = within(screen.getByRole("dialog", { name: "検証情報" }));

      expect(dialog.getByText("レベル 1")).toBeTruthy();
      expect(dialog.getByText(level1Problem.identity.seed)).toBeTruthy();
    });
  });

  describe("レベル1 の問題を解き終えた場合", () => {
    const solution = findSolution(
      createSolitaireInitialState(
        level1Problem.problem.columns,
        level1Problem.problem.stock,
      ),
    );
    // プレイ画面で押すのは解き終える前の数手だけにし、それまでの手は同じプレイを進めて保存しておき、画面を開いて読み戻す。
    // 画面で押すと、押すたびに盤面を描き直して状態の知らせを判定するので、1問を解き切るまで押すと時間がかかる。
    const pressedMoveCount = 3;
    const advancedPresses = solution.slice(0, -pressedMoveCount).flat();
    const pressedPresses = solution.slice(-pressedMoveCount).flat();
    let router: PlayRouter;

    beforeEach(async () => {
      advanceLevel1Play(advancedPresses);
      router = renderAt(`/puzzles/solitaire/play/${level1ProblemId}`);
      selectPiles(pressedPresses);
      await screen.findByRole("region", { name: "プレイ結果" });
    });

    test("記録の結果画面へ移り、難易度とスコアを示すこと", () => {
      const resultScreen = within(
        screen.getByRole("region", { name: "プレイ結果" }),
      );

      expect(router.state.location.pathname).toMatch(
        /^\/puzzles\/solitaire\/result\//,
      );
      expect(resultScreen.getByText("レベル 1")).toBeTruthy();
      expect(resultScreen.getByRole("region", { name: "スコア" })).toBeTruthy();
    });

    test("遊んだ問題とプレイの事実を記録へ保存すること", () => {
      const records = readPlayRecords();

      expect(records).toHaveLength(1);
      expect(records[0]).toMatchObject({
        gameId: "solitaire",
        payload: {
          difficulty: "1",
          problemIdentity: level1Problem.identity,
          performance: {
            // 画面を開く前に進めた手も、同じプレイの手として数える。
            moveCount: solution.length,
            undoCount: 0,
            restartCount: 0,
            retractedMoveCount: 0,
          },
        },
      });
    });
  });

  describe("取り消した手のあるプレイの途中で、メニューからリセットした場合", () => {
    const dealt = createSolitaireInitialState(
      level1Problem.problem.columns,
      level1Problem.problem.stock,
    );
    const firstTransfer = listSolitaireMoves(dealt).find(
      (move) => move.kind === "transfer",
    )!;
    const startedAt = new Date("2026-12-04T10:00:00Z");
    let router: PlayRouter;
    let dealtPileNames: string[];

    beforeEach(() => {
      // 見出しの時間は1秒ごとの刻みで進むので、時刻と刻みだけを進められるようにする。
      vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
      vi.setSystemTime(startedAt);
      router = renderAt(`/puzzles/solitaire/play/${level1ProblemId}`);
      dealtPileNames = readPileNames();
      // 1手を打って待ったで取り消し（取り消した手1）、同じ手を打ち直して、時間を進める。
      selectPiles(toPresses(firstTransfer));
      fireEvent.click(screen.getByRole("button", { name: "待った" }));
      selectPiles(toPresses(firstTransfer));
      act(() => {
        vi.advanceTimersByTime(65_000);
      });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("リセットを押す前は、見出しに進んだ時間と取り消した手を出していること", () => {
      const metrics = readMetrics();

      expect(metrics).toEqual(["時間 01:05", "取り消した手 1"]);
    });

    test("同じ問題を配った直後の盤面から、時間と取り消した手を0にした新しいプレイで始め直すこと", () => {
      openMenu();
      fireEvent.click(screen.getByRole("menuitem", { name: "リセット" }));

      const pileNames = readPileNames();
      const metrics = readMetrics();
      const { pathname } = router.state.location;

      expect(pileNames).toEqual(dealtPileNames);
      expect(metrics).toEqual(["時間 00:00", "取り消した手 0"]);
      expect(pathname).toBe(`/puzzles/solitaire/play/${level1ProblemId}`);
    });
  });

  describe("途中でプレイを離れた場合", () => {
    beforeEach(async () => {
      renderAt(`/puzzles/solitaire/play/${level1ProblemId}`);
      selectPiles([{ pile: "stock" }, { pile: "stock" }]);
      fireEvent.click(screen.getByRole("button", { name: "問題選択へ戻る" }));
      await act(async () => {
        await Promise.resolve();
      });
    });

    test("離れた時点までの手数を進み具合として記録すること", () => {
      const [attempt] = readPlayAttempts();

      expect(attempt).toMatchObject({
        gameId: "solitaire",
        start: { difficulty: "1" },
        abandonment: {
          progress: { moveCount: 2, undoCount: 0, retractedMoveCount: 0 },
        },
      });
    });
  });

  describe("問題集に無い問題IDで開いた場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/solitaire/play/0000000000");
    });

    test("遊べないことを示し、ゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は現在遊べません");
      const backLink = screen.getByRole("link", { name: "問題選択へ戻る" });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/solitaire");
    });
  });
});
