import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import { applyPlaySession, type GameProgress } from "@/games/play";
import type { GameSession } from "@/games/session";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

type TestProblem = { size: number };
type TestSession = GameSession<TestProblem, string>;
type TestPlayState = {
  session: TestSession;
  problemIdentity: { seed: string };
  progress: GameProgress;
  optimalMoveCount: number;
  operation: string | null;
  inputMode: string;
};

const startedAt = 10_000;
const clearedAt = 12_500;
const pooledProblem = {
  problem: { size: 4 },
  identity: { seed: "use-game-play" },
  optimalMoveCount: 3,
};
const problemId = createProblemId(pooledProblem.identity);

function createTestSession(problem: TestProblem, at: number): TestSession {
  return {
    status: "playing",
    problem,
    puzzleState: "initial",
    startedAt: at,
    clearedAt: null,
  };
}

function clearTestSession(session: TestSession): TestSession {
  return { ...session, status: "cleared", puzzleState: "solved", clearedAt };
}

function clearTestPlay(current: TestPlayState): TestPlayState {
  return applyPlaySession(current, clearTestSession(current.session));
}

const replayTestPlay = createReplay<TestPlayState>(createTestSession, {
  operation: null,
});

const testPlayDefinition = defineGamePlay({
  gameId: "test-game",
  createState(
    { problem, identity, optimalMoveCount }: typeof pooledProblem,
    at: number,
  ): TestPlayState {
    return {
      session: createTestSession(problem, at),
      problemIdentity: identity,
      progress: "playing",
      optimalMoveCount,
      operation: null,
      inputMode: "value",
    };
  },
  createHistoryEntry: null,
  replay: replayTestPlay,
  getSessionResult: ({ status, puzzleState }: TestSession) =>
    status === "cleared" ? { puzzleState } : null,
  createResult: ({ puzzleState }, { optimalMoveCount }) => ({
    puzzleState,
    optimalMoveCount,
  }),
});

type PlayUpdate = TestPlayState | ((current: TestPlayState) => TestPlayState);

/** 画面の代わりに state を持ち、変わるたびに `useGamePlay` を描き直す。 */
function renderTestPlay(definition = testPlayDefinition) {
  let play = restoreGamePlay(definition, pooledProblem, problemId);
  function setPlay(update: PlayUpdate) {
    play = typeof update === "function" ? update(play) : update;
    rerender(play);
  }
  const { result, rerender } = renderHook(
    (current: TestPlayState) =>
      useGamePlay(definition, {
        difficulty: "1",
        problemId,
        play: current,
        setPlay,
      }),
    { initialProps: play },
  );
  return { result, setPlay };
}

type RenderedPlay = ReturnType<typeof renderTestPlay>;

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["Date", "setInterval", "clearInterval"],
    now: startedAt,
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("createReplay", () => {
  const finished: TestPlayState = {
    session: clearTestSession(
      createTestSession(pooledProblem.problem, startedAt),
    ),
    problemIdentity: pooledProblem.identity,
    progress: "result",
    optimalMoveCount: 3,
    operation: "moved",
    inputMode: "memo",
  };

  test("同じ問題をプレイ中から始め、渡した項目だけを戻すこと", () => {
    const replayed = replayTestPlay(finished, 20_000);

    expect(replayed).toEqual({
      ...finished,
      session: createTestSession(pooledProblem.problem, 20_000),
      progress: "playing",
      operation: null,
    });
  });
});

describe("useGamePlay", () => {
  describe("始めたばかりの場合", () => {
    let rendered: RenderedPlay;

    beforeEach(() => {
      rendered = renderTestPlay();
    });

    test("渡した問題を、結果の無いプレイ中で返すこと", () => {
      const gamePlay = rendered.result.current;

      expect(gamePlay).toMatchObject({
        difficulty: "1",
        problemIdentity: pooledProblem.identity,
        status: "playing",
        progress: "playing",
        startedAt,
        completedAt: null,
        elapsedMs: 0,
        result: null,
      });
    });

    test("変わったプレイを保存し、読み戻せるようにすること", () => {
      rendered.setPlay((current) => ({ ...current, operation: "moved" }));
      const restored = restoreGamePlay(
        testPlayDefinition,
        pooledProblem,
        problemId,
      );

      expect(restored).toMatchObject({
        session: { startedAt },
        operation: "moved",
      });
    });

    test("クリアすると、完成演出へ進み、問題の事実を合わせた結果を返すこと", () => {
      rendered.setPlay(clearTestPlay);
      const gamePlay = rendered.result.current;

      expect(gamePlay).toMatchObject({
        status: "cleared",
        progress: "clearing",
        completedAt: clearedAt,
        elapsedMs: clearedAt - startedAt,
        result: { puzzleState: "solved", optimalMoveCount: 3 },
      });
    });
  });

  describe("完成演出の間の場合", () => {
    let result: RenderedPlay["result"];

    beforeEach(() => {
      const rendered = renderTestPlay();
      rendered.setPlay(clearTestPlay);
      result = rendered.result;
    });

    test("演出を終えると、結果を作り直さずに結果表示へ進むこと", () => {
      const { result: clearingResult } = result.current;

      act(() => result.current.completeClearAnimation());
      const { progress, result: shownResult } = result.current;

      expect(progress).toBe("result");
      expect(shownResult).toBe(clearingResult);
    });

    describe("始めたときより後の時刻の場合", () => {
      beforeEach(() => {
        vi.setSystemTime(20_000);
      });

      test("もう一度始めると、今の時刻から同じ問題のプレイ中へ戻ること", () => {
        act(() => result.current.replay());
        const gamePlay = result.current;

        expect(gamePlay).toMatchObject({
          progress: "playing",
          startedAt: 20_000,
          elapsedMs: 0,
          result: null,
        });
      });
    });
  });

  describe("別の時計で計るゲームの場合", () => {
    let result: RenderedPlay["result"];

    beforeEach(() => {
      ({ result } = renderTestPlay({
        ...testPlayDefinition,
        getClock: ({ session }) => ({ ...session, clearedAt: 11_000 }),
      }));
    });

    test("渡した時計の時刻で経過時間を返すこと", () => {
      act(() => vi.advanceTimersByTime(3_000));
      const { elapsedMs } = result.current;

      expect(elapsedMs).toBe(1_000);
    });
  });
});
