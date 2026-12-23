import { useCallback, useEffect, useMemo, useState } from "react";
import type { PackingPuzzleDifficulty } from "@/games/packing-puzzle/difficulty";
import type { PackingPuzzleProblemIdentity } from "@/games/packing-puzzle/problem/problem";
import type { PackingPuzzlePooledProblem } from "@/games/packing-puzzle/problem/problem-pool";
import type { PackingPuzzleWorkload } from "@/games/packing-puzzle/problem/workload";
import { selectPackingPuzzleProblemForDifficulty } from "@/games/packing-puzzle/problem-selection";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  calculatePackingPuzzlePlayScore,
  calculatePackingPuzzleSpeedScoreRule,
  type PackingPuzzlePlayScore,
} from "@/games/packing-puzzle/score";
import {
  canRestartPackingPuzzleSession,
  createPackingPuzzleSession,
  dropPackingPuzzleSessionPiece,
  getPackingPuzzleSessionResult,
  type PackingPuzzleSession,
  type PackingPuzzleSessionResult,
  restartPackingPuzzleSession,
  tapPackingPuzzleSessionPiece,
} from "@/games/packing-puzzle/session/session";
import {
  applyPlaySession,
  completePlayClearAnimation,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  startPlaySession,
  useSessionElapsedMs,
} from "@/games/play";
import {
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

export type PackingPuzzleResult = PackingPuzzleSessionResult & {
  workload: PackingPuzzleWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: PackingPuzzlePlayScore;
};

export function createPackingPuzzleResult(
  sessionResult: PackingPuzzleSessionResult,
  workload: PackingPuzzleWorkload,
): PackingPuzzleResult {
  const speedRule = calculatePackingPuzzleSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculatePackingPuzzlePlayScore({
      elapsedMs: sessionResult.elapsedMs,
      workload,
    }),
  };
}

export type PackingPuzzlePlay = GamePlay<
  PackingPuzzleDifficulty,
  PackingPuzzleProblemIdentity,
  PackingPuzzleSession,
  PackingPuzzleResult
> &
  RestartableGamePlay & {
    tapPiece: (pieceIndex: number) => void;
    dropPiece: (pieceIndex: number, position: PackingPuzzleCell) => void;
  };

type PackingPuzzlePlayState = {
  problemIdentity: PackingPuzzleProblemIdentity;
  workload: PackingPuzzleWorkload;
  session: PackingPuzzleSession;
  progress: GameProgress;
};

function createPlayState(
  { problem, identity, workload }: PackingPuzzlePooledProblem,
  startedAt: number,
): PackingPuzzlePlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createPackingPuzzleSession(problem, startedAt),
    progress: "playing",
  };
}

function selectProblem(
  difficulty: PackingPuzzleDifficulty,
  avoidedProblemId: ProblemId | undefined,
): PackingPuzzlePooledProblem {
  return selectProblemAvoiding(
    (seed) => selectPackingPuzzleProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

export function usePackingPuzzlePlay(
  difficulty: PackingPuzzleDifficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: PackingPuzzlePooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): PackingPuzzlePlay {
  const [play, setPlay] = useState(() =>
    restorePlayState("packing-puzzle", playProblemId, () =>
      createPlayState(
        initialProblem ?? selectProblem(difficulty, avoidedProblemId),
        Date.now(),
      ),
    ),
  );
  useEffect(
    () => savePlayState("packing-puzzle", playProblemId, play),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload } = play;
  const elapsedMs = useSessionElapsedMs(session);

  const tapPiece = useCallback((pieceIndex: number) => {
    const operatedAt = Date.now();
    setPlay((current) =>
      applyPlaySession(
        current,
        tapPackingPuzzleSessionPiece(current.session, pieceIndex, operatedAt),
      ),
    );
  }, []);

  const dropPiece = useCallback(
    (pieceIndex: number, position: PackingPuzzleCell) => {
      const operatedAt = Date.now();
      setPlay((current) =>
        applyPlaySession(
          current,
          dropPackingPuzzleSessionPiece(
            current.session,
            pieceIndex,
            position,
            operatedAt,
          ),
        ),
      );
    },
    [],
  );

  const restart = useCallback(() => {
    setPlay((current) =>
      applyPlaySession(current, restartPackingPuzzleSession(current.session)),
    );
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) =>
      startPlaySession(
        current,
        createPackingPuzzleSession(current.session.problem, startedAt),
      ),
    );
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
    const sessionResult = getPackingPuzzleSessionResult(session);
    return sessionResult
      ? createPackingPuzzleResult(sessionResult, workload)
      : null;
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
    canRestart: canRestartPackingPuzzleSession(session),
    tapPiece,
    dropPiece,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
