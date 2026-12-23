import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import type {
  FleetPuzzleProblemIdentity,
  FleetPuzzleSolveWorkload,
} from "@/games/fleet-puzzle/problem/problem";
import type { FleetPuzzlePooledProblem } from "@/games/fleet-puzzle/problem/problem-pool";
import { selectFleetPuzzleProblemForDifficulty } from "@/games/fleet-puzzle/problem-selection";
import type {
  FleetPuzzleBoard,
  FleetPuzzleLine,
  FleetPuzzleMark,
  FleetPuzzleMarks,
} from "@/games/fleet-puzzle/puzzle/board";
import { paintFleetPuzzleStroke } from "@/games/fleet-puzzle/puzzle/transitions";
import {
  calculateFleetPuzzlePlayScore,
  calculateFleetPuzzleSpeedScoreRule,
  type FleetPuzzlePlayScore,
} from "@/games/fleet-puzzle/score";
import {
  canRestartFleetPuzzleSession,
  canUndoFleetPuzzleSession,
  confirmFleetPuzzleSessionClear,
  createFleetPuzzleSession,
  type FleetPuzzleSession,
  type FleetPuzzleSessionResult,
  fillFleetPuzzleSessionLineWater,
  getFleetPuzzleSessionResult,
  paintFleetPuzzleSessionStroke,
  restartFleetPuzzleSession,
  undoFleetPuzzleSession,
} from "@/games/fleet-puzzle/session/session";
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
  type PlayStateCodec,
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";

/** 盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。`cellIndices` は、その操作で変わったマス。 */
export type FleetPuzzleOperation = {
  id: number;
  type: "ship-placed" | "water-placed" | "emptied";
  cellIndices: readonly number[];
};

export type FleetPuzzleResult = FleetPuzzleSessionResult & {
  workload: FleetPuzzleSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: FleetPuzzlePlayScore;
};

export function createFleetPuzzleResult(
  sessionResult: FleetPuzzleSessionResult,
  workload: FleetPuzzleSolveWorkload,
): FleetPuzzleResult {
  const speedRule = calculateFleetPuzzleSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateFleetPuzzlePlayScore({
      elapsedMs: sessionResult.elapsedMs,
      workload,
    }),
  };
}

export type FleetPuzzlePlay = GamePlay<
  FleetPuzzleDifficulty,
  FleetPuzzleProblemIdentity,
  FleetPuzzleSession,
  FleetPuzzleResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    board: FleetPuzzleBoard;
    /** 指を離す前のなぞりも塗った盤面。 */
    marks: FleetPuzzleMarks;
    operation: FleetPuzzleOperation | null;
    /** 始めのマスから今の指の位置までのマス。1マスを押すだけなら、そのマスだけを渡す。 */
    traceStroke: (cellIndices: readonly number[]) => void;
    endStroke: () => void;
    cancelStroke: () => void;
    fillLineWater: (line: FleetPuzzleLine) => void;
  };

type FleetPuzzlePlayState = {
  problemIdentity: FleetPuzzleProblemIdentity;
  workload: FleetPuzzleSolveWorkload;
  session: FleetPuzzleSession;
  progress: GameProgress;
  /** 指を離すまでのなぞり。離したときに session の1手にする。 */
  strokeCellIndices: readonly number[] | null;
  operation: FleetPuzzleOperation | null;
};

/** 最後の船のマスを押した後、海へ押し進める次の指を待つ時間。 */
const CLEAR_CONFIRMATION_DELAY_MS = 300;

const operationTypeByMark = {
  ship: "ship-placed",
  water: "water-placed",
} as const satisfies Record<
  Exclude<FleetPuzzleMark, null>,
  FleetPuzzleOperation["type"]
>;

function listChangedCells(
  before: FleetPuzzleMarks,
  after: FleetPuzzleMarks,
): number[] {
  return after.flatMap((mark, cellIndex) =>
    mark === before[cellIndex] ? [] : [cellIndex],
  );
}

/** 1回の操作で変わったマスは、どれも同じ状態になる。 */
export function createFleetPuzzleOperation(
  id: number,
  marks: FleetPuzzleMarks,
  cellIndices: readonly number[],
): FleetPuzzleOperation | null {
  const [firstCellIndex] = cellIndices;
  if (firstCellIndex === undefined) {
    return null;
  }
  const mark = marks[firstCellIndex] ?? null;
  return {
    id,
    type: mark === null ? "emptied" : operationTypeByMark[mark],
    cellIndices,
  };
}

function createPlayState(
  { problem, identity, workload }: FleetPuzzlePooledProblem,
  startedAt: number,
): FleetPuzzlePlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createFleetPuzzleSession(problem, startedAt),
    progress: "playing",
    strokeCellIndices: null,
    operation: null,
  };
}

// 離していない指は開き直した画面に続かないので、なぞりは残さない。
const playStateCodec: PlayStateCodec<FleetPuzzlePlayState> = {
  serialize(state) {
    return { ...state, strokeCellIndices: null };
  },
  deserialize(value) {
    return value as FleetPuzzlePlayState;
  },
};

function getShownMarks({
  session,
  strokeCellIndices,
}: Pick<
  FleetPuzzlePlayState,
  "session" | "strokeCellIndices"
>): FleetPuzzleMarks {
  return strokeCellIndices === null
    ? session.puzzleState
    : paintFleetPuzzleStroke(
        session.problem.board,
        session.puzzleState,
        strokeCellIndices,
      );
}

function traceStroke(
  state: FleetPuzzlePlayState,
  cellIndices: readonly number[],
  operationId: number,
): FleetPuzzlePlayState {
  if (state.progress !== "playing") {
    return state;
  }

  const pendingCell = state.session.pendingClear?.cellIndex;
  if (pendingCell !== undefined && pendingCell !== cellIndices[0]) {
    return applyPlaySession(
      state,
      confirmFleetPuzzleSessionClear(state.session),
    );
  }

  const next = { ...state, strokeCellIndices: cellIndices };
  const marks = getShownMarks(next);
  const paintedCells = new Set(
    listChangedCells(state.session.puzzleState, marks),
  );
  // なぞりを縮めて元へ戻ったマスは、塗る操作ではないので知らせない。
  const newlyPaintedCells = listChangedCells(
    getShownMarks(state),
    marks,
  ).filter((cellIndex) => paintedCells.has(cellIndex));
  return {
    ...next,
    operation:
      createFleetPuzzleOperation(operationId, marks, newlyPaintedCells) ??
      state.operation,
  };
}

function endStroke(
  state: FleetPuzzlePlayState,
  operatedAt: number,
): FleetPuzzlePlayState {
  return state.strokeCellIndices === null
    ? state
    : applyPlaySession(
        { ...state, strokeCellIndices: null },
        paintFleetPuzzleSessionStroke(
          state.session,
          state.strokeCellIndices,
          operatedAt,
        ),
      );
}

function fillLineWater(
  state: FleetPuzzlePlayState,
  line: FleetPuzzleLine,
  operationId: number,
): FleetPuzzlePlayState {
  const next = applyPlaySession(
    state,
    fillFleetPuzzleSessionLineWater(state.session, line),
  );
  return next === state
    ? state
    : {
        ...next,
        operation:
          createFleetPuzzleOperation(
            operationId,
            next.session.puzzleState,
            listChangedCells(
              state.session.puzzleState,
              next.session.puzzleState,
            ),
          ) ?? state.operation,
      };
}

function replaceSession(
  state: FleetPuzzlePlayState,
  session: FleetPuzzleSession,
): FleetPuzzlePlayState {
  const next = applyPlaySession(state, session);
  return next === state
    ? state
    : { ...next, strokeCellIndices: null, operation: null };
}

function selectProblem(
  difficulty: FleetPuzzleDifficulty,
  avoidedProblemId: ProblemId | undefined,
): FleetPuzzlePooledProblem {
  return selectProblemAvoiding(
    (seed) => selectFleetPuzzleProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

export function useFleetPuzzlePlay(
  difficulty: FleetPuzzleDifficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: FleetPuzzlePooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): FleetPuzzlePlay {
  const [play, setPlay] = useState(() =>
    restorePlayState(
      "fleet-puzzle",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ?? selectProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      playStateCodec,
    ),
  );
  useEffect(
    () => savePlayState("fleet-puzzle", playProblemId, play, playStateCodec),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload, strokeCellIndices } =
    play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const waitsForClear =
    session.pendingClear !== null && strokeCellIndices === null;
  useEffect(() => {
    if (!waitsForClear) {
      return;
    }
    const timer = window.setTimeout(
      () =>
        setPlay((current) =>
          applyPlaySession(
            current,
            confirmFleetPuzzleSessionClear(current.session),
          ),
        ),
      CLEAR_CONFIRMATION_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [waitsForClear]);

  const handleTraceStroke = useCallback((cellIndices: readonly number[]) => {
    const operationId = nextOperationId.current++;
    setPlay((current) => traceStroke(current, cellIndices, operationId));
  }, []);

  const handleEndStroke = useCallback(() => {
    const operatedAt = Date.now();
    setPlay((current) => endStroke(current, operatedAt));
  }, []);

  const cancelStroke = useCallback(() => {
    setPlay((current) =>
      current.strokeCellIndices === null
        ? current
        : { ...current, strokeCellIndices: null },
    );
  }, []);

  const handleFillLineWater = useCallback((line: FleetPuzzleLine) => {
    const operationId = nextOperationId.current++;
    setPlay((current) => fillLineWater(current, line, operationId));
  }, []);

  const undo = useCallback(() => {
    const operatedAt = Date.now();
    setPlay((current) =>
      replaceSession(
        current,
        undoFleetPuzzleSession(current.session, operatedAt),
      ),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      replaceSession(current, restartFleetPuzzleSession(current.session)),
    );
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createFleetPuzzleSession(current.session.problem, startedAt),
      ),
      strokeCellIndices: null,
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

  const marks = useMemo(
    () => getShownMarks({ session, strokeCellIndices }),
    [session, strokeCellIndices],
  );

  const result = useMemo(() => {
    const sessionResult = getFleetPuzzleSessionResult(session);
    return sessionResult
      ? createFleetPuzzleResult(sessionResult, workload)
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
    board: session.problem.board,
    marks,
    operation: play.operation,
    canUndo: canUndoFleetPuzzleSession(session),
    canRestart: canRestartFleetPuzzleSession(session),
    traceStroke: handleTraceStroke,
    endStroke: handleEndStroke,
    cancelStroke,
    fillLineWater: handleFillLineWater,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState, CLEAR_CONFIRMATION_DELAY_MS };
