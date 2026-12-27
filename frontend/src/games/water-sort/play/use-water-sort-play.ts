import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  applyPlaySession,
  completePlayClearAnimation,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";
import type { WaterSortDifficulty } from "@/games/water-sort/difficulty";
import type { WaterSortProblemIdentity } from "@/games/water-sort/problem/problem";
import type { WaterSortPooledProblem } from "@/games/water-sort/problem/problem-pool";
import { selectWaterSortBottle } from "@/games/water-sort/puzzle/bottle-selection";
import { classifyWaterSortDeadlock } from "@/games/water-sort/puzzle/deadlock";
import type { WaterSortState } from "@/games/water-sort/puzzle/state";
import {
  calculateWaterSortMoveDelta,
  calculateWaterSortPlayScore,
  calculateWaterSortSpeedScoreRule,
  type WaterSortPlayScore,
} from "@/games/water-sort/score";
import {
  applyWaterSortSessionMove,
  canRestartWaterSortSession,
  canUndoWaterSortSession,
  createWaterSortSession,
  getWaterSortSessionResult,
  restartWaterSortSession,
  undoWaterSortSession,
  type WaterSortSession,
  type WaterSortSessionResult,
} from "@/games/water-sort/session/session";

export type WaterSortOperation =
  | {
      id: number;
      type: "source-selected" | "source-deselected";
      bottleIndex: number;
    }
  | { id: number; type: "invalid"; bottleIndex: number }
  | {
      id: number;
      type: "poured";
      sourceBottleIndex: number;
      destinationBottleIndex: number;
      stateBefore: WaterSortState;
      stateAfter: WaterSortState;
      isClearingMove: boolean;
    };

export type WaterSortResult = WaterSortSessionResult & {
  optimalMoveCount: number;
  moveDelta: number;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  backtrackMoveCount: number;
  colorCount: number;
  score: WaterSortPlayScore;
};

export function createWaterSortResult(
  sessionResult: WaterSortSessionResult,
  optimalMoveCount: number,
  colorCount: number,
): WaterSortResult {
  const speedRule = calculateWaterSortSpeedScoreRule({
    optimalMoveCount,
    colorCount,
  });

  return {
    ...sessionResult,
    optimalMoveCount,
    moveDelta: calculateWaterSortMoveDelta({
      completionMoveCount: sessionResult.completionMoveCount,
      optimalMoveCount,
    }),
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    backtrackMoveCount:
      sessionResult.moveCount - sessionResult.completionMoveCount,
    colorCount,
    score: calculateWaterSortPlayScore({
      elapsedMs: sessionResult.elapsedMs,
      moveCount: sessionResult.moveCount,
      completionMoveCount: sessionResult.completionMoveCount,
      optimalMoveCount,
      colorCount,
    }),
  };
}

export type WaterSortPlay = GamePlay<
  WaterSortDifficulty,
  WaterSortProblemIdentity,
  WaterSortSession,
  WaterSortResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    state: WaterSortState;
    moveCount: number;
    undoCount: number;
    restartCount: number;
    optimalMoveCount: number;
    isDeadlocked: boolean;
    sourceBottleIndex: number | null;
    operation: WaterSortOperation | null;
    selectBottle: (bottleIndex: number) => void;
  };

type WaterSortPlayState = {
  session: WaterSortSession;
  sourceBottleIndex: number | null;
  problemIdentity: WaterSortProblemIdentity;
  optimalMoveCount: number;
  progress: GameProgress;
  operation: WaterSortOperation | null;
};

function createPlayState(
  { problem, identity, optimalMoveCount }: WaterSortPooledProblem,
  startedAt: number,
): WaterSortPlayState {
  return {
    session: createWaterSortSession(problem, startedAt),
    problemIdentity: identity,
    optimalMoveCount,
    sourceBottleIndex: null,
    progress: "playing",
    operation: null,
  };
}

const waterSortPlayDefinition = defineGamePlay({
  gameId: "water-sort",
  createState: createPlayState,
  createHistoryEntry: (session) => session.puzzleState,
  replay: createReplay<WaterSortPlayState>(createWaterSortSession, {
    sourceBottleIndex: null,
    operation: null,
  }),
  getSessionResult: getWaterSortSessionResult,
  createResult: (sessionResult, { problemIdentity, optimalMoveCount }) =>
    createWaterSortResult(
      sessionResult,
      optimalMoveCount,
      problemIdentity.conditions.colorCount,
    ),
});

export function useWaterSortPlay(
  difficulty: WaterSortDifficulty,
  pooledProblem: WaterSortPooledProblem,
  problemId: ProblemId,
): WaterSortPlay {
  const [play, setPlay] = useState<WaterSortPlayState>(() => ({
    ...restoreGamePlay(waterSortPlayDefinition, pooledProblem, problemId),
    // 遊び方などから戻ったときに、最後の操作の動きをもう一度見せない。
    operation: null,
  }));
  const gamePlay = useGamePlay(waterSortPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, optimalMoveCount } = play;
  const nextOperationId = useRef(0);

  const selectBottle = useCallback((bottleIndex: number) => {
    const selectedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) => {
      const { session } = current;
      if (current.progress !== "playing" || !session.puzzleState[bottleIndex]) {
        return current;
      }

      const selection = selectWaterSortBottle(
        session.puzzleState,
        current.sourceBottleIndex,
        bottleIndex,
      );
      if (selection.type !== "pour") {
        return {
          ...current,
          sourceBottleIndex:
            selection.type === "invalid"
              ? current.sourceBottleIndex
              : selection.type === "source-selected"
                ? bottleIndex
                : null,
          operation: { id: operationId, ...selection },
        };
      }

      const { move } = selection;
      const nextSession = applyWaterSortSessionMove(session, move, selectedAt);
      return {
        ...applyPlaySession(current, nextSession),
        sourceBottleIndex: null,
        operation: {
          id: operationId,
          type: "poured",
          ...move,
          stateBefore: session.puzzleState,
          stateAfter: nextSession.puzzleState,
          isClearingMove: nextSession.status === "cleared",
        },
      };
    });
  }, []);

  const undo = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        undoWaterSortSession(current.session),
      );
      return next === current
        ? current
        : { ...next, sourceBottleIndex: null, operation: null };
    });
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        restartWaterSortSession(current.session),
      );
      return next === current
        ? current
        : { ...next, sourceBottleIndex: null, operation: null };
    });
  }, []);

  const completeClearAnimation = useCallback(() => {
    setPlay((current) => {
      const next = completePlayClearAnimation(current);
      return next === current ? current : { ...next, operation: null };
    });
  }, []);

  const isDeadlocked = useMemo(
    () =>
      session.status === "playing" &&
      classifyWaterSortDeadlock(session.puzzleState) === "deadlocked",
    [session.status, session.puzzleState],
  );

  return {
    ...gamePlay,
    state: session.puzzleState,
    moveCount: session.moveCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    optimalMoveCount,
    canUndo: canUndoWaterSortSession(session),
    canRestart: canRestartWaterSortSession(session),
    isDeadlocked,
    sourceBottleIndex: play.sourceBottleIndex,
    operation: play.operation,
    selectBottle,
    undo,
    restart,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
