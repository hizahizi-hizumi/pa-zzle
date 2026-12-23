import {
  getNumberSnakeCellDistance,
  listNumberSnakeCellsByNumber,
  listUnplacedNumberSnakeNumbers,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  listNumberSnakeLinks,
  listNumberSnakeSeparatedCells,
} from "@/games/number-snake/puzzle/rules";
import {
  beginNumberSnakeSessionTrace,
  createNumberSnakeSession,
  endNumberSnakeSessionTrace,
  extendNumberSnakeSessionTrace,
  type NumberSnakeSession,
  pressNumberSnakeSessionCell,
  selectNumberSnakeSessionNumber,
} from "@/games/number-snake/session/session";
import type {
  NumberSnakeExampleDefinition,
  NumberSnakeExampleHint,
  NumberSnakeFigure,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";

const EXAMPLE_OPERATED_AT = 0;

export type NumberSnakeExampleOperation =
  | { type: "press"; cellIndex: number }
  | { type: "select"; number: number }
  /** 始めるマスと、続けて入ったマス。 */
  | { type: "beginTrace"; cellIndices: readonly number[] }
  | { type: "extendTrace"; cellIndices: readonly number[] }
  | { type: "endTrace" };

function extendThrough(
  session: NumberSnakeSession,
  cellIndices: readonly number[],
): NumberSnakeSession {
  return cellIndices.reduce(
    (current, cellIndex) =>
      extendNumberSnakeSessionTrace(current, cellIndex, EXAMPLE_OPERATED_AT),
    session,
  );
}

export function operateNumberSnakeExample(
  session: NumberSnakeSession,
  operation: NumberSnakeExampleOperation,
): NumberSnakeSession {
  switch (operation.type) {
    case "press":
      return pressNumberSnakeSessionCell(
        session,
        operation.cellIndex,
        EXAMPLE_OPERATED_AT,
      );
    case "select":
      return selectNumberSnakeSessionNumber(session, operation.number);
    case "beginTrace": {
      const [startCellIndex, ...cellIndices] = operation.cellIndices;
      return startCellIndex === undefined
        ? session
        : extendThrough(
            beginNumberSnakeSessionTrace(
              session,
              startCellIndex,
              EXAMPLE_OPERATED_AT,
            ),
            cellIndices,
          );
    }
    case "extendTrace":
      return extendThrough(session, operation.cellIndices);
    case "endTrace":
      return endNumberSnakeSessionTrace(session);
  }
}

/** 最初から見えていない数字を、小さい順に1つずつ押して置いた姿。 */
export function createNumberSnakeExampleSession({
  board,
  numbers,
}: NumberSnakeFigure): NumberSnakeSession {
  const placed = [...listNumberSnakeCellsByNumber(numbers)]
    .filter(([number]) => !board.givens.includes(number))
    .toSorted(([left], [right]) => left - right);
  return placed.reduce(
    (session, [number, cellIndex]) =>
      operateNumberSnakeExample(
        operateNumberSnakeExample(session, { type: "select", number }),
        { type: "press", cellIndex },
      ),
    createNumberSnakeSession({ board }, EXAMPLE_OPERATED_AT),
  );
}

function hasSameNumbers(
  { puzzleState }: NumberSnakeSession,
  other: NumberSnakeSession,
): boolean {
  return puzzleState.every(
    (number, cellIndex) => number === other.puzzleState[cellIndex],
  );
}

export function isSameNumberSnakeExample(
  session: NumberSnakeSession,
  other: NumberSnakeSession,
): boolean {
  return (
    session.selectedNumber === other.selectedNumber &&
    hasSameNumbers(session, other)
  );
}

/** 押す所を指と枠で、なぞって続くマスを枠だけで示す。 */
export type NumberSnakeExampleHintMark = {
  pressCellIndex: number | null;
  pressNumber: number | null;
  followingCellIndices: readonly number[];
};

type HintStage = {
  session: NumberSnakeSession;
  mark: NumberSnakeExampleHintMark;
  /** なぞりの途中か。押して同じ盤面になっても、なぞったときだけ進める。 */
  tracing: boolean;
};

function listTraceStages(
  session: NumberSnakeSession,
  cellIndices: readonly number[],
): HintStage[] {
  return cellIndices.slice(0, -1).map((cellIndex, index) => ({
    session: operateNumberSnakeExample(session, {
      type: "beginTrace",
      cellIndices: cellIndices.slice(0, index + 1),
    }),
    mark: {
      pressCellIndex: cellIndex,
      pressNumber: null,
      followingCellIndices: cellIndices.slice(index + 1),
    },
    tracing: index > 0,
  }));
}

function listHintStages(
  initialSession: NumberSnakeSession,
  hints: readonly NumberSnakeExampleHint[],
): HintStage[] {
  let session = initialSession;
  return hints.flatMap((hint) => {
    if (hint.type === "trace") {
      return listTraceStages(session, hint.cellIndices);
    }
    const stage: HintStage = {
      session,
      mark: {
        pressCellIndex: hint.type === "press" ? hint.cellIndex : null,
        pressNumber: hint.type === "select" ? hint.number : null,
        followingCellIndices: [],
      },
      tracing: false,
    };
    session = operateNumberSnakeExample(session, hint);
    return [stage];
  });
}

/** 例の今の姿から次に見せる操作。見せる操作から外れた姿と、見せ終えた姿では `null`。 */
export function findNumberSnakeExampleHintMark(
  definition: NumberSnakeExampleDefinition,
  session: NumberSnakeSession,
  traced: boolean,
): NumberSnakeExampleHintMark | null {
  const traces = definition.hints.some(({ type }) => type === "trace");
  const stage = listHintStages(
    createNumberSnakeExampleSession(definition),
    definition.hints,
  ).find(
    (candidate) =>
      // なぞりは始めた数字の続きを置くので、選んでいる数字によらず同じ操作になる。
      (traces
        ? hasSameNumbers(session, candidate.session)
        : isSameNumberSnakeExample(session, candidate.session)) &&
      (!candidate.tracing || traced),
  );
  return stage?.mark ?? null;
}

export function hasSeparatedNumberSnakeNumbers(
  size: number,
  numbers: NumberSnakeNumbers,
): boolean {
  return (
    listNumberSnakeSeparatedCells(listNumberSnakeLinks(size, numbers)).size > 0
  );
}

type CellPair = readonly [cellIndex: number, nextCellIndex: number];

function listConnectedCellPairs(
  size: number,
  numbers: NumberSnakeNumbers,
): CellPair[] {
  return listNumberSnakeLinks(size, numbers).flatMap((link) =>
    link.state === "connected" ? [link.cellIndices] : [],
  );
}

/** 斜めの道は、同じ4マスのもう一方の斜めの道とだけ交わる。 */
function crosses(size: number, one: CellPair, other: CellPair): boolean {
  const [upper, lower] = [Math.min(...one), Math.max(...one)];
  const [otherUpper, otherLower] = [Math.min(...other), Math.max(...other)];
  return (
    lower - upper === size + 1 &&
    otherLower - otherUpper === size - 1 &&
    otherUpper === upper + 1
  );
}

export function hasCrossedNumberSnakePath(
  size: number,
  numbers: NumberSnakeNumbers,
): boolean {
  const pairs = listConnectedCellPairs(size, numbers);
  return pairs.some((one) => pairs.some((other) => crosses(size, one, other)));
}

/** 空いているマス `cellIndex` に入れても、続く数字と離れない数字。 */
export function listNumberSnakeNumbersFitting(
  size: number,
  numbers: NumberSnakeNumbers,
  cellIndex: number,
): number[] {
  return listUnplacedNumberSnakeNumbers(numbers).filter(
    (number) =>
      !hasSeparatedNumberSnakeNumbers(size, numbers.with(cellIndex, number)),
  );
}

/** 盤面にある `number` の隣で、前か次の数字があるか、これから入れられるマスの数。盤面に無ければ `null`。 */
export function countNumberSnakeNeighborCells(
  size: number,
  numbers: NumberSnakeNumbers,
  number: number,
): number | null {
  const cellIndex = numbers.indexOf(number);
  if (cellIndex < 0) {
    return null;
  }
  return numbers.filter(
    (other, otherCellIndex) =>
      getNumberSnakeCellDistance(size, cellIndex, otherCellIndex) === 1 &&
      (other === null || Math.abs(other - number) === 1),
  ).length;
}
