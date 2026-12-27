import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useRef, useState } from "react";
import type { PackingPuzzleDifficulty } from "@/games/packing-puzzle/difficulty";
import {
  describePackingPuzzleOperation,
  type PackingPuzzleAction,
  type PackingPuzzleOperation,
} from "@/games/packing-puzzle/play/operation";
import type { PackingPuzzleProblemIdentity } from "@/games/packing-puzzle/problem/problem";
import type { PackingPuzzlePooledProblem } from "@/games/packing-puzzle/problem/problem-pool";
import type { PackingPuzzleWorkload } from "@/games/packing-puzzle/problem/workload";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  calculatePackingPuzzlePlayScore,
  calculatePackingPuzzleSpeedScoreRule,
  calculatePackingPuzzleTimeDeltaMs,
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
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import type { SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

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
  const { elapsedMs } = sessionResult;
  return {
    ...sessionResult,
    workload,
    speedRule: calculatePackingPuzzleSpeedScoreRule(workload),
    timeDeltaMs: calculatePackingPuzzleTimeDeltaMs({ elapsedMs, workload }),
    score: calculatePackingPuzzlePlayScore({ elapsedMs, workload }),
  };
}

export type PackingPuzzlePlay = GamePlay<
  PackingPuzzleDifficulty,
  PackingPuzzleProblemIdentity,
  PackingPuzzleSession,
  PackingPuzzleResult
> &
  RestartableGamePlay & {
    operation: PackingPuzzleOperation | null;
    tapPiece: (pieceIndex: number) => void;
    dropPiece: (pieceIndex: number, position: PackingPuzzleCell | null) => void;
  };

type PackingPuzzlePlayState = {
  problemIdentity: PackingPuzzleProblemIdentity;
  workload: PackingPuzzleWorkload;
  session: PackingPuzzleSession;
  progress: GameProgress;
  operation: PackingPuzzleOperation | null;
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
    operation: null,
  };
}

function applyAction(
  state: PackingPuzzlePlayState,
  action: PackingPuzzleAction,
  operationId: number,
  operatedAt: number,
): PackingPuzzlePlayState {
  if (state.progress !== "playing") {
    return state;
  }
  const { session } = state;
  const operation = describePackingPuzzleOperation(
    session.problem,
    session.puzzleState,
    action,
  );
  const next = applyPlaySession(
    state,
    action.type === "tap"
      ? tapPackingPuzzleSessionPiece(session, action.pieceIndex, operatedAt)
      : dropPackingPuzzleSessionPiece(
          session,
          action.pieceIndex,
          action.position,
          operatedAt,
        ),
  );
  // 盤面が変わらない操作（置けない所で離すなど）も、成り立たなかったことを知らせる。
  return operation === null
    ? next
    : { ...next, operation: { ...operation, id: operationId } };
}

const packingPuzzlePlayDefinition = defineGamePlay({
  gameId: "packing-puzzle",
  createState: createPlayState,
  createHistoryEntry: null,
  replay: createReplay<PackingPuzzlePlayState>(createPackingPuzzleSession, {
    operation: null,
  }),
  getSessionResult: getPackingPuzzleSessionResult,
  createResult: (sessionResult, { workload }) =>
    createPackingPuzzleResult(sessionResult, workload),
});

export function usePackingPuzzlePlay(
  difficulty: PackingPuzzleDifficulty,
  pooledProblem: PackingPuzzlePooledProblem,
  problemId: ProblemId,
): PackingPuzzlePlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(packingPuzzlePlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(packingPuzzlePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;

  const nextOperationId = useRef(getNextOperationId(play.operation));

  const perform = useCallback((action: PackingPuzzleAction) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) => applyAction(current, action, operationId, operatedAt));
  }, []);

  const tapPiece = useCallback(
    (pieceIndex: number) => perform({ type: "tap", pieceIndex }),
    [perform],
  );

  const dropPiece = useCallback(
    (pieceIndex: number, position: PackingPuzzleCell | null) =>
      perform({ type: "drop", pieceIndex, position }),
    [perform],
  );

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        restartPackingPuzzleSession(current.session),
      );
      return next === current ? current : { ...next, operation: null };
    });
  }, []);

  return {
    ...gamePlay,
    operation: play.operation,
    canRestart: canRestartPackingPuzzleSession(session),
    tapPiece,
    dropPiece,
    restart,
  };
}

export const _private = { createPlayState };
