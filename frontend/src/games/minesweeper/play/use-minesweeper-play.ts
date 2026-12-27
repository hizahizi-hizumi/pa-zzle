import { createProblemId, type ProblemId } from "@pa-zzle/shared/problem-id";
import { isRecordObject } from "@pa-zzle/shared/type-guards";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MinesweeperDifficulty } from "@/games/minesweeper/difficulty";
import type { MinesweeperInputMode } from "@/games/minesweeper/input-mode";
import {
  countMinesweeperMinimumOpenCount,
  type MinesweeperIdentifiedProblem,
  type MinesweeperProblemIdentity,
} from "@/games/minesweeper/problem/problem";
import { selectMinesweeperProblemForDifficulty } from "@/games/minesweeper/problem-selection";
import type { MinesweeperPuzzleState } from "@/games/minesweeper/puzzle/state";
import {
  calculateMinesweeperPlayScore,
  calculateMinesweeperSpeedScoreRule,
  type MinesweeperPlayScore,
} from "@/games/minesweeper/score";
import {
  chordMinesweeperSessionCell,
  createMinesweeperSession,
  getMinesweeperSessionResult,
  getMinesweeperSessionVisibleCells,
  type MinesweeperSession,
  type MinesweeperSessionResult,
  type MinesweeperVisibleCell,
  revealMinesweeperSessionCell,
  toggleMinesweeperSessionFlag,
} from "@/games/minesweeper/session/session";
import {
  applyPlaySession,
  completePlayClearAnimation,
  type GamePlay,
  type GameProgress,
  getProgressAfterSessionChange,
  startPlaySession,
  useSessionElapsedMs,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import {
  type PlayStateCodec,
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

export type MinesweeperOperation =
  | {
      id: number;
      type: "cells-opened";
      cellIndex: number;
      openedCellCount: number;
    }
  | {
      id: number;
      type: "mine-stepped";
      cellIndex: number;
      steppedMineCount: number;
      openedCellCount: number;
    }
  | { id: number; type: "flag-placed" | "flag-removed"; cellIndex: number };

export type MinesweeperResultProblemFacts = {
  mineCount: number;
  minimumOpenCount: number;
};

export type MinesweeperResult = MinesweeperSessionResult &
  MinesweeperResultProblemFacts & {
    speedRule: SpeedScoreRule;
    timeDeltaMs: number;
    score: MinesweeperPlayScore;
  };

export function createMinesweeperResult(
  sessionResult: MinesweeperSessionResult,
  problemFacts: MinesweeperResultProblemFacts,
): MinesweeperResult {
  const facts = { ...sessionResult, ...problemFacts };
  const speedRule = calculateMinesweeperSpeedScoreRule(problemFacts);
  return {
    ...facts,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateMinesweeperPlayScore(facts),
  };
}

export type MinesweeperPlay = GamePlay<
  MinesweeperDifficulty,
  MinesweeperProblemIdentity,
  MinesweeperSession,
  MinesweeperResult
> & {
  rows: number;
  columns: number;
  mineCount: number;
  flagCount: number;
  mistakeCount: number;
  visibleCells: MinesweeperVisibleCell[];
  operation: MinesweeperOperation | null;
  inputMode: MinesweeperInputMode;
  changeInputMode: (inputMode: MinesweeperInputMode) => void;
  revealCell: (cellIndex: number) => void;
  toggleFlag: (cellIndex: number) => void;
  chordCell: (cellIndex: number) => void;
};

type MinesweeperPlayState = {
  problemIdentity: MinesweeperProblemIdentity;
  problemFacts: MinesweeperResultProblemFacts;
  session: MinesweeperSession;
  progress: GameProgress;
  operation: MinesweeperOperation | null;
  inputMode: MinesweeperInputMode;
};

function createPlayState(
  { problem, identity }: MinesweeperIdentifiedProblem,
  startedAt: number,
): MinesweeperPlayState {
  const session = createMinesweeperSession(problem, startedAt);
  return {
    problemIdentity: identity,
    problemFacts: {
      mineCount: problem.board.mineCellIndices.length,
      minimumOpenCount: countMinesweeperMinimumOpenCount(problem),
    },
    session,
    progress: getProgressAfterSessionChange("playing", session.status),
    operation: null,
    inputMode: "reveal",
  };
}

// 切り替えを持たない保存も、盤面を捨てずに「開く」から続ける。
const minesweeperPlayStateCodec: PlayStateCodec<MinesweeperPlayState> = {
  serialize: (state) => state,
  deserialize(value) {
    return isRecordObject(value)
      ? ({
          ...value,
          inputMode: value.inputMode === "flag" ? "flag" : "reveal",
        } as MinesweeperPlayState)
      : null;
  },
};

export function createMinesweeperOpeningOperation(
  id: number,
  cellIndex: number,
  previous: MinesweeperPuzzleState,
  next: MinesweeperPuzzleState,
): MinesweeperOperation {
  const openedCellCount =
    next.revealedCellIndices.length - previous.revealedCellIndices.length;
  const steppedMineCount =
    next.steppedMineCellIndices.length - previous.steppedMineCellIndices.length;
  return steppedMineCount > 0
    ? {
        id,
        type: "mine-stepped",
        cellIndex,
        steppedMineCount,
        openedCellCount,
      }
    : { id, type: "cells-opened", cellIndex, openedCellCount };
}

export function createMinesweeperFlagOperation(
  id: number,
  cellIndex: number,
  next: MinesweeperPuzzleState,
): MinesweeperOperation {
  return {
    id,
    type: next.flaggedCellIndices.includes(cellIndex)
      ? "flag-placed"
      : "flag-removed",
    cellIndex,
  };
}

function applyOperation(
  current: MinesweeperPlayState,
  session: MinesweeperSession,
  createOperation: (
    previous: MinesweeperPuzzleState,
    next: MinesweeperPuzzleState,
  ) => MinesweeperOperation,
): MinesweeperPlayState {
  const next = applyPlaySession(current, session);
  return next === current
    ? current
    : {
        ...next,
        operation: createOperation(
          current.session.puzzleState,
          session.puzzleState,
        ),
      };
}

function selectProblem(
  difficulty: MinesweeperDifficulty,
  avoidedProblemId: ProblemId | undefined,
): MinesweeperIdentifiedProblem {
  return selectProblemAvoiding(
    (seed) => selectMinesweeperProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

export function useMinesweeperPlay(
  difficulty: MinesweeperDifficulty,
  initialProblem?: MinesweeperIdentifiedProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): MinesweeperPlay {
  const [play, setPlay] = useState(() =>
    restorePlayState(
      "minesweeper",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ?? selectProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      { codec: minesweeperPlayStateCodec, createHistoryEntry: null },
    ),
  );
  useEffect(
    () =>
      savePlayState(
        "minesweeper",
        playProblemId,
        play,
        minesweeperPlayStateCodec,
      ),
    [playProblemId, play],
  );
  const { session, problemIdentity, problemFacts } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const revealCell = useCallback((cellIndex: number) => {
    const revealedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyOperation(
        current,
        revealMinesweeperSessionCell(current.session, cellIndex, revealedAt),
        (previous, next) =>
          createMinesweeperOpeningOperation(
            operationId,
            cellIndex,
            previous,
            next,
          ),
      ),
    );
  }, []);

  const toggleFlag = useCallback((cellIndex: number) => {
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyOperation(
        current,
        toggleMinesweeperSessionFlag(current.session, cellIndex),
        (_previous, next) =>
          createMinesweeperFlagOperation(operationId, cellIndex, next),
      ),
    );
  }, []);

  const chordCell = useCallback((cellIndex: number) => {
    const chordedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      applyOperation(
        current,
        chordMinesweeperSessionCell(current.session, cellIndex, chordedAt),
        (previous, next) =>
          createMinesweeperOpeningOperation(
            operationId,
            cellIndex,
            previous,
            next,
          ),
      ),
    );
  }, []);

  const changeInputMode = useCallback((inputMode: MinesweeperInputMode) => {
    setPlay((current) => ({ ...current, inputMode }));
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createMinesweeperSession(current.session.problem, startedAt),
      ),
      operation: null,
      inputMode: "reveal",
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
    const sessionResult = getMinesweeperSessionResult(session);
    return sessionResult
      ? createMinesweeperResult(sessionResult, problemFacts)
      : null;
  }, [problemFacts, session]);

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
    rows: session.problem.board.rows,
    columns: session.problem.board.columns,
    mineCount: problemFacts.mineCount,
    flagCount: session.puzzleState.flaggedCellIndices.length,
    mistakeCount: session.mistakeCount,
    visibleCells: getMinesweeperSessionVisibleCells(session),
    operation: play.operation,
    inputMode: play.inputMode,
    changeInputMode,
    revealCell,
    toggleFlag,
    chordCell,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
