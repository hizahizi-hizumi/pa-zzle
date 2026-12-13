import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MagicSquareDifficulty } from "@/games/magic-square/difficulty";
import type {
  MagicSquareProblemIdentity,
  MagicSquareSolveWorkload,
} from "@/games/magic-square/problem/problem";
import type { MagicSquarePooledProblem } from "@/games/magic-square/problem/problem-pool";
import { selectMagicSquareProblemForDifficulty } from "@/games/magic-square/problem-selection";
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
  completePlayClearAnimation,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  startPlaySession,
  type UndoableGamePlay,
  useSessionElapsedMs,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import {
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

/**
 * 数の欄を押した結果の知らせ。効果音と、受け付けなかったときの盤面の反応に使う。`id` は押すたびに増える。
 * - `placed`: 選んだマスに数を置いた（置き換えを含む）。
 * - `removed`: 選んだマスに置いてあった同じ数を外した。
 * - `memo-written`・`memo-erased`: 選んだマスのメモに数を書いた・消した。
 * - `rejected`: 受け付けなかった。`cellIndex` は選んでいたマスで、どのマスも選んでいなければ `null`。
 */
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

function selectProblem(
  difficulty: MagicSquareDifficulty,
  avoidedProblemId: ProblemId | undefined,
): MagicSquarePooledProblem {
  return selectProblemAvoiding(
    (seed) => selectMagicSquareProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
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

export function useMagicSquarePlay(
  difficulty: MagicSquareDifficulty,
  initialProblem?: MagicSquarePooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): MagicSquarePlay {
  const [play, setPlay] = useState<MagicSquarePlayState>(() =>
    restorePlayState("magic-square", playProblemId, () =>
      createPlayState(
        initialProblem ?? selectProblem(difficulty, avoidedProblemId),
        Date.now(),
      ),
    ),
  );
  useEffect(
    () => savePlayState("magic-square", playProblemId, play),
    [playProblemId, play],
  );
  const { session, problemIdentity, workload, inputMode } = play;
  const elapsedMs = useSessionElapsedMs(session);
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

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createMagicSquareSession(current.session.problem, startedAt),
      ),
      inputMode: "value",
      operation: null,
    }));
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
    const sessionResult = getMagicSquareSessionResult(session);
    return sessionResult
      ? createMagicSquareResult(sessionResult, workload)
      : null;
  }, [session, workload]);
  const lineEvaluations = useMemo(
    () => listMagicSquareLineEvaluations(session.puzzleState),
    [session.puzzleState],
  );
  const valueStates = useMemo(
    () => listMagicSquareSessionValueStates(session, inputMode),
    [session, inputMode],
  );

  return {
    difficulty,
    problemIdentity,
    session,
    status: session.status,
    progress: play.progress,
    startedAt: session.startedAt,
    completedAt: session.clearedAt,
    elapsedMs,
    result,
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
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}
