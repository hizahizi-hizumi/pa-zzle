import type { ProblemIdentity } from "@pa-zzle/shared/problem-id";
import {
  act,
  cleanup,
  type RenderHookResult,
  renderHook,
} from "@testing-library/react";
import { nanpureCatalogEntry } from "@/app/game-integration/nanpure/nanpure-catalog-entry";
import { slidePuzzleCatalogEntry } from "@/app/game-integration/slide-puzzle/slide-puzzle-catalog-entry";
import { tsumeShogiCatalogEntry } from "@/app/game-integration/tsume-shogi/tsume-shogi-catalog-entry";
import { waterSortCatalogEntry } from "@/app/game-integration/water-sort/water-sort-catalog-entry";
import {
  abandonPlayAttempt,
  startPlayAttempt,
} from "@/features/records/play-attempt-storage";
import { appendPlayRecord } from "@/features/records/storage";
import {
  announcePlayHistoryImport,
  importPlayHistory,
  publishImportedPlayHistory,
} from "@/features/records/sync/play-history-import";
import { createNanpurePlayRecord } from "@/games/nanpure/play-record";
import { listNanpurePoolProblemIds } from "@/games/nanpure/problem/problem-pool";
import { selectNanpureProblemById } from "@/games/nanpure/problem-selection";
import { listSlidePuzzlePoolProblemIds } from "@/games/slide-puzzle/problem/problem-pool";
import { selectSlidePuzzleProblemById } from "@/games/slide-puzzle/problem-selection";
import {
  listTsumeShogiPoolSeeds,
  parseTsumeShogiPoolSeed,
} from "@/games/tsume-shogi/problem/problem-pool";
import {
  _private,
  type AppHome,
  useAppHome,
} from "@/views/PuzzleSelectionView/app-home";

vi.mock("@/lib/internal-diagnostics", () => ({
  internalDiagnosticsAvailable: false,
  buildRevision: null,
}));

function selectNanpureIdentity(difficulty: "2" | "4") {
  const problemId = listNanpurePoolProblemIds(difficulty)[0] ?? "";
  const problem = selectNanpureProblemById(difficulty, problemId);
  if (!problem) {
    throw new Error(`No level ${difficulty} Nanpure problem`);
  }
  return problem.identity;
}

function selectSlidePuzzleIdentity(): ProblemIdentity {
  const problemId = listSlidePuzzlePoolProblemIds("1")[0] ?? "";
  const problem = selectSlidePuzzleProblemById("1", problemId);
  if (!problem) {
    throw new Error("No level 1 slide puzzle problem");
  }
  return problem.identity;
}

/** 詰将棋の問題集の本体はゲームの画面で読み込むので、ホームでも引ける索引の seed から identity を作る。 */
function selectTsumeShogiIdentity(): ProblemIdentity {
  const seed = listTsumeShogiPoolSeeds("3")[0];
  if (!seed) {
    throw new Error("No level 3 Tsume Shogi problem");
  }
  return parseTsumeShogiPoolSeed(seed);
}

function saveAbandonedPlay(
  gameId: string,
  startedAt: number,
  difficulty: string,
  problemIdentity: ProblemIdentity,
) {
  startPlayAttempt({
    gameId,
    startedAt,
    start: { difficulty, problemIdentity },
    abandonment: null,
  });
  abandonPlayAttempt(
    { gameId, startedAt },
    { abandonedAt: startedAt + 60_000, progress: { elapsedMs: 60_000 } },
  );
}

function createNanpureRecord(startedAt: number) {
  return createNanpurePlayRecord({
    difficulty: "2",
    problemIdentity: selectNanpureIdentity("2"),
    startedAt,
    completedAt: startedAt + 120_000,
    result: {
      elapsedMs: 120_000,
      mistakeCount: 0,
      undoCount: 0,
      restartCount: 0,
    },
  });
}

function saveSlidePuzzleThenNanpurePlays() {
  appendPlayRecord(createNanpureRecord(1_000));
  saveAbandonedPlay("slide-puzzle", 200_000, "1", selectSlidePuzzleIdentity());
  saveAbandonedPlay("nanpure", 300_000, "4", selectNanpureIdentity("4"));
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("findSelectedGameIndex", () => {
  const { findSelectedGameIndex } = _private;
  const games = [
    { id: "water-sort" },
    { id: "nanpure" },
    { id: "tsume-shogi" },
  ];
  const cases = [
    {
      name: "選んだゲームを、戻る前にいたゲームと最後に遊んだゲームより優先すること",
      chosenGameId: "tsume-shogi",
      originGameId: "nanpure",
      latestPlayedGameId: "nanpure",
      fallbackGameId: "water-sort",
      expected: 2,
    },
    {
      name: "戻る前にいたゲームを、最後に遊んだゲームより優先すること",
      chosenGameId: null,
      originGameId: "nanpure",
      latestPlayedGameId: "tsume-shogi",
      fallbackGameId: "water-sort",
      expected: 1,
    },
    {
      name: "最後に遊んだゲームを、fallbackGameId のゲームより優先すること",
      chosenGameId: null,
      originGameId: null,
      latestPlayedGameId: "tsume-shogi",
      fallbackGameId: "water-sort",
      expected: 2,
    },
    {
      name: "最後に遊んだゲームが並びに無ければ、fallbackGameId のゲームを選ぶこと",
      chosenGameId: null,
      originGameId: null,
      latestPlayedGameId: "slide-puzzle",
      fallbackGameId: "nanpure",
      expected: 1,
    },
    {
      name: "どの候補も並びに無ければ、並びの先頭を選ぶこと",
      chosenGameId: "slide-puzzle",
      originGameId: "slide-puzzle",
      latestPlayedGameId: null,
      fallbackGameId: "slide-puzzle",
      expected: 0,
    },
  ];

  test.each(cases)(
    "$name",
    ({
      chosenGameId,
      originGameId,
      latestPlayedGameId,
      fallbackGameId,
      expected,
    }) => {
      const index = findSelectedGameIndex(games, {
        chosenGameId,
        originGameId,
        findLatestPlayedGameId: () => latestPlayedGameId,
        fallbackGameId,
      });

      expect(index).toBe(expected);
    },
  );

  describe("戻る前にいたゲームが並びにある場合", () => {
    let findLatestPlayedGameId: () => string | null;

    beforeEach(() => {
      findLatestPlayedGameId = vi.fn(() => "tsume-shogi");
    });

    test("最後に遊んだゲームを求めないこと", () => {
      findSelectedGameIndex(games, {
        chosenGameId: null,
        originGameId: "nanpure",
        findLatestPlayedGameId,
      });

      expect(findLatestPlayedGameId).not.toHaveBeenCalled();
    });
  });
});

type AppHomeOptions = Parameters<typeof useAppHome>[1];

type AppHomeHook = RenderHookResult<AppHome, unknown>;

describe("useAppHome", () => {
  const games = [
    waterSortCatalogEntry,
    nanpureCatalogEntry,
    slidePuzzleCatalogEntry,
    tsumeShogiCatalogEntry,
  ];

  describe("ナンプレのあとに詰将棋を遊んだ場合", () => {
    let hook: AppHomeHook;

    beforeEach(() => {
      saveAbandonedPlay("nanpure", 100_000, "4", selectNanpureIdentity("4"));
      saveAbandonedPlay(
        "tsume-shogi",
        200_000,
        "3",
        selectTsumeShogiIdentity(),
      );
      hook = renderHook(() => useAppHome(games, { opensCovered: false }));
    });

    test("最後に遊んだ詰将棋を選ぶこと", () => {
      const { selectedGameIndex } = hook.result.current;

      expect(selectedGameIndex).toBe(3);
    });
  });

  describe("スライドパズルのあとにナンプレを遊んだ場合", () => {
    let hook: AppHomeHook;

    beforeEach(() => {
      saveSlidePuzzleThenNanpurePlays();
      hook = renderHook(() => useAppHome(games, { opensCovered: false }));
    });

    test("最後に遊んだナンプレを選ぶこと", () => {
      const { selectedGameIndex } = hook.result.current;

      expect(selectedGameIndex).toBe(1);
    });

    test("ゲームを選ぶと、最後に遊んだゲームに代えて、そのゲームを返すこと", () => {
      act(() => hook.result.current.selectGame(2));

      const { selectedGameIndex } = hook.result.current;

      expect(selectedGameIndex).toBe(2);
    });

    test("選ぶ前にほかのゲームの離脱が保存されると、そのゲームを最後に遊んだゲームとして選び直すこと", () => {
      act(() => {
        saveAbandonedPlay(
          "slide-puzzle",
          400_000,
          "1",
          selectSlidePuzzleIdentity(),
        );
      });

      const { selectedGameIndex } = hook.result.current;

      expect(selectedGameIndex).toBe(2);
    });
  });

  describe.each([
    ["タイトルで覆われていない", false, 1],
    ["タイトルで覆われている", true, 2],
  ])("%s間に、より新しい離脱を取り込んだ場合", (_, opensCovered, index) => {
    let hook: AppHomeHook;

    beforeEach(() => {
      saveSlidePuzzleThenNanpurePlays();
      hook = renderHook(() => useAppHome(games, { opensCovered }));
    });

    test("覆われている間だけ、そのゲームを選び直すこと", async () => {
      await act(async () => {
        importPlayHistory(
          {
            records: [],
            attempts: [
              {
                gameId: "slide-puzzle",
                startedAt: 400_000,
                start: {
                  difficulty: "1",
                  problemIdentity: selectSlidePuzzleIdentity(),
                },
                abandonment: { abandonedAt: 400_001, progress: {} },
              },
            ],
          },
          window.localStorage,
        );
        announcePlayHistoryImport();
        await publishImportedPlayHistory(window.localStorage);
      });
      const { selectedGameIndex } = hook.result.current;

      expect(selectedGameIndex).toBe(index);
    });
  });

  describe("取り込みを知らせてから描くまでの間に、タイトルの覆いが外れる場合", () => {
    let hook: {
      result: { current: AppHome };
      rerender: (covered: boolean) => void;
    };

    beforeEach(() => {
      saveAbandonedPlay(
        "slide-puzzle",
        200_000,
        "1",
        selectSlidePuzzleIdentity(),
      );
      hook = renderHook(
        (opensCovered: boolean) => useAppHome(games, { opensCovered }),
        { initialProps: true },
      );
    });

    test("覆いが外れて最初に見せたゲームを選んだままにすること", async () => {
      act(() => {
        importPlayHistory(
          { records: [createNanpureRecord(400_000)], attempts: [] },
          window.localStorage,
        );
        announcePlayHistoryImport();
      });
      hook.rerender(false);
      const shownIndex = hook.result.current.selectedGameIndex;
      await act(() => publishImportedPlayHistory(window.localStorage));
      const { selectedGameIndex } = hook.result.current;

      expect(shownIndex).toBe(2);
      expect(selectedGameIndex).toBe(2);
    });
  });

  describe("何も遊んでいない人の、タイトルの覆いが外れた後の場合", () => {
    let hook: {
      result: { current: AppHome };
      rerender: (options: AppHomeOptions) => void;
    };

    beforeEach(() => {
      const covered: AppHomeOptions = {
        opensCovered: true,
        fallbackGameId: "water-sort",
      };
      hook = renderHook(
        (options: AppHomeOptions) => useAppHome(games, options),
        { initialProps: covered },
      );
      hook.rerender({ ...covered, opensCovered: false });
    });

    test("並び順を変えると、新しい先頭のゲームを選び直すこと", () => {
      const before = hook.result.current.selectedGameIndex;
      hook.rerender({ opensCovered: false, fallbackGameId: "slide-puzzle" });
      const after = hook.result.current.selectedGameIndex;

      expect(before).toBe(0);
      expect(after).toBe(2);
    });
  });

  describe("タイトルで覆って開いた場合", () => {
    let renderedIndices: number[];

    beforeEach(() => {
      saveSlidePuzzleThenNanpurePlays();
      renderedIndices = [];
      renderHook(() => {
        const home = useAppHome(games, { opensCovered: true });
        renderedIndices.push(home.selectedGameIndex);
        return home;
      });
    });

    test("最初の描画では並びの先頭を選び、描いたあとに最後に遊んだゲームを選び直すこと", () => {
      const first = renderedIndices[0];
      const last = renderedIndices.at(-1);

      expect(first).toBe(0);
      expect(last).toBe(1);
    });
  });
});
