import { createProblemId } from "@pa-zzle/shared/problem-id";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import { StrictMode } from "react";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router";
import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import type { GameCatalogEntry } from "@/app/game-integration/game-catalog-entry";
import { minesweeperCatalogEntry } from "@/app/game-integration/minesweeper/minesweeper-catalog-entry";
import { nanpureCatalogEntry } from "@/app/game-integration/nanpure/nanpure-catalog-entry";
import {
  randomProblemSettings,
  _private as randomProblemSettingsPrivate,
} from "@/features/random-play/random-problem-settings";
import { randomProblemUnavailable } from "@/features/random-play/random-problem-unavailable";
import {
  abandonPlayAttempt,
  startPlayAttempt,
} from "@/features/records/play-attempt-storage";
import { appendPlayRecord, importPlayRecord } from "@/features/records/storage";
import {
  announcePlayHistoryImport,
  publishImportedPlayHistory,
} from "@/features/records/sync/play-history-import";
import { saveRecordSyncState } from "@/features/records/sync/record-sync-state";
import {
  notifyRecordSyncStatusChanged,
  _private as syncStatus,
  waitForPlayHistory,
} from "@/features/records/sync/record-sync-status";
import { GameCatalogProvider } from "@/features/settings/GameCatalogContext";
import type { ZukanViewedStatuses } from "@/features/zukan/zukan-last-viewed";
import {
  readZukanLastViewed,
  writeZukanLastViewed,
} from "@/features/zukan/zukan-viewed-history";
import { difficultyLevels } from "@/games/difficulty";
import {
  createNanpurePlayRecord,
  getNanpurePlayRecordScore,
} from "@/games/nanpure/play-record";
import { listNanpurePoolProblemIds } from "@/games/nanpure/problem/problem-pool";
import { selectNanpureProblemById } from "@/games/nanpure/problem-selection";

function selectFirstPoolProblem(difficulty: "1" | "2" | "4") {
  const problem = selectNanpureProblemById(
    difficulty,
    listNanpurePoolProblemIds(difficulty)[0] ?? "",
  );
  if (!problem) {
    throw new Error(`No level ${difficulty} Nanpure problem`);
  }
  return problem;
}

function countClues(problem: ReturnType<typeof selectFirstPoolProblem>) {
  return problem.problem.clues.filter((cell) => cell !== null).length;
}

function withLeadingPoolProblems(game: GameCatalogEntry): GameCatalogEntry {
  return {
    ...game,
    listPoolProblemIds(difficulty) {
      return game.listPoolProblemIds(difficulty).slice(0, 3);
    },
  };
}

function saveImportedRecord(
  problemIdentity: ReturnType<typeof selectFirstPoolProblem>["identity"],
) {
  importPlayRecord(
    createNanpurePlayRecord({
      difficulty: "1",
      problemIdentity,
      startedAt: 500_000,
      completedAt: 620_000,
      result: {
        elapsedMs: 120_000,
        mistakeCount: 0,
        undoCount: 0,
        restartCount: 0,
      },
    }),
    window.localStorage,
  );
}

function saveCompleteSyncState() {
  saveRecordSyncState(
    {
      ownerUserId: "user-1",
      epoch: "1",
      cursor: { records: 0, attempts: 0 },
      isCaughtUp: true,
      fullySentAt: 0,
      fullSendProgress: null,
    },
    window.localStorage,
  );
}

const nanpureGame = withLeadingPoolProblems(nanpureCatalogEntry);
const minesweeperGame = withLeadingPoolProblems(minesweeperCatalogEntry);

const nanpureProblemCount = difficultyLevels.reduce(
  (total, { id }) => total + nanpureGame.listPoolProblemIds(id).length,
  0,
);

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  window.ResizeObserver = vi.fn(function ResizeObserver() {
    return { observe() {}, unobserve() {}, disconnect() {} };
  }) as unknown as typeof ResizeObserver;
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  randomProblemSettingsPrivate.reset();
  randomProblemUnavailable.dismiss();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  Reflect.deleteProperty(window, "ResizeObserver");
});

function PlayLocation() {
  return <p>プレイ画面</p>;
}

function getSheet(name: string): HTMLElement {
  return screen.getByRole("group", { name });
}

function chooseLevel(label: string) {
  fireEvent.mouseDown(
    screen.getByRole("tab", { name: new RegExp(`^${label}、`) }),
    { button: 0, ctrlKey: false },
  );
}

function getDetail(): HTMLElement {
  return screen.getByRole("complementary", { name: "選んだ問題" });
}

type GameHomeProps = {
  game: GameCatalogEntry;
};

function GameHome({ game }: GameHomeProps) {
  const { screenProps } = useGameHome(game);
  return <GameHomeScreen key={game.id} {...screenProps} />;
}

function renderAt(path: string, { strict = false } = {}) {
  const router = createMemoryRouter(
    [
      {
        path: "/puzzles/nanpure",
        element: <GameHome game={nanpureGame} />,
      },
      {
        path: "/puzzles/minesweeper",
        element: <GameHome game={minesweeperGame} />,
      },
      { path: "/puzzles/nanpure/play/:problemId", element: <PlayLocation /> },
      { path: "/settings/random", element: null },
    ],
    { initialEntries: [path] },
  );
  const app = (
    <GameCatalogProvider
      games={[
        { id: "nanpure", name: "ナンプレ" },
        { id: "minesweeper", name: "マインスイーパー" },
      ]}
    >
      <RouterProvider router={router} />
    </GameCatalogProvider>
  );
  render(strict ? <StrictMode>{app}</StrictMode> : app);
  return router;
}

function listLevelsWithUnseenChanges(): (string | undefined)[] {
  return screen
    .queryAllByRole("tab", { name: /前回から変化あり/ })
    .map((tab) => tab.getAttribute("aria-label") ?? tab.textContent ?? "")
    .map((name) => name.match(/^レベル \d/)?.[0]);
}

describe("useGameHome", () => {
  describe("クリアした記録と離脱した試行がある場合", () => {
    const solvedProblem = selectFirstPoolProblem("2");
    const abandonedProblem = selectFirstPoolProblem("4");
    const result = {
      elapsedMs: 120_000,
      mistakeCount: 2,
      undoCount: 0,
      restartCount: 0,
    };
    const records = [
      createNanpurePlayRecord({
        difficulty: "2",
        problemIdentity: solvedProblem.identity,
        startedAt: 1_000,
        completedAt: 121_000,
        result,
      }),
      createNanpurePlayRecord({
        difficulty: "2",
        problemIdentity: solvedProblem.identity,
        startedAt: 200_000,
        completedAt: 260_000,
        result: { ...result, elapsedMs: 60_000, mistakeCount: 0 },
      }),
    ];
    const bestScore = Math.max(
      ...records.map((record) => getNanpurePlayRecordScore(record)),
    );
    let router: ReturnType<typeof renderAt>;

    beforeEach(() => {
      for (const record of records) {
        appendPlayRecord(record);
      }
      startPlayAttempt({
        gameId: "nanpure",
        startedAt: 300_000,
        start: {
          difficulty: "4",
          problemIdentity: abandonedProblem.identity,
        },
        abandonment: null,
      });
      abandonPlayAttempt(
        { gameId: "nanpure", startedAt: 300_000 },
        { abandonedAt: 360_000, progress: { elapsedMs: 60_000 } },
      );
    });

    describe("問題を指さずに開いた場合", () => {
      beforeEach(() => {
        router = renderAt("/puzzles/nanpure");
      });

      test("ゲーム名を見出しに出し、解いた問題の数を問題集の全問の数と並べて示すこと", () => {
        const heading = screen.getByRole("heading", { level: 1 });
        const solvedCount = screen.getByText(
          `解いた問題 1 / ${nanpureProblemCount}`,
        );

        expect(heading.textContent).toBe("ナンプレ");
        expect(solvedCount).toBeTruthy();
      });

      test("最後にクリアまたは離脱したレベルのカードを選んで開くこと", () => {
        const selectedTab = screen.getByRole("tab", { selected: true });

        expect(selectedTab.textContent).toMatch(/^レベル 4/);
      });

      test("ランダムに遊ぶを押すと、開いているレベルのプレイ画面を開くこと", () => {
        fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

        const { pathname, search } = router.state.location;
        const problemId = pathname.replace("/puzzles/nanpure/play/", "");

        expect(search).toBe("");
        expect(nanpureGame.listPoolProblemIds("4")).toContain(problemId);
      });
    });

    describe("URL でクリアした問題を指して開いた場合", () => {
      beforeEach(() => {
        router = renderAt(
          `/puzzles/nanpure?problem=${createProblemId(solvedProblem.identity)}`,
        );
      });

      test("ゲームが求めたその問題の特徴に続けて、同じ問題の記録の中で最も良い最高スコア・最速タイム・最少ミスを詳細に示し、ナンプレでは最少手数を示さないこと", () => {
        const facts = within(getDetail())
          .getAllByRole("term")
          .slice(0, -1)
          .map((term) => [term.textContent, term.nextSibling?.textContent]);

        expect(facts).toEqual([
          ["初期数字", `${countClues(solvedProblem)}個`],
          ["最高スコア", `${bestScore}点`],
          ["最速タイム", "01:00"],
          ["最少ミス", "0回"],
        ]);
      });

      test("遊ぶを押すと、その問題の問題 ID を載せたプレイ画面を開くこと", () => {
        fireEvent.click(
          within(getDetail()).getByRole("button", { name: "遊ぶ" }),
        );

        expect(router.state.location.pathname).toBe(
          `/puzzles/nanpure/play/${createProblemId(solvedProblem.identity)}`,
        );
        expect(router.state.location.search).toBe("");
      });
    });
  });

  describe("URL で問題を指した場合", () => {
    const requestedProblem = selectFirstPoolProblem("2");
    const requestedProblemId = createProblemId(requestedProblem.identity);

    let router: ReturnType<typeof renderAt>;

    beforeEach(() => {
      router = renderAt(`/puzzles/nanpure?problem=${requestedProblemId}`);
    });

    test("問題 ID を URL に残して直接アクセスした問題を示すこと", () => {
      const { location } = router.state;

      expect(location.pathname).toBe("/puzzles/nanpure");
      expect(location.search).toBe(`?problem=${requestedProblemId}`);
    });

    test("その問題のレベルを開き、その問題を選んで詳細を出すこと", () => {
      const selectedTab = screen.getByRole("tab", { selected: true });
      const selectedSquare = within(getSheet("レベル 2の問題")).getByRole(
        "button",
        { current: true },
      );
      const detail = getDetail();

      expect(selectedTab.textContent).toMatch(/^レベル 2/);
      expect(selectedSquare.getAttribute("data-index")).toBe("0");
      expect(detail).toBeTruthy();
    });
  });

  describe("前回の状態の無い図鑑を見ている間に、ほかの端末の記録を取り込む場合", () => {
    const importedProblem = selectFirstPoolProblem("1");
    const importedProblemId = createProblemId(importedProblem.identity);

    afterEach(() => {
      syncStatus.reset();
    });

    describe("ほかの端末の履歴が揃っていない間に開いた場合", () => {
      beforeEach(() => {
        waitForPlayHistory();
        renderAt("/puzzles/nanpure");
      });

      test("後で届いた履歴を変化にしないよう、取り込んだ分を描くまで見た状態を残さないこと", async () => {
        await act(async () => {
          saveImportedRecord(importedProblem.identity);
          saveCompleteSyncState();
          announcePlayHistoryImport();
          notifyRecordSyncStatusChanged();
        });
        const beforePublish = readZukanLastViewed("nanpure");
        await act(() => publishImportedPlayHistory(window.localStorage));
        const afterPublish = readZukanLastViewed("nanpure");

        expect(beforePublish).toBeNull();
        expect(Object.keys(afterPublish?.["1"] ?? {})).toEqual([
          importedProblemId,
        ]);
      });
    });

    describe("ほかの端末の履歴が揃ってから開いた場合", () => {
      beforeEach(() => {
        saveCompleteSyncState();
        renderAt("/puzzles/nanpure");
      });

      test("取り込んだ分を次に開いたときの変化として示せるよう、開いたときの状態を残すこと", async () => {
        await act(async () => {
          saveImportedRecord(importedProblem.identity);
          announcePlayHistoryImport();
          await publishImportedPlayHistory(window.localStorage);
        });
        const stored = readZukanLastViewed("nanpure");

        expect(stored?.["1"]).toEqual({});
      });
    });
  });

  describe("前回図鑑を見たときの状態を保存している場合", () => {
    const solvedProblem = selectFirstPoolProblem("2");
    const solvedProblemId = createProblemId(solvedProblem.identity);
    const abandonedProblem = selectFirstPoolProblem("4");
    const abandonedProblemId = createProblemId(abandonedProblem.identity);
    const takuzuLastViewed: ZukanViewedStatuses = {
      "1": { "takuzu-problem": "perfect" },
    };

    async function finishReveal() {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
    }

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      appendPlayRecord(
        createNanpurePlayRecord({
          difficulty: "2",
          problemIdentity: solvedProblem.identity,
          startedAt: 1_000,
          completedAt: 121_000,
          result: {
            elapsedMs: 120_000,
            mistakeCount: 0,
            undoCount: 0,
            restartCount: 0,
          },
        }),
      );
      startPlayAttempt({
        gameId: "nanpure",
        startedAt: 300_000,
        start: {
          difficulty: "4",
          problemIdentity: abandonedProblem.identity,
        },
        abandonment: null,
      });
      abandonPlayAttempt(
        { gameId: "nanpure", startedAt: 300_000 },
        { abandonedAt: 360_000, progress: { elapsedMs: 60_000 } },
      );
      writeZukanLastViewed("nanpure", { "1": {}, "2": {}, "4": {} });
      writeZukanLastViewed("takuzu", takuzuLastViewed);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    describe("開いた場合", () => {
      beforeEach(async () => {
        renderAt("/puzzles/nanpure");
        await finishReveal();
      });

      test("保存する前に読んだ前回の状態から、変化を示すこと", () => {
        const levels = listLevelsWithUnseenChanges();

        expect(levels).toEqual(["レベル 2"]);
      });

      test("変化の無いレベルを今の状態で保存し、まだ見せていない変化のあるレベルは前回の状態のまま残すこと", () => {
        const stored = readZukanLastViewed("nanpure");

        expect(stored?.["4"]).toEqual({ [abandonedProblemId]: "attempted" });
        expect(stored?.["2"]).toEqual({});
      });
    });

    describe("見ている間に、ほかの端末のより新しい記録を取り込む場合", () => {
      const importedProblem = selectFirstPoolProblem("1");

      beforeEach(async () => {
        renderAt("/puzzles/nanpure");
        await finishReveal();
      });

      async function importRecord() {
        await act(async () => {
          saveImportedRecord(importedProblem.identity);
          announcePlayHistoryImport();
          await publishImportedPlayHistory(window.localStorage);
        });
        await finishReveal();
      }

      test("開いているレベルを変えずに、取り込んだ問題を解いたものとして数えること", async () => {
        const openedLevel = screen.getByRole("tab", {
          selected: true,
        }).textContent;
        await importRecord();
        const selected = screen.getByRole("tab", { selected: true });
        const level1 = screen.getByRole("tab", { name: /^レベル 1、/ });

        expect(selected.textContent).toBe(openedLevel);
        expect(level1.textContent).toMatch(/1\/3/);
      });

      test("変化としては示さず、次に開いたときに示せるよう前回の状態を残すこと", async () => {
        await importRecord();
        const levels = listLevelsWithUnseenChanges();
        const stored = readZukanLastViewed("nanpure");

        expect(levels).toEqual(["レベル 2"]);
        expect(stored?.["1"]).toEqual({});
      });
    });

    describe("変化のあるレベルを開いて見せ終えた場合", () => {
      beforeEach(async () => {
        renderAt("/puzzles/nanpure");
        await finishReveal();
        chooseLevel("レベル 2");
        await finishReveal();
      });

      test("そのレベルを今の状態で保存すること", () => {
        const stored = readZukanLastViewed("nanpure");

        expect(Object.keys(stored?.["2"] ?? {})).toEqual([solvedProblemId]);
      });
    });

    describe("StrictMode で開いた場合", () => {
      beforeEach(async () => {
        renderAt("/puzzles/nanpure", { strict: true });
        await finishReveal();
      });

      test("開いたときに保存した状態ではなく、前回の状態から変化を示すこと", () => {
        const levels = listLevelsWithUnseenChanges();

        expect(levels).toEqual(["レベル 2"]);
      });
    });

    describe("前回の状態の無いゲームの図鑑から移ってきた場合", () => {
      beforeEach(async () => {
        const router = renderAt("/puzzles/minesweeper");
        await finishReveal();
        await act(async () => {
          await router.navigate("/puzzles/nanpure");
        });
        await finishReveal();
      });

      test("移る前のゲームの前回の状態を使わず、そのゲームの前回の状態から変化を示すこと", () => {
        const heading = screen.getByRole("heading", { level: 1 });
        const levels = listLevelsWithUnseenChanges();

        expect(heading.textContent).toBe("ナンプレ");
        expect(levels).toEqual(["レベル 2"]);
      });

      test("それぞれのゲームの前回の状態を混ぜずに保存すること", () => {
        const minesweeper = readZukanLastViewed("minesweeper");
        const nanpure = readZukanLastViewed("nanpure");
        const takuzu = readZukanLastViewed("takuzu");

        expect(minesweeper).not.toBeNull();
        expect(nanpure?.["2"]).toEqual({});
        expect(takuzu).toEqual(takuzuLastViewed);
      });
    });
  });

  describe("pickRandomProblemId", () => {
    function renderGameHome() {
      return renderHook(() => useGameHome(nanpureGame), {
        wrapper: MemoryRouter,
      }).result;
    }

    describe("出題条件に合う問題がある場合", () => {
      let result: ReturnType<typeof renderGameHome>;

      beforeEach(() => {
        result = renderGameHome();
      });

      test("そのレベルの問題集から問題 ID を返し、知らせを出さないこと", () => {
        const problemId = result.current.screenProps.pickRandomProblemId("3");

        expect(nanpureGame.listPoolProblemIds("3")).toContain(problemId);
        expect(randomProblemUnavailable.getSnapshot()).toBeNull();
      });
    });

    describe("出題条件に合う問題が無い場合", () => {
      let result: ReturnType<typeof renderGameHome>;

      beforeEach(() => {
        randomProblemSettings.setGame("nanpure", ["perfect"]);
        result = renderGameHome();
      });

      test("条件に合う問題が無いことを、全問から遊ぶ操作を添えて知らせ、null を返すこと", () => {
        const problemId = result.current.screenProps.pickRandomProblemId("3");
        const notice = randomProblemUnavailable.getSnapshot();

        expect(problemId).toBeNull();
        expect(notice).toEqual({
          gameId: "nanpure",
          avoidsCurrentProblem: false,
          onPlayAny: expect.any(Function),
          openTargetsScreen: expect.any(Function),
        });
      });
    });
  });

  describe("出題条件に合う問題が無い場合", () => {
    let router: ReturnType<typeof renderAt>;

    beforeEach(() => {
      randomProblemSettings.setGame("nanpure", ["perfect"]);
      router = renderAt("/puzzles/nanpure");
    });

    describe("ランダムに遊ぶを押して、条件に合う問題が無いと知らされた場合", () => {
      beforeEach(() => {
        fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));
      });

      test("知らせから今回だけ全問から遊ぶと、開いているレベルの問題でプレイ画面を開くこと", async () => {
        await act(async () => {
          randomProblemUnavailable.getSnapshot()?.onPlayAny?.();
        });
        const { pathname, search } = router.state.location;
        const problemId = pathname.replace("/puzzles/nanpure/play/", "");

        expect(search).toBe("");
        expect(nanpureGame.listPoolProblemIds("1")).toContain(problemId);
      });

      test("知らせから出題対象を変えると、そのゲームのランダム出題の画面を開くこと", async () => {
        await act(async () => {
          randomProblemUnavailable.getSnapshot()?.openTargetsScreen?.();
        });
        const { pathname, search } = router.state.location;

        expect(pathname + search).toBe("/settings/random?game=nanpure");
      });
    });
  });
});

describe("ゲームホームのURLと選択状態", () => {
  test("外部の履歴移動ではURLの問題選択とレベルを復元し、画面操作の状態と矛盾しない", async () => {
    const problem = selectFirstPoolProblem("2");
    const problemId = createProblemId(problem.identity);
    const router = renderAt("/puzzles/nanpure?level=4");

    expect(screen.getByRole("tab", { selected: true }).textContent).toMatch(
      /^レベル 4/,
    );
    expect(
      screen.queryByRole("complementary", { name: "選んだ問題" }),
    ).toBeNull();

    await act(async () => {
      await router.navigate(`/puzzles/nanpure?problem=${problemId}`);
    });
    expect(screen.getByRole("tab", { selected: true }).textContent).toMatch(
      /^レベル 2/,
    );
    expect(getDetail()).toBeTruthy();

    await act(async () => {
      await router.navigate(-1);
    });
    expect(screen.getByRole("tab", { selected: true }).textContent).toMatch(
      /^レベル 4/,
    );
    expect(
      screen.queryByRole("complementary", { name: "選んだ問題" }),
    ).toBeNull();

    await act(async () => {
      await router.navigate(1);
    });
    expect(screen.getByRole("tab", { selected: true }).textContent).toMatch(
      /^レベル 2/,
    );
    expect(getDetail()).toBeTruthy();
  });
});
