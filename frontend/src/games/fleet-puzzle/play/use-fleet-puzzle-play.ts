import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import { SETTLE_DELAY_MS } from "@/games/fleet-puzzle/play/settle-delay";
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
import { getFleetPuzzleClueState } from "@/games/fleet-puzzle/puzzle/rules";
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

/**
 * 盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。`cellIndices` は、その操作で変わったマス。
 * `line-rejected` は、船の数が合っていない数字を押したこと。盤面は変わらない。
 */
export type FleetPuzzleOperation = { id: number } & (
  | {
      type: "ship-placed" | "water-placed" | "emptied";
      cellIndices: readonly number[];
    }
  | {
      type: "line-filled";
      line: FleetPuzzleLine;
      cellIndices: readonly number[];
    }
  | { type: "line-rejected"; line: FleetPuzzleLine }
);

type FleetPuzzlePaintOperation = Extract<
  FleetPuzzleOperation,
  { type: "ship-placed" | "water-placed" | "emptied" }
>;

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
    /** 違反・数字の比べ・見つけた船の知らせに使う盤面。 */
    settledMarks: FleetPuzzleMarks;
    operation: FleetPuzzleOperation | null;
    /** 始めのマスから今の指の位置までのマス。1マスを押すだけなら、そのマスだけを渡す。 */
    traceStroke: (cellIndices: readonly number[]) => void;
    endStroke: () => void;
    cancelStroke: () => void;
    pressLine: (line: FleetPuzzleLine) => void;
  };

type FleetPuzzlePlayState = {
  problemIdentity: FleetPuzzleProblemIdentity;
  workload: FleetPuzzleSolveWorkload;
  session: FleetPuzzleSession;
  progress: GameProgress;
  /** 指を離すまでのなぞり。離したときに session の1手にする。 */
  strokeCellIndices: readonly number[] | null;
  /** 1マスだけ押して置いたばかりの船。海へ進める途中かもしれないので、まだ知らせとクリアに数えない。 */
  unsettledCellIndex: number | null;
  operation: FleetPuzzleOperation | null;
};

const operationTypeByMark = {
  ship: "ship-placed",
  water: "water-placed",
} as const satisfies Record<
  Exclude<FleetPuzzleMark, null>,
  FleetPuzzlePaintOperation["type"]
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
export function createFleetPuzzlePaintOperation(
  id: number,
  marks: FleetPuzzleMarks,
  cellIndices: readonly number[],
): FleetPuzzlePaintOperation | null {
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
    unsettledCellIndex: null,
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

function getSettledMarks({
  session,
  unsettledCellIndex,
}: Pick<
  FleetPuzzlePlayState,
  "session" | "unsettledCellIndex"
>): FleetPuzzleMarks {
  return unsettledCellIndex === null
    ? session.puzzleState
    : session.puzzleState.with(unsettledCellIndex, null);
}

/** 置いたばかりの船を、海へ進める途中ではなかったものとして確定する。 */
function settle(state: FleetPuzzlePlayState): FleetPuzzlePlayState {
  return state.unsettledCellIndex === null
    ? state
    : applyPlaySession(
        { ...state, unsettledCellIndex: null },
        confirmFleetPuzzleSessionClear(state.session),
      );
}

/** 置いたばかりの船のマスに指を置いている間は、海へ進める途中なので確定しない。 */
function settleUnlessPressing(
  state: FleetPuzzlePlayState,
): FleetPuzzlePlayState {
  return state.strokeCellIndices === null ? settle(state) : state;
}

function traceStroke(
  current: FleetPuzzlePlayState,
  cellIndices: readonly number[],
  operationId: number,
): FleetPuzzlePlayState {
  const state =
    current.unsettledCellIndex === cellIndices[0] ? current : settle(current);
  if (state.progress !== "playing") {
    return state;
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
      createFleetPuzzlePaintOperation(operationId, marks, newlyPaintedCells) ??
      state.operation,
  };
}

function endStroke(
  state: FleetPuzzlePlayState,
  operatedAt: number,
): FleetPuzzlePlayState {
  if (state.strokeCellIndices === null) {
    return state;
  }

  const [startIndex, ...passedIndices] = state.strokeCellIndices;
  const session = paintFleetPuzzleSessionStroke(
    state.session,
    state.strokeCellIndices,
    operatedAt,
  );
  const pressedShip =
    session !== state.session &&
    passedIndices.length === 0 &&
    startIndex !== undefined &&
    session.puzzleState[startIndex] === "ship";
  return applyPlaySession(
    {
      ...state,
      strokeCellIndices: null,
      unsettledCellIndex: pressedShip ? startIndex : null,
    },
    session,
  );
}

function pressLine(
  current: FleetPuzzlePlayState,
  line: FleetPuzzleLine,
  operationId: number,
): FleetPuzzlePlayState {
  const state = settle(current);
  if (state.progress !== "playing") {
    return state;
  }

  const { board } = state.session.problem;
  const before = state.session.puzzleState;
  if (getFleetPuzzleClueState(board, before, line) !== "exact") {
    return {
      ...state,
      operation: { id: operationId, type: "line-rejected", line },
    };
  }

  const next = applyPlaySession(
    state,
    fillFleetPuzzleSessionLineWater(state.session, line),
  );
  return next === state
    ? state
    : {
        ...next,
        operation: {
          id: operationId,
          type: "line-filled",
          line,
          cellIndices: listChangedCells(before, next.session.puzzleState),
        },
      };
}

function replaceSession(
  state: FleetPuzzlePlayState,
  session: FleetPuzzleSession,
): FleetPuzzlePlayState {
  const next = applyPlaySession(state, session);
  return next === state
    ? state
    : {
        ...next,
        strokeCellIndices: null,
        unsettledCellIndex: null,
        operation: null,
      };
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
  const {
    session,
    progress,
    problemIdentity,
    workload,
    strokeCellIndices,
    unsettledCellIndex,
  } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const settling = unsettledCellIndex !== null && strokeCellIndices === null;
  // 待つ間に別のマスを押して待つ相手が替わったら、待ち直す。
  // biome-ignore lint/correctness/useExhaustiveDependencies: 上の理由で `unsettledCellIndex` を足す。
  useEffect(() => {
    if (!settling) {
      return;
    }
    function settleNow() {
      setPlay(settleUnlessPressing);
    }
    // 画面を離れる前にクリアを記録に残せるよう、描画と記録の保存まで済ませる。
    function settleBeforeLeaving() {
      flushSync(settleNow);
    }
    const timer = window.setTimeout(settleNow, SETTLE_DELAY_MS);
    // 盤面の外を押したら、海へ進める次の指は来ない。盤面が先に受けて、同じマスなら指を置いた状態にしている。
    window.addEventListener("pointerdown", settleNow);
    window.addEventListener("pagehide", settleBeforeLeaving);
    // popstate では、ルーターが先に画面を替えて、確定したクリアを残せないことがある。Navigation API があれば、画面が替わる前に受ける。
    const leaving = window.navigation ?? window;
    const leavingEventType = window.navigation ? "navigate" : "popstate";
    leaving.addEventListener(leavingEventType, settleBeforeLeaving, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", settleNow);
      window.removeEventListener("pagehide", settleBeforeLeaving);
      leaving.removeEventListener(leavingEventType, settleBeforeLeaving, true);
    };
  }, [settling, unsettledCellIndex]);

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

  const handlePressLine = useCallback((line: FleetPuzzleLine) => {
    const operationId = nextOperationId.current++;
    setPlay((current) => pressLine(current, line, operationId));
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
      unsettledCellIndex: null,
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

  const settledMarks = useMemo(
    () => getSettledMarks({ session, unsettledCellIndex }),
    [session, unsettledCellIndex],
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
    settledMarks,
    operation: play.operation,
    canUndo: canUndoFleetPuzzleSession(session),
    canRestart: canRestartFleetPuzzleSession(session),
    traceStroke: handleTraceStroke,
    endStroke: handleEndStroke,
    cancelStroke,
    pressLine: handlePressLine,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
