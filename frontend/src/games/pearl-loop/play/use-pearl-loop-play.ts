import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { isRecordObject } from "@pa-zzle/shared/type-guards";
import { useCallback, useMemo, useState } from "react";
import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import type {
  PearlLoopPlayWorkload,
  PearlLoopProblemIdentity,
} from "@/games/pearl-loop/problem/problem";
import type { PearlLoopPooledProblem } from "@/games/pearl-loop/problem/problem-pool";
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
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import type { PlayStateCodec } from "@/games/play-state-persistence";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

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

const pearlLoopPlayDefinition = defineGamePlay({
  gameId: "pearl-loop",
  createState: createPlayState,
  codec: playStateCodec,
  createHistoryEntry: (session) => session.puzzleState,
  replay: createReplay<PearlLoopPlayState>(createPearlLoopSession, {
    boardOrigin: "returned",
    inputMode: "thread",
  }),
  getSessionResult: getPearlLoopSessionResult,
  createResult: (sessionResult, { workload }) =>
    createPearlLoopResult(sessionResult, workload),
});

export function usePearlLoopPlay(
  difficulty: PearlLoopDifficulty,
  pooledProblem: PearlLoopPooledProblem,
  problemId: ProblemId,
): PearlLoopPlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(pearlLoopPlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(pearlLoopPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session } = play;
  const { board } = session.problem;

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

  const boardStatus = useMemo(
    () => inspectPearlLoopBoard(board, session.puzzleState),
    [board, session.puzzleState],
  );

  return {
    ...gamePlay,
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
  };
}

export const _private = { createPlayState };
