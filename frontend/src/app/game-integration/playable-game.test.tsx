import { createProblemId } from "@pa-zzle/shared/problem-id";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  act,
  cleanup,
  type RenderHookResult,
  renderHook,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation, useNavigationType } from "react-router";
import {
  type CompletedGamePlay,
  usePlayableGame,
} from "@/app/game-integration/playable-game";
import { useResultRewardSound } from "@/app/game-integration/result-reward-sound";
import { takuzuCatalogEntry } from "@/app/game-integration/takuzu/takuzu-catalog-entry";
import { unreadablePlayNotice } from "@/app/game-integration/unreadable-play-notice";
import { readPlayAttempts } from "@/features/records/play-attempt-storage";
import { enterPlay } from "@/features/records/play-presence-storage";
import {
  PLAY_SCORE_METRIC_ID,
  type PlayRecordDefinition,
} from "@/features/records/play-record-definition";
import { readPlayRecords } from "@/features/records/storage";
import type { GamePlay } from "@/games/play";
import { replacesUnreadablePlay } from "@/games/play-state-persistence";
import { selectTakuzuProblemForDifficulty } from "@/games/takuzu/problem-selection";

vi.mock("@/lib/internal-diagnostics", () => ({
  internalDiagnosticsAvailable: false,
  buildRevision: null,
}));

vi.mock("@/games/play-state-persistence", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/play-state-persistence")>()),
  replacesUnreadablePlay: vi.fn(() => false),
}));

vi.mock("@/app/game-integration/result-reward-sound", () => ({
  useResultRewardSound: vi.fn(),
}));

type TestSession = { placedCount: number; pausedMs?: number };
type TestResult = { elapsedMs: number; score: { total: number } };
type TestPlay = GamePlay<"1", Record<string, unknown>, TestSession, TestResult>;

const { identity: problemIdentity } = selectTakuzuProblemForDifficulty(
  "1",
  "playable-game",
);
const problemId = createProblemId(problemIdentity);
const playPath = `/puzzles/takuzu/play/${problemId}`;
const result: TestResult = { elapsedMs: 60_000, score: { total: 80 } };

const playRecordDefinition: PlayRecordDefinition = {
  gameId: "takuzu",
  isRecord: () => true,
  getComparisonKey: () => null,
  personalBestMetrics: [
    {
      id: PLAY_SCORE_METRIC_ID,
      direction: "higher",
      getValue: ({ payload }) =>
        (payload as { elapsedMs: number }).elapsedMs < 1_000 ? 100 : 80,
    },
  ],
  getClearPerformance: () => null,
};

function createPlayRecord(
  completed: CompletedGamePlay<"1", Record<string, unknown>, TestResult>,
): PlayRecord {
  return {
    id: `record-${completed.startedAt}`,
    gameId: "takuzu",
    startedAt: completed.startedAt,
    completedAt: completed.completedAt,
    payloadVersion: 1,
    payload: {
      difficulty: completed.difficulty,
      problemIdentity: completed.problemIdentity,
      elapsedMs: completed.result.elapsedMs,
      score: completed.result.score.total,
    },
  };
}

function createPlayAttemptProgress(session: TestSession) {
  return { placedCount: session.placedCount };
}

function createDiagnosticSnapshot() {
  return null;
}

const startedAt = 1_000;

function createPlayingPlay(): TestPlay {
  return {
    difficulty: "1",
    problemIdentity,
    session: { placedCount: 3 },
    status: "playing",
    progress: "playing",
    startedAt,
    completedAt: null,
    elapsedMs: 5_000,
    result: null,
    replay: vi.fn(),
    startNewProblem: vi.fn(),
    completeClearAnimation: vi.fn(),
  };
}

function createCompletedPlay(): TestPlay {
  return {
    ...createPlayingPlay(),
    status: "cleared",
    progress: "result",
    completedAt: 61_000,
    result,
  };
}

type RouterWrapperProps = { children: ReactNode };

function RouterWrapper({ children }: RouterWrapperProps) {
  return <MemoryRouter initialEntries={[playPath]}>{children}</MemoryRouter>;
}

function usePlayableGameWithLocation(play: TestPlay) {
  return {
    playable: usePlayableGame({
      game: takuzuCatalogEntry,
      play,
      playRecordDefinition,
      createPlayRecord,
      createPlayAttemptProgress,
      createDiagnosticSnapshot,
    }),
    location: useLocation(),
    navigationType: useNavigationType(),
  };
}

type RenderedPlayableGame = RenderHookResult<
  ReturnType<typeof usePlayableGameWithLocation>,
  TestPlay
>;

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe("usePlayableGame", () => {
  describe("保存した途中の盤面を読めずに始め直した場合", () => {
    let rendered: RenderedPlayableGame;

    beforeEach(() => {
      vi.mocked(replacesUnreadablePlay).mockReturnValue(true);
      rendered = renderHook(usePlayableGameWithLocation, {
        initialProps: createPlayingPlay(),
        wrapper: RouterWrapper,
      });
    });

    afterEach(() => {
      vi.mocked(replacesUnreadablePlay).mockReturnValue(false);
      unreadablePlayNotice.dismiss();
    });

    test("途中の盤面を引き継げなかったことを知らせること", () => {
      const shown = unreadablePlayNotice.isShown();

      expect(shown).toBe(true);
    });

    test("プレイ画面を離れると、知らせを閉じること", () => {
      rendered.unmount();
      const shown = unreadablePlayNotice.isShown();

      expect(shown).toBe(false);
    });
  });

  describe("プレイ中の場合", () => {
    let playingPlay: TestPlay;
    let rendered: RenderedPlayableGame;

    beforeEach(() => {
      playingPlay = createPlayingPlay();
      rendered = renderHook(usePlayableGameWithLocation, {
        initialProps: playingPlay,
        wrapper: RouterWrapper,
      });
    });

    test("記録を保存しないこと", () => {
      const records = readPlayRecords();

      expect(records).toEqual([]);
    });

    test("ゲームのホームを開くと、遊んでいる問題のIDを付けたゲームのホームへ履歴を置き換えて移ること", () => {
      act(() => rendered.result.current.playable.screenProps.onOpenGameHome());

      const { location, navigationType } = rendered.result.current;

      expect(location.pathname).toBe("/puzzles/takuzu");
      expect(location.search).toBe(`?problem=${problemId}`);
      expect(navigationType).toBe("REPLACE");
    });

    test("別の問題を始めると、遊んでいる問題を避けた同じレベルのプレイ画面へ履歴を置き換えて移ること", () => {
      act(() =>
        rendered.result.current.playable.screenProps.onStartNewProblem(),
      );

      const { location, navigationType } = rendered.result.current;
      const nextProblemId = location.pathname.split("/").at(-1);

      expect(takuzuCatalogEntry.listPoolProblemIds("1")).toContain(
        nextProblemId,
      );
      expect(nextProblemId).not.toBe(problemId);
      expect(navigationType).toBe("REPLACE");
    });

    test("遊び方を開くと、遊んでいる画面を戻り先にして、履歴を積んでゲームの遊び方へ移ること", () => {
      act(() =>
        rendered.result.current.playable.screenProps.onOpenHowToPlay?.(),
      );

      const { location, navigationType } = rendered.result.current;

      expect(location.pathname).toBe("/puzzles/takuzu/how-to");
      expect(location.state).toMatchObject({ returnTo: playPath });
      expect(navigationType).toBe("PUSH");
    });

    test("リセットすると、画面を移らずに同じ問題のプレイをやり直すこと", () => {
      act(() => rendered.result.current.playable.screenProps.onReplay());

      const { location } = rendered.result.current;

      expect(playingPlay.replay).toHaveBeenCalledOnce();
      expect(location.pathname).toBe(playPath);
    });

    test("画面を離れると、ゲームが求めた進み具合で離脱を記録すること", async () => {
      rendered.unmount();
      await act(async () => {
        await Promise.resolve();
      });

      const [attempt] = readPlayAttempts();

      expect(attempt).toMatchObject({
        gameId: "takuzu",
        startedAt,
        start: { difficulty: "1", problemIdentity },
        abandonment: { progress: { placedCount: 3 } },
      });
    });
  });

  describe("途中で離れたプレイへ戻った場合", () => {
    let rendered: RenderedPlayableGame;

    beforeEach(() => {
      const now = vi.spyOn(Date, "now").mockReturnValue(startedAt);
      const leavePlay = enterPlay({ gameId: "takuzu", startedAt });
      now.mockReturnValue(10_000);
      leavePlay();
      now.mockReturnValue(30_000);
      rendered = renderHook(usePlayableGameWithLocation, {
        initialProps: createPlayingPlay(),
        wrapper: RouterWrapper,
      });
      now.mockReturnValue(61_000);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test("解き終えると、離れていた時間を完了記録に残すこと", () => {
      rendered.rerender(createCompletedPlay());
      const [record] = readPlayRecords();

      expect(record?.context).toMatchObject({ awayMs: 20_000, howToPlayMs: 0 });
    });
  });

  describe("遊んでいる間に端末の時計が、始めた時刻より前へ戻った場合", () => {
    const clearedAt = startedAt - 30_000;
    let rendered: RenderedPlayableGame;

    beforeEach(() => {
      const now = vi.spyOn(Date, "now").mockReturnValue(startedAt);
      const pageNow = vi.spyOn(performance, "now").mockReturnValue(0);
      rendered = renderHook(usePlayableGameWithLocation, {
        initialProps: createPlayingPlay(),
        wrapper: RouterWrapper,
      });
      now.mockReturnValue(clearedAt);
      pageNow.mockReturnValue(45_000);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test("解き終えると、実際に遊んだ時間の記録を残すこと", () => {
      rendered.rerender({
        ...createCompletedPlay(),
        completedAt: clearedAt,
        result: { ...result, elapsedMs: 0 },
      });
      const [record] = readPlayRecords();

      expect(record).toMatchObject({
        startedAt,
        completedAt: startedAt + 45_000,
        payload: { elapsedMs: 45_000 },
      });
    });

    test("解き終えると、実際に遊んだ時間で付けた点の報酬の音にすること", () => {
      rendered.rerender({
        ...createCompletedPlay(),
        completedAt: clearedAt,
        result: { elapsedMs: 0, score: { total: 100 } },
      });

      expect(useResultRewardSound).toHaveBeenLastCalledWith("result", 80);
    });

    test("解かずに画面を離れると、実際に遊んだ時間だけ後の時刻で離脱を記録すること", async () => {
      rendered.unmount();
      await act(async () => {
        await Promise.resolve();
      });
      const [attempt] = readPlayAttempts();

      expect(attempt?.abandonment?.abandonedAt).toBe(startedAt + 45_000);
    });
  });

  describe("結果に着いた場合", () => {
    let rendered: RenderedPlayableGame;

    beforeEach(() => {
      rendered = renderHook(usePlayableGameWithLocation, {
        initialProps: createCompletedPlay(),
        wrapper: RouterWrapper,
      });
    });

    test("完了したプレイの事実からゲームが作った記録に、遊んだ時の状況を添えて保存すること", () => {
      const records = readPlayRecords();

      expect(records).toEqual([
        {
          ...createPlayRecord({
            difficulty: "1",
            problemIdentity,
            startedAt,
            completedAt: 61_000,
            result,
          }),
          context: {
            clientId: expect.any(String),
            appRevision: null,
            awayMs: null,
            howToPlayMs: null,
          },
        },
      ]);
    });

    test("保存した記録の結果画面へ履歴を置き換えて移り、プレイ画面に結果を渡さないこと", () => {
      const { location, navigationType, playable } = rendered.result.current;

      expect(location.pathname).toBe(
        `/puzzles/takuzu/result/record-${startedAt}`,
      );
      expect(navigationType).toBe("REPLACE");
      expect(playable.screenProps.result).toBeNull();
    });
  });
});
