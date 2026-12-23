import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import {
  createFleetPuzzleLineOperation,
  createFleetPuzzleStrokeEndOperation,
  createFleetPuzzleStrokeOperation,
  type FleetPuzzleOperation,
} from "@/games/fleet-puzzle/play/operation";
import { SETTLE_DELAY_MS } from "@/games/fleet-puzzle/play/settle-delay";
import type { FleetPuzzleShipDecision } from "@/games/fleet-puzzle/play/ship-decision";
import { useShipDecision } from "@/games/fleet-puzzle/play/use-ship-decision";
import type {
  FleetPuzzleProblemIdentity,
  FleetPuzzleSolveWorkload,
} from "@/games/fleet-puzzle/problem/problem";
import type { FleetPuzzlePooledProblem } from "@/games/fleet-puzzle/problem/problem-pool";
import { selectFleetPuzzleProblemForDifficulty } from "@/games/fleet-puzzle/problem-selection";
import type {
  FleetPuzzleBoard,
  FleetPuzzleLine,
  FleetPuzzleMarks,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  type FleetPuzzleStroke,
  previewFleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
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
  getFleetPuzzleSessionRetractedShipCount,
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
    score: calculateFleetPuzzlePlayScore({ ...sessionResult, workload }),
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
    /** 指を離す前の操作も塗った盤面。 */
    marks: FleetPuzzleMarks;
    /** 違反・数字の比べ・見つけた船の知らせに使う盤面。 */
    settledMarks: FleetPuzzleMarks;
    operation: FleetPuzzleOperation | null;
    shipDecision: FleetPuzzleShipDecision | null;
    retractedShipCount: number;
    traceStroke: (stroke: FleetPuzzleStroke) => void;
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
  stroke: FleetPuzzleStroke | null;
  /** 1マスだけ押して置いたばかりの船。海へ進める途中かもしれないので、まだ知らせとクリアに数えない。 */
  unsettledCellIndex: number | null;
  operation: FleetPuzzleOperation | null;
};

function createPlayState(
  { problem, identity, workload }: FleetPuzzlePooledProblem,
  startedAt: number,
): FleetPuzzlePlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createFleetPuzzleSession(problem, startedAt),
    progress: "playing",
    stroke: null,
    unsettledCellIndex: null,
    operation: null,
  };
}

// 離していない指は開き直した画面に続かないので、なぞりは残さない。
const playStateCodec: PlayStateCodec<FleetPuzzlePlayState> = {
  serialize(state) {
    return { ...state, stroke: null };
  },
  deserialize(value) {
    return value as FleetPuzzlePlayState;
  },
};

function getShownMarks({
  session,
  stroke,
}: Pick<FleetPuzzlePlayState, "session" | "stroke">): FleetPuzzleMarks {
  return stroke === null
    ? session.puzzleState
    : previewFleetPuzzleStroke(
        session.problem.board,
        session.puzzleState,
        stroke,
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
  return state.stroke === null ? settle(state) : state;
}

function traceStroke(
  current: FleetPuzzlePlayState,
  stroke: FleetPuzzleStroke,
  operationId: number,
): FleetPuzzlePlayState {
  const state =
    current.unsettledCellIndex === stroke.cellIndices[0]
      ? current
      : settle(current);
  if (state.progress !== "playing") {
    return state;
  }

  const next = { ...state, stroke };
  return {
    ...next,
    operation:
      createFleetPuzzleStrokeOperation(operationId, {
        start: state.session.puzzleState,
        before: getShownMarks(state),
        after: getShownMarks(next),
      }) ?? state.operation,
  };
}

function endStroke(
  state: FleetPuzzlePlayState,
  { operatedAt, operationId }: { operatedAt: number; operationId: number },
): FleetPuzzlePlayState {
  const { stroke, session } = state;
  if (stroke === null) {
    return state;
  }

  const nextSession = paintFleetPuzzleSessionStroke(
    session,
    stroke,
    operatedAt,
  );
  const next = {
    ...state,
    stroke: null,
    operation:
      createFleetPuzzleStrokeEndOperation(
        operationId,
        session.problem.board,
        stroke,
        {
          start: session.puzzleState,
          before: getShownMarks(state),
          after: nextSession.puzzleState,
        },
      ) ?? state.operation,
  };
  if (nextSession === session) {
    return next;
  }

  const [startIndex = null] = stroke.cellIndices;
  const pressedShip =
    stroke.firstNeighborIndex === null &&
    startIndex !== null &&
    nextSession.puzzleState[startIndex] === "ship";
  return applyPlaySession(
    { ...next, unsettledCellIndex: pressedShip ? startIndex : null },
    nextSession,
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

  const next = applyPlaySession(
    state,
    fillFleetPuzzleSessionLineWater(state.session, line),
  );
  return {
    ...next,
    operation:
      createFleetPuzzleLineOperation(operationId, state.session.problem.board, {
        line,
        before: state.session.puzzleState,
        after: next.session.puzzleState,
      }) ?? state.operation,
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
        stroke: null,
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
      {
        codec: playStateCodec,
        createHistoryEntry: (session) => session.puzzleState,
      },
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
    stroke,
    unsettledCellIndex,
  } = play;
  // クリアが決まると解けた時刻に戻るので、決まるのを待つ間も解けた時刻で止めておく。
  const elapsedMs = useSessionElapsedMs(
    confirmFleetPuzzleSessionClear(session),
  );
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const settling = unsettledCellIndex !== null && stroke === null;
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
    let timer = window.setTimeout(settleNow, SETTLE_DELAY_MS);
    // 待ったと盤面を戻すは指を離したときに効くので、押した時点で待ち直し、クリアが先に決まらないようにする。
    function waitAgain() {
      window.clearTimeout(timer);
      timer = window.setTimeout(settleNow, SETTLE_DELAY_MS);
    }
    window.addEventListener("pointerdown", waitAgain);
    window.addEventListener("pagehide", settleBeforeLeaving);
    // popstate では、ルーターが先に画面を替えて、確定したクリアを残せないことがある。Navigation API があれば、画面が替わる前に受ける。
    const leaving = window.navigation ?? window;
    const leavingEventType = window.navigation ? "navigate" : "popstate";
    leaving.addEventListener(leavingEventType, settleBeforeLeaving, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", waitAgain);
      window.removeEventListener("pagehide", settleBeforeLeaving);
      leaving.removeEventListener(leavingEventType, settleBeforeLeaving, true);
    };
  }, [settling, unsettledCellIndex]);

  const handleTraceStroke = useCallback((nextStroke: FleetPuzzleStroke) => {
    const operationId = nextOperationId.current++;
    setPlay((current) => traceStroke(current, nextStroke, operationId));
  }, []);

  const handleEndStroke = useCallback(() => {
    const operatedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) => endStroke(current, { operatedAt, operationId }));
  }, []);

  const cancelStroke = useCallback(() => {
    setPlay((current) =>
      current.stroke === null ? current : { ...current, stroke: null },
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
      stroke: null,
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
    () => getShownMarks({ session, stroke }),
    [session, stroke],
  );

  const settledMarks = useMemo(
    () => getSettledMarks({ session, unsettledCellIndex }),
    [session, unsettledCellIndex],
  );

  const shipDecision = useShipDecision({
    board: session.problem.board,
    settledMarks,
    operation: play.operation,
    playing: progress === "playing",
    round: `${session.startedAt}:${session.restartCount}`,
  });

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
    shipDecision,
    retractedShipCount: getFleetPuzzleSessionRetractedShipCount(session),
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
