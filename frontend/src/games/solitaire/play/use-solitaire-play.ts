import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import type { SpeedScoreRule } from "@/games/score";
import type { SolitaireDifficulty } from "@/games/solitaire/difficulty";
import type { SolitaireProblemIdentity } from "@/games/solitaire/problem/problem";
import type { SolitairePooledProblem } from "@/games/solitaire/problem/problem-pool";
import type { SolitaireSolveWorkload } from "@/games/solitaire/problem/workload";
import { selectSolitaireProblemForDifficulty } from "@/games/solitaire/problem-selection";
import {
  findSolitaireFoundationProgress,
  type SolitaireFoundationProgress,
} from "@/games/solitaire/puzzle/foundation-progress";
import {
  getSolitaireSelectedSourceAfterPress,
  type SolitairePile,
  type SolitairePileSelection,
  selectSolitairePile,
} from "@/games/solitaire/puzzle/pile-selection";
import type {
  SolitaireMove,
  SolitaireSource,
} from "@/games/solitaire/puzzle/rules";
import type {
  SolitaireColumn,
  SolitaireFoundations,
  SolitaireState,
} from "@/games/solitaire/puzzle/state";
import {
  calculateSolitairePlayScore,
  calculateSolitaireSpeedScoreRule,
  calculateSolitaireTimeDeltaMs,
  type SolitairePlayScore,
} from "@/games/solitaire/score";
import {
  applySolitaireSessionMove,
  canRestartSolitaireSession,
  canUndoSolitaireSession,
  createSolitaireSession,
  getSolitaireSessionResult,
  restartSolitaireSession,
  type SolitaireSession,
  type SolitaireSessionResult,
  undoSolitaireSession,
} from "@/games/solitaire/session/session";
import { isRecordObject } from "@/lib/type-guards";

/**
 * 直前の、山を押した操作の知らせ。`id` は押すたびに変わり、同じ山を続けて押しても別の操作として見分けられる。
 * - `source-selected` / `source-deselected`: 置き元を選んだ・選ぶのをやめた。
 * - `invalid`: 押した山を置き元に選べないか、選んだ置き元から押した山へ置けない。盤面は変わらない。
 * - `moved`: 手を打った。`stateBefore` は打つ前の盤面。
 */
export type SolitaireOperation =
  | {
      id: number;
      type: "source-selected" | "source-deselected";
      source: SolitaireSource;
    }
  | { id: number; type: "invalid"; pile: SolitairePile }
  | {
      id: number;
      type: "moved";
      move: SolitaireMove;
      stateBefore: SolitaireState;
      isClearingMove: boolean;
    };

/**
 * 山を押して盤面が受け付けたことから、直前の操作の知らせを作る。`stateBefore` は押す前の盤面、`isClearingMove` は打った手で
 * クリアしたか。
 */
export function createSolitaireOperation(
  id: number,
  selection: SolitairePileSelection,
  stateBefore: SolitaireState,
  isClearingMove: boolean,
): SolitaireOperation {
  return selection.type === "move"
    ? {
        id,
        type: "moved",
        move: selection.move,
        stateBefore,
        isClearingMove,
      }
    : { id, ...selection };
}

export type SolitaireResult = SolitaireSessionResult & {
  workload: SolitaireSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: SolitairePlayScore;
};

export function createSolitaireResult(
  sessionResult: SolitaireSessionResult,
  workload: SolitaireSolveWorkload,
): SolitaireResult {
  const { elapsedMs, retractedMoveCount } = sessionResult;
  return {
    ...sessionResult,
    workload,
    speedRule: calculateSolitaireSpeedScoreRule(workload),
    timeDeltaMs: calculateSolitaireTimeDeltaMs({ elapsedMs, workload }),
    score: calculateSolitairePlayScore({
      elapsedMs,
      workload,
      retractedMoveCount,
    }),
  };
}

export type SolitairePlay = GamePlay<
  SolitaireDifficulty,
  SolitaireProblemIdentity,
  SolitaireSession,
  SolitaireResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    state: SolitaireState;
    moveCount: number;
    /** 採点に数える、取り消した手の数（`SolitaireSession.retractedMoveCount`）。 */
    retractedMoveCount: number;
    /** 選んでいる置き元の山。選んでいなければ `null`。 */
    selectedSource: SolitaireSource | null;
    operation: SolitaireOperation | null;
    /** どの手順でも今より多くの札を組札に置けないことを知らせる、プレイ中だけ `true`。 */
    isStuck: boolean;
    /** 直前に打った手で、`isStuck` になったか。 */
    becameStuckByLastMove: boolean;
    selectPile: (pile: SolitairePile) => void;
  };

type SolitairePlayState = {
  session: SolitaireSession;
  problemIdentity: SolitaireProblemIdentity;
  workload: SolitaireSolveWorkload;
  progress: GameProgress;
  selectedSource: SolitaireSource | null;
  operation: SolitaireOperation | null;
};

/**
 * 直前の操作の知らせは、押した時の動きと音を1回だけ出すためのものなので、保存しない。読み戻した盤面で、前の操作の動きを
 * もう一度出したり、読み戻した後に押した操作を前の操作と取り違えたりしないようにする。
 */
const solitairePlayStateCodec: PlayStateCodec<SolitairePlayState> = {
  serialize({ operation: _operation, ...state }) {
    return state;
  },
  deserialize(value) {
    return isRecordObject(value)
      ? ({ ...value, operation: null } as SolitairePlayState)
      : null;
  },
};

function createPlayState(
  { problem, identity, workload }: SolitairePooledProblem,
  startedAt: number,
): SolitairePlayState {
  return {
    session: createSolitaireSession(problem, startedAt),
    problemIdentity: identity,
    workload,
    progress: "playing",
    selectedSource: null,
    operation: null,
  };
}

function selectProblem(
  difficulty: SolitaireDifficulty,
  avoidedProblemId: ProblemId | undefined,
): SolitairePooledProblem {
  return selectProblemAvoiding(
    (seed) => selectSolitaireProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

function selectPileInPlay(
  current: SolitairePlayState,
  pile: SolitairePile,
  selectedAt: number,
  operationId: number,
): SolitairePlayState {
  const { session } = current;
  if (current.progress !== "playing") {
    return current;
  }

  const selection = selectSolitairePile(
    session.puzzleState,
    current.selectedSource,
    pile,
  );
  const nextSession =
    selection.type === "move"
      ? applySolitaireSessionMove(session, selection.move, selectedAt)
      : session;
  return {
    ...applyPlaySession(current, nextSession),
    selectedSource: getSolitaireSelectedSourceAfterPress(
      current.selectedSource,
      selection,
    ),
    operation: createSolitaireOperation(
      operationId,
      selection,
      session.puzzleState,
      nextSession.status === "cleared",
    ),
  };
}

/** 待った・盤面を戻すで戻った後の状態。選んでいた置き元と直前の操作の知らせを消す。 */
function returnInPlay(
  current: SolitairePlayState,
  returned: SolitaireSession,
): SolitairePlayState {
  const next = applyPlaySession(current, returned);
  return next === current
    ? current
    : { ...next, selectedSource: null, operation: null };
}

/**
 * 列と組札ごとの、状態の知らせの判定。判定は山札と捨て札の並びに依らず、山札をめくる・捨て札を戻す手と待ったは
 * 列と組札の配列をそのまま引き継ぐので、列と組札の配列だけを鍵にして、同じ列と組札を何度も判定しない。
 */
const progressByColumns = new WeakMap<
  readonly SolitaireColumn[],
  WeakMap<SolitaireFoundations, SolitaireFoundationProgress>
>();

function findProgress(state: SolitaireState): SolitaireFoundationProgress {
  let byFoundations = progressByColumns.get(state.columns);
  if (!byFoundations) {
    byFoundations = new WeakMap();
    progressByColumns.set(state.columns, byFoundations);
  }
  const cached = byFoundations.get(state.foundations);
  if (cached !== undefined) {
    return cached;
  }
  const progress = findSolitaireFoundationProgress(state);
  byFoundations.set(state.foundations, progress);
  return progress;
}

/** `initialProblem` を渡すと、その問題で始める。渡さなければ `avoidedProblemId` の問題を避けて選ぶ。 */
export function useSolitairePlay(
  difficulty: SolitaireDifficulty,
  initialProblem?: SolitairePooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): SolitairePlay {
  const [play, setPlay] = useState<SolitairePlayState>(() =>
    restorePlayState(
      "solitaire",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ?? selectProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      solitairePlayStateCodec,
    ),
  );
  useEffect(
    () =>
      savePlayState("solitaire", playProblemId, play, solitairePlayStateCodec),
    [playProblemId, play],
  );
  const { session, problemIdentity, workload } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const selectPile = useCallback((pile: SolitairePile) => {
    const selectedAt = Date.now();
    const operationId = nextOperationId.current++;
    setPlay((current) =>
      selectPileInPlay(current, pile, selectedAt, operationId),
    );
  }, []);

  const undo = useCallback(() => {
    setPlay((current) =>
      returnInPlay(current, undoSolitaireSession(current.session)),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) =>
      returnInPlay(current, restartSolitaireSession(current.session)),
    );
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createSolitaireSession(current.session.problem, startedAt),
      ),
      selectedSource: null,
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

  const { puzzleState } = session;
  const isStuck =
    session.status === "playing" && findProgress(puzzleState) === "unreachable";
  const { operation } = play;
  const becameStuckByLastMove =
    isStuck &&
    operation?.type === "moved" &&
    findProgress(operation.stateBefore) !== "unreachable";
  const result = useMemo(() => {
    const sessionResult = getSolitaireSessionResult(session);
    return sessionResult
      ? createSolitaireResult(sessionResult, workload)
      : null;
  }, [session, workload]);

  return {
    difficulty,
    problemIdentity,
    session,
    status: session.status,
    progress: play.progress,
    startedAt: session.startedAt,
    completedAt: session.clearedAt,
    elapsedMs,
    result,
    state: puzzleState,
    moveCount: session.moveCount,
    retractedMoveCount: session.retractedMoveCount,
    selectedSource: play.selectedSource,
    operation,
    isStuck,
    becameStuckByLastMove,
    canUndo: canUndoSolitaireSession(session),
    canRestart: canRestartSolitaireSession(session),
    selectPile,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}

export const _private = { createPlayState, solitairePlayStateCodec };
