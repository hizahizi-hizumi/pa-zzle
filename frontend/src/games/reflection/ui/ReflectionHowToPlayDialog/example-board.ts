import type { ReflectionProblem } from "@/games/reflection/problem/problem";
import {
  countReflectionBoardPieces,
  getReflectionInventoryPieceCount,
  type ReflectionBoard,
} from "@/games/reflection/puzzle/board";
import {
  computeReflectionClues,
  getReflectionEntryIndex,
  isSameReflectionClue,
  isSameReflectionEntry,
  type ReflectionClue,
  type ReflectionEntry,
  type ReflectionLaserTrace,
  traceReflectionLaser,
} from "@/games/reflection/puzzle/laser";
import { listReflectionClueMatches } from "@/games/reflection/puzzle/rules";
import {
  clearReflectionSessionSelection,
  createReflectionSession,
  getReflectionSessionStock,
  type ReflectionSession,
  removeReflectionSessionPiece,
  reopenReflectionSession,
  tapReflectionSessionCell,
  tapReflectionSessionClue,
  tapReflectionSessionStock,
} from "@/games/reflection/session/session";
import {
  isSameReflectionCueTarget,
  type ReflectionCueTarget,
} from "@/games/reflection/ui/board/cue";
import type { ReflectionHowToPlayExample } from "@/games/reflection/ui/ReflectionHowToPlayDialog/figure-boards";

export type ReflectionExampleBoard = {
  session: ReflectionSession;
  handStep: number | null;
};

/** 例では時刻を使わないので、操作の時刻はどれも同じにする。 */
const EXAMPLE_OPERATED_AT = 0;

function createExampleProblem({
  solution,
}: ReflectionHowToPlayExample): ReflectionProblem {
  return {
    size: solution.size,
    inventory: countReflectionBoardPieces(solution),
    clues: computeReflectionClues(solution),
    solution,
  };
}

export function createReflectionExampleBoard(
  example: ReflectionHowToPlayExample,
): ReflectionExampleBoard {
  return {
    session: createReflectionSession(
      createExampleProblem(example),
      EXAMPLE_OPERATED_AT,
      example.board,
    ),
    handStep: 0,
  };
}

function isSameBoard(left: ReflectionBoard, right: ReflectionBoard): boolean {
  return left.cells.every((cell, index) => cell === right.cells[index]);
}

function isAtStart(
  session: ReflectionSession,
  example: ReflectionHowToPlayExample,
): boolean {
  return (
    session.status === "playing" &&
    session.selection === null &&
    session.laserEntry === null &&
    isSameBoard(session.puzzleState, example.board)
  );
}

function applyTarget(
  session: ReflectionSession,
  target: ReflectionCueTarget,
): ReflectionSession {
  switch (target.type) {
    case "cell":
      return tapReflectionSessionCell(
        session,
        target.cellIndex,
        EXAMPLE_OPERATED_AT,
      );
    case "stock":
      return tapReflectionSessionStock(
        session,
        target.piece,
        EXAMPLE_OPERATED_AT,
      );
    case "clue":
      return tapReflectionSessionClue(session, target.entry);
  }
}

function getNextHandStep(
  board: ReflectionExampleBoard,
  session: ReflectionSession,
  example: ReflectionHowToPlayExample,
  target: ReflectionCueTarget | null,
): number | null {
  if (isAtStart(session, example)) {
    return 0;
  }
  const expected =
    board.handStep === null ? undefined : example.hand[board.handStep];
  if (
    board.handStep !== null &&
    expected !== undefined &&
    target !== null &&
    isSameReflectionCueTarget(expected, target)
  ) {
    return board.handStep + 1;
  }
  return null;
}

/** 初期盤面へ戻しただけでも完成音や全光路が出て操作不能になる例があるため、完成を見せない例ではプレイを続ける。 */
function keepPlayingUnlessCompletes(
  session: ReflectionSession,
  example: ReflectionHowToPlayExample,
): ReflectionSession {
  return example.completes ? session : reopenReflectionSession(session);
}

export function tapReflectionExample(
  board: ReflectionExampleBoard,
  example: ReflectionHowToPlayExample,
  target: ReflectionCueTarget,
): ReflectionExampleBoard {
  const applied = applyTarget(board.session, target);
  const session =
    applied === board.session
      ? applied
      : keepPlayingUnlessCompletes(applied, example);
  if (session === board.session) {
    return board;
  }
  return {
    session,
    handStep: getNextHandStep(board, session, example, target),
  };
}

export function clearReflectionExampleSelection(
  board: ReflectionExampleBoard,
  example: ReflectionHowToPlayExample,
): ReflectionExampleBoard {
  const session = clearReflectionSessionSelection(board.session);
  if (session === board.session) {
    return board;
  }
  return {
    session,
    handStep: getNextHandStep(board, session, example, null),
  };
}

export function removeReflectionExamplePiece(
  board: ReflectionExampleBoard,
  example: ReflectionHowToPlayExample,
  cellIndex: number,
): ReflectionExampleBoard {
  const session = removeReflectionSessionPiece(
    board.session,
    cellIndex,
    EXAMPLE_OPERATED_AT,
  );
  if (session === board.session) {
    return board;
  }
  return {
    session,
    handStep: getNextHandStep(board, session, example, null),
  };
}

export function getReflectionExampleHint(
  { session, handStep }: ReflectionExampleBoard,
  example: ReflectionHowToPlayExample,
): ReflectionCueTarget | null {
  if (session.status !== "playing" || handStep === null) {
    return null;
  }
  return example.hand[handStep] ?? null;
}

function isSameLaserEntry(
  left: ReflectionEntry | null,
  right: ReflectionEntry | null,
): boolean {
  if (left === null || right === null) {
    return left === right;
  }
  return isSameReflectionEntry(left, right);
}

export function hasReflectionExampleChanged(
  { session }: ReflectionExampleBoard,
  initial: ReflectionExampleBoard,
): boolean {
  return (
    session.status !== initial.session.status ||
    !isSameLaserEntry(session.laserEntry, initial.session.laserEntry) ||
    !isSameBoard(session.puzzleState, initial.session.puzzleState)
  );
}

export function listReflectionExampleClueMatches({
  session,
}: ReflectionExampleBoard): boolean[] {
  return listReflectionClueMatches(session.puzzleState, session.problem.clues);
}

export function isReflectionExampleClueMatched(
  board: ReflectionExampleBoard,
  entry: ReflectionEntry,
): boolean {
  const index = getReflectionEntryIndex(board.session.problem.size, entry);
  return listReflectionExampleClueMatches(board)[index] ?? false;
}

export function findReflectionExampleUnmatchedExitClue(
  board: ReflectionExampleBoard,
  entry: ReflectionEntry,
): ReflectionClue | null {
  const { problem, puzzleState } = board.session;
  const trace = traceReflectionLaser(puzzleState, entry);
  const clue = problem.clues[getReflectionEntryIndex(problem.size, entry)];
  if (
    clue === undefined ||
    trace.exit === null ||
    trace.outcome !== "exit" ||
    !isSameReflectionClue(trace, clue) ||
    isReflectionExampleClueMatched(board, entry)
  ) {
    return null;
  }
  return (
    problem.clues[getReflectionEntryIndex(problem.size, trace.exit)] ?? null
  );
}

/** 1ピースの例では、この列挙だけで到達できる盤面を網羅できる。 */
export function listReflectionExampleReachableBoards(
  example: ReflectionHowToPlayExample,
): ReflectionBoard[] {
  const { cells, size } = example.board;
  const boards: ReflectionBoard[] = [example.board];
  cells.forEach((piece, from) => {
    if (piece === null) {
      return;
    }
    const without = cells.map((cell, index) => (index === from ? null : cell));
    boards.push({ size, cells: without });
    without.forEach((cell, to) => {
      if (cell === null && to !== from) {
        boards.push({
          size,
          cells: without.map((other, index) => (index === to ? piece : other)),
        });
      }
    });
  });
  return boards;
}

export function getReflectionExampleLaser({
  session,
}: ReflectionExampleBoard): {
  entry: ReflectionEntry;
  trace: ReflectionLaserTrace;
} | null {
  const entry = session.laserEntry;
  return entry === null
    ? null
    : { entry, trace: traceReflectionLaser(session.puzzleState, entry) };
}

export type ReflectionExampleCompletion = "incomplete" | "solved" | "unsolved";

export function judgeReflectionExampleCompletion({
  session,
}: ReflectionExampleBoard): ReflectionExampleCompletion {
  if (session.status === "cleared") {
    return "solved";
  }
  return getReflectionInventoryPieceCount(getReflectionSessionStock(session)) >
    0
    ? "incomplete"
    : "unsolved";
}
