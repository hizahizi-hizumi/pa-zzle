import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useRef, useState } from "react";
import {
  applyPlaySession,
  type GamePlay,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import type { ShikakuDifficulty } from "@/games/shikaku/difficulty";
import {
  type ShikakuOperation,
  type ShikakuPlayState,
  shikakuPlayStateCodec,
} from "@/games/shikaku/play/shikaku-play-state";
import type {
  ShikakuProblemIdentity,
  ShikakuSolveWorkload,
} from "@/games/shikaku/problem/problem";
import type { ShikakuPooledProblem } from "@/games/shikaku/problem/problem-pool";
import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import { findRemovedShikakuRectangle } from "@/games/shikaku/puzzle/transitions";
import {
  calculateShikakuPlayScore,
  calculateShikakuSpeedScoreRule,
  type ShikakuPlayScore,
} from "@/games/shikaku/score";
import {
  canRestartShikakuSession,
  canUndoShikakuSession,
  createShikakuSession,
  drawShikakuSessionRectangle,
  getShikakuSessionResult,
  removeShikakuSessionRectangle,
  restartShikakuSession,
  type ShikakuSession,
  type ShikakuSessionResult,
  undoShikakuSession,
} from "@/games/shikaku/session/session";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

export type ShikakuResult = ShikakuSessionResult & {
  workload: ShikakuSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: ShikakuPlayScore;
};

export function createShikakuResult(
  sessionResult: ShikakuSessionResult,
  workload: ShikakuSolveWorkload,
): ShikakuResult {
  const speedRule = calculateShikakuSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateShikakuPlayScore({ ...sessionResult, workload }),
  };
}

export type ShikakuPlay = GamePlay<
  ShikakuDifficulty,
  ShikakuProblemIdentity,
  ShikakuSession,
  ShikakuResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    rectangles: readonly ShikakuDrawnRectangle[];
    operation: ShikakuOperation | null;
    drawRectangle: (rectangle: ShikakuRectangle) => void;
    removeRectangle: (cellIndex: number) => void;
  };

function createPlayState(
  { problem, identity, workload }: ShikakuPooledProblem,
  startedAt: number,
): ShikakuPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createShikakuSession(problem, startedAt),
    progress: "playing",
    operation: null,
  };
}

function findOperatedRectangle(
  type: ShikakuOperation["type"],
  before: ShikakuSession,
  after: ShikakuSession,
): ShikakuDrawnRectangle | null {
  switch (type) {
    case "drawn":
      return after.puzzleState.at(-1) ?? null;
    case "removed":
      return findRemovedShikakuRectangle(before.puzzleState, after.puzzleState);
    case "undone":
    case "restarted":
      return null;
  }
}

function applyOperation(
  state: ShikakuPlayState,
  id: number,
  type: ShikakuOperation["type"],
  operate: (session: ShikakuSession) => ShikakuSession,
): ShikakuPlayState {
  const next = applyPlaySession(state, operate(state.session));
  return next === state
    ? state
    : {
        ...next,
        operation: {
          id,
          type,
          rectangle: findOperatedRectangle(type, state.session, next.session),
        },
      };
}

const shikakuPlayDefinition = defineGamePlay({
  gameId: "shikaku",
  createState: createPlayState,
  codec: shikakuPlayStateCodec,
  createHistoryEntry: (session) => session.puzzleState,
  replay: createReplay<ShikakuPlayState>(createShikakuSession, {
    operation: null,
  }),
  getSessionResult: getShikakuSessionResult,
  createResult: (sessionResult, { workload }) =>
    createShikakuResult(sessionResult, workload),
});

export function useShikakuPlay(
  difficulty: ShikakuDifficulty,
  pooledProblem: ShikakuPooledProblem,
  problemId: ProblemId,
): ShikakuPlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(shikakuPlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(shikakuPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const drawRectangle = useCallback((rectangle: ShikakuRectangle) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyOperation(current, operationId, "drawn", (session) =>
        drawShikakuSessionRectangle(session, rectangle, operatedAt),
      ),
    );
  }, []);

  const removeRectangle = useCallback((cellIndex: number) => {
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyOperation(current, operationId, "removed", (session) =>
        removeShikakuSessionRectangle(session, cellIndex),
      ),
    );
  }, []);

  const undo = useCallback(() => {
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyOperation(current, operationId, "undone", undoShikakuSession),
    );
  }, []);

  const restart = useCallback(() => {
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyOperation(current, operationId, "restarted", restartShikakuSession),
    );
  }, []);

  return {
    ...gamePlay,
    rectangles: session.puzzleState,
    operation: play.operation,
    canUndo: canUndoShikakuSession(session),
    canRestart: canRestartShikakuSession(session),
    drawRectangle,
    removeRectangle,
    undo,
    restart,
  };
}

export const _private = { createPlayState };
