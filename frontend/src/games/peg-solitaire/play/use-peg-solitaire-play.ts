import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useRef, useState } from "react";
import type { PegSolitaireDifficulty } from "@/games/peg-solitaire/difficulty";
import type { PegSolitaireProblemIdentity } from "@/games/peg-solitaire/problem/problem";
import type { PegSolitairePooledProblem } from "@/games/peg-solitaire/problem/problem-pool";
import type { PegSolitaireWorkload } from "@/games/peg-solitaire/problem/workload";
import type {
  PegSolitaireBoard,
  PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";
import {
  operatePegSolitaireBoard,
  type PegSolitaireAction,
  type PegSolitaireOperationDetail,
} from "@/games/peg-solitaire/puzzle/board-operation";
import { isPegSolitaireStuck } from "@/games/peg-solitaire/puzzle/rules";
import {
  calculatePegSolitairePlayScore,
  calculatePegSolitaireSpeedScoreRule,
  type PegSolitairePlayScore,
} from "@/games/peg-solitaire/score";
import {
  canRestartPegSolitaireSession,
  canUndoPegSolitaireSession,
  createPegSolitaireSession,
  getPegSolitaireSessionResult,
  jumpPegSolitaireSession,
  type PegSolitaireSession,
  type PegSolitaireSessionResult,
  restartPegSolitaireSession,
  undoPegSolitaireSession,
} from "@/games/peg-solitaire/session/session";
import {
  applyPlaySession,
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

/** 盤面の反応と効果音を操作ごとに流すため、`id` は操作ごとに増やす。 */
export type PegSolitaireOperation = PegSolitaireOperationDetail & {
  id: number;
};

export type PegSolitaireResult = PegSolitaireSessionResult & {
  workload: PegSolitaireWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: PegSolitairePlayScore;
};

export function createPegSolitaireResult(
  sessionResult: PegSolitaireSessionResult,
  workload: PegSolitaireWorkload,
): PegSolitaireResult {
  const speedRule = calculatePegSolitaireSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculatePegSolitairePlayScore({ ...sessionResult, workload }),
  };
}

export type PegSolitairePlay = GamePlay<
  PegSolitaireDifficulty,
  PegSolitaireProblemIdentity,
  PegSolitaireSession,
  PegSolitaireResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    board: PegSolitaireBoard;
    pegs: PegSolitairePegs;
    selectedHoleIndex: number | null;
    operation: PegSolitaireOperation | null;
    isStuck: boolean;
    operate: (action: PegSolitaireAction) => void;
  };

type PegSolitairePlayState = {
  session: PegSolitaireSession;
  problemIdentity: PegSolitaireProblemIdentity;
  workload: PegSolitaireWorkload;
  progress: GameProgress;
  selectedHoleIndex: number | null;
  operation: PegSolitaireOperation | null;
};

function createPlayState(
  { problem, identity, workload }: PegSolitairePooledProblem,
  startedAt: number,
): PegSolitairePlayState {
  return {
    session: createPegSolitaireSession(problem, startedAt),
    problemIdentity: identity,
    workload,
    progress: "playing",
    selectedHoleIndex: null,
    operation: null,
  };
}

const pegSolitairePlayDefinition = defineGamePlay({
  gameId: "peg-solitaire",
  createState: createPlayState,
  createHistoryEntry: () => ({ from: 0, over: 0, to: 0 }),
  replay: createReplay<PegSolitairePlayState>(createPegSolitaireSession, {
    selectedHoleIndex: null,
    operation: null,
  }),
  getSessionResult: getPegSolitaireSessionResult,
  createResult: (sessionResult, { workload }) =>
    createPegSolitaireResult(sessionResult, workload),
});

function operateInPlay(
  current: PegSolitairePlayState,
  action: PegSolitaireAction,
  operationId: number,
  operatedAt: number,
): PegSolitairePlayState {
  const { session, progress, selectedHoleIndex } = current;
  const change =
    progress === "playing"
      ? operatePegSolitaireBoard(
          session.problem.board,
          { pegs: session.puzzleState, selectedHoleIndex },
          action,
        )
      : null;
  if (change === null) {
    return current;
  }
  const { state, operation } = change;
  return {
    ...applyPlaySession(
      current,
      operation.type === "jumped"
        ? jumpPegSolitaireSession(session, operation.jump, operatedAt)
        : session,
    ),
    selectedHoleIndex: state.selectedHoleIndex,
    operation: { id: operationId, ...operation },
  };
}

function returnInPlay(
  current: PegSolitairePlayState,
  returned: PegSolitaireSession,
): PegSolitairePlayState {
  const next = applyPlaySession(current, returned);
  return next === current
    ? current
    : { ...next, selectedHoleIndex: null, operation: null };
}

export function usePegSolitairePlay(
  difficulty: PegSolitaireDifficulty,
  pooledProblem: PegSolitairePooledProblem,
  problemId: ProblemId,
): PegSolitairePlay {
  const [play, setPlay] = useState<PegSolitairePlayState>(() => ({
    ...restoreGamePlay(pegSolitairePlayDefinition, pooledProblem, problemId),
    // 遊び方などから戻ったときに、最後の操作の動きをもう一度見せない。
    operation: null,
  }));
  const gamePlay = useGamePlay(pegSolitairePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;
  const nextOperationId = useRef(0);

  const operate = useCallback((action: PegSolitaireAction) => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      operateInPlay(current, action, operationId, operatedAt),
    );
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      returnInPlay(current, undoPegSolitaireSession(current.session)),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      returnInPlay(current, restartPegSolitaireSession(current.session)),
    );
  }, []);

  const { board } = session.problem;
  const pegs = session.puzzleState;
  const isStuck = useMemo(
    () => isPegSolitaireStuck(board, pegs),
    [board, pegs],
  );

  return {
    ...gamePlay,
    board,
    pegs,
    selectedHoleIndex: play.selectedHoleIndex,
    operation: play.operation,
    isStuck,
    canUndo: canUndoPegSolitaireSession(session),
    canRestart: canRestartPegSolitaireSession(session),
    operate,
    undo,
    restart,
  };
}

export const _private = { createPlayState };
