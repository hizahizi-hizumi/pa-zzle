import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useRef, useState } from "react";
import type { NanpureDifficulty } from "@/games/nanpure/difficulty";
import type {
  NanpureIdentifiedProblem,
  NanpureProblemIdentity,
} from "@/games/nanpure/problem/problem";
import type { NanpureBoard, NanpureDigit } from "@/games/nanpure/puzzle/board";
import { findNanpureConflictCellIndices } from "@/games/nanpure/puzzle/rules";
import {
  calculateNanpurePlayScore,
  calculateNanpureSpeedScoreRule,
  type NanpurePlayScore,
} from "@/games/nanpure/score";
import {
  canRestartNanpureSession,
  canUndoNanpureSession,
  clearNanpureSessionCell,
  createNanpureSession,
  enterNanpureSessionDigit,
  findNanpureSessionCompletedDigits,
  findNanpureSessionMistakeCellIndices,
  getNanpureSessionResult,
  type NanpureNotes,
  type NanpureSession,
  type NanpureSessionResult,
  restartNanpureSession,
  toggleNanpureSessionNote,
  undoNanpureSession,
} from "@/games/nanpure/session/session";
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

export type NanpureOperation = {
  id: number;
  type: "digit-entered" | "mistake-entered" | "note-added" | "note-removed";
};

export type NanpureResult = NanpureSessionResult & {
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: NanpurePlayScore;
};

export function createNanpureResult(
  sessionResult: NanpureSessionResult,
): NanpureResult {
  const speedRule = calculateNanpureSpeedScoreRule();
  return {
    ...sessionResult,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateNanpurePlayScore(sessionResult),
  };
}

export type NanpurePlay = GamePlay<
  NanpureDifficulty,
  NanpureProblemIdentity,
  NanpureSession,
  NanpureResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    clues: NanpureBoard;
    board: NanpureBoard;
    notes: NanpureNotes;
    selectedCellIndex: number | null;
    conflictCellIndices: number[];
    mistakeCellIndices: number[];
    completedDigits: NanpureDigit[];
    notesMode: boolean;
    operation: NanpureOperation | null;
    mistakeCount: number;
    undoCount: number;
    restartCount: number;
    selectCell: (cellIndex: number) => void;
    inputDigit: (digit: NanpureDigit) => void;
    erase: () => void;
    toggleNotesMode: () => void;
  };

type NanpurePlayState = {
  session: NanpureSession;
  problemIdentity: NanpureProblemIdentity;
  selectedCellIndex: number | null;
  notesMode: boolean;
  progress: GameProgress;
  operation: NanpureOperation | null;
};

function createPlayState(
  { problem, identity }: NanpureIdentifiedProblem,
  startedAt: number,
): NanpurePlayState {
  return {
    session: createNanpureSession(problem, startedAt),
    problemIdentity: identity,
    selectedCellIndex: null,
    notesMode: false,
    progress: "playing",
    operation: null,
  };
}

function applyOperatedSession(
  state: NanpurePlayState,
  session: NanpureSession,
  operation: NanpureOperation,
): NanpurePlayState {
  const next = applyPlaySession(state, session);
  return next === state ? state : { ...next, operation };
}

export function createNanpureDigitOperation(
  id: number,
  mistaken: boolean,
): NanpureOperation {
  return { id, type: mistaken ? "mistake-entered" : "digit-entered" };
}

function getNoteOperationType(
  notes: NanpureNotes,
  cellIndex: number,
  digit: NanpureDigit,
): NanpureOperation["type"] {
  return notes[cellIndex]?.includes(digit) ? "note-removed" : "note-added";
}

const nanpurePlayDefinition = defineGamePlay({
  gameId: "nanpure",
  createState: createPlayState,
  createHistoryEntry: ({ puzzleState, notes }) => ({
    puzzleState,
    notes,
  }),
  replay: createReplay<NanpurePlayState>(createNanpureSession, {
    selectedCellIndex: null,
    notesMode: false,
    operation: null,
  }),
  getSessionResult: getNanpureSessionResult,
  createResult: createNanpureResult,
});

export function useNanpurePlay(
  difficulty: NanpureDifficulty,
  pooledProblem: NanpureIdentifiedProblem,
  problemId: ProblemId,
): NanpurePlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(nanpurePlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(nanpurePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const selectCell = useCallback((cellIndex: number) => {
    setPlay((current) => ({ ...current, selectedCellIndex: cellIndex }));
  }, []);

  const inputDigit = useCallback((digit: NanpureDigit) => {
    const enteredAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) => {
      const cellIndex = current.selectedCellIndex;
      if (cellIndex === null) {
        return current;
      }

      if (current.notesMode) {
        return applyOperatedSession(
          current,
          toggleNanpureSessionNote(current.session, cellIndex, digit),
          {
            id: operationId,
            type: getNoteOperationType(current.session.notes, cellIndex, digit),
          },
        );
      }

      const session = enterNanpureSessionDigit(
        current.session,
        cellIndex,
        digit,
        enteredAt,
      );
      return applyOperatedSession(
        current,
        session,
        createNanpureDigitOperation(
          operationId,
          session.mistakeCount > current.session.mistakeCount,
        ),
      );
    });
  }, []);

  const erase = useCallback(() => {
    setPlay((current) => {
      const cellIndex = current.selectedCellIndex;
      if (cellIndex === null) {
        return current;
      }

      const next = applyPlaySession(
        current,
        clearNanpureSessionCell(current.session, cellIndex),
      );
      return next === current ? current : { ...next, operation: null };
    });
  }, []);

  const toggleNotesMode = useCallback(() => {
    setPlay((current) => ({ ...current, notesMode: !current.notesMode }));
  }, []);

  const undo = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        undoNanpureSession(current.session),
      );
      return next === current ? current : { ...next, operation: null };
    });
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        restartNanpureSession(current.session),
      );
      return next === current
        ? current
        : {
            ...next,
            selectedCellIndex: null,
            notesMode: false,
            operation: null,
          };
    });
  }, []);

  const conflictCellIndices = useMemo(
    () => findNanpureConflictCellIndices(session.puzzleState),
    [session.puzzleState],
  );
  const mistakeCellIndices = useMemo(
    () => findNanpureSessionMistakeCellIndices(session),
    [session],
  );
  const completedDigits = useMemo(
    () => findNanpureSessionCompletedDigits(session),
    [session],
  );

  return {
    ...gamePlay,
    clues: session.problem.clues,
    board: session.puzzleState,
    notes: session.notes,
    selectedCellIndex: play.selectedCellIndex,
    conflictCellIndices,
    mistakeCellIndices,
    completedDigits,
    notesMode: play.notesMode,
    operation: play.operation,
    mistakeCount: session.mistakeCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    canUndo: canUndoNanpureSession(session),
    canRestart: canRestartNanpureSession(session),
    selectCell,
    inputDigit,
    erase,
    toggleNotesMode,
    undo,
    restart,
  };
}

export const _private = { createPlayState };
