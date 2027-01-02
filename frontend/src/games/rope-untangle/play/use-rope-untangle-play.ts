import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useRef, useState } from "react";
import type {
  GamePlay,
  RestartableGamePlay,
  UndoableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import type { RopeUntangleDifficulty } from "@/games/rope-untangle/difficulty";
import {
  applySession,
  dropPlayEnd,
  pressPlayHole,
  type RopeUntangleBoardPlayState,
  type RopeUntanglePlayNotice,
  releasePlaySelection,
} from "@/games/rope-untangle/play/board-play-state";
import type { RopeUntangleProblemIdentity } from "@/games/rope-untangle/problem/problem";
import type {
  RopeUntanglePooledProblem,
  RopeUntangleWorkload,
} from "@/games/rope-untangle/problem/problem-pool";
import type {
  RopeUntangleBoard,
  RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import {
  calculateRopeUntanglePlayScore,
  calculateRopeUntangleSpeedScoreRule,
  countRopeUntangleExtraMoves,
  type RopeUntanglePlayScore,
} from "@/games/rope-untangle/score";
import {
  canRestartRopeUntangleSession,
  canUndoRopeUntangleSession,
  createRopeUntangleSession,
  getRopeUntangleSessionResult,
  type RopeUntangleSession,
  type RopeUntangleSessionResult,
  restartRopeUntangleSession,
  undoRopeUntangleSession,
} from "@/games/rope-untangle/session/session";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

export type RopeUntangleResult = RopeUntangleSessionResult & {
  workload: RopeUntangleWorkload;
  moveDelta: number;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: RopeUntanglePlayScore;
};

export function createRopeUntangleResult(
  sessionResult: RopeUntangleSessionResult,
  workload: RopeUntangleWorkload,
): RopeUntangleResult {
  const speedRule = calculateRopeUntangleSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    moveDelta: countRopeUntangleExtraMoves({ ...sessionResult, workload }),
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateRopeUntanglePlayScore({ ...sessionResult, workload }),
  };
}

export type RopeUntanglePlay = GamePlay<
  RopeUntangleDifficulty,
  RopeUntangleProblemIdentity,
  RopeUntangleSession,
  RopeUntangleResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    board: RopeUntangleBoard;
    ropes: RopeUntangleRopes;
    moveCount: number;
    selectedHole: number | null;
    notice: RopeUntanglePlayNotice | null;
    pressHole: (hole: number) => void;
    /** 運んだ端を離した。どの穴からも離れた所で離したときは `toHole` が `null`。 */
    dropEnd: (fromHole: number, toHole: number | null) => void;
    releaseSelection: () => void;
  };

type RopeUntanglePlayState = RopeUntangleBoardPlayState & {
  problemIdentity: RopeUntangleProblemIdentity;
  workload: RopeUntangleWorkload;
};

function createPlayState(
  { problem, identity, workload }: RopeUntanglePooledProblem,
  startedAt: number,
): RopeUntanglePlayState {
  return {
    session: createRopeUntangleSession(problem, startedAt),
    problemIdentity: identity,
    workload,
    progress: "playing",
    selectedHole: null,
    notice: null,
  };
}

const ropeUntanglePlayDefinition = defineGamePlay({
  gameId: "rope-untangle",
  createState: createPlayState,
  createHistoryEntry: (session) => session.puzzleState,
  replay: createReplay<RopeUntanglePlayState>(createRopeUntangleSession, {
    selectedHole: null,
    notice: null,
  }),
  getSessionResult: getRopeUntangleSessionResult,
  createResult: (sessionResult, { workload }) =>
    createRopeUntangleResult(sessionResult, workload),
});

export function useRopeUntanglePlay(
  difficulty: RopeUntangleDifficulty,
  pooledProblem: RopeUntanglePooledProblem,
  problemId: ProblemId,
): RopeUntanglePlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(ropeUntanglePlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(ropeUntanglePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, selectedHole, notice } = play;
  // 同じ端を続けて押しても、別の知らせとして見せる。
  const nextNoticeId = useRef(getNextOperationId(play.notice));

  const pressHole = useCallback((hole: number) => {
    const pressedAt = Date.now();
    const noticeId = nextNoticeId.current++;
    setPlay((current) => pressPlayHole(current, hole, pressedAt, noticeId));
  }, []);

  const dropEnd = useCallback((fromHole: number, toHole: number | null) => {
    const droppedAt = Date.now();
    const noticeId = nextNoticeId.current++;
    setPlay((current) =>
      dropPlayEnd(current, fromHole, toHole, droppedAt, noticeId),
    );
  }, []);

  const releaseSelection = useCallback(() => {
    setPlay(releasePlaySelection);
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      applySession(current, undoRopeUntangleSession(current.session)),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      applySession(current, restartRopeUntangleSession(current.session)),
    );
  }, []);

  return {
    ...gamePlay,
    board: session.problem.board,
    ropes: session.puzzleState,
    moveCount: session.moveCount,
    selectedHole,
    notice,
    canUndo: canUndoRopeUntangleSession(session),
    canRestart: canRestartRopeUntangleSession(session),
    pressHole,
    dropEnd,
    releaseSelection,
    undo,
    restart,
  };
}

export const _private = { createPlayState };
