import {
  NANPURE_BLOCK_SIZE,
  NANPURE_CELL_COUNT,
  NANPURE_SIZE,
  type NanpureBoard,
  type NanpureDigit,
  type NanpureSolution,
} from "@/games/nanpure/puzzle/board";
import {
  findNanpureConflictCellIndices,
  NANPURE_UNIT_KINDS,
  type NanpureUnitKind,
} from "@/games/nanpure/puzzle/rules";
import type { NanpureNotes } from "@/games/nanpure/session/notes";
import {
  createNanpureSession,
  enterNanpureSessionDigit,
  findNanpureSessionCompletedDigits,
  findNanpureSessionMistakeCellIndices,
  type NanpureSession,
  toggleNanpureSessionNote,
} from "@/games/nanpure/session/session";

export type NanpureExampleRegion = {
  row: number;
  column: number;
  rowCount: number;
  columnCount: number;
};

type NanpureExampleNote = {
  at: readonly [number, number];
  digits: readonly NanpureDigit[];
};

/**
 * 遊び方の例の盤面。どの例も、チュートリアルと同じ完成した盤面を答えにした 9×9 の盤面の一部を見せる。
 * 見せる範囲の外のマスは空きにするので、範囲の外が判定や印を変えることはない。
 */
export type NanpureHowToPlayBoard = {
  region: NanpureExampleRegion;
  /**
   * 範囲の行ごとの中身。数字は最初からある数字、`+` を前に付けた数字は入れた数字、`.` は空き。空白は読みやすさのために置き、読まない。
   * 最初からある数字は答えと同じにする。入れた数字は答えと違ってもよい。
   */
  rows: readonly string[];
  notes?: readonly NanpureExampleNote[];
};

export type NanpureExampleSound =
  | "digit-entered"
  | "mistake-entered"
  | "note-added"
  | "note-removed";

type NanpureExampleInputResult = {
  session: NanpureSession;
  sound: NanpureExampleSound | null;
};

export type NanpureExampleInputAvailability = {
  canEnterDigit: boolean;
  canErase: boolean;
  completedDigits: readonly NanpureDigit[];
};

export type NanpureExampleVerdict = "allowed" | "disallowed" | "incomplete";

/** 例の答え。チュートリアルの盤面と同じ完成した盤面にし、遊び方とチュートリアルで同じ数字の並びを見せる。 */
const exampleSolutionRows = [
  "658729314",
  "391456278",
  "724381965",
  "467215893",
  "582937641",
  "139864527",
  "245193786",
  "873642159",
  "916578432",
] as const;

const exampleSolution: NanpureSolution = exampleSolutionRows.flatMap((row) =>
  Array.from(row, (digit) => Number(digit) as NanpureDigit),
);

const tokenPattern = /\+?[1-9]|\./g;

function toCellIndex(row: number, column: number): number {
  return row * NANPURE_SIZE + column;
}

export function listNanpureExampleCellIndices({
  row,
  column,
  rowCount,
  columnCount,
}: NanpureExampleRegion): number[] {
  return Array.from({ length: rowCount * columnCount }, (_, offset) =>
    toCellIndex(
      row + Math.floor(offset / columnCount),
      column + (offset % columnCount),
    ),
  );
}

export function getNanpureExampleCellIndex(
  region: NanpureExampleRegion,
  [row, column]: readonly [number, number],
): number {
  return toCellIndex(region.row + row, region.column + column);
}

type ParsedExampleCell = {
  cellIndex: number;
  digit: NanpureDigit;
  given: boolean;
};

function parseExampleCells({
  region,
  rows,
}: NanpureHowToPlayBoard): ParsedExampleCell[] {
  return rows.flatMap((text, rowOffset) => {
    const tokens = text.match(tokenPattern) ?? [];
    if (tokens.length !== region.columnCount) {
      throw new RangeError(
        `Nanpure example row must have ${region.columnCount} cells: ${text}`,
      );
    }
    return tokens.flatMap((token, columnOffset) =>
      token === "."
        ? []
        : [
            {
              cellIndex: getNanpureExampleCellIndex(region, [
                rowOffset,
                columnOffset,
              ]),
              digit: Number(token.replace("+", "")) as NanpureDigit,
              given: !token.startsWith("+"),
            },
          ],
    );
  });
}

export function createNanpureExampleSession(
  definition: NanpureHowToPlayBoard,
): NanpureSession {
  const cells = parseExampleCells(definition);
  const clues: (NanpureDigit | null)[] = Array.from(
    { length: NANPURE_CELL_COUNT },
    () => null,
  );
  for (const { cellIndex, digit, given } of cells) {
    if (given) {
      clues[cellIndex] = digit;
    }
  }
  const started = createNanpureSession({ clues, solution: exampleSolution }, 0);
  const entered = cells
    .filter(({ given }) => !given)
    .reduce(
      (session, { cellIndex, digit }) =>
        enterNanpureSessionDigit(session, cellIndex, digit, 0),
      started,
    );
  return (definition.notes ?? []).reduce(
    (session, { at, digits }) =>
      digits.reduce(
        (withNotes, digit) =>
          toggleNanpureSessionNote(
            withNotes,
            getNanpureExampleCellIndex(definition.region, at),
            digit,
          ),
        session,
      ),
    entered,
  );
}

export function inputNanpureExampleDigit(
  session: NanpureSession,
  cellIndex: number,
  digit: NanpureDigit,
  notesMode: boolean,
): NanpureExampleInputResult {
  if (notesMode) {
    const next = toggleNanpureSessionNote(session, cellIndex, digit);
    if (next === session) {
      return { session, sound: null };
    }
    return {
      session: next,
      sound: session.notes[cellIndex]?.includes(digit)
        ? "note-removed"
        : "note-added",
    };
  }
  const next = enterNanpureSessionDigit(session, cellIndex, digit, 0);
  if (next === session) {
    return { session, sound: null };
  }
  return {
    session: next,
    sound: findNanpureSessionMistakeCellIndices(next).includes(cellIndex)
      ? "mistake-entered"
      : "digit-entered",
  };
}

export function getNanpureExampleInputAvailability(
  session: NanpureSession,
  selectedCellIndex: number | null,
  notesMode: boolean,
): NanpureExampleInputAvailability {
  const editable =
    selectedCellIndex !== null &&
    session.problem.clues[selectedCellIndex] === null;
  const hasAnswer =
    selectedCellIndex !== null &&
    session.puzzleState[selectedCellIndex] !== null;
  const hasNotes =
    selectedCellIndex !== null &&
    (session.notes[selectedCellIndex]?.length ?? 0) > 0;
  return {
    canEnterDigit: editable && (!notesMode || !hasAnswer),
    canErase: editable && (hasAnswer || hasNotes),
    completedDigits: findNanpureSessionCompletedDigits(session),
  };
}

export function getNanpureExampleMarks(session: NanpureSession): {
  conflictCellIndices: number[];
  mistakeCellIndices: number[];
} {
  return {
    conflictCellIndices: findNanpureConflictCellIndices(session.puzzleState),
    mistakeCellIndices: findNanpureSessionMistakeCellIndices(session),
  };
}

function getNanpureExampleUnitKind({
  rowCount,
  columnCount,
}: NanpureExampleRegion): NanpureUnitKind {
  if (rowCount === 1 && columnCount === NANPURE_SIZE) {
    return "row";
  }
  if (columnCount === 1 && rowCount === NANPURE_SIZE) {
    return "column";
  }
  if (rowCount === NANPURE_BLOCK_SIZE && columnCount === NANPURE_BLOCK_SIZE) {
    return "block";
  }
  throw new RangeError(
    "Nanpure example region must be one row, column or block",
  );
}

function findConflictsOfKind(
  board: NanpureBoard,
  kind: NanpureUnitKind,
  cellIndices: readonly number[],
): boolean {
  const conflicts = new Set(findNanpureConflictCellIndices(board, [kind]));
  return cellIndices.some((cellIndex) => conflicts.has(cellIndex));
}

export function judgeNanpureExampleUnit(
  session: NanpureSession,
  region: NanpureExampleRegion,
): NanpureExampleVerdict {
  const cellIndices = listNanpureExampleCellIndices(region);
  const kind = getNanpureExampleUnitKind(region);
  if (findConflictsOfKind(session.puzzleState, kind, cellIndices)) {
    return "disallowed";
  }
  return cellIndices.some(
    (cellIndex) => session.puzzleState[cellIndex] === null,
  )
    ? "incomplete"
    : "allowed";
}

export function listNanpureExampleConflictKinds(
  session: NanpureSession,
  region: NanpureExampleRegion,
): NanpureUnitKind[] {
  const cellIndices = listNanpureExampleCellIndices(region);
  return NANPURE_UNIT_KINDS.filter((kind) =>
    findConflictsOfKind(session.puzzleState, kind, cellIndices),
  );
}

export function listNanpureExampleOtherConflictKinds(
  session: NanpureSession,
  region: NanpureExampleRegion,
): NanpureUnitKind[] {
  const kind = getNanpureExampleUnitKind(region);
  return listNanpureExampleConflictKinds(session, region).filter(
    (other) => other !== kind,
  );
}

export function isSameNanpureExampleBoard(
  left: NanpureSession,
  right: NanpureSession,
): boolean {
  return (
    left.puzzleState.every(
      (cell, index) => cell === right.puzzleState[index],
    ) && sameNotes(left.notes, right.notes)
  );
}

function sameNotes(left: NanpureNotes, right: NanpureNotes): boolean {
  return left.every((cellNotes, index) => {
    const other = right[index] ?? [];
    return (
      cellNotes.length === other.length &&
      cellNotes.every((digit, noteIndex) => digit === other[noteIndex])
    );
  });
}

export const _private = { exampleSolution };
