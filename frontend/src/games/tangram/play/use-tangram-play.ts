import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useRef, useState } from "react";
import {
  applyPlaySession,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import type { SpeedScoreRule } from "@/games/score";
import type { TangramDifficulty } from "@/games/tangram/difficulty";
import {
  describeTangramOperation,
  type TangramOperation,
} from "@/games/tangram/play/operation";
import type { TangramProblemIdentity } from "@/games/tangram/problem/problem";
import type { TangramPooledProblem } from "@/games/tangram/problem/problem-pool";
import type { TangramWorkload } from "@/games/tangram/problem/workload";
import type { DecimalPoint } from "@/games/tangram/puzzle/geometry";
import type { TangramAction } from "@/games/tangram/puzzle/transitions";
import {
  calculateTangramPlayScore,
  calculateTangramSpeedScoreRule,
  calculateTangramTimeDeltaMs,
  type TangramPlayScore,
} from "@/games/tangram/score";
import {
  canRestartTangramSession,
  createTangramSession,
  getTangramSessionResult,
  performTangramSessionAction,
  restartTangramSession,
  type TangramSession,
  type TangramSessionResult,
} from "@/games/tangram/session/session";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

export type TangramResult = TangramSessionResult & {
  workload: TangramWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: TangramPlayScore;
};

export function createTangramResult(
  sessionResult: TangramSessionResult,
  workload: TangramWorkload,
): TangramResult {
  const { elapsedMs } = sessionResult;
  return {
    ...sessionResult,
    workload,
    speedRule: calculateTangramSpeedScoreRule(workload),
    timeDeltaMs: calculateTangramTimeDeltaMs({ elapsedMs, workload }),
    score: calculateTangramPlayScore({ elapsedMs, workload }),
  };
}

export type TangramPlay = GamePlay<
  TangramDifficulty,
  TangramProblemIdentity,
  TangramSession,
  TangramResult
> &
  RestartableGamePlay & {
    operation: TangramOperation | null;
    tapPiece: (pieceIndex: number) => void;
    flipPiece: (pieceIndex: number) => void;
    dropPiece: (pieceIndex: number, center: DecimalPoint) => void;
  };

type TangramPlayState = {
  problemIdentity: TangramProblemIdentity;
  workload: TangramWorkload;
  session: TangramSession;
  progress: GameProgress;
  operation: TangramOperation | null;
};

function createPlayState(
  { problem, identity, workload }: TangramPooledProblem,
  startedAt: number,
): TangramPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createTangramSession(problem, startedAt),
    progress: "playing",
    operation: null,
  };
}

function applyAction(
  state: TangramPlayState,
  action: TangramAction,
  operationId: number,
  operatedAt: number,
): TangramPlayState {
  if (state.progress !== "playing") {
    return state;
  }
  const { session } = state;
  const operation = describeTangramOperation(
    session.problem,
    session.puzzleState,
    action,
  );
  const next = applyPlaySession(
    state,
    performTangramSessionAction(session, action, operatedAt),
  );
  // 盤面が変わらない操作（置けない所で離すなど）も、成り立たなかったことを知らせる。
  return operation === null
    ? next
    : { ...next, operation: { ...operation, id: operationId } };
}

const tangramPlayDefinition = defineGamePlay({
  gameId: "tangram",
  createState: createPlayState,
  createHistoryEntry: null,
  replay: createReplay<TangramPlayState>(createTangramSession, {
    operation: null,
  }),
  getSessionResult: getTangramSessionResult,
  createResult: (sessionResult, { workload }) =>
    createTangramResult(sessionResult, workload),
});

export function useTangramPlay(
  difficulty: TangramDifficulty,
  pooledProblem: TangramPooledProblem,
  problemId: ProblemId,
): TangramPlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(tangramPlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(tangramPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;

  const nextOperationId = useRef(getNextOperationId(play.operation));

  const perform = useCallback((action: TangramAction) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) => applyAction(current, action, operationId, operatedAt));
  }, []);

  const tapPiece = useCallback(
    (pieceIndex: number) => perform({ type: "tap", pieceIndex }),
    [perform],
  );

  const flipPiece = useCallback(
    (pieceIndex: number) => perform({ type: "flip", pieceIndex }),
    [perform],
  );

  const dropPiece = useCallback(
    (pieceIndex: number, center: DecimalPoint) =>
      perform({ type: "drop", pieceIndex, center }),
    [perform],
  );

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        restartTangramSession(current.session),
      );
      return next === current ? current : { ...next, operation: null };
    });
  }, []);

  return {
    ...gamePlay,
    operation: play.operation,
    canRestart: canRestartTangramSession(session),
    tapPiece,
    flipPiece,
    dropPiece,
    restart,
  };
}

export const _private = { createPlayState };
