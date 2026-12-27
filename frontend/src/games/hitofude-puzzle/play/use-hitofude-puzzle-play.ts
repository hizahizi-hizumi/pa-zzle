import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useRef, useState } from "react";
import type { HitofudePuzzleDifficulty } from "@/games/hitofude-puzzle/difficulty";
import type {
  HitofudePuzzleProblem,
  HitofudePuzzleProblemIdentity,
  HitofudePuzzleSolveWorkload,
} from "@/games/hitofude-puzzle/problem/problem";
import type { HitofudePuzzlePooledProblem } from "@/games/hitofude-puzzle/problem/problem-pool";
import {
  findHitofudePuzzleDirection,
  getHitofudePuzzleNeighborCell,
  type HitofudePuzzleDirection,
} from "@/games/hitofude-puzzle/puzzle/board";
import { isHitofudePuzzleDeadEnd } from "@/games/hitofude-puzzle/puzzle/rules";
import { getHitofudePuzzleHead } from "@/games/hitofude-puzzle/puzzle/state";
import type {
  HitofudePuzzleExtensionRejection,
  HitofudePuzzleTraceStep,
} from "@/games/hitofude-puzzle/puzzle/transitions";
import {
  calculateHitofudePuzzlePlayScore,
  calculateHitofudePuzzleSpeedScoreRule,
  type HitofudePuzzlePlayScore,
} from "@/games/hitofude-puzzle/score";
import {
  beginHitofudePuzzleSessionStroke,
  canRestartHitofudePuzzleSession,
  canUndoHitofudePuzzleSession,
  createHitofudePuzzleSession,
  endHitofudePuzzleSessionStroke,
  getHitofudePuzzleSessionResult,
  type HitofudePuzzleSession,
  type HitofudePuzzleSessionPathChange,
  type HitofudePuzzleSessionResult,
  moveHitofudePuzzleSessionHeadToward,
  restartHitofudePuzzleSession,
  traceHitofudePuzzleSessionStroke,
  undoHitofudePuzzleSession,
} from "@/games/hitofude-puzzle/session/session";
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

export type HitofudePuzzleResult = HitofudePuzzleSessionResult & {
  workload: HitofudePuzzleSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: HitofudePuzzlePlayScore;
};

export type HitofudePuzzleBlockedMove = {
  id: number;
  direction: HitofudePuzzleDirection | null;
  cell: number | null;
};

export type HitofudePuzzlePathNotice = { id: number } & (
  | {
      change: "blocked";
      cell: number | null;
      reason: HitofudePuzzleExtensionRejection;
    }
  | {
      change: "shortened" | "extended";
      head: number;
    }
  | {
      change: "undone";
      head: number;
      lengthChange: number;
    }
);

type HitofudePuzzleMoveTarget = Pick<
  HitofudePuzzleBlockedMove,
  "direction" | "cell"
>;

export type HitofudePuzzlePlay = GamePlay<
  HitofudePuzzleDifficulty,
  HitofudePuzzleProblemIdentity,
  HitofudePuzzleSession,
  HitofudePuzzleResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    board: HitofudePuzzleProblem;
    path: readonly number[];
    isDeadEnd: boolean;
    blockedMove: HitofudePuzzleBlockedMove | null;
    pathNotice: HitofudePuzzlePathNotice | null;
    backtrackCount: number;
    undoCount: number;
    beginStroke: (cell: number) => void;
    traceStroke: (step: HitofudePuzzleTraceStep) => void;
    endStroke: () => void;
    moveHeadToward: (direction: HitofudePuzzleDirection) => void;
  };

type HitofudePuzzlePlayState = {
  problemIdentity: HitofudePuzzleProblemIdentity;
  workload: HitofudePuzzleSolveWorkload;
  session: HitofudePuzzleSession;
  progress: GameProgress;
  blockedMove: HitofudePuzzleBlockedMove | null;
  pathNotice: HitofudePuzzlePathNotice | null;
};

function createPlayState(
  { problem, identity, workload }: HitofudePuzzlePooledProblem,
  startedAt: number,
): HitofudePuzzlePlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createHitofudePuzzleSession(problem, startedAt),
    progress: "playing",
    blockedMove: null,
    pathNotice: null,
  };
}

export function createHitofudePuzzleResult(
  sessionResult: HitofudePuzzleSessionResult,
  workload: HitofudePuzzleSolveWorkload,
): HitofudePuzzleResult {
  const speedRule = calculateHitofudePuzzleSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateHitofudePuzzlePlayScore({
      elapsedMs: sessionResult.elapsedMs,
      backtrackCount: sessionResult.backtrackCount,
      workload,
    }),
  };
}

function findPathNotice(
  before: HitofudePuzzleSession,
  after: HitofudePuzzleSession,
  id: number,
): HitofudePuzzlePathNotice | null {
  const beforeLength = before.puzzleState.path.length;
  const afterLength = after.puzzleState.path.length;
  if (beforeLength === afterLength) {
    return null;
  }
  return {
    id,
    change: afterLength < beforeLength ? "shortened" : "extended",
    head: getHitofudePuzzleHead(after.puzzleState),
  };
}

function applyPathChange(
  current: HitofudePuzzlePlayState,
  { session, rejection }: HitofudePuzzleSessionPathChange,
  operationId: number,
  target: HitofudePuzzleMoveTarget,
): HitofudePuzzlePlayState {
  const applied = applyPlaySession(current, session);
  if (rejection === null) {
    const pathNotice = findPathNotice(current.session, session, operationId);
    return pathNotice === null ? applied : { ...applied, pathNotice };
  }
  return {
    ...applied,
    blockedMove: { id: operationId, ...target },
    pathNotice: {
      id: operationId,
      change: "blocked",
      cell: target.cell,
      reason: rejection,
    },
  };
}

function targetCell(
  session: HitofudePuzzleSession,
  cell: number,
): HitofudePuzzleMoveTarget {
  return {
    direction: findHitofudePuzzleDirection(
      session.problem.size,
      getHitofudePuzzleHead(session.puzzleState),
      cell,
    ),
    cell,
  };
}

function targetDirection(
  session: HitofudePuzzleSession,
  direction: HitofudePuzzleDirection,
): HitofudePuzzleMoveTarget {
  return {
    direction,
    cell: getHitofudePuzzleNeighborCell(
      session.problem.size,
      getHitofudePuzzleHead(session.puzzleState),
      direction,
    ),
  };
}

const hitofudePuzzlePlayDefinition = defineGamePlay({
  gameId: "hitofude-puzzle",
  createState: createPlayState,
  createHistoryEntry: (session) => session.puzzleState,
  replay: createReplay<HitofudePuzzlePlayState>(createHitofudePuzzleSession, {
    blockedMove: null,
    pathNotice: null,
  }),
  getSessionResult: getHitofudePuzzleSessionResult,
  createResult: (sessionResult, { workload }) =>
    createHitofudePuzzleResult(sessionResult, workload),
});

export function useHitofudePuzzlePlay(
  difficulty: HitofudePuzzleDifficulty,
  pooledProblem: HitofudePuzzlePooledProblem,
  problemId: ProblemId,
): HitofudePuzzlePlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(hitofudePuzzlePlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(hitofudePuzzlePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, blockedMove, pathNotice } = play;
  const { problem, puzzleState } = session;

  // 同じ場所の拒否や同じ変化が続いても、別の操作として通知できるようにする。
  const nextOperationId = useRef(
    getNextOperationId(play.blockedMove, play.pathNotice),
  );

  const beginStroke = useCallback((cell: number) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyPathChange(
        current,
        beginHitofudePuzzleSessionStroke(current.session, cell, operatedAt),
        operationId,
        targetCell(current.session, cell),
      ),
    );
  }, []);

  const traceStroke = useCallback((step: HitofudePuzzleTraceStep) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyPathChange(
        current,
        traceHitofudePuzzleSessionStroke(current.session, step, operatedAt),
        operationId,
        targetCell(current.session, step.to),
      ),
    );
  }, []);

  const endStroke = useCallback(() => {
    setPlay((current) =>
      applyPlaySession(
        current,
        endHitofudePuzzleSessionStroke(current.session),
      ),
    );
  }, []);

  const moveHeadToward = useCallback((direction: HitofudePuzzleDirection) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyPathChange(
        current,
        moveHitofudePuzzleSessionHeadToward(
          current.session,
          direction,
          operatedAt,
        ),
        operationId,
        targetDirection(current.session, direction),
      ),
    );
  }, []);

  const undo = useCallback(() => {
    const operationId = nextOperationId.current++;
    setPlay((current) => {
      const session = undoHitofudePuzzleSession(current.session);
      const next = applyPlaySession(current, session);
      if (next === current) {
        return current;
      }
      const before = current.session.puzzleState.path;
      const after = session.puzzleState.path;
      return {
        ...next,
        blockedMove: null,
        pathNotice: {
          id: operationId,
          change: "undone",
          head: getHitofudePuzzleHead(session.puzzleState),
          lengthChange: after.length - before.length,
        },
      };
    });
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        restartHitofudePuzzleSession(current.session),
      );
      return next === current
        ? current
        : { ...next, blockedMove: null, pathNotice: null };
    });
  }, []);

  return {
    ...gamePlay,
    board: problem,
    path: puzzleState.path,
    isDeadEnd: isHitofudePuzzleDeadEnd(problem, puzzleState.path),
    blockedMove,
    pathNotice,
    backtrackCount: session.backtrackCount,
    undoCount: session.undoCount,
    canUndo: canUndoHitofudePuzzleSession(session),
    canRestart: canRestartHitofudePuzzleSession(session),
    beginStroke,
    traceStroke,
    endStroke,
    moveHeadToward,
    undo,
    restart,
  };
}

export const _private = { createPlayState };
