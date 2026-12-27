import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useRef, useState } from "react";
import type { IceFloorMazeDifficulty } from "@/games/ice-floor-maze/difficulty";
import type {
  IceFloorMazeProblemIdentity,
  IceFloorMazeRecordedProblemIdentity,
} from "@/games/ice-floor-maze/problem/problem";
import type { IceFloorMazePooledProblem } from "@/games/ice-floor-maze/problem/problem-pool";
import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import {
  findIceFloorMazeDeadlock,
  type IceFloorMazeDeadlock,
} from "@/games/ice-floor-maze/puzzle/deadlock";
import {
  doesIceFloorMazeSlidePassGoal,
  getIceFloorMazeNeighbor,
  type IceFloorMazeDirection,
  type IceFloorMazeShift,
  type IceFloorMazeSlide,
} from "@/games/ice-floor-maze/puzzle/rules";
import type {
  IceFloorMazeState,
  IceFloorMazeStateCell,
} from "@/games/ice-floor-maze/puzzle/state";
import {
  calculateIceFloorMazeMoveDelta,
  calculateIceFloorMazePlayScore,
  calculateIceFloorMazeSpeedScoreRule,
  getIceFloorMazeSpeedReference,
  type IceFloorMazePlayScore,
  type IceFloorMazeSpeedReference,
} from "@/games/ice-floor-maze/score";
import {
  canRestartIceFloorMazeSession,
  canUndoIceFloorMazeSession,
  createIceFloorMazeSession,
  getIceFloorMazeSessionResult,
  type IceFloorMazeSession,
  type IceFloorMazeSessionResult,
  restartIceFloorMazeSession,
  slideIceFloorMazeSessionPiece,
  undoIceFloorMazeSession,
} from "@/games/ice-floor-maze/session/session";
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

export type IceFloorMazeLastSlide = {
  id: number;
  direction: IceFloorMazeDirection;
  from: number;
  to: number;
  path: readonly number[];
  crumbledRock: number | null;
  crackedIce: readonly number[];
  pushedSnow: IceFloorMazeShift | null;
  movedBlock: IceFloorMazeShift | null;
  stoppedOnFloor: boolean;
  passedGoal: boolean;
  isClearingMove: boolean;
  entersTrap: boolean;
};

export function createIceFloorMazeLastSlide({
  id,
  board,
  goal,
  slide,
  isClearingMove,
  entersTrap,
}: {
  id: number;
  board: IceFloorMazeBoard;
  goal: number | null;
  slide: Extract<IceFloorMazeSlide, { status: "slid" }>;
  isClearingMove: boolean;
  entersTrap: boolean;
}): IceFloorMazeLastSlide {
  return {
    id,
    direction: slide.direction,
    from: slide.from,
    to: slide.to,
    path: slide.path,
    crumbledRock: slide.crumbledRock,
    crackedIce: slide.crackedIce,
    pushedSnow: slide.pushedSnow,
    movedBlock: slide.movedBlock,
    stoppedOnFloor: board.cells[slide.to] === "floor",
    passedGoal: goal !== null && doesIceFloorMazeSlidePassGoal(slide, goal),
    isClearingMove,
    entersTrap,
  };
}

export type IceFloorMazeBlockedInput = {
  id: number;
  direction: IceFloorMazeDirection;
  from: number;
  stopper: number | null;
};

export function createIceFloorMazeBlockedInput(
  board: IceFloorMazeBoard,
  { direction, from }: Extract<IceFloorMazeSlide, { status: "blocked" }>,
  id: number,
): IceFloorMazeBlockedInput {
  return {
    id,
    direction,
    from,
    stopper: getIceFloorMazeNeighbor(board, from, direction),
  };
}

export type IceFloorMazeResult = IceFloorMazeSessionResult & {
  speedReference: IceFloorMazeSpeedReference;
  optimalMoveCount: number;
  moveDelta: number;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: IceFloorMazePlayScore;
};

export function createIceFloorMazeResult(
  sessionResult: IceFloorMazeSessionResult,
  problemIdentity: IceFloorMazeRecordedProblemIdentity,
  optimalMoveCount: number,
): IceFloorMazeResult {
  const speedReference = getIceFloorMazeSpeedReference(problemIdentity);
  const speedRule = calculateIceFloorMazeSpeedScoreRule({
    speedReference,
    optimalMoveCount,
  });

  return {
    ...sessionResult,
    speedReference,
    optimalMoveCount,
    moveDelta: calculateIceFloorMazeMoveDelta({
      moveCount: sessionResult.moveCount,
      optimalMoveCount,
    }),
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateIceFloorMazePlayScore({
      elapsedMs: sessionResult.elapsedMs,
      moveCount: sessionResult.moveCount,
      speedReference,
      optimalMoveCount,
    }),
  };
}

export type IceFloorMazePlay = GamePlay<
  IceFloorMazeDifficulty,
  IceFloorMazeProblemIdentity,
  IceFloorMazeSession,
  IceFloorMazeResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    board: IceFloorMazeBoard;
    goal: number;
    position: number;
    cells: readonly IceFloorMazeStateCell[];
    blocks: readonly number[];
    moveCount: number;
    undoCount: number;
    restartCount: number;
    optimalMoveCount: number;
    isTrapped: boolean;
    lastSlide: IceFloorMazeLastSlide | null;
    blockedInput: IceFloorMazeBlockedInput | null;
    slide: (direction: IceFloorMazeDirection) => void;
  };

type IceFloorMazePlayState = {
  session: IceFloorMazeSession;
  problemIdentity: IceFloorMazeProblemIdentity;
  optimalMoveCount: number;
  progress: GameProgress;
  deadlockedSlideCount: number | null;
  /** もうゴールに止まれないことを知らせているか。どの状態から来たかで決まるので、盤面の状態とは別に持つ。 */
  trapNoticed: boolean;
  lastSlide: IceFloorMazeLastSlide | null;
  blockedInput: IceFloorMazeBlockedInput | null;
};

const deadlockNoticeSlideCount = 10;

const confinedDeadlockStateCount = 3;

const notDeadlocked = {
  deadlockedSlideCount: null,
  trapNoticed: false,
} as const satisfies Pick<
  IceFloorMazePlayState,
  "deadlockedSlideCount" | "trapNoticed"
>;

const clearedInputs = {
  lastSlide: null,
  blockedInput: null,
} as const satisfies Pick<IceFloorMazePlayState, "lastSlide" | "blockedInput">;

function createPlayState(
  { problem, identity, optimalMoveCount }: IceFloorMazePooledProblem,
  startedAt: number,
): IceFloorMazePlayState {
  return {
    session: createIceFloorMazeSession(problem, startedAt),
    problemIdentity: identity,
    optimalMoveCount,
    progress: "playing",
    ...notDeadlocked,
    ...clearedInputs,
  };
}

function slideInPlay(
  current: IceFloorMazePlayState,
  direction: IceFloorMazeDirection,
  movedAt: number,
  inputId: number,
): IceFloorMazePlayState {
  if (current.progress !== "playing") {
    return current;
  }

  const attempt = slideIceFloorMazeSessionPiece(
    current.session,
    direction,
    movedAt,
  );
  if (attempt.outcome === "ignored") {
    return current;
  }

  const { slide, session } = attempt;
  const { board, goal } = session.problem;
  if (slide.status === "blocked") {
    return {
      ...current,
      blockedInput: createIceFloorMazeBlockedInput(board, slide, inputId),
    };
  }

  const deadlockNotice = noticeDeadlockAfterSlide(
    current,
    findDeadlock(board, session.puzzleState, goal),
  );
  return {
    ...applyPlaySession(current, session),
    ...deadlockNotice,
    lastSlide: createIceFloorMazeLastSlide({
      id: inputId,
      board,
      goal,
      slide,
      isClearingMove: session.status === "cleared",
      entersTrap: deadlockNotice.trapNoticed && !current.trapNoticed,
    }),
    blockedInput: null,
  };
}

function returnInPlay(
  current: IceFloorMazePlayState,
  returned: IceFloorMazeSession,
): IceFloorMazePlayState {
  const next = applyPlaySession(current, returned);
  if (next === current) {
    return current;
  }
  const { board, goal } = returned.problem;
  const deadlockNotice = findDeadlock(board, returned.puzzleState, goal)
    ? { deadlockedSlideCount: 0, trapNoticed: current.trapNoticed }
    : notDeadlocked;
  return {
    ...next,
    ...deadlockNotice,
    ...clearedInputs,
  };
}

const replayInPlay = createReplay<IceFloorMazePlayState>(
  createIceFloorMazeSession,
  { ...notDeadlocked, ...clearedInputs },
);

/**
 * 状態ごとの、詰みの判定。判定は状態のグラフをたどるので、同じ状態を何度も判定しない。
 * 状態のオブジェクトは滑るたびに作られ、待ったで戻る先として使い回され、別の問題の状態と共有されないので、状態だけを鍵にする。
 */
const deadlockByState = new WeakMap<
  IceFloorMazeState,
  IceFloorMazeDeadlock | null
>();

function findDeadlock(
  board: IceFloorMazeBoard,
  state: IceFloorMazeState,
  goal: number,
): IceFloorMazeDeadlock | null {
  const cached = deadlockByState.get(state);
  if (cached !== undefined) {
    return cached;
  }
  const deadlock = findIceFloorMazeDeadlock(board, state, goal);
  deadlockByState.set(state, deadlock);
  return deadlock;
}

function noticeDeadlockAfterSlide(
  { deadlockedSlideCount, trapNoticed }: IceFloorMazePlayState,
  deadlock: IceFloorMazeDeadlock | null,
): Pick<IceFloorMazePlayState, "deadlockedSlideCount" | "trapNoticed"> {
  if (!deadlock) {
    return notDeadlocked;
  }
  const nextCount =
    deadlockedSlideCount === null ? 0 : deadlockedSlideCount + 1;
  return {
    deadlockedSlideCount: nextCount,
    // 詰みの状態からどう滑っても詰みのままなので、一度知らせたら滑っても消えない。
    trapNoticed:
      trapNoticed ||
      nextCount >= deadlockNoticeSlideCount ||
      deadlock.reachableStateCount <= confinedDeadlockStateCount,
  };
}

const iceFloorMazePlayDefinition = defineGamePlay({
  gameId: "ice-floor-maze",
  createState: createPlayState,
  createHistoryEntry: (session) => session.puzzleState,
  replay: replayInPlay,
  getSessionResult: getIceFloorMazeSessionResult,
  createResult: (sessionResult, { problemIdentity, optimalMoveCount }) =>
    createIceFloorMazeResult(sessionResult, problemIdentity, optimalMoveCount),
});

export function useIceFloorMazePlay(
  difficulty: IceFloorMazeDifficulty,
  pooledProblem: IceFloorMazePooledProblem,
  problemId: ProblemId,
): IceFloorMazePlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(iceFloorMazePlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(iceFloorMazePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, optimalMoveCount } = play;
  const nextInputId = useRef(
    getNextOperationId(play.lastSlide, play.blockedInput),
  );

  const slide = useCallback((direction: IceFloorMazeDirection) => {
    const movedAt = Date.now();
    const inputId = nextInputId.current++;
    setPlay((current) => slideInPlay(current, direction, movedAt, inputId));
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      returnInPlay(current, undoIceFloorMazeSession(current.session)),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      returnInPlay(current, restartIceFloorMazeSession(current.session)),
    );
  }, []);

  const { board, goal } = session.problem;
  const { puzzleState } = session;
  const isTrapped = session.status === "playing" && play.trapNoticed;

  return {
    ...gamePlay,
    board,
    goal,
    position: puzzleState.position,
    cells: puzzleState.cells,
    blocks: puzzleState.blocks,
    moveCount: session.moveCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    optimalMoveCount,
    isTrapped,
    lastSlide: play.lastSlide,
    blockedInput: play.blockedInput,
    canUndo: canUndoIceFloorMazeSession(session),
    canRestart: canRestartIceFloorMazeSession(session),
    slide,
    undo,
    restart,
  };
}

export const _private = {
  createPlayState,
  deadlockNoticeSlideCount,
  returnInPlay,
  replayInPlay,
};
