import {
  describeTsumeShogiOperation,
  type TsumeShogiOperationType,
} from "@/games/tsume-shogi/play/tsume-shogi-operation";
import {
  listTsumeShogiBoardPieceIds,
  listTsumeShogiShownMoves,
  type TsumeShogiPlayedMove,
} from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import { isTsumeShogiMateWithin } from "@/games/tsume-shogi/puzzle/mate-search";
import {
  applyTsumeShogiMove,
  findTsumeShogiIllegalDropReason,
  isSameTsumeShogiMove,
  isTsumeShogiCheckmate,
  isTsumeShogiDefenderInCheck,
  isTsumeShogiLegalMove,
  listTsumeShogiLegalMoves,
  type TsumeShogiIllegalDropReason,
  type TsumeShogiMove,
} from "@/games/tsume-shogi/puzzle/moves";
import {
  getTsumeShogiHand,
  isSameTsumeShogiSquare,
  listTsumeShogiBoardPieces,
  type TsumeShogiBoardPiece,
  type TsumeShogiHand,
  type TsumeShogiHandPieceType,
  type TsumeShogiPosition,
  type TsumeShogiSquare,
} from "@/games/tsume-shogi/puzzle/position";
import {
  cancelTsumeShogiSessionPromotion,
  chooseTsumeShogiSessionPromotion,
  clearTsumeShogiSessionSelection,
  createTsumeShogiSession,
  getTsumeShogiSessionPhase,
  getTsumeShogiSessionRemainingPlies,
  playTsumeShogiSessionDefenderReply,
  type TsumeShogiSelection,
  type TsumeShogiSession,
  type TsumeShogiSessionPhase,
  tapTsumeShogiSessionHand,
  tapTsumeShogiSessionSquare,
} from "@/games/tsume-shogi/session/session";
import type {
  TsumeShogiFigureCrop,
  TsumeShogiHowToPlayExample,
} from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/figure-boards";

export type TsumeShogiExampleBoard = {
  session: TsumeShogiSession;
  attempt: TsumeShogiExampleAttempt | null;
};

export type TsumeShogiExampleAttempt = {
  result: "played" | "rejected";
  move: TsumeShogiMove;
};

export type TsumeShogiExampleAction =
  | { type: "square"; square: TsumeShogiSquare }
  | { type: "hand"; pieceType: TsumeShogiHandPieceType }
  | { type: "promotion"; promote: boolean }
  | { type: "cancel" };

// 遊び方の例では経過時間を測らない。
const operatedAt = 0;

export function playTsumeShogiExampleMove(
  session: TsumeShogiSession,
  move: TsumeShogiMove,
): TsumeShogiSession {
  const selected =
    move.kind === "drop"
      ? tapTsumeShogiSessionHand(session, move.pieceType)
      : tapTsumeShogiSessionSquare(session, move.from, operatedAt);
  const played = tapTsumeShogiSessionSquare(selected, move.to, operatedAt);
  return played.promotionChoice
    ? chooseTsumeShogiSessionPromotion(
        played,
        move.kind === "board" && move.promote,
        operatedAt,
      )
    : played;
}

export function createTsumeShogiExampleSession(
  example: Pick<TsumeShogiHowToPlayExample, "problem" | "preludeTurns">,
): TsumeShogiSession {
  const { problem, preludeTurns } = example;
  let session = createTsumeShogiSession(problem, operatedAt);
  for (let turn = 0; turn < preludeTurns; turn += 1) {
    const move = problem.mainLine[turn * 2];
    if (move === undefined) break;
    session = playTsumeShogiSessionDefenderReply(
      playTsumeShogiExampleMove(session, move),
    );
  }
  return session;
}

export function createTsumeShogiExampleBoard(
  example: TsumeShogiHowToPlayExample,
): TsumeShogiExampleBoard {
  const session = createTsumeShogiExampleSession(example);
  const { selection } = example;
  if (selection === null) {
    return { session, attempt: null };
  }
  const selected =
    selection.type === "hand"
      ? tapTsumeShogiSessionHand(session, selection.pieceType)
      : tapTsumeShogiSessionSquare(session, selection.square, operatedAt);
  return { session: selected, attempt: null };
}

function toAttemptedMove(
  selection: TsumeShogiSelection,
  to: TsumeShogiSquare,
): TsumeShogiMove {
  // 着手できなかった盤上の手は不成の手で代表させる。
  return selection.type === "hand"
    ? { kind: "drop", pieceType: selection.pieceType, to }
    : { kind: "board", from: selection.square, to, promote: false };
}

function findAttempt(
  previous: TsumeShogiSession,
  next: TsumeShogiSession,
): TsumeShogiExampleAttempt | null {
  if (next.turns.length > previous.turns.length) {
    const move = next.turns.at(-1)?.attackerMove;
    return move ? { result: "played", move } : null;
  }
  if (
    next.rejection !== null &&
    next.rejection !== previous.rejection &&
    previous.selection !== null
  ) {
    return {
      result: "rejected",
      move: toAttemptedMove(previous.selection, next.rejection.to),
    };
  }
  return null;
}

function performTsumeShogiExampleSessionAction(
  session: TsumeShogiSession,
  action: TsumeShogiExampleAction,
): TsumeShogiSession {
  switch (action.type) {
    case "square":
      return tapTsumeShogiSessionSquare(session, action.square, operatedAt);
    case "hand":
      return tapTsumeShogiSessionHand(session, action.pieceType);
    case "promotion":
      return chooseTsumeShogiSessionPromotion(
        session,
        action.promote,
        operatedAt,
      );
    case "cancel":
      return session.promotionChoice === null
        ? clearTsumeShogiSessionSelection(session)
        : cancelTsumeShogiSessionPromotion(session);
  }
}

export function performTsumeShogiExampleAction(
  board: TsumeShogiExampleBoard,
  action: TsumeShogiExampleAction,
): {
  board: TsumeShogiExampleBoard;
  operation: TsumeShogiOperationType | null;
} {
  const { session } = board;
  const next = performTsumeShogiExampleSessionAction(session, action);
  if (next === session) {
    return { board, operation: null };
  }
  const attempt = findAttempt(session, next);
  const reselected = attempt === null && next.selection !== session.selection;
  return {
    board: {
      session: next,
      attempt: attempt ?? (reselected ? null : board.attempt),
    },
    operation: describeTsumeShogiOperation(session, next),
  };
}

export function replyTsumeShogiExampleDefender(board: TsumeShogiExampleBoard): {
  board: TsumeShogiExampleBoard;
  operation: TsumeShogiOperationType | null;
} {
  const next = playTsumeShogiSessionDefenderReply(board.session);
  if (next === board.session) {
    return { board, operation: null };
  }
  return {
    board: { ...board, session: next },
    operation: describeTsumeShogiOperation(board.session, next),
  };
}

/** 初期選択は札と手がかりの元なので、選択を外しただけでも初期状態とは異なる。 */
export function hasTsumeShogiExampleChanged(
  board: TsumeShogiExampleBoard,
  example: TsumeShogiHowToPlayExample,
): boolean {
  const { session, attempt } = board;
  return (
    session.turns.length !== example.preludeTurns ||
    !isSameSelection(session.selection, example.selection) ||
    session.promotionChoice !== null ||
    attempt !== null
  );
}

function isSameSelection(
  left: TsumeShogiSelection | null,
  right: TsumeShogiSelection | null,
): boolean {
  if (left === null || right === null) {
    return left === right;
  }
  if (left.type === "hand" && right.type === "hand") {
    return left.pieceType === right.pieceType;
  }
  return (
    left.type === "board" &&
    right.type === "board" &&
    isSameTsumeShogiSquare(left.square, right.square)
  );
}

function isInsideCrop(
  square: TsumeShogiSquare,
  crop: TsumeShogiFigureCrop,
): boolean {
  return square.file <= crop.files && square.rank <= crop.ranks;
}

function isFromSelection(
  move: TsumeShogiMove,
  selection: TsumeShogiSelection,
): boolean {
  return selection.type === "hand"
    ? move.kind === "drop" && move.pieceType === selection.pieceType
    : move.kind === "board" &&
        isSameTsumeShogiSquare(move.from, selection.square);
}

function givesCheck(position: TsumeShogiPosition, move: TsumeShogiMove) {
  return isTsumeShogiDefenderInCheck(applyTsumeShogiMove(position, move));
}

export type TsumeShogiCandidateMark = {
  square: TsumeShogiSquare;
  allowed: boolean;
};

export function listTsumeShogiCandidateMarks(
  board: TsumeShogiExampleBoard,
  judge: "check" | "mate",
  crop: TsumeShogiFigureCrop,
): TsumeShogiCandidateMark[] {
  const { session } = board;
  const { selection } = session;
  if (
    selection === null ||
    session.promotionChoice !== null ||
    getTsumeShogiSessionPhase(session) !== "attacker"
  ) {
    return [];
  }
  const position = session.puzzleState;
  const remaining = getTsumeShogiSessionRemainingPlies(session);
  const moves = listTsumeShogiLegalMoves(position).filter(
    (move) => isFromSelection(move, selection) && isInsideCrop(move.to, crop),
  );
  const marks: TsumeShogiCandidateMark[] = [];
  for (const move of moves) {
    if (marks.some(({ square }) => isSameTsumeShogiSquare(square, move.to))) {
      continue;
    }
    const variants = moves.filter((candidate) =>
      isSameTsumeShogiSquare(candidate.to, move.to),
    );
    const checks = variants.filter((variant) => givesCheck(position, variant));
    if (judge === "check") {
      // 持駒の非王手の升まで札を付けると盤面を覆ってしまう。
      if (selection.type === "hand" && checks.length === 0) continue;
      marks.push({ square: move.to, allowed: checks.length > 0 });
      continue;
    }
    if (checks.length === 0) continue;
    marks.push({
      square: move.to,
      allowed: checks.some((check) => {
        const after = applyTsumeShogiMove(position, check);
        return (
          isTsumeShogiCheckmate(after) ||
          isTsumeShogiMateWithin(after, remaining - 1)
        );
      }),
    });
  }
  return marks;
}

export type TsumeShogiExampleHint =
  | { type: "square"; square: TsumeShogiSquare }
  | { type: "hand"; pieceType: TsumeShogiHandPieceType }
  | { type: "promotion"; promote: boolean };

export function getTsumeShogiExampleHint(
  board: TsumeShogiExampleBoard,
  example: TsumeShogiHowToPlayExample,
): TsumeShogiExampleHint | null {
  const { session } = board;
  if (
    session.rejection !== null ||
    getTsumeShogiSessionPhase(session) !== "attacker"
  ) {
    return null;
  }
  const playedTurns = session.turns.slice(example.preludeTurns);
  const deviated = playedTurns.some((turn, index) => {
    const shown = example.shownAttacks[index];
    return (
      shown === undefined || !isSameTsumeShogiMove(turn.attackerMove, shown)
    );
  });
  const move = example.shownAttacks[playedTurns.length];
  if (deviated || move === undefined) {
    return null;
  }
  if (move.kind === "drop") {
    return session.selection?.type === "hand" &&
      session.selection.pieceType === move.pieceType
      ? { type: "square", square: move.to }
      : { type: "hand", pieceType: move.pieceType };
  }
  const { promotionChoice, selection } = session;
  if (promotionChoice !== null) {
    return isSameTsumeShogiSquare(promotionChoice.from, move.from) &&
      isSameTsumeShogiSquare(promotionChoice.to, move.to)
      ? { type: "promotion", promote: move.promote }
      : null;
  }
  return selection?.type === "board" &&
    isSameTsumeShogiSquare(selection.square, move.from)
    ? { type: "square", square: move.to }
    : { type: "square", square: move.from };
}

export type TsumeShogiExampleRejectionReason =
  | "not-check"
  | "double-pawn"
  | "pawn-drop-mate"
  | "dead-piece"
  | "unreachable";

const illegalDropReasons = {
  occupied: "unreachable",
  "dead-piece": "dead-piece",
  "double-pawn": "double-pawn",
  "pawn-drop-mate": "pawn-drop-mate",
} as const satisfies Record<
  TsumeShogiIllegalDropReason,
  TsumeShogiExampleRejectionReason
>;

// sessionの拒否区分だけでは例に必要な理由を伝えられないため、パズルの判定で補う。
export function findTsumeShogiExampleRejectionReason(
  position: TsumeShogiPosition,
  move: TsumeShogiMove,
): TsumeShogiExampleRejectionReason {
  if (move.kind === "board") {
    const variants = [false, true].map(
      (promote): TsumeShogiMove => ({ ...move, promote }),
    );
    return variants.some((variant) => isTsumeShogiLegalMove(position, variant))
      ? "not-check"
      : "unreachable";
  }
  if (isTsumeShogiLegalMove(position, move)) {
    return "not-check";
  }
  const reason = findTsumeShogiIllegalDropReason(position, move);
  return reason === null ? "unreachable" : illegalDropReasons[reason];
}

export type TsumeShogiExampleView = {
  boardPieces: readonly TsumeShogiBoardPiece[];
  boardPieceIds: ReadonlyMap<string, string>;
  attackerHand: TsumeShogiHand;
  shownMoves: readonly TsumeShogiPlayedMove[];
  precedingMoveTo: TsumeShogiSquare | null;
  phase: TsumeShogiSessionPhase;
};

export function getTsumeShogiExampleView(
  session: TsumeShogiSession,
): TsumeShogiExampleView {
  const { turns, defenderReplyPending, problem } = session;
  const position = session.puzzleState;
  const positionBeforeLastTurn =
    turns.at(-2)?.positionAfterDefense ?? problem.initialPosition;
  return {
    boardPieces: listTsumeShogiBoardPieces(position),
    boardPieceIds: listTsumeShogiBoardPieceIds(
      problem.initialPosition,
      turns,
      defenderReplyPending,
    ),
    attackerHand: getTsumeShogiHand(position, "attacker"),
    shownMoves: listTsumeShogiShownMoves(
      turns.at(-1),
      positionBeforeLastTurn,
      defenderReplyPending,
    ),
    precedingMoveTo: turns.at(-2)?.defenderMove?.to ?? null,
    phase: getTsumeShogiSessionPhase(session),
  };
}

export function canPlayTsumeShogiExampleMove(
  position: TsumeShogiPosition,
  move: TsumeShogiMove,
): boolean {
  return isTsumeShogiLegalMove(position, move) && givesCheck(position, move);
}
