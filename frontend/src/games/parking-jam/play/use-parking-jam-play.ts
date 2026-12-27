import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useRef, useState } from "react";
import type { ParkingJamDifficulty } from "@/games/parking-jam/difficulty";
import type {
  ParkingJamIdentifiedProblem,
  ParkingJamProblemIdentity,
} from "@/games/parking-jam/problem/problem";
import {
  createParkingJamInitialState,
  type ParkingJamBoard,
  type ParkingJamDirection,
  type ParkingJamState,
  type ParkingJamVehicleId,
} from "@/games/parking-jam/puzzle/board";
import { listParkingJamLegalMoves } from "@/games/parking-jam/puzzle/rules";
import {
  calculateParkingJamPlayScore,
  calculateParkingJamSpeedScoreRule,
  type ParkingJamPlayScore,
  type ParkingJamSpeedReference,
} from "@/games/parking-jam/score";
import {
  attemptParkingJamSessionMove,
  canRestartParkingJamSession,
  canUndoParkingJamSession,
  createParkingJamSession,
  getParkingJamSessionResult,
  type ParkingJamSession,
  type ParkingJamSessionResult,
  restartParkingJamSession,
  undoParkingJamSession,
} from "@/games/parking-jam/session/session";
import {
  applyPlaySession,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

export type ParkingJamOperation = {
  id: number;
  type: "blocked" | "exited";
  vehicleId: ParkingJamVehicleId;
  direction: ParkingJamDirection;
};

export type ParkingJamResult = ParkingJamSessionResult & {
  speedReference: ParkingJamSpeedReference;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: ParkingJamPlayScore;
};

export function createParkingJamResult(
  sessionResult: ParkingJamSessionResult,
  speedReference: ParkingJamSpeedReference,
): ParkingJamResult {
  const speedRule = calculateParkingJamSpeedScoreRule(speedReference);
  return {
    ...sessionResult,
    speedReference,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateParkingJamPlayScore({
      speedReference,
      elapsedMs: sessionResult.elapsedMs,
      failedMoveCount: sessionResult.failedMoveCount,
      undoCount: sessionResult.undoCount,
      restartCount: sessionResult.restartCount,
    }),
  };
}

export type ParkingJamPlay = GamePlay<
  ParkingJamDifficulty,
  ParkingJamProblemIdentity,
  ParkingJamSession,
  ParkingJamResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    board: ParkingJamBoard;
    state: ParkingJamState;
    selectedVehicleId: ParkingJamVehicleId | null;
    operation: ParkingJamOperation | null;
    moveAttemptCount: number;
    successfulMoveCount: number;
    failedMoveCount: number;
    undoCount: number;
    restartCount: number;
    selectVehicle: (vehicleId: ParkingJamVehicleId) => void;
    attemptMove: (
      vehicleId: ParkingJamVehicleId,
      direction: ParkingJamDirection,
    ) => void;
  };

type ParkingJamPlayState = {
  session: ParkingJamSession;
  problemIdentity: ParkingJamProblemIdentity;
  speedReference: ParkingJamSpeedReference;
  selectedVehicleId: ParkingJamVehicleId | null;
  operation: ParkingJamOperation | null;
  progress: GameProgress;
};

function getSpeedReference(board: ParkingJamBoard): ParkingJamSpeedReference {
  const initialLegalVehicleIds = new Set(
    listParkingJamLegalMoves(board, createParkingJamInitialState(board)).map(
      (move) => move.vehicleId,
    ),
  );
  return {
    vehicleCount: board.vehicles.length,
    initialBlockedVehicleCount:
      board.vehicles.length - initialLegalVehicleIds.size,
  };
}

function createPlayState(
  { problem, identity }: ParkingJamIdentifiedProblem,
  startedAt: number,
): ParkingJamPlayState {
  return {
    session: createParkingJamSession(problem, startedAt),
    problemIdentity: identity,
    speedReference: getSpeedReference(problem.board),
    selectedVehicleId: null,
    operation: null,
    progress: "playing",
  };
}

const parkingJamPlayDefinition = defineGamePlay({
  gameId: "parking-jam",
  createState: createPlayState,
  createHistoryEntry: (session) => session.puzzleState,
  replay: createReplay<ParkingJamPlayState>(createParkingJamSession, {
    selectedVehicleId: null,
    operation: null,
  }),
  getSessionResult: getParkingJamSessionResult,
  createResult: (sessionResult, { speedReference }) =>
    createParkingJamResult(sessionResult, speedReference),
});

export function useParkingJamPlay(
  difficulty: ParkingJamDifficulty,
  pooledProblem: ParkingJamIdentifiedProblem,
  problemId: ProblemId,
): ParkingJamPlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(parkingJamPlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(parkingJamPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const selectVehicle = useCallback((vehicleId: ParkingJamVehicleId) => {
    setPlay((current) => {
      if (
        current.session.status !== "playing" ||
        !current.session.puzzleState.remainingVehicleIds.includes(vehicleId)
      ) {
        return current;
      }

      return {
        ...current,
        selectedVehicleId:
          current.selectedVehicleId === vehicleId ? null : vehicleId,
        operation: null,
      };
    });
  }, []);

  const attemptMove = useCallback(
    (vehicleId: ParkingJamVehicleId, direction: ParkingJamDirection) => {
      const attemptedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) => {
        const attempt = attemptParkingJamSessionMove(
          current.session,
          { vehicleId, direction },
          attemptedAt,
        );
        if (attempt.outcome === "ignored") return current;

        return {
          ...applyPlaySession(current, attempt.session),
          selectedVehicleId:
            attempt.outcome === "exited" ? null : current.selectedVehicleId,
          operation: {
            id: operationId,
            type: attempt.outcome,
            vehicleId,
            direction,
          },
        };
      });
    },
    [],
  );

  const undo = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        undoParkingJamSession(current.session),
      );
      return next === current
        ? current
        : { ...next, selectedVehicleId: null, operation: null };
    });
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        restartParkingJamSession(current.session),
      );
      return next === current
        ? current
        : { ...next, selectedVehicleId: null, operation: null };
    });
  }, []);

  return {
    ...gamePlay,
    board: session.problem.board,
    state: session.puzzleState,
    selectedVehicleId: play.selectedVehicleId,
    operation: play.operation,
    moveAttemptCount: session.moveAttemptCount,
    successfulMoveCount: session.successfulMoveCount,
    failedMoveCount: session.failedMoveCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    canUndo: canUndoParkingJamSession(session),
    canRestart: canRestartParkingJamSession(session),
    selectVehicle,
    attemptMove,
    undo,
    restart,
  };
}

export const _private = { createPlayState, getSpeedReference };
