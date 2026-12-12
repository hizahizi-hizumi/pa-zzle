import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  applyPlaySession,
  completePlayClearAnimation,
  type GamePlay,
  type RestartableGamePlay,
  startPlaySession,
  type UndoableGamePlay,
  useSessionElapsedMs,
} from "@/games/play";
import { getNextOperationId } from "@/games/play-sound-effects";
import {
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import type { TsumeShogiDifficulty } from "@/games/tsume-shogi/difficulty";
import {
  describeTsumeShogiOperation,
  type TsumeShogiOperation,
} from "@/games/tsume-shogi/play/tsume-shogi-operation";
import {
  type TsumeShogiPlayState,
  tsumeShogiPlayStateCodec,
} from "@/games/tsume-shogi/play/tsume-shogi-play-state";
import type {
  TsumeShogiProblemIdentity,
  TsumeShogiSolveWorkload,
} from "@/games/tsume-shogi/problem/problem";
import type {
  TsumeShogiPooledProblem,
  TsumeShogiProblemPoolReference,
} from "@/games/tsume-shogi/problem/problem-pool";
import { selectTsumeShogiProblemForDifficulty } from "@/games/tsume-shogi/problem-selection";
import {
  canTsumeShogiMovePromote,
  listTsumeShogiLegalMoves,
  type TsumeShogiMove,
} from "@/games/tsume-shogi/puzzle/moves";
import {
  getTsumeShogiHand,
  getTsumeShogiPieceAt,
  isSameTsumeShogiSquare,
  listTsumeShogiBoardPieces,
  type TsumeShogiBoardPiece,
  type TsumeShogiHand,
  type TsumeShogiHandPieceType,
  type TsumeShogiPieceType,
  type TsumeShogiPosition,
  type TsumeShogiSide,
  type TsumeShogiSquare,
} from "@/games/tsume-shogi/puzzle/position";
import {
  calculateTsumeShogiPlayScore,
  calculateTsumeShogiSpeedScoreRule,
  type TsumeShogiPlayScore,
} from "@/games/tsume-shogi/score";
import {
  cancelTsumeShogiSessionPromotion,
  canRestartTsumeShogiSession,
  canUndoTsumeShogiSession,
  chooseTsumeShogiSessionPromotion,
  clearTsumeShogiSessionSelection,
  countTsumeShogiSessionPlayedPlies,
  createTsumeShogiSession,
  getTsumeShogiSessionPhase,
  getTsumeShogiSessionResult,
  playTsumeShogiSessionDefenderReply,
  restartTsumeShogiSession,
  type TsumeShogiPromotionChoice,
  type TsumeShogiRejection,
  type TsumeShogiSelection,
  type TsumeShogiSession,
  type TsumeShogiSessionPhase,
  type TsumeShogiSessionResult,
  type TsumeShogiSessionTurn,
  type TsumeShogiTurnLine,
  tapTsumeShogiSessionHand,
  tapTsumeShogiSessionSquare,
  undoTsumeShogiSession,
} from "@/games/tsume-shogi/session/session";

export const TSUME_SHOGI_DEFENDER_REPLY_DELAY_MS = 600;

export type TsumeShogiPlayedMove = {
  side: TsumeShogiSide;
  move: TsumeShogiMove;
  /** 指した後の駒（成った手は成った駒）。 */
  pieceType: TsumeShogiPieceType;
  /** 成ることを選べた手か（成った手と、成れたのに成らなかった手）。 */
  promotable: boolean;
  /** 持駒を打った手で、同じ升へ盤上の同じ種類の駒も動けたか（棋譜に「打」を付ける手）。 */
  dropAmbiguous: boolean;
  line: TsumeShogiTurnLine;
};

function isDropAmbiguous(
  positionBeforeMove: TsumeShogiPosition,
  move: TsumeShogiMove,
): boolean {
  if (move.kind !== "drop") return false;
  return listTsumeShogiLegalMoves(positionBeforeMove).some(
    (candidate) =>
      candidate.kind === "board" &&
      isSameTsumeShogiSquare(candidate.to, move.to) &&
      getTsumeShogiPieceAt(positionBeforeMove, candidate.from)?.type ===
        move.pieceType,
  );
}

export function formatTsumeShogiSquareKey(square: TsumeShogiSquare): string {
  return `${square.file}-${square.rank}`;
}

/**
 * 盤上の駒ごとの、指し手で変わらない識別。初期局面の駒に順に名前を付け、指した手で移動先へ持ち運ぶ。打った駒には新しい名前を付ける。
 * 盤面に指していない玉方の応手（応手を待つ間）は持ち運ばない。戻した手は手の並びから消えるので、識別も元に戻る。
 */
export function listTsumeShogiBoardPieceIds(
  initialPosition: TsumeShogiPosition,
  turns: readonly TsumeShogiSessionTurn[],
  defenderReplyPending: boolean,
): ReadonlyMap<string, string> {
  const ids = new Map(
    listTsumeShogiBoardPieces(initialPosition).map(({ square }, index) => [
      formatTsumeShogiSquareKey(square),
      `piece-${index}`,
    ]),
  );
  let dropCount = 0;
  function apply(move: TsumeShogiMove): void {
    const to = formatTsumeShogiSquareKey(move.to);
    if (move.kind === "drop") {
      ids.set(to, `drop-${dropCount++}`);
      return;
    }
    const from = formatTsumeShogiSquareKey(move.from);
    const id = ids.get(from);
    ids.delete(from);
    if (id) ids.set(to, id);
  }
  turns.forEach((turn, index) => {
    apply(turn.attackerMove);
    const replyShown = !(index === turns.length - 1 && defenderReplyPending);
    if (turn.defenderMove && replyShown) apply(turn.defenderMove);
  });
  return ids;
}

function toPlayedMove(
  side: TsumeShogiSide,
  move: TsumeShogiMove,
  positionBeforeMove: TsumeShogiPosition,
  positionAfterMove: TsumeShogiPosition,
  line: TsumeShogiTurnLine,
): TsumeShogiPlayedMove {
  const pieceType = getTsumeShogiPieceAt(positionAfterMove, move.to)!.type;
  return {
    side,
    move,
    pieceType,
    promotable:
      move.kind === "board" &&
      (move.promote || canTsumeShogiMovePromote(side, pieceType, move)),
    dropAmbiguous: isDropAmbiguous(positionBeforeMove, move),
    line,
  };
}

export function listTsumeShogiShownMoves(
  turn: TsumeShogiSessionTurn | undefined,
  positionBeforeTurn: TsumeShogiPosition,
  defenderReplyPending: boolean,
): TsumeShogiPlayedMove[] {
  if (!turn) return [];

  const attacker = toPlayedMove(
    "attacker",
    turn.attackerMove,
    positionBeforeTurn,
    turn.positionAfterAttack,
    turn.line,
  );
  if (defenderReplyPending || turn.defenderMove === null) return [attacker];

  return [
    attacker,
    toPlayedMove(
      "defender",
      turn.defenderMove,
      turn.positionAfterAttack,
      turn.positionAfterDefense,
      turn.line,
    ),
  ];
}

export type TsumeShogiResult = TsumeShogiSessionResult & {
  workload: TsumeShogiSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: TsumeShogiPlayScore;
};

export type TsumeShogiPlay = GamePlay<
  TsumeShogiDifficulty,
  TsumeShogiProblemIdentity,
  TsumeShogiSession,
  TsumeShogiResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    workload: TsumeShogiSolveWorkload;
    poolReference: TsumeShogiProblemPoolReference;
    plies: number;
    phase: TsumeShogiSessionPhase;
    playedPlies: number;
    boardPieces: readonly TsumeShogiBoardPiece[];
    attackerHand: TsumeShogiHand;
    shownMoves: readonly TsumeShogiPlayedMove[];
    /** 盤上の駒ごとの、指し手で変わらない識別（升の key から）。駒ごとの木目の位置を決める。 */
    boardPieceIds: ReadonlyMap<string, string>;
    /** `shownMoves` の最初の手の1つ前の手（前の組の玉方の応手）の移動先。棋譜の「同」に使う。無ければ `null`。 */
    precedingMoveTo: TsumeShogiSquare | null;
    /** 待った・盤面を戻すで、最後の組として盤面に戻ってきた手を見せている。指し直したときのように動かして見せない。 */
    shownMovesRestored: boolean;
    selection: TsumeShogiSelection | null;
    promotionChoice: TsumeShogiPromotionChoice | null;
    rejection: TsumeShogiRejection | null;
    /** 効果音を鳴らす盤面の操作の知らせ。待った・盤面を戻すで消える。 */
    operation: TsumeShogiOperation | null;
    selectSquare: (square: TsumeShogiSquare) => void;
    selectHandPiece: (pieceType: TsumeShogiHandPieceType) => void;
    choosePromotion: (promote: boolean) => void;
    cancelPromotion: () => void;
    clearSelection: () => void;
  };

function createPlayState(
  { problem, identity, workload, poolReference }: TsumeShogiPooledProblem,
  startedAt: number,
): TsumeShogiPlayState {
  return {
    session: createTsumeShogiSession(problem, startedAt),
    restoredTurn: null,
    operation: null,
    progress: "playing",
    problemIdentity: identity,
    workload,
    poolReference,
  };
}

/**
 * 操作で変わった session を反映し、知らせる盤面の操作なら `operationId` を付けて知らせる。
 * 手を戻したなら盤面に戻ってきた最後の組を覚え、前の操作の知らせを消す。
 */
function applySession(
  current: TsumeShogiPlayState,
  next: TsumeShogiSession,
  operationId: number,
): TsumeShogiPlayState {
  const applied = applyPlaySession(current, next);
  if (applied === current) return current;

  const operationType = describeTsumeShogiOperation(current.session, next);
  const operation = operationType
    ? { id: operationId, type: operationType }
    : current.operation;
  const rewound = next.turns.length < current.session.turns.length;
  return rewound
    ? {
        ...applied,
        restoredTurn: next.turns.at(-1) ?? null,
        operation: null,
      }
    : { ...applied, operation };
}

function selectProblem(
  difficulty: TsumeShogiDifficulty,
  avoidedProblemId: ProblemId | undefined,
): TsumeShogiPooledProblem {
  return selectProblemAvoiding(
    (seed) => selectTsumeShogiProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

/** プレイ中の結果と、記録から作り直す結果で共用する。 */
export function createTsumeShogiResult(
  sessionResult: TsumeShogiSessionResult,
  workload: TsumeShogiSolveWorkload,
): TsumeShogiResult {
  const speedRule = calculateTsumeShogiSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateTsumeShogiPlayScore({
      elapsedMs: sessionResult.elapsedMs,
      wrongCheckCount: sessionResult.wrongCheckCount,
      workload,
    }),
  };
}

/**
 * `initialProblem` を渡すと、最初の1問だけその問題を出す。
 * 渡さなければ、最初の1問は `avoidedProblemId` の問題を避けて選ぶ。
 */
export function useTsumeShogiPlay(
  difficulty: TsumeShogiDifficulty,
  initialProblem?: TsumeShogiPooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): TsumeShogiPlay {
  const [play, setPlay] = useState<TsumeShogiPlayState>(() =>
    restorePlayState(
      "tsume-shogi",
      playProblemId,
      () =>
        createPlayState(
          initialProblem ?? selectProblem(difficulty, avoidedProblemId),
          Date.now(),
        ),
      tsumeShogiPlayStateCodec,
    ),
  );
  useEffect(
    () =>
      savePlayState(
        "tsume-shogi",
        playProblemId,
        play,
        tsumeShogiPlayStateCodec,
      ),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const nextOperationId = useRef(getNextOperationId(play.operation));

  const updateSession = useCallback(
    (update: (current: TsumeShogiSession) => TsumeShogiSession) => {
      const operationId = nextOperationId.current++;
      setPlay((current) =>
        applySession(current, update(current.session), operationId),
      );
    },
    [],
  );

  // 攻方の着手は玉方の応手を決める探索を伴い重いので、updater（StrictMode では2回呼ばれる）の中では求めない。
  // 操作のときに表示中の session から1回だけ求め、その間に session が変わっていなければ反映する。
  const playAttackerOperation = useCallback(
    (operate: (current: TsumeShogiSession) => TsumeShogiSession) => {
      const next = operate(session);
      if (next === session) return;

      const operationId = nextOperationId.current++;
      setPlay((current) =>
        current.session === session
          ? applySession(current, next, operationId)
          : current,
      );
    },
    [session],
  );

  // 待ったで戻した後に別の手を指したときも、その手の応手を待ち直すよう、応手を待つ手ごとに間を置く。
  const turnAwaitingReply = session.defenderReplyPending
    ? session.turns.at(-1)
    : undefined;
  useEffect(() => {
    if (!turnAwaitingReply) return;

    const timer = window.setTimeout(() => {
      updateSession(playTsumeShogiSessionDefenderReply);
    }, TSUME_SHOGI_DEFENDER_REPLY_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [turnAwaitingReply, updateSession]);

  const selectSquare = useCallback(
    (square: TsumeShogiSquare) => {
      const operatedAt = Date.now();
      playAttackerOperation((current) =>
        tapTsumeShogiSessionSquare(current, square, operatedAt),
      );
    },
    [playAttackerOperation],
  );

  const selectHandPiece = useCallback(
    (pieceType: TsumeShogiHandPieceType) => {
      updateSession((current) => tapTsumeShogiSessionHand(current, pieceType));
    },
    [updateSession],
  );

  const choosePromotion = useCallback(
    (promote: boolean) => {
      const operatedAt = Date.now();
      playAttackerOperation((current) =>
        chooseTsumeShogiSessionPromotion(current, promote, operatedAt),
      );
    },
    [playAttackerOperation],
  );

  const cancelPromotion = useCallback(() => {
    updateSession(cancelTsumeShogiSessionPromotion);
  }, [updateSession]);

  const clearSelection = useCallback(() => {
    updateSession(clearTsumeShogiSessionSelection);
  }, [updateSession]);

  const undo = useCallback(() => {
    updateSession(undoTsumeShogiSession);
  }, [updateSession]);

  const restart = useCallback(() => {
    updateSession(restartTsumeShogiSession);
  }, [updateSession]);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createTsumeShogiSession(current.session.problem, startedAt),
      ),
      restoredTurn: null,
      operation: null,
    }));
  }, []);

  const completeClearAnimation = useCallback(() => {
    setPlay(completePlayClearAnimation);
  }, []);

  const startNewProblem = useCallback(() => {
    setPlay(
      createPlayState(
        selectProblem(difficulty, createProblemId(problemIdentity)),
        Date.now(),
      ),
    );
  }, [difficulty, problemIdentity]);

  const position = session.puzzleState;
  const boardPieces = useMemo(
    () => listTsumeShogiBoardPieces(position),
    [position],
  );
  const attackerHand = useMemo(
    () => getTsumeShogiHand(position, "attacker"),
    [position],
  );
  const lastTurn = session.turns.at(-1);
  const boardPieceIds = useMemo(
    () =>
      listTsumeShogiBoardPieceIds(
        session.problem.initialPosition,
        session.turns,
        session.defenderReplyPending,
      ),
    [
      session.problem.initialPosition,
      session.turns,
      session.defenderReplyPending,
    ],
  );
  const positionBeforeLastTurn =
    session.turns.at(-2)?.positionAfterDefense ??
    session.problem.initialPosition;
  const shownMoves = useMemo(
    () =>
      listTsumeShogiShownMoves(
        lastTurn,
        positionBeforeLastTurn,
        session.defenderReplyPending,
      ),
    [lastTurn, positionBeforeLastTurn, session.defenderReplyPending],
  );
  const result = useMemo(() => {
    const sessionResult = getTsumeShogiSessionResult(session);
    return sessionResult
      ? createTsumeShogiResult(sessionResult, workload)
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
    workload,
    poolReference: play.poolReference,
    plies: session.problem.plies,
    phase: getTsumeShogiSessionPhase(session),
    playedPlies: countTsumeShogiSessionPlayedPlies(session),
    boardPieces,
    attackerHand,
    shownMoves,
    boardPieceIds,
    precedingMoveTo: session.turns.at(-2)?.defenderMove?.to ?? null,
    shownMovesRestored:
      lastTurn !== undefined && lastTurn === play.restoredTurn,
    selection: session.selection,
    promotionChoice: session.promotionChoice,
    rejection: session.rejection,
    operation: play.operation,
    canUndo: canUndoTsumeShogiSession(session),
    canRestart: canRestartTsumeShogiSession(session),
    selectSquare,
    selectHandPiece,
    choosePromotion,
    cancelPromotion,
    clearSelection,
    undo,
    restart,
    replay,
    completeClearAnimation,
    startNewProblem,
  };
}

export const _private = { applySession, isDropAmbiguous };
