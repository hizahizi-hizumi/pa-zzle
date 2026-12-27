import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
} from "react";
import {
  completePlayClearAnimation,
  type GamePlay,
  startPlaySession,
  useSessionElapsedMs,
} from "@/games/play";
import {
  type PersistablePlayState,
  type PlayStateReading,
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import type { GameSession, SessionTiming } from "@/games/session";

type SessionClock = SessionTiming &
  Pick<GameSession<unknown, unknown>, "status">;

export type GamePlayDefinition<
  PooledProblem,
  State extends PersistablePlayState,
  SessionResult,
  Result,
> = PlayStateReading<State> & {
  gameId: string;
  createState: (pooledProblem: PooledProblem, startedAt: number) => State;
  /** `createReplay` で作る。 */
  replay: (current: State, startedAt: number) => State;
  /** 渡さなければセッションの時刻で計る。 */
  getClock?: (play: State) => SessionClock;
  getSessionResult: (session: State["session"]) => SessionResult | null;
  /** `play` からは、遊んでいる間に変わらない問題の事実だけを読む。 */
  createResult: (sessionResult: SessionResult, play: State) => Result;
};

/** 描画ごとに作り直さないよう、モジュールの直下で呼ぶ。 */
export function defineGamePlay<
  PooledProblem,
  State extends PersistablePlayState,
  SessionResult,
  Result,
>(
  definition: GamePlayDefinition<PooledProblem, State, SessionResult, Result>,
): GamePlayDefinition<PooledProblem, State, SessionResult, Result> {
  return definition;
}

/** 同じ問題の新しいセッションで始め、`reset` の項目を書いた値に戻す。書かない項目は今の値のまま残る。 */
export function createReplay<State extends PersistablePlayState>(
  createSession: (
    problem: State["session"]["problem"],
    startedAt: number,
  ) => State["session"],
  reset: Partial<Omit<State, keyof PersistablePlayState>>,
): (current: State, startedAt: number) => State {
  return (current, startedAt) => ({
    ...startPlaySession(
      current,
      createSession(current.session.problem, startedAt),
    ),
    ...reset,
  });
}

/** 保存した途中のプレイを読み戻す。無いか読めなければ、渡した問題を始めた状態を返す。 */
export function restoreGamePlay<
  PooledProblem,
  State extends PersistablePlayState,
  SessionResult,
  Result,
>(
  definition: GamePlayDefinition<PooledProblem, State, SessionResult, Result>,
  pooledProblem: PooledProblem,
  problemId: ProblemId,
): State {
  return restorePlayState(
    definition.gameId,
    problemId,
    () => definition.createState(pooledProblem, Date.now()),
    definition,
  );
}

type HeldGamePlay<Difficulty, State> = {
  difficulty: Difficulty;
  problemId: ProblemId;
  play: State;
  setPlay: Dispatch<SetStateAction<State>>;
};

/** `restoreGamePlay` で始めた state を渡す。変わるたびに途中のプレイとして保存する。 */
export function useGamePlay<
  Difficulty,
  PooledProblem,
  State extends PersistablePlayState,
  SessionResult,
  Result,
>(
  definition: GamePlayDefinition<PooledProblem, State, SessionResult, Result>,
  { difficulty, problemId, play, setPlay }: HeldGamePlay<Difficulty, State>,
): GamePlay<Difficulty, State["problemIdentity"], State["session"], Result> {
  const { session, problemIdentity, progress } = play;

  useEffect(
    () => savePlayState(definition.gameId, problemId, play, definition.codec),
    [definition, problemId, play],
  );

  const elapsedMs = useSessionElapsedMs(definition.getClock?.(play) ?? session);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => definition.replay(current, startedAt));
  }, [definition, setPlay]);

  const completeClearAnimation = useCallback(() => {
    setPlay(completePlayClearAnimation);
  }, [setPlay]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 結果を作り直すと記録も作り直されるので、演出の終わりなど、セッションの変わらない `play` の変化では作り直さない。
  const result = useMemo(() => {
    const sessionResult = definition.getSessionResult(session);
    return sessionResult === null
      ? null
      : definition.createResult(sessionResult, play);
  }, [definition, session]);

  return {
    difficulty,
    problemIdentity,
    session,
    status: session.status,
    progress,
    startedAt: session.startedAt,
    completedAt: session.clearedAt,
    elapsedMs,
    result,
    replay,
    completeClearAnimation,
  };
}
