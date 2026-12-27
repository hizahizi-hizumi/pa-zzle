import { createProblemId, type ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import type { SkyscrapersDifficulty } from "@/games/skyscrapers/difficulty";
import type {
  SkyscrapersProblemIdentity,
  SkyscrapersSolveWorkload,
} from "@/games/skyscrapers/problem/problem";
import type { SkyscrapersPooledProblem } from "@/games/skyscrapers/problem/problem-pool";
import { selectSkyscrapersProblemForDifficulty } from "@/games/skyscrapers/problem-selection";
import type { SkyscrapersViewpoint } from "@/games/skyscrapers/puzzle/board";
import {
  calculateSkyscrapersPlayScore,
  calculateSkyscrapersSpeedScoreRule,
  type SkyscrapersPlayScore,
} from "@/games/skyscrapers/score";
import {
  createSkyscrapersCityView,
  type SkyscrapersCityView,
} from "@/games/skyscrapers/session/city-view";
import {
  canInputSkyscrapersSessionHeight,
  canRestartSkyscrapersSession,
  canUndoSkyscrapersSession,
  clearSkyscrapersSessionLot,
  createSkyscrapersSession,
  getSkyscrapersSessionResult,
  inputSkyscrapersSessionHeight,
  restartSkyscrapersSession,
  type SkyscrapersInputMode,
  type SkyscrapersLotChange,
  type SkyscrapersSession,
  type SkyscrapersSessionInput,
  type SkyscrapersSessionResult,
  selectSkyscrapersSessionCell,
  toggleSkyscrapersSessionViewpoint,
  undoSkyscrapersSession,
} from "@/games/skyscrapers/session/session";

/** 盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。 */
export type SkyscrapersOperation = {
  id: number;
  /** 高さを押す操作とは別に用意した、消すキーの操作。動きは流し、音は鳴らさない。 */
  silent?: boolean;
} & SkyscrapersLotChange;

export type SkyscrapersResult = SkyscrapersSessionResult & {
  workload: SkyscrapersSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: SkyscrapersPlayScore;
};

export function createSkyscrapersResult(
  sessionResult: SkyscrapersSessionResult,
  workload: SkyscrapersSolveWorkload,
): SkyscrapersResult {
  const speedRule = calculateSkyscrapersSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateSkyscrapersPlayScore({ ...sessionResult, workload }),
  };
}

export type SkyscrapersPlay = GamePlay<
  SkyscrapersDifficulty,
  SkyscrapersProblemIdentity,
  SkyscrapersSession,
  SkyscrapersResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    city: SkyscrapersCityView;
    selectedCellIndex: number | null;
    inputMode: SkyscrapersInputMode;
    canInputHeight: boolean;
    retractionCount: number;
    operation: SkyscrapersOperation | null;
    selectCell: (cellIndex: number) => void;
    viewFrom: (viewpoint: SkyscrapersViewpoint) => void;
    inputHeight: (height: number) => void;
    clearLot: () => void;
    toggleMemoInput: () => void;
  };

type SkyscrapersPlayState = {
  problemIdentity: SkyscrapersProblemIdentity;
  workload: SkyscrapersSolveWorkload;
  session: SkyscrapersSession;
  progress: GameProgress;
  inputMode: SkyscrapersInputMode;
  operation: SkyscrapersOperation | null;
};

function createPlayState(
  { problem, identity, workload }: SkyscrapersPooledProblem,
  startedAt: number,
): SkyscrapersPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createSkyscrapersSession(problem, startedAt),
    progress: "playing",
    inputMode: "building",
    operation: null,
  };
}

function selectProblem(
  difficulty: SkyscrapersDifficulty,
  avoidedProblemId: ProblemId | undefined,
): SkyscrapersPooledProblem {
  return selectProblemAvoiding(
    (seed) => selectSkyscrapersProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

function operateInPlay(
  current: SkyscrapersPlayState,
  operate: (session: SkyscrapersSession) => SkyscrapersSession,
): SkyscrapersPlayState {
  const next = applyPlaySession(current, operate(current.session));
  return next === current ? current : { ...next, operation: null };
}

function changeLotInPlay(
  current: SkyscrapersPlayState,
  operationId: number,
  operate: (
    session: SkyscrapersSession,
    inputMode: SkyscrapersInputMode,
  ) => SkyscrapersSessionInput,
  { silent = false } = {},
): SkyscrapersPlayState {
  const input = operate(current.session, current.inputMode);
  return input.change === null
    ? current
    : {
        ...applyPlaySession(current, input.session),
        operation: { id: operationId, silent, ...input.change },
      };
}

export function useSkyscrapersPlay(
  difficulty: SkyscrapersDifficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: SkyscrapersPooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): SkyscrapersPlay {
  const [play, setPlay] = useState<SkyscrapersPlayState>(() =>
    restorePlayState(
      "skyscrapers",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ?? selectProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      {
        createHistoryEntry: ({ puzzleState }) => ({
          puzzleState,
          cellIndex: 0,
        }),
      },
    ),
  );
  useEffect(
    () => savePlayState("skyscrapers", playProblemId, play),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload, inputMode } = play;
  const { problem, puzzleState, viewpoint } = session;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const selectCell = useCallback((cellIndex: number) => {
    setPlay((current) =>
      operateInPlay(current, (operated) =>
        selectSkyscrapersSessionCell(operated, cellIndex),
      ),
    );
  }, []);

  const viewFrom = useCallback((nextViewpoint: SkyscrapersViewpoint) => {
    setPlay((current) =>
      operateInPlay(current, (operated) =>
        toggleSkyscrapersSessionViewpoint(operated, nextViewpoint),
      ),
    );
  }, []);

  const inputHeight = useCallback((height: number) => {
    const inputAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      changeLotInPlay(current, operationId, (operated, mode) =>
        inputSkyscrapersSessionHeight(operated, mode, height, inputAt),
      ),
    );
  }, []);

  const clearLot = useCallback(() => {
    const clearedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      changeLotInPlay(
        current,
        operationId,
        (operated) => clearSkyscrapersSessionLot(operated, clearedAt),
        { silent: true },
      ),
    );
  }, []);

  const toggleMemoInput = useCallback(() => {
    setPlay((current) =>
      current.progress === "playing"
        ? {
            ...current,
            inputMode: current.inputMode === "memo" ? "building" : "memo",
          }
        : current,
    );
  }, []);

  const undo = useCallback(() => {
    setPlay((current) => operateInPlay(current, undoSkyscrapersSession));
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => operateInPlay(current, restartSkyscrapersSession));
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createSkyscrapersSession(current.session.problem, startedAt),
      ),
      inputMode: "building",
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

  const city = useMemo(
    () => createSkyscrapersCityView(problem.board, puzzleState, viewpoint),
    [problem.board, puzzleState, viewpoint],
  );

  const result = useMemo(() => {
    const sessionResult = getSkyscrapersSessionResult(session);
    return sessionResult
      ? createSkyscrapersResult(sessionResult, workload)
      : null;
  }, [session, workload]);

  return {
    difficulty,
    problemIdentity,
    session,
    status: session.status,
    progress,
    startedAt: session.startedAt,
    completedAt: session.clearedAt,
    elapsedMs,
    result,
    city,
    selectedCellIndex: session.selectedCellIndex,
    inputMode,
    canInputHeight: canInputSkyscrapersSessionHeight(session, inputMode),
    retractionCount: session.retractionCount,
    operation: play.operation,
    canUndo: canUndoSkyscrapersSession(session),
    canRestart: canRestartSkyscrapersSession(session),
    selectCell,
    viewFrom,
    inputHeight,
    clearLot,
    toggleMemoInput,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
