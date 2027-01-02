import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useRef, useState } from "react";
import {
  applyPlaySession,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import type { RopeUntangleDifficulty } from "@/games/rope-untangle/difficulty";
import type { RopeUntangleProblemIdentity } from "@/games/rope-untangle/problem/problem";
import type { RopeUntanglePooledProblem } from "@/games/rope-untangle/problem/problem-pool";
import type {
  RopeUntangleBoard,
  RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import { interpretHolePress } from "@/games/rope-untangle/puzzle/hole-press";
import {
  listNewlyUntangledRopeIds,
  type RopeUntangleEndBlock,
} from "@/games/rope-untangle/puzzle/rules";
import {
  calculateRopeUntanglePlayScore,
  calculateRopeUntangleSpeedScoreRule,
  countRopeUntangleExtraMoves,
  type RopeUntanglePlayScore,
  type RopeUntangleScoredWorkload,
} from "@/games/rope-untangle/score";
import {
  canRestartRopeUntangleSession,
  canUndoRopeUntangleSession,
  createRopeUntangleSession,
  getRopeUntangleSessionResult,
  moveRopeUntangleSessionEnd,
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

/** 動かせない端を押したか運ぼうとしたときの知らせ。 */
export type RopeUntangleBlockNotice = {
  id: number;
  hole: number;
  block: RopeUntangleEndBlock;
};

/** 操作で起きたこと。 */
export type RopeUntanglePlayNotice =
  | ({ type: "blocked" } & RopeUntangleBlockNotice)
  | {
      type: "moved";
      id: number;
      /** 端を運んで差したか。穴を押して動かしたときは `false`。 */
      carried: boolean;
      untangled: boolean;
    }
  /** 運んだ端を、ふさがった穴へ差そうとした。 */
  | { type: "refused"; id: number };

export type RopeUntangleResult = RopeUntangleSessionResult & {
  workload: RopeUntangleScoredWorkload;
  moveDelta: number;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: RopeUntanglePlayScore;
};

export function createRopeUntangleResult(
  sessionResult: RopeUntangleSessionResult,
  workload: RopeUntangleScoredWorkload,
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

type RopeUntanglePlayState = {
  session: RopeUntangleSession;
  problemIdentity: RopeUntangleProblemIdentity;
  workload: RopeUntangleScoredWorkload;
  progress: GameProgress;
  selectedHole: number | null;
  notice: RopeUntanglePlayNotice | null;
};

function createPlayState(
  { problem, identity, minimumMoveCount }: RopeUntanglePooledProblem,
  startedAt: number,
): RopeUntanglePlayState {
  return {
    session: createRopeUntangleSession(problem, startedAt),
    problemIdentity: identity,
    workload: { minimumMoveCount },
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

function applySession(
  current: RopeUntanglePlayState,
  session: RopeUntangleSession,
): RopeUntanglePlayState {
  return session === current.session
    ? current
    : {
        ...applyPlaySession(current, session),
        selectedHole: null,
        notice: null,
      };
}

/** 動かせない先なら、受け取った状態をそのまま返す。 */
function movePlayEnd(
  current: RopeUntanglePlayState,
  fromHole: number,
  toHole: number,
  movedAt: number,
  movedNotice: { id: number; carried: boolean },
): RopeUntanglePlayState {
  const before = current.session.puzzleState;
  const session = moveRopeUntangleSessionEnd(
    current.session,
    fromHole,
    toHole,
    movedAt,
  );
  return session === current.session
    ? current
    : {
        ...applySession(current, session),
        notice: {
          type: "moved",
          ...movedNotice,
          untangled:
            listNewlyUntangledRopeIds(before, session.puzzleState).length > 0,
        },
      };
}

function pressPlayHole(
  current: RopeUntanglePlayState,
  hole: number,
  pressedAt: number,
  noticeId: number,
): RopeUntanglePlayState {
  const { session, selectedHole } = current;
  if (session.status !== "playing") {
    return current;
  }
  const press = interpretHolePress(
    session.problem.board,
    session.puzzleState,
    selectedHole,
    hole,
  );
  switch (press.type) {
    case "ignored":
      return current;
    case "selected":
      return { ...current, selectedHole: hole, notice: null };
    case "deselected":
      return { ...current, selectedHole: null, notice: null };
    case "blocked":
      return {
        ...current,
        selectedHole: null,
        notice: { type: "blocked", id: noticeId, hole, block: press.block },
      };
    case "move-requested":
      return movePlayEnd(current, press.fromHole, hole, pressedAt, {
        id: noticeId,
        carried: false,
      });
  }
}

function releasePlaySelection(
  current: RopeUntanglePlayState,
): RopeUntanglePlayState {
  return current.selectedHole === null
    ? current
    : { ...current, selectedHole: null };
}

function dropPlayEnd(
  current: RopeUntanglePlayState,
  fromHole: number,
  toHole: number | null,
  droppedAt: number,
  noticeId: number,
): RopeUntanglePlayState {
  const deselected = releasePlaySelection(current);
  if (toHole === null || toHole === fromHole) {
    return deselected;
  }
  const moved = movePlayEnd(deselected, fromHole, toHole, droppedAt, {
    id: noticeId,
    carried: true,
  });
  return moved === deselected
    ? { ...deselected, notice: { type: "refused", id: noticeId } }
    : moved;
}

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

export const _private = { createPlayState, pressPlayHole, dropPlayEnd };
