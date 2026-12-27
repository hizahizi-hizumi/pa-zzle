import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  applyPlaySession,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import type { ReflectionDifficulty } from "@/games/reflection/difficulty";
import type {
  ReflectionProblemIdentity,
  ReflectionSolveWorkload,
} from "@/games/reflection/problem/problem";
import type {
  ReflectionPooledProblem,
  ReflectionProblemPoolReference,
} from "@/games/reflection/problem/problem-pool";
import type {
  ReflectionBoard,
  ReflectionInventory,
  ReflectionPiece,
} from "@/games/reflection/puzzle/board";
import {
  type ReflectionClue,
  type ReflectionEntry,
  type ReflectionLaserTrace,
  traceReflectionLaser,
} from "@/games/reflection/puzzle/laser";
import {
  calculateReflectionPlayScore,
  calculateReflectionSpeedScoreRule,
  type ReflectionPlayScore,
} from "@/games/reflection/score";
import {
  canRestartReflectionSession,
  clearReflectionSessionSelection,
  createReflectionSession,
  getReflectionSessionResult,
  getReflectionSessionStock,
  type ReflectionSelection,
  type ReflectionSession,
  type ReflectionSessionResult,
  removeReflectionSessionPiece,
  restartReflectionSession,
  tapReflectionSessionCell,
  tapReflectionSessionClue,
  tapReflectionSessionStock,
} from "@/games/reflection/session/session";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

export type ReflectionLaserView = {
  entry: ReflectionEntry;
  trace: ReflectionLaserTrace;
};

export type ReflectionOperation = { id: number; type: "piece-placed" };

export type ReflectionResult = ReflectionSessionResult & {
  workload: ReflectionSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: ReflectionPlayScore;
};

export type ReflectionPlay = GamePlay<
  ReflectionDifficulty,
  ReflectionProblemIdentity,
  ReflectionSession,
  ReflectionResult
> &
  RestartableGamePlay & {
    poolReference: ReflectionProblemPoolReference;
    board: ReflectionBoard;
    clues: readonly ReflectionClue[];
    inventory: ReflectionInventory;
    stock: ReflectionInventory;
    selection: ReflectionSelection | null;
    laser: ReflectionLaserView | null;
    operation: ReflectionOperation | null;
    selectStockPiece: (piece: ReflectionPiece) => void;
    selectCell: (cellIndex: number) => void;
    selectClue: (entry: ReflectionEntry) => void;
    removePiece: (cellIndex: number) => void;
    clearSelection: () => void;
  };

type ReflectionPlayState = {
  session: ReflectionSession;
  progress: GameProgress;
  problemIdentity: ReflectionProblemIdentity;
  poolReference: ReflectionProblemPoolReference;
  workload: ReflectionSolveWorkload;
  operation: ReflectionOperation | null;
};

function createPlayState(
  { problem, identity, poolReference, workload }: ReflectionPooledProblem,
  startedAt: number,
): ReflectionPlayState {
  return {
    session: createReflectionSession(problem, startedAt),
    progress: "playing",
    problemIdentity: identity,
    poolReference,
    workload,
    operation: null,
  };
}

function countPlacedPieces(board: ReflectionBoard): number {
  return board.cells.filter((cell) => cell !== null).length;
}

export function createReflectionOperation(
  id: number,
  previous: ReflectionSession,
  next: ReflectionSession,
): ReflectionOperation | null {
  if (
    next.puzzleState === previous.puzzleState ||
    countPlacedPieces(next.puzzleState) <
      countPlacedPieces(previous.puzzleState)
  ) {
    return null;
  }
  return { id, type: "piece-placed" };
}

export function createReflectionResult(
  sessionResult: ReflectionSessionResult,
  workload: ReflectionSolveWorkload,
): ReflectionResult {
  const speedRule = calculateReflectionSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateReflectionPlayScore({
      elapsedMs: sessionResult.elapsedMs,
      workload,
    }),
  };
}

const reflectionPlayDefinition = defineGamePlay({
  gameId: "reflection",
  createState: createPlayState,
  createHistoryEntry: null,
  replay: createReplay<ReflectionPlayState>(createReflectionSession, {
    operation: null,
  }),
  getSessionResult: getReflectionSessionResult,
  createResult: (sessionResult, { workload }) =>
    createReflectionResult(sessionResult, workload),
});

export function useReflectionPlay(
  difficulty: ReflectionDifficulty,
  pooledProblem: ReflectionPooledProblem,
  problemId: ProblemId,
): ReflectionPlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(reflectionPlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(reflectionPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const updateSession = useCallback(
    (update: (current: ReflectionSession) => ReflectionSession) => {
      const operationId = nextOperationId.current++;
      setPlay((current) => {
        const next = applyPlaySession(current, update(current.session));
        return next === current
          ? current
          : {
              ...next,
              operation: createReflectionOperation(
                operationId,
                current.session,
                next.session,
              ),
            };
      });
    },
    [],
  );

  const selectStockPiece = useCallback(
    (piece: ReflectionPiece) => {
      const operatedAt = Date.now();
      updateSession((current) =>
        tapReflectionSessionStock(current, piece, operatedAt),
      );
    },
    [updateSession],
  );

  const selectCell = useCallback(
    (cellIndex: number) => {
      const operatedAt = Date.now();
      updateSession((current) =>
        tapReflectionSessionCell(current, cellIndex, operatedAt),
      );
    },
    [updateSession],
  );

  const selectClue = useCallback(
    (entry: ReflectionEntry) => {
      updateSession((current) => tapReflectionSessionClue(current, entry));
    },
    [updateSession],
  );

  const removePiece = useCallback(
    (cellIndex: number) => {
      const operatedAt = Date.now();
      updateSession((current) =>
        removeReflectionSessionPiece(current, cellIndex, operatedAt),
      );
    },
    [updateSession],
  );

  const clearSelection = useCallback(() => {
    updateSession(clearReflectionSessionSelection);
  }, [updateSession]);

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        restartReflectionSession(current.session),
      );
      return next === current ? current : { ...next, operation: null };
    });
  }, []);

  const stock = useMemo(() => getReflectionSessionStock(session), [session]);
  const laser = useMemo<ReflectionLaserView | null>(() => {
    const entry = session.laserEntry;
    return entry
      ? { entry, trace: traceReflectionLaser(session.puzzleState, entry) }
      : null;
  }, [session.laserEntry, session.puzzleState]);

  return {
    ...gamePlay,
    poolReference: play.poolReference,
    board: session.puzzleState,
    clues: session.problem.clues,
    inventory: session.problem.inventory,
    stock,
    selection: session.selection,
    laser,
    operation: play.operation,
    canRestart: canRestartReflectionSession(session),
    selectStockPiece,
    selectCell,
    selectClue,
    removePiece,
    clearSelection,
    restart,
  };
}

export const _private = { createPlayState };
