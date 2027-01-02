import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  applyPlaySession,
  completePlayClearAnimation,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import type { TsumeReversiDifficulty } from "@/games/tsume-reversi/difficulty";
import type { TsumeReversiProblemIdentity } from "@/games/tsume-reversi/problem/problem";
import type { TsumeReversiPooledProblem } from "@/games/tsume-reversi/problem/problem-pool";
import {
  getTsumeReversiStone,
  isTsumeReversiCell,
  type TsumeReversiBoard,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import {
  calculateTsumeReversiPlayScore,
  calculateTsumeReversiSpeedScoreRule,
  type TsumeReversiPlayScore,
  type TsumeReversiScoredWorkload,
} from "@/games/tsume-reversi/score";
import {
  canRestartTsumeReversiSession,
  canUndoTsumeReversiSession,
  createTsumeReversiHistoryEntry,
  createTsumeReversiSession,
  getTsumeReversiPassedSide,
  getTsumeReversiSessionPhase,
  getTsumeReversiSessionResult,
  placeTsumeReversiSessionStone,
  playTsumeReversiSessionWhiteMove,
  restartTsumeReversiSession,
  type TsumeReversiPlacement,
  type TsumeReversiSession,
  type TsumeReversiSessionPhase,
  type TsumeReversiSessionResult,
  undoTsumeReversiSession,
} from "@/games/tsume-reversi/session/session";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

/** 黒の石が置かれて色が変わったのを見届けてから、白が打つまで。 */
export const TSUME_REVERSI_WHITE_MOVE_DELAY_MS = 800;

export type TsumeReversiOperation = { id: number } & (
  | { type: "placed"; placement: TsumeReversiPlacement }
  /** 石を置けない空きマスを押した。 */
  | { type: "rejected"; cellIndex: number }
);

export type TsumeReversiResult = TsumeReversiSessionResult & {
  workload: TsumeReversiScoredWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: TsumeReversiPlayScore;
};

export function createTsumeReversiResult(
  sessionResult: TsumeReversiSessionResult,
  workload: TsumeReversiScoredWorkload,
): TsumeReversiResult {
  const speedRule = calculateTsumeReversiSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateTsumeReversiPlayScore({ ...sessionResult, workload }),
  };
}

export type TsumeReversiPlay = GamePlay<
  TsumeReversiDifficulty,
  TsumeReversiProblemIdentity,
  TsumeReversiSession,
  TsumeReversiResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    board: TsumeReversiBoard;
    phase: TsumeReversiSessionPhase;
    passedSide: TsumeReversiSide | null;
    lastPlacedCellIndex: number | null;
    operation: TsumeReversiOperation | null;
    placeStone: (cellIndex: number) => void;
  };

type TsumeReversiPlayState = {
  session: TsumeReversiSession;
  problemIdentity: TsumeReversiProblemIdentity;
  workload: TsumeReversiScoredWorkload;
  progress: GameProgress;
  operation: TsumeReversiOperation | null;
};

function createPlayState(
  { problem, identity, blackTurnCount }: TsumeReversiPooledProblem,
  startedAt: number,
): TsumeReversiPlayState {
  return {
    session: createTsumeReversiSession(problem, startedAt),
    problemIdentity: identity,
    workload: { blackTurnCount },
    progress: "playing",
    operation: null,
  };
}

const tsumeReversiPlayDefinition = defineGamePlay({
  gameId: "tsume-reversi",
  createState: createPlayState,
  createHistoryEntry: createTsumeReversiHistoryEntry,
  replay: createReplay<TsumeReversiPlayState>(createTsumeReversiSession, {
    operation: null,
  }),
  getSessionResult: getTsumeReversiSessionResult,
  createResult: (sessionResult, { workload }) =>
    createTsumeReversiResult(sessionResult, workload),
});

function applyPlacement(
  current: TsumeReversiPlayState,
  session: TsumeReversiSession,
  operationId: number,
): TsumeReversiPlayState {
  const { lastPlacement } = session;
  return session === current.session || lastPlacement === null
    ? current
    : {
        ...applyPlaySession(current, session),
        operation: {
          id: operationId,
          type: "placed",
          placement: lastPlacement,
        },
      };
}

function placeStone(
  current: TsumeReversiPlayState,
  cellIndex: number,
  placedAt: number,
  operationId: number,
): TsumeReversiPlayState {
  const phase = getTsumeReversiSessionPhase(current.session);
  const isEmpty =
    isTsumeReversiCell(cellIndex) &&
    getTsumeReversiStone(current.session.puzzleState, cellIndex) === null;
  // 石のあるマスは見れば置けないと分かるので、置けないと知らせるのは空きマスだけにする。
  // どちらも打てなくなった盤は石で埋まっていることがあり、どこを押しても何も起きないと、押せていないように見える。
  const acceptsPress =
    phase === "stuck"
      ? isTsumeReversiCell(cellIndex)
      : phase === "black" && isEmpty;
  if (!acceptsPress) return current;

  const session = placeTsumeReversiSessionStone(
    current.session,
    cellIndex,
    placedAt,
  );
  return session === current.session
    ? {
        ...current,
        operation: { id: operationId, type: "rejected", cellIndex },
      }
    : applyPlacement(current, session, operationId);
}

function rewind(
  current: TsumeReversiPlayState,
  session: TsumeReversiSession,
): TsumeReversiPlayState {
  return session === current.session
    ? current
    : { ...applyPlaySession(current, session), operation: null };
}

export function useTsumeReversiPlay(
  difficulty: TsumeReversiDifficulty,
  pooledProblem: TsumeReversiPooledProblem,
  problemId: ProblemId,
): TsumeReversiPlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(tsumeReversiPlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(tsumeReversiPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, operation } = play;
  const nextOperationId = useRef(getNextOperationId(operation));
  const phase = getTsumeReversiSessionPhase(session);

  // 白が続けて打つときも、待ったで戻した後に別の手を打ったときも間を置き直すよう、白の番の盤ごとに待つ。
  const sessionAwaitingWhite = phase === "white" ? session : null;
  useEffect(() => {
    if (sessionAwaitingWhite === null) return;

    const timer = window.setTimeout(() => {
      // 白の手は全部黒にできるかを読んで選ぶので、updater（StrictMode では2回呼ばれる）の中では求めない。
      const next = playTsumeReversiSessionWhiteMove(sessionAwaitingWhite);
      const operationId = nextOperationId.current++;
      setPlay((current) =>
        current.session === sessionAwaitingWhite
          ? applyPlacement(current, next, operationId)
          : current,
      );
    }, TSUME_REVERSI_WHITE_MOVE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [sessionAwaitingWhite]);

  const handlePlaceStone = useCallback((cellIndex: number) => {
    const placedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) => placeStone(current, cellIndex, placedAt, operationId));
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      rewind(current, undoTsumeReversiSession(current.session)),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      rewind(current, restartTsumeReversiSession(current.session)),
    );
  }, []);

  const completeClearAnimation = useCallback(() => {
    setPlay((current) => {
      const next = completePlayClearAnimation(current);
      return next === current ? current : { ...next, operation: null };
    });
  }, []);

  return {
    ...gamePlay,
    board: session.puzzleState,
    phase,
    passedSide: getTsumeReversiPassedSide(session),
    lastPlacedCellIndex: session.lastPlacement?.cellIndex ?? null,
    operation,
    canUndo: canUndoTsumeReversiSession(session),
    canRestart: canRestartTsumeReversiSession(session),
    placeStone: handlePlaceStone,
    undo,
    restart,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
