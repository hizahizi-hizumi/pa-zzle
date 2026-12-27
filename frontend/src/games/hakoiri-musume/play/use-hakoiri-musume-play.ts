import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useRef, useState } from "react";
import type { HakoiriMusumeDifficulty } from "@/games/hakoiri-musume/difficulty";
import type { HakoiriMusumeProblemIdentity } from "@/games/hakoiri-musume/problem/problem";
import type {
  HakoiriMusumePooledProblem,
  HakoiriMusumeWorkload,
} from "@/games/hakoiri-musume/problem/problem-pool";
import type {
  HakoiriMusumeLayout,
  HakoiriMusumePiece,
} from "@/games/hakoiri-musume/puzzle/board";
import type { HakoiriMusumeDirection } from "@/games/hakoiri-musume/puzzle/rules";
import {
  calculateHakoiriMusumeMoveDelta,
  calculateHakoiriMusumePlayScore,
  calculateHakoiriMusumeSpeedScoreRule,
  type HakoiriMusumePlayScore,
} from "@/games/hakoiri-musume/score";
import {
  canRestartHakoiriMusumeSession,
  canUndoHakoiriMusumeSession,
  createHakoiriMusumeSession,
  getHakoiriMusumeSessionResult,
  type HakoiriMusumeSession,
  type HakoiriMusumeSessionResult,
  moveHakoiriMusumeSessionPiece,
  restartHakoiriMusumeSession,
  undoHakoiriMusumeSession,
} from "@/games/hakoiri-musume/session/session";
import {
  applyPlaySession,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  type UndoableGamePlay,
} from "@/games/play";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";

export type HakoiriMusumeResult = HakoiriMusumeSessionResult &
  HakoiriMusumeWorkload & {
    moveDelta: number;
    speedRule: SpeedScoreRule;
    timeDeltaMs: number;
    score: HakoiriMusumePlayScore;
  };

/** プレイ中の結果と、記録から作り直す結果で共用する。 */
export function createHakoiriMusumeResult(
  sessionResult: HakoiriMusumeSessionResult,
  workload: HakoiriMusumeWorkload,
): HakoiriMusumeResult {
  const { optimalMoveCount } = workload;
  const speedRule = calculateHakoiriMusumeSpeedScoreRule(workload);

  return {
    ...sessionResult,
    ...workload,
    moveDelta: calculateHakoiriMusumeMoveDelta({
      moveCount: sessionResult.moveCount,
      optimalMoveCount,
    }),
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateHakoiriMusumePlayScore({
      elapsedMs: sessionResult.elapsedMs,
      moveCount: sessionResult.moveCount,
      ...workload,
    }),
  };
}

/**
 * 駒が新しいマスへ移った知らせ。なぞりの途中でも、駒が移るたびに出す。`id` は移るたびに変わる。`target` は動いた駒の
 * `HakoiriMusumePiece.target`。
 * 1回の入力で続けて移ったときは1つにまとめ、`from` は移る前、`to` は移り終えたマス、`cellCount` は移ったマスの数にする。
 * 動けない向きの入力では変わらず、待った・盤面を戻す・リセットで消える。
 */
export type HakoiriMusumeStepNotice = {
  id: number;
  pieceIndex: number;
  target: number | null;
  from: number;
  to: number;
  cellCount: number;
};

export type HakoiriMusumePlay = GamePlay<
  HakoiriMusumeDifficulty,
  HakoiriMusumeProblemIdentity,
  HakoiriMusumeSession,
  HakoiriMusumeResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    layout: HakoiriMusumeLayout;
    /** 何番目の駒かは問題の駒の順のまま変わらない。 */
    pieces: readonly HakoiriMusumePiece[];
    moveCount: number;
    undoCount: number;
    restartCount: number;
    optimalMoveCount: number;
    stepNotice: HakoiriMusumeStepNotice | null;
    /** 動けない向きに当たったら、そこで止める。 */
    movePiece: (
      pieceIndex: number,
      directions: readonly HakoiriMusumeDirection[],
    ) => void;
  };

type HakoiriMusumePlayState = {
  session: HakoiriMusumeSession;
  problemIdentity: HakoiriMusumeProblemIdentity;
  workload: HakoiriMusumeWorkload;
  progress: GameProgress;
  stepNotice: HakoiriMusumeStepNotice | null;
};

function createPlayState(
  { problem, identity, workload }: HakoiriMusumePooledProblem,
  startedAt: number,
): HakoiriMusumePlayState {
  return {
    session: createHakoiriMusumeSession(problem, startedAt),
    problemIdentity: identity,
    workload,
    progress: "playing",
    stepNotice: null,
  };
}

function moveInPlay(
  current: HakoiriMusumePlayState,
  pieceIndex: number,
  directions: readonly HakoiriMusumeDirection[],
  movedAt: number,
  noticeId: number,
): HakoiriMusumePlayState {
  let next = current;
  const cells: number[] = [];
  for (const direction of directions) {
    if (next.progress !== "playing") {
      break;
    }
    const step = moveHakoiriMusumeSessionPiece(
      next.session,
      pieceIndex,
      direction,
      movedAt,
    );
    if (step.outcome !== "moved") {
      break;
    }
    next = applyPlaySession(next, step.session);
    if (cells.length === 0) {
      cells.push(step.from);
    }
    cells.push(step.to);
  }
  if (cells.length === 0) {
    return current;
  }
  return {
    ...next,
    stepNotice: {
      id: noticeId,
      pieceIndex,
      target: next.session.puzzleState.pieces[pieceIndex]!.target,
      from: cells[0]!,
      to: cells.at(-1)!,
      cellCount: cells.length - 1,
    },
  };
}

/** 駒が移った知らせは消す。 */
function returnInPlay(
  current: HakoiriMusumePlayState,
  returned: HakoiriMusumeSession,
): HakoiriMusumePlayState {
  const next = applyPlaySession(current, returned);
  return next === current ? current : { ...next, stepNotice: null };
}

const hakoiriMusumePlayDefinition = defineGamePlay({
  gameId: "hakoiri-musume",
  createState: createPlayState,
  createHistoryEntry: (session) => session.puzzleState,
  replay: createReplay<HakoiriMusumePlayState>(createHakoiriMusumeSession, {
    stepNotice: null,
  }),
  getSessionResult: getHakoiriMusumeSessionResult,
  createResult: (sessionResult, { workload }) =>
    createHakoiriMusumeResult(sessionResult, workload),
});

export function useHakoiriMusumePlay(
  difficulty: HakoiriMusumeDifficulty,
  pooledProblem: HakoiriMusumePooledProblem,
  problemId: ProblemId,
): HakoiriMusumePlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(hakoiriMusumePlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(hakoiriMusumePlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, workload } = play;
  const nextNoticeId = useRef(0);

  const movePiece = useCallback(
    (pieceIndex: number, directions: readonly HakoiriMusumeDirection[]) => {
      const movedAt = Date.now();
      const noticeId = nextNoticeId.current++;
      setPlay((current) =>
        moveInPlay(current, pieceIndex, directions, movedAt, noticeId),
      );
    },
    [],
  );

  const undo = useCallback(() => {
    setPlay((current) =>
      returnInPlay(current, undoHakoiriMusumeSession(current.session)),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      returnInPlay(current, restartHakoiriMusumeSession(current.session)),
    );
  }, []);

  return {
    ...gamePlay,
    layout: session.problem.layout,
    pieces: session.puzzleState.pieces,
    moveCount: session.moveCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    optimalMoveCount: workload.optimalMoveCount,
    stepNotice: play.stepNotice,
    canUndo: canUndoHakoiriMusumeSession(session),
    canRestart: canRestartHakoiriMusumeSession(session),
    movePiece,
    undo,
    restart,
  };
}
