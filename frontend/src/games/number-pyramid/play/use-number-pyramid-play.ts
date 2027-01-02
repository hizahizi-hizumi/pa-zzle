import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useState } from "react";
import type { NumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import type { NumberPyramidProblemIdentity } from "@/games/number-pyramid/problem/problem";
import type { NumberPyramidPooledProblem } from "@/games/number-pyramid/problem/problem-pool";
import type { NumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidDigit } from "@/games/number-pyramid/puzzle/number-entry";
import type { NumberPyramidViolations } from "@/games/number-pyramid/puzzle/rules";
import type { NumberPyramidMemo } from "@/games/number-pyramid/puzzle/state";
import {
  calculateNumberPyramidPlayScore,
  calculateNumberPyramidSpeedScoreRule,
  type NumberPyramidPlayScore,
  type NumberPyramidScoredWorkload,
} from "@/games/number-pyramid/score";
import {
  canEraseNumberPyramidSessionCell,
  canRestartNumberPyramidSession,
  canUndoNumberPyramidSession,
  createNumberPyramidSession,
  eraseNumberPyramidSessionCell,
  findNumberPyramidSessionViolations,
  getNumberPyramidSessionBoard,
  getNumberPyramidSessionResult,
  inputNumberPyramidSessionDigit,
  listNumberPyramidSessionInputDigits,
  type NumberPyramidInputMode,
  type NumberPyramidSession,
  type NumberPyramidSessionResult,
  restartNumberPyramidSession,
  resumeNumberPyramidSession,
  selectNumberPyramidSessionCell,
  undoNumberPyramidSession,
} from "@/games/number-pyramid/session/session";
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

export type NumberPyramidResult = NumberPyramidSessionResult & {
  workload: NumberPyramidScoredWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: NumberPyramidPlayScore;
};

export function createNumberPyramidResult(
  sessionResult: NumberPyramidSessionResult,
  workload: NumberPyramidScoredWorkload,
): NumberPyramidResult {
  const speedRule = calculateNumberPyramidSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateNumberPyramidPlayScore({ ...sessionResult, workload }),
  };
}

export type NumberPyramidPlay = GamePlay<
  NumberPyramidDifficulty,
  NumberPyramidProblemIdentity,
  NumberPyramidSession,
  NumberPyramidResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    clues: NumberPyramidBoard;
    board: NumberPyramidBoard;
    memos: readonly NumberPyramidMemo[];
    selectedCellIndex: number | null;
    violations: NumberPyramidViolations;
    inputMode: NumberPyramidInputMode;
    inputDigits: readonly NumberPyramidDigit[];
    correctionCount: number;
    canErase: boolean;
    selectCell: (cellIndex: number) => void;
    inputDigit: (digit: NumberPyramidDigit) => void;
    erase: () => void;
    toggleMemoInput: () => void;
  };

type NumberPyramidPlayState = {
  session: NumberPyramidSession;
  problemIdentity: NumberPyramidProblemIdentity;
  workload: NumberPyramidScoredWorkload;
  progress: GameProgress;
  inputMode: NumberPyramidInputMode;
};

function createPlayState(
  { problem, identity, emptyCellCount }: NumberPyramidPooledProblem,
  startedAt: number,
): NumberPyramidPlayState {
  return {
    session: createNumberPyramidSession(problem, startedAt),
    problemIdentity: identity,
    workload: { emptyCellCount },
    progress: "playing",
    inputMode: "value",
  };
}

const numberPyramidPlayDefinition = defineGamePlay({
  gameId: "number-pyramid",
  createState: createPlayState,
  createHistoryEntry: ({ puzzleState }) => ({ puzzleState, cellIndex: 0 }),
  replay: createReplay<NumberPyramidPlayState>(createNumberPyramidSession, {
    inputMode: "value",
  }),
  getSessionResult: getNumberPyramidSessionResult,
  createResult: (sessionResult, { workload }) =>
    createNumberPyramidResult(sessionResult, workload),
});

export function useNumberPyramidPlay(
  difficulty: NumberPyramidDifficulty,
  pooledProblem: NumberPyramidPooledProblem,
  problemId: ProblemId,
): NumberPyramidPlay {
  const [play, setPlay] = useState(() => {
    const restored = restoreGamePlay(
      numberPyramidPlayDefinition,
      pooledProblem,
      problemId,
    );
    return {
      ...restored,
      session: resumeNumberPyramidSession(restored.session),
    };
  });
  const gamePlay = useGamePlay(numberPyramidPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, inputMode } = play;

  const selectCell = useCallback((cellIndex: number) => {
    setPlay((current) =>
      applyPlaySession(
        current,
        selectNumberPyramidSessionCell(current.session, cellIndex),
      ),
    );
  }, []);

  const inputDigit = useCallback((digit: NumberPyramidDigit) => {
    const inputAt = Date.now();
    setPlay((current) =>
      applyPlaySession(
        current,
        inputNumberPyramidSessionDigit(
          current.session,
          current.inputMode,
          digit,
          inputAt,
        ),
      ),
    );
  }, []);

  const erase = useCallback(() => {
    const erasedAt = Date.now();
    setPlay((current) =>
      applyPlaySession(
        current,
        eraseNumberPyramidSessionCell(current.session, erasedAt),
      ),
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
    setPlay((current) =>
      applyPlaySession(current, undoNumberPyramidSession(current.session)),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      applyPlaySession(current, restartNumberPyramidSession(current.session)),
    );
  }, []);

  const board = useMemo(() => getNumberPyramidSessionBoard(session), [session]);
  const violations = useMemo(
    () => findNumberPyramidSessionViolations(session),
    [session],
  );
  const inputDigits = useMemo(
    () => listNumberPyramidSessionInputDigits(session, inputMode),
    [session, inputMode],
  );

  return {
    ...gamePlay,
    clues: session.problem.clues,
    board,
    memos: session.puzzleState.memos,
    selectedCellIndex: session.selectedCellIndex,
    violations,
    inputMode,
    inputDigits,
    correctionCount: session.correctionCount,
    canErase: canEraseNumberPyramidSessionCell(session),
    canUndo: canUndoNumberPyramidSession(session),
    canRestart: canRestartNumberPyramidSession(session),
    selectCell,
    inputDigit,
    erase,
    toggleMemoInput,
    undo,
    restart,
  };
}

export const _private = { createPlayState };
