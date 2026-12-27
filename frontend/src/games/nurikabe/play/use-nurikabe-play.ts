import { createProblemId, type ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import {
  type NurikabeOperation,
  operateNurikabeStrokeEnd,
  operateNurikabeStrokeExtension,
  operateNurikabeStrokeStart,
} from "@/games/nurikabe/play/stroke-operation";
import { useNurikabeNoticeClock } from "@/games/nurikabe/play/use-nurikabe-notice-clock";
import type {
  NurikabeProblemIdentity,
  NurikabeSolveWorkload,
} from "@/games/nurikabe/problem/problem";
import type { NurikabePooledProblem } from "@/games/nurikabe/problem/problem-pool";
import { selectNurikabeProblemForDifficulty } from "@/games/nurikabe/problem-selection";
import type { NurikabeCycleDirection } from "@/games/nurikabe/puzzle/transitions";
import {
  calculateNurikabePlayScore,
  calculateNurikabeSpeedScoreRule,
  type NurikabePlayScore,
} from "@/games/nurikabe/score";
import {
  cancelNurikabeSessionStroke,
  canRestartNurikabeSession,
  canUndoNurikabeSession,
  createNurikabeSession,
  getNurikabeSessionCellViews,
  getNurikabeSessionResult,
  getNurikabeSessionSeaErasureCount,
  type NurikabeCellView,
  type NurikabeSession,
  type NurikabeSessionResult,
  restartNurikabeSession,
  undoNurikabeSession,
} from "@/games/nurikabe/session/session";
import {
  applyPlaySession,
  completePlayClearAnimation,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  startPlaySession,
  type UndoableGamePlay,
  useSessionElapsedMs,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import {
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

export type NurikabeResult = NurikabeSessionResult & {
  workload: NurikabeSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: NurikabePlayScore;
};

export function createNurikabeResult(
  sessionResult: NurikabeSessionResult,
  workload: NurikabeSolveWorkload,
): NurikabeResult {
  const speedRule = calculateNurikabeSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateNurikabePlayScore({ ...sessionResult, workload }),
  };
}

export type NurikabePlay = GamePlay<
  NurikabeDifficulty,
  NurikabeProblemIdentity,
  NurikabeSession,
  NurikabeResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    width: number;
    height: number;
    cells: NurikabeCellView[];
    seaErasureCount: number;
    operation: NurikabeOperation | null;
    startStroke: (cellIndex: number, direction: NurikabeCycleDirection) => void;
    extendStroke: (enteredCellIndices: readonly number[]) => void;
    endStroke: () => void;
    cancelStroke: () => void;
  };

type NurikabePlayState = {
  problemIdentity: NurikabeProblemIdentity;
  workload: NurikabeSolveWorkload;
  session: NurikabeSession;
  progress: GameProgress;
  operation: NurikabeOperation | null;
};

function createPlayState(
  { problem, identity, workload }: NurikabePooledProblem,
  startedAt: number,
): NurikabePlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createNurikabeSession(problem, startedAt),
    progress: "playing",
    operation: null,
  };
}

function applyOperation(
  state: NurikabePlayState,
  {
    session,
    operation,
  }: { session: NurikabeSession; operation: NurikabeOperation | null },
): NurikabePlayState {
  const next = applyPlaySession(state, session);
  return operation === null ? next : { ...next, operation };
}

function selectProblem(
  difficulty: NurikabeDifficulty,
  avoidedProblemId: ProblemId | undefined,
): NurikabePooledProblem {
  return selectProblemAvoiding(
    (seed) => selectNurikabeProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

function clearOperationIfChanged(
  current: NurikabePlayState,
  next: NurikabePlayState,
): NurikabePlayState {
  return next === current ? current : { ...next, operation: null };
}

/**
 * 問題集から引けない記録を再プレイできないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
 */
export function useNurikabePlay(
  difficulty: NurikabeDifficulty,
  initialProblem?: NurikabePooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): NurikabePlay {
  const [play, setPlay] = useState(() =>
    restorePlayState(
      "nurikabe",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ?? selectProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      { createHistoryEntry: (session) => session.puzzleState },
    ),
  );
  useEffect(
    () => savePlayState("nurikabe", playProblemId, play),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const startStroke = useCallback(
    (cellIndex: number, direction: NurikabeCycleDirection) => {
      const operatedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) => {
        if (current.progress !== "playing") {
          return current;
        }
        return applyOperation(
          current,
          operateNurikabeStrokeStart(
            current.session,
            cellIndex,
            direction,
            operatedAt,
            operationId,
          ),
        );
      });
    },
    [],
  );

  const extendStroke = useCallback((enteredCellIndices: readonly number[]) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      current.progress === "playing"
        ? applyOperation(
            current,
            operateNurikabeStrokeExtension(
              current.session,
              enteredCellIndices,
              operatedAt,
              operationId,
            ),
          )
        : current,
    );
  }, []);

  const endStroke = useCallback(() => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      current.progress === "playing"
        ? applyOperation(
            current,
            operateNurikabeStrokeEnd(current.session, operatedAt, operationId),
          )
        : current,
    );
  }, []);

  const cancelStroke = useCallback(() => {
    setPlay((current) =>
      applyPlaySession(current, cancelNurikabeSessionStroke(current.session)),
    );
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      clearOperationIfChanged(
        current,
        applyPlaySession(current, undoNurikabeSession(current.session)),
      ),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      clearOperationIfChanged(
        current,
        applyPlaySession(current, restartNurikabeSession(current.session)),
      ),
    );
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createNurikabeSession(current.session.problem, startedAt),
      ),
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

  const noticeClock = useNurikabeNoticeClock(session);
  const cells = useMemo(
    () => getNurikabeSessionCellViews(session, noticeClock),
    [session, noticeClock],
  );

  const result = useMemo(() => {
    const sessionResult = getNurikabeSessionResult(session);
    return sessionResult ? createNurikabeResult(sessionResult, workload) : null;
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
    width: session.puzzleState.width,
    height: session.puzzleState.height,
    cells,
    seaErasureCount: getNurikabeSessionSeaErasureCount(session),
    operation: play.operation,
    canUndo: canUndoNurikabeSession(session),
    canRestart: canRestartNurikabeSession(session),
    startStroke,
    extendStroke,
    endStroke,
    cancelStroke,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
