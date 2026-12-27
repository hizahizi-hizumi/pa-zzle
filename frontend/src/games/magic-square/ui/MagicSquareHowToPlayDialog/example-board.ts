import type {
  MagicSquareBoard,
  MagicSquareCell,
} from "@/games/magic-square/puzzle/board";
import {
  evaluateMagicSquareLine,
  isMagicSquareGivenCell,
  type MagicSquareLineStatus,
} from "@/games/magic-square/puzzle/rules";
import { isSameMagicSquareState } from "@/games/magic-square/puzzle/state";
import {
  createMagicSquareSession,
  enterMagicSquareSessionValue,
  type MagicSquareSession,
  selectMagicSquareSessionCell,
  startMagicSquareSessionFromCurrentBoard,
  toggleMagicSquareSessionMemo,
} from "@/games/magic-square/session/session";
import type { MagicSquareBoardRegion } from "@/games/magic-square/ui/board/board-layout";
import { magicSquareLineStatusPhrases } from "@/games/magic-square/ui/board/MagicSquareBoard";

export const MAGIC_SQUARE_EXAMPLE_SIZE = 4;

type MagicSquareExampleMemo = {
  at: readonly [number, number];
  values: readonly number[];
};

// 表示範囲の外を空にして、見えている例の判定を変えないようにする。
export type MagicSquareHowToPlayBoard = {
  region: MagicSquareBoardRegion;
  // 最初から置いてある数だけで違反の列がないことを前提にする。
  rows: readonly string[];
  memos?: readonly MagicSquareExampleMemo[];
};

export type MagicSquareExampleVerdict = "allowed" | "disallowed" | "incomplete";

type ParsedExampleCell = {
  cellIndex: number;
  value: number;
  given: boolean;
};

function toCellIndex(row: number, column: number): number {
  return row * MAGIC_SQUARE_EXAMPLE_SIZE + column;
}

function parseExampleCells(rows: readonly string[]): ParsedExampleCell[] {
  if (rows.length !== MAGIC_SQUARE_EXAMPLE_SIZE) {
    throw new RangeError(
      `Magic square example must have ${MAGIC_SQUARE_EXAMPLE_SIZE} rows`,
    );
  }
  return rows.flatMap((text, row) => {
    const tokens = text.trim().split(/\s+/);
    if (tokens.length !== MAGIC_SQUARE_EXAMPLE_SIZE) {
      throw new RangeError(
        `Magic square example row must have ${MAGIC_SQUARE_EXAMPLE_SIZE} cells: ${text}`,
      );
    }
    return tokens.flatMap((token, column) =>
      token === "."
        ? []
        : [
            {
              cellIndex: toCellIndex(row, column),
              value: Number(token.replace("+", "")),
              given: !token.startsWith("+"),
            },
          ],
    );
  });
}

function createGivens(cells: readonly ParsedExampleCell[]): MagicSquareBoard {
  const board: MagicSquareCell[] = Array.from(
    { length: MAGIC_SQUARE_EXAMPLE_SIZE ** 2 },
    () => null,
  );
  for (const { cellIndex, value, given } of cells) {
    if (given) {
      board[cellIndex] = value;
    }
  }
  return { size: MAGIC_SQUARE_EXAMPLE_SIZE, cells: board };
}

export function createMagicSquareExampleSession({
  rows,
  memos = [],
}: MagicSquareHowToPlayBoard): MagicSquareSession {
  const cells = parseExampleCells(rows);
  const started = createMagicSquareSession({ givens: createGivens(cells) }, 0);
  const placed = cells
    .filter(({ given }) => !given)
    .reduce(
      (session, { cellIndex, value }) =>
        enterMagicSquareSessionValue(
          selectMagicSquareSessionCell(session, cellIndex),
          value,
          0,
        ),
      started,
    );
  const written = memos.reduce(
    (session, { at: [row, column], values }) =>
      values.reduce(
        (withMemo, value) =>
          toggleMagicSquareSessionMemo(
            selectMagicSquareSessionCell(withMemo, toCellIndex(row, column)),
            value,
            0,
          ),
        session,
      ),
    placed,
  );
  return startMagicSquareSessionFromCurrentBoard(written);
}

export function getMagicSquareExampleCellIndex([row, column]: readonly [
  number,
  number,
]): number {
  return toCellIndex(row, column);
}

export function isSameMagicSquareExampleBoard(
  left: MagicSquareSession,
  right: MagicSquareSession,
): boolean {
  return isSameMagicSquareState(left.puzzleState, right.puzzleState);
}

const lineVerdicts = {
  incomplete: "incomplete",
  matched: "allowed",
  unmatched: "disallowed",
  overreached: "disallowed",
} as const satisfies Record<MagicSquareLineStatus, MagicSquareExampleVerdict>;

export function judgeMagicSquareExampleRow(
  session: MagicSquareSession,
  region: MagicSquareBoardRegion,
): { verdict: MagicSquareExampleVerdict; reason: string | null } {
  const { status } = evaluateMagicSquareLine(session.puzzleState, {
    kind: "row",
    index: region.row,
  });
  const verdict = lineVerdicts[status];
  return {
    verdict,
    reason:
      verdict === "disallowed" ? magicSquareLineStatusPhrases[status] : null,
  };
}

export function judgeMagicSquareExampleCell(
  session: MagicSquareSession,
  cellIndex: number,
): Exclude<MagicSquareExampleVerdict, "incomplete"> | null {
  if (session.puzzleState.cells[cellIndex] === null) {
    return null;
  }
  return isMagicSquareGivenCell(session.problem.givens, cellIndex)
    ? "disallowed"
    : "allowed";
}
