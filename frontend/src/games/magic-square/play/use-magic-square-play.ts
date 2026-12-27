import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useRef, useState } from "react";
import type { MagicSquareDifficulty } from "@/games/magic-square/difficulty";
import type {
  MagicSquareProblemIdentity,
  MagicSquareSolveWorkload,
} from "@/games/magic-square/problem/problem";
import type { MagicSquarePooledProblem } from "@/games/magic-square/problem/problem-pool";
import type { MagicSquareBoard } from "@/games/magic-square/puzzle/board";
import {
  listMagicSquareLineEvaluations,
  type MagicSquareLineEvaluation,
  type MagicSquareValueState,
} from "@/games/magic-square/puzzle/rules";
import type { MagicSquareState } from "@/games/magic-square/puzzle/state";
import {
  calculateMagicSquarePlayScore,
  calculateMagicSquareSpeedScoreRule,
  type MagicSquarePlayScore,
} from "@/games/magic-square/score";
import {
  canRestartMagicSquareSession,
  canUndoMagicSquareSession,
  createMagicSquareSession,
  getMagicSquareSessionCorrectionCount,
  getMagicSquareSessionResult,
  inputMagicSquareSessionValue,
  listMagicSquareSessionValueStates,
  type MagicSquareInputMode,
  type MagicSquareInputType,
  type MagicSquareSession,
  type MagicSquareSessionResult,
  restartMagicSquareSession,
  selectMagicSquareSessionCell,
  undoMagicSquareSession,
} from "@/games/magic-square/session/session";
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

// 操作のidは効果音と拒否時の反応を操作ごとに識別するために使う。
export type MagicSquareOperation =
  | {
      id: number;
      type: Exclude<MagicSquareInputType, "rejected">;
      cellIndex: number;
      value: number;
    }
  | { id: number; type: "rejected"; cellIndex: number | null; value: number };

export type MagicSquareResult = MagicSquareSessionResult & {
  workload: MagicSquareSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: MagicSquarePlayScore;
};

export function createMagicSquareResult(
  sessionResult: MagicSquareSessionResult,
  workload: MagicSquareSolveWorkload,
): MagicSquareResult {
  const speedRule = calculateMagicSquareSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateMagicSquarePlayScore({ ...sessionResult, workload }),
  };
}

export type MagicSquarePlay = GamePlay<
  MagicSquareDifficulty,
  MagicSquareProblemIdentity,
  MagicSquareSession,
  MagicSquareResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    givens: MagicSquareBoard;
    board: MagicSquareState;
    selectedCellIndex: number | null;
    lineEvaluations: readonly MagicSquareLineEvaluation[];
    inputMode: MagicSquareInputMode;
    valueStates: readonly MagicSquareValueState[];
    correctionCount: number;
    operation: MagicSquareOperation | null;
    selectCell: (cellIndex: number) => void;
    enterValue: (value: number) => void;
    toggleMemoInput: () => void;
  };

type MagicSquarePlayState = {
  session: MagicSquareSession;
  problemIdentity: MagicSquareProblemIdentity;
  workload: MagicSquareSolveWorkload;
  progress: GameProgress;
  inputMode: MagicSquareInputMode;
  operation: MagicSquareOperation | null;
};

function createPlayState(
  { problem, identity, workload }: MagicSquarePooledProblem,
  startedAt: number,
): MagicSquarePlayState {
  return {
    session: createMagicSquareSession(problem, startedAt),
    problemIdentity: identity,
    workload,
    progress: "playing",
    inputMode: "value",
    operation: null,
  };
}

function operateInPlay(
  current: MagicSquarePlayState,
  operate: (session: MagicSquareSession) => MagicSquareSession,
): MagicSquarePlayState {
  if (current.progress !== "playing") {
    return current;
  }
  const next = applyPlaySession(current, operate(current.session));
  return next === current ? current : { ...next, operation: null };
}

export function inputMagicSquareValue(
  session: MagicSquareSession,
  inputMode: MagicSquareInputMode,
  value: number,
  inputAt: number,
  operationId: number,
): { session: MagicSquareSession; operation: MagicSquareOperation } {
  const { selectedCellIndex: cellIndex } = session;
  const input = inputMagicSquareSessionValue(
    session,
    inputMode,
    value,
    inputAt,
  );
  if (input.type === "rejected" || cellIndex === null) {
    return {
      session,
      operation: { id: operationId, type: "rejected", cellIndex, value },
    };
  }
  return {
    session: input.session,
    operation: { id: operationId, type: input.type, cellIndex, value },
  };
}

function inputValueInPlay(
  current: MagicSquarePlayState,
  value: number,
  inputAt: number,
  operationId: number,
): MagicSquarePlayState {
  if (current.progress !== "playing") {
    return current;
  }
  const { session, operation } = inputMagicSquareValue(
    current.session,
    current.inputMode,
    value,
    inputAt,
    operationId,
  );
  return operation.type === "rejected"
    ? { ...current, operation }
    : { ...applyPlaySession(current, session), operation };
}

const magicSquarePlayDefinition = defineGamePlay({
  gameId: "magic-square",
  createState: createPlayState,
  createHistoryEntry: ({ puzzleState }) => ({
    puzzleState,
    cellIndex: 0,
  }),
  replay: createReplay<MagicSquarePlayState>(createMagicSquareSession, {
    inputMode: "value",
    operation: null,
  }),
  getSessionResult: getMagicSquareSessionResult,
  createResult: (sessionResult, { workload }) =>
    createMagicSquareResult(sessionResult, workload),
});

export function useMagicSquarePlay(
  difficulty: MagicSquareDifficulty,
  pooledProblem: MagicSquarePooledProblem,
  problemId: ProblemId,
): MagicSquarePlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(magicSquarePlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(magicSquarePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, inputMode } = play;
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const selectCell = useCallback((cellIndex: number) => {
    setPlay((current) =>
      operateInPlay(current, (operated) =>
        selectMagicSquareSessionCell(operated, cellIndex),
      ),
    );
  }, []);

  const enterValue = useCallback((value: number) => {
    const enteredAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      inputValueInPlay(current, value, enteredAt, operationId),
    );
  }, []);

  const toggleMemoInput = useCallback(() => {
    setPlay((current) =>
      current.progress === "playing"
        ? {
            ...current,
            inputMode: current.inputMode === "memo" ? "value" : "memo",
          }
        : current,
    );
  }, []);

  const undo = useCallback(() => {
    setPlay((current) => operateInPlay(current, undoMagicSquareSession));
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => operateInPlay(current, restartMagicSquareSession));
  }, []);

  const lineEvaluations = useMemo(
    () => listMagicSquareLineEvaluations(session.puzzleState),
    [session.puzzleState],
  );
  const valueStates = useMemo(
    () => listMagicSquareSessionValueStates(session, inputMode),
    [session, inputMode],
  );

  return {
    ...gamePlay,
    givens: session.problem.givens,
    board: session.puzzleState,
    selectedCellIndex: session.selectedCellIndex,
    lineEvaluations,
    inputMode,
    valueStates,
    correctionCount: getMagicSquareSessionCorrectionCount(session),
    operation: play.operation,
    canUndo: canUndoMagicSquareSession(session),
    canRestart: canRestartMagicSquareSession(session),
    selectCell,
    enterValue,
    toggleMemoInput,
    undo,
    restart,
  };
}
