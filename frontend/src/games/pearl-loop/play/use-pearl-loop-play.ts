import { useCallback, useEffect, useMemo, useState } from "react";
import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import type {
  PearlLoopPlayWorkload,
  PearlLoopProblemIdentity,
} from "@/games/pearl-loop/problem/problem";
import type { PearlLoopPooledProblem } from "@/games/pearl-loop/problem/problem-pool";
import { selectPearlLoopProblemForDifficulty } from "@/games/pearl-loop/problem-selection";
import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  inspectPearlLoopBoard,
  type PearlLoopBoardStatus,
} from "@/games/pearl-loop/puzzle/rules";
import type {
  PearlLoopCycleDirection,
  PearlLoopInputMode,
} from "@/games/pearl-loop/puzzle/transitions";
import {
  calculatePearlLoopPlayScore,
  calculatePearlLoopSpeedScoreRule,
  type PearlLoopPlayScore,
} from "@/games/pearl-loop/score";
import {
  beginPearlLoopSessionStroke,
  canRestartPearlLoopSession,
  canUndoPearlLoopSession,
  createPearlLoopSession,
  cyclePearlLoopSessionEdge,
  endPearlLoopSessionStroke,
  getPearlLoopSessionResult,
  movePearlLoopSessionStroke,
  type PearlLoopSession,
  type PearlLoopSessionResult,
  restartPearlLoopSession,
  undoPearlLoopSession,
} from "@/games/pearl-loop/session/session";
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
import {
  type PlayStateCodec,
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import { isRecordObject } from "@/lib/type-guards";

export type PearlLoopResult = PearlLoopSessionResult & {
  workload: PearlLoopPlayWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: PearlLoopPlayScore;
};

export function createPearlLoopResult(
  sessionResult: PearlLoopSessionResult,
  workload: PearlLoopPlayWorkload,
): PearlLoopResult {
  const speedRule = calculatePearlLoopSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculatePearlLoopPlayScore({
      elapsedMs: sessionResult.elapsedMs,
      workload,
    }),
  };
}

/**
 * 今の盤面が、どうして今の姿になったか。
 * `operated` は、盤面をなぞったり押したりした結果。`returned` は、待ったや盤面を戻す操作などで、
 * 前の盤面や何も引いていない盤面にした結果。
 */
export type PearlLoopBoardOrigin = "operated" | "returned";

export type PearlLoopPlay = GamePlay<
  PearlLoopDifficulty,
  PearlLoopProblemIdentity,
  PearlLoopSession,
  PearlLoopResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    board: PearlLoopBoard;
    edgeStates: PearlLoopEdgeStates;
    boardOrigin: PearlLoopBoardOrigin;
    boardStatus: PearlLoopBoardStatus;
    inputMode: PearlLoopInputMode;
    toggleCrossInput: () => void;
    cycleEdge: (edge: number, direction: PearlLoopCycleDirection) => void;
    beginStroke: (cell: number) => void;
    moveStroke: (cell: number) => void;
    endStroke: () => void;
  };

type PearlLoopPlayState = {
  problemIdentity: PearlLoopProblemIdentity;
  workload: PearlLoopPlayWorkload;
  session: PearlLoopSession;
  boardOrigin: PearlLoopBoardOrigin;
  progress: GameProgress;
  inputMode: PearlLoopInputMode;
};

function createPlayState(
  { problem, identity, workload }: PearlLoopPooledProblem,
  startedAt: number,
): PearlLoopPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createPearlLoopSession(problem, startedAt),
    boardOrigin: "returned",
    progress: "playing",
    inputMode: "thread",
  };
}

// 切り替えを持たない保存も、盤面を捨てずに、糸を引く側から続ける。
const playStateCodec: PlayStateCodec<PearlLoopPlayState> = {
  serialize: (state) => state,
  deserialize(value) {
    return isRecordObject(value)
      ? ({
          ...value,
          inputMode: value.inputMode === "cross" ? "cross" : "thread",
        } as PearlLoopPlayState)
      : null;
  },
};

function changeSession(
  play: PearlLoopPlayState,
  session: PearlLoopSession,
  boardOrigin: PearlLoopBoardOrigin,
): PearlLoopPlayState {
  return session === play.session
    ? play
    : applyPlaySession({ ...play, boardOrigin }, session);
}

function toggleCrossInputInPlay(play: PearlLoopPlayState): PearlLoopPlayState {
  return play.progress === "playing"
    ? {
        ...play,
        // 1回のなぞりに糸と×が混ざらないよう、なぞりの途中ならそこまでで終える。
        session: endPearlLoopSessionStroke(play.session),
        inputMode: play.inputMode === "cross" ? "thread" : "cross",
      }
    : play;
}

function selectProblem(
  difficulty: PearlLoopDifficulty,
  avoidedProblemId: ProblemId | undefined,
): PearlLoopPooledProblem {
  return selectProblemAvoiding(
    (seed) => selectPearlLoopProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

export function usePearlLoopPlay(
  difficulty: PearlLoopDifficulty,
  // 問題集から引けない記録を遊び直せないものとして呼び出し側で扱えるよう、identity ではなく引いた問題を受け取る。
  initialProblem?: PearlLoopPooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): PearlLoopPlay {
  const [play, setPlay] = useState(() =>
    restorePlayState(
      "pearl-loop",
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
    () => savePlayState("pearl-loop", playProblemId, play, playStateCodec),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload } = play;
  const { board } = session.problem;
  const elapsedMs = useSessionElapsedMs(session);

  const operate = useCallback(
    (
      change: (
        current: PearlLoopSession,
        operatedAt: number,
        inputMode: PearlLoopInputMode,
      ) => PearlLoopSession,
    ) => {
      const operatedAt = Date.now();
      setPlay((current) =>
        changeSession(
          current,
          change(current.session, operatedAt, current.inputMode),
          "operated",
        ),
      );
    },
    [],
  );

  const cycleEdge = useCallback(
    (edge: number, direction: PearlLoopCycleDirection) =>
      operate((current, operatedAt, inputMode) =>
        cyclePearlLoopSessionEdge(
          current,
          edge,
          direction,
          operatedAt,
          inputMode,
        ),
      ),
    [operate],
  );

  const beginStroke = useCallback(
    (cell: number) =>
      operate((current) => beginPearlLoopSessionStroke(current, cell)),
    [operate],
  );

  const moveStroke = useCallback(
    (cell: number) =>
      operate((current, operatedAt, inputMode) =>
        movePearlLoopSessionStroke(current, cell, operatedAt, inputMode),
      ),
    [operate],
  );

  const endStroke = useCallback(
    () => operate(endPearlLoopSessionStroke),
    [operate],
  );

  const toggleCrossInput = useCallback(() => {
    setPlay(toggleCrossInputInPlay);
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      changeSession(current, undoPearlLoopSession(current.session), "returned"),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = changeSession(
        current,
        restartPearlLoopSession(current.session),
        "returned",
      );
      return next === current ? current : { ...next, inputMode: "thread" };
    });
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createPearlLoopSession(current.session.problem, startedAt),
      ),
      boardOrigin: "returned",
      inputMode: "thread",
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

  const boardStatus = useMemo(
    () => inspectPearlLoopBoard(board, session.puzzleState),
    [board, session.puzzleState],
  );

  const result = useMemo(() => {
    const sessionResult = getPearlLoopSessionResult(session);
    return sessionResult
      ? createPearlLoopResult(sessionResult, workload)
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
    board,
    edgeStates: session.puzzleState,
    boardOrigin: play.boardOrigin,
    boardStatus,
    inputMode: play.inputMode,
    canUndo: canUndoPearlLoopSession(session),
    canRestart: canRestartPearlLoopSession(session),
    toggleCrossInput,
    cycleEdge,
    beginStroke,
    moveStroke,
    endStroke,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState };
