import { createProblemId, type ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import {
  getPendingMake24Digits,
  type Make24DigitTyping,
} from "@/games/make-24/play/digit-typing";
import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import {
  type Make24FormulaInput,
  writeMake24Formula,
} from "@/games/make-24/play/formula-writing";
import type {
  Make24ProblemIdentity,
  Make24SolveWorkload,
} from "@/games/make-24/problem/problem";
import type { Make24PooledProblem } from "@/games/make-24/problem/problem-pool";
import { selectMake24ProblemForDifficulty } from "@/games/make-24/problem-selection";
import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import {
  evaluateMake24Formula,
  type Make24FormulaEvaluation,
} from "@/games/make-24/puzzle/formula-reading";
import {
  calculateMake24PlayScore,
  calculateMake24SpeedScoreRule,
  type Make24PlayScore,
} from "@/games/make-24/score";
import {
  canRestartMake24Session,
  createMake24Session,
  getMake24SessionResult,
  type Make24Session,
  type Make24SessionResult,
  restartMake24Session,
  writeMake24SessionFormula,
} from "@/games/make-24/session/session";
import {
  applyPlaySession,
  completePlayClearAnimation,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  startPlaySession,
  useSessionElapsedMs,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import {
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

export type Make24Result = Make24SessionResult & {
  workload: Make24SolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: Make24PlayScore;
};

export function createMake24Result(
  sessionResult: Make24SessionResult,
  workload: Make24SolveWorkload,
): Make24Result {
  const speedRule = calculateMake24SpeedScoreRule(workload);
  const { elapsedMs } = sessionResult;
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(elapsedMs, speedRule),
    score: calculateMake24PlayScore({ elapsedMs, workload }),
  };
}

export type Make24Play = GamePlay<
  Make24Difficulty,
  Make24ProblemIdentity,
  Make24Session,
  Make24Result
> &
  RestartableGamePlay & {
    formula: Make24Formula;
    pendingDigits: string | null;
    evaluation: Make24FormulaEvaluation;
    operation: Make24FormulaOperation | null;
    write: (input: Make24FormulaInput) => void;
  };

type Make24PlayState = {
  problemIdentity: Make24ProblemIdentity;
  workload: Make24SolveWorkload;
  session: Make24Session;
  progress: GameProgress;
  digitTyping: Make24DigitTyping | null;
  operation: Make24FormulaOperation | null;
};

function createPlayState(
  { problem, identity, workload }: Make24PooledProblem,
  startedAt: number,
): Make24PlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createMake24Session(problem, startedAt),
    progress: "playing",
    digitTyping: null,
    operation: null,
  };
}

function selectProblem(
  difficulty: Make24Difficulty,
  avoidedProblemId: ProblemId | undefined,
): Make24PooledProblem {
  return selectProblemAvoiding(
    (seed) => selectMake24ProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

function applyInput(
  state: Make24PlayState,
  input: Make24FormulaInput,
  operationId: number,
  operatedAt: number,
): Make24PlayState {
  const { session, digitTyping, progress } = state;
  const written =
    progress === "playing"
      ? writeMake24Formula(
          session.problem.numbers,
          { formula: session.puzzleState, digitTyping },
          input,
        )
      : null;
  if (written === null) {
    return state;
  }
  return {
    ...applyPlaySession(
      state,
      writeMake24SessionFormula(session, written.formula, operatedAt),
    ),
    digitTyping: written.digitTyping,
    operation: { id: operationId, ...written.operation },
  };
}

export function useMake24Play(
  difficulty: Make24Difficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: Make24PooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): Make24Play {
  const [play, setPlay] = useState(() =>
    restorePlayState(
      "make-24",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ?? selectProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      { createHistoryEntry: null },
    ),
  );
  useEffect(
    () => savePlayState("make-24", playProblemId, play),
    [playProblemId, play],
  );
  const {
    session,
    progress,
    problemIdentity,
    workload,
    digitTyping,
    operation,
  } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(operation));

  const write = useCallback((input: Make24FormulaInput) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) => applyInput(current, input, operationId, operatedAt));
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => {
      const session = restartMake24Session(current.session);
      return session === current.session
        ? current
        : {
            ...applyPlaySession(current, session),
            digitTyping: null,
            operation: null,
          };
    });
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createMake24Session(current.session.problem, startedAt),
      ),
      digitTyping: null,
      operation: null,
    }));
  }, []);

  const startNewProblem = useCallback(() => {
    setPlay(
      createPlayState(
        selectProblem(difficulty, createProblemId(problemIdentity)),
        Date.now(),
      ),
    );
  }, [difficulty, problemIdentity]);

  const completeClearAnimation = useCallback(() => {
    setPlay(completePlayClearAnimation);
  }, []);

  const result = useMemo(() => {
    const sessionResult = getMake24SessionResult(session);
    return sessionResult ? createMake24Result(sessionResult, workload) : null;
  }, [session, workload]);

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
    formula: session.puzzleState,
    pendingDigits: getPendingMake24Digits(session.puzzleState, digitTyping),
    evaluation: evaluateMake24Formula(session.puzzleState),
    operation,
    canRestart: canRestartMake24Session(session),
    write,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
