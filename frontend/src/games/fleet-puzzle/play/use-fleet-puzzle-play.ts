import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useRef, useState } from "react";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import {
  createFleetPuzzleLineOperation,
  createFleetPuzzleStrokeEndOperation,
  createFleetPuzzleStrokeOperation,
  type FleetPuzzleOperation,
} from "@/games/fleet-puzzle/play/operation";
import type {
  FleetPuzzleProblemIdentity,
  FleetPuzzleSolveWorkload,
} from "@/games/fleet-puzzle/problem/problem";
import type { FleetPuzzlePooledProblem } from "@/games/fleet-puzzle/problem/problem-pool";
import {
  type FleetPuzzleBoard,
  type FleetPuzzleLine,
  type FleetPuzzleMarks,
  type FleetPuzzlePlacedMark,
  INITIAL_FLEET_PUZZLE_SELECTED_MARK,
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
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import type { PlayStateCodec } from "@/games/play-state-persistence";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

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
    /** 指を離した操作までの盤面。違反・数字の比べ・一覧のへこみに使う。 */
    committedMarks: FleetPuzzleMarks;
    selectedMark: FleetPuzzlePlacedMark;
    operation: FleetPuzzleOperation | null;
    retractedShipCount: number;
    /** 待った・盤面を戻す・リセットなど、なぞる元の盤面が替わるたびに変わる値。 */
    boardRevision: string;
    selectMark: (mark: FleetPuzzlePlacedMark) => void;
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
  selectedMark: FleetPuzzlePlacedMark;
  /** 指を離すまでのなぞり。離したときに session の1手にする。 */
  stroke: FleetPuzzleStroke | null;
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
    selectedMark: INITIAL_FLEET_PUZZLE_SELECTED_MARK,
    stroke: null,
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

function traceStroke(
  state: FleetPuzzlePlayState,
  stroke: FleetPuzzleStroke,
  operationId: number,
): FleetPuzzlePlayState {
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
  return applyPlaySession(next, nextSession);
}

function pressLine(
  state: FleetPuzzlePlayState,
  line: FleetPuzzleLine,
  operationId: number,
): FleetPuzzlePlayState {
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
        operation: null,
      };
}

const fleetPuzzlePlayDefinition = defineGamePlay({
  gameId: "fleet-puzzle",
  createState: createPlayState,
  codec: playStateCodec,
  createHistoryEntry: (session) => session.puzzleState,
  replay: createReplay<FleetPuzzlePlayState>(createFleetPuzzleSession, {
    selectedMark: INITIAL_FLEET_PUZZLE_SELECTED_MARK,
    stroke: null,
    operation: null,
  }),
  getSessionResult: getFleetPuzzleSessionResult,
  createResult: (sessionResult, { workload }) =>
    createFleetPuzzleResult(sessionResult, workload),
});

export function useFleetPuzzlePlay(
  difficulty: FleetPuzzleDifficulty,
  pooledProblem: FleetPuzzlePooledProblem,
  problemId: ProblemId,
): FleetPuzzlePlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(fleetPuzzlePlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(fleetPuzzlePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, stroke, selectedMark } = play;
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const selectMark = useCallback((mark: FleetPuzzlePlacedMark) => {
    setPlay((current) => ({ ...current, selectedMark: mark }));
  }, []);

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
    setPlay((current) =>
      replaceSession(current, undoFleetPuzzleSession(current.session)),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => ({
      ...replaceSession(current, restartFleetPuzzleSession(current.session)),
      selectedMark: INITIAL_FLEET_PUZZLE_SELECTED_MARK,
    }));
  }, []);

  const marks = useMemo(
    () => getShownMarks({ session, stroke }),
    [session, stroke],
  );

  return {
    ...gamePlay,
    board: session.problem.board,
    marks,
    committedMarks: session.puzzleState,
    selectedMark,
    operation: play.operation,
    retractedShipCount: getFleetPuzzleSessionRetractedShipCount(session),
    canUndo: canUndoFleetPuzzleSession(session),
    canRestart: canRestartFleetPuzzleSession(session),
    boardRevision: `${session.startedAt}:${session.restartCount}:${session.undoCount}`,
    selectMark,
    traceStroke: handleTraceStroke,
    endStroke: handleEndStroke,
    cancelStroke,
    pressLine: handlePressLine,
    undo,
    restart,
  };
}

export const _private = { createPlayState };
