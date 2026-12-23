import {
  getNumberSnakeCellDistance,
  listNumberSnakeCellsByNumber,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";

/** 数字がマスにあった期間。盤面の変化の通し番号で表す。 */
type Stay = { cellIndex: number; since: number };

type Departure = Stay & {
  until: number;
  /** 別のマスに決め直して、置き直しに数えたか、数えた判断の一部とみなしたか。 */
  revised: boolean;
};

/**
 * 置いた数字を1つずつの判断として追う。数字は、次に盤面が変わっても同じマスに残れば、そのマスに決めたものとする。
 * なぞりも1マスごとの変化として追うので、押して置いてもなぞって置いても同じ回数になる。
 * 前に決めたマスと違うマスに決めたときを置き直しとし、消した操作や消えた個数では数えない。
 */
export type NumberSnakeJudgments = {
  /** 決めたとみなした数字だけの回数。画面と結果に出す回数は `countNumberSnakeCorrections` で数える。 */
  correctionCount: number;
  changeCount: number;
  /** 直前の変化で置いた、まだ決めたとみなしていない数字。 */
  pending: Readonly<Record<number, Stay>>;
  decided: Readonly<Record<number, Stay>>;
  /** 決めたマスから最後に離れたときの記録。 */
  departed: Readonly<Record<number, Departure>>;
};

export const initialNumberSnakeJudgments: NumberSnakeJudgments = {
  correctionCount: 0,
  changeCount: 0,
  pending: {},
  decided: {},
  departed: {},
};

function listByNumber<Value>(
  values: Readonly<Record<number, Value>>,
): [number, Value][] {
  return Object.entries(values).map(([number, value]) => [
    Number(number),
    value,
  ]);
}

function omitNumber<Value>(
  values: Readonly<Record<number, Value>>,
  omitted: number,
): Record<number, Value> {
  return Object.fromEntries(
    listByNumber(values).filter(([number]) => number !== omitted),
  );
}

function wereTogether(one: Departure, other: Departure): boolean {
  return one.since < other.until && other.since < one.until;
}

/** つながっていた続きの数字を、同じ向きにたどった先で既に決め直しているか。 */
function followsRevisedNumber(
  departed: NumberSnakeJudgments["departed"],
  size: number,
  number: number,
  departure: Departure,
  step: 1 | -1,
): boolean {
  const next = departed[number + step];
  if (
    !next ||
    !wereTogether(departure, next) ||
    getNumberSnakeCellDistance(size, departure.cellIndex, next.cellIndex) !== 1
  ) {
    return false;
  }
  return (
    next.revised ||
    followsRevisedNumber(departed, size, number + step, next, step)
  );
}

/** 2つの数字の場所を入れ替えたときの、後から決め直した方か。 */
function completesSwap(
  { decided, departed }: NumberSnakeJudgments,
  departure: Departure,
  cellIndex: number,
): boolean {
  return listByNumber(departed).some(
    ([number, other]) =>
      other.revised &&
      other.cellIndex === cellIndex &&
      decided[number]?.cellIndex === departure.cellIndex &&
      wereTogether(departure, other),
  );
}

function decideNumber(
  judgments: NumberSnakeJudgments,
  size: number,
  number: number,
  stay: Stay,
): NumberSnakeJudgments {
  const { correctionCount, decided, departed } = judgments;
  const departure = departed[number];
  if (!departure) {
    return { ...judgments, decided: { ...decided, [number]: stay } };
  }
  if (departure.cellIndex === stay.cellIndex) {
    return {
      ...judgments,
      decided: { ...decided, [number]: { ...stay, since: departure.since } },
      departed: omitNumber(departed, number),
    };
  }

  const belongsToRevision =
    followsRevisedNumber(departed, size, number, departure, 1) ||
    followsRevisedNumber(departed, size, number, departure, -1) ||
    completesSwap(judgments, departure, stay.cellIndex);
  return {
    ...judgments,
    correctionCount: correctionCount + (belongsToRevision ? 0 : 1),
    decided: { ...decided, [number]: stay },
    departed: { ...departed, [number]: { ...departure, revised: true } },
  };
}

/** 直前の変化で置いた数字を、いまのマスに決めたものとする。 */
export function decidePendingNumberSnakeNumbers(
  judgments: NumberSnakeJudgments,
  size: number,
): NumberSnakeJudgments {
  return listByNumber(judgments.pending).reduce<NumberSnakeJudgments>(
    (current, [number, stay]) => decideNumber(current, size, number, stay),
    { ...judgments, pending: {} },
  );
}

/** 直前の変化で置いた数字まで決めたとみなした、置き直しの回数。置いた直後に直せば、その分は減る。 */
export function countNumberSnakeCorrections(
  judgments: NumberSnakeJudgments,
  size: number,
): number {
  return decidePendingNumberSnakeNumbers(judgments, size).correctionCount;
}

type NumbersChange = {
  size: number;
  before: NumberSnakeNumbers;
  after: NumberSnakeNumbers;
  /** 待ったで戻したか。戻る途中に通る盤面では、数字を決めたとみなさない。 */
  undone: boolean;
};

export function recordNumberSnakeNumbersChange(
  judgments: NumberSnakeJudgments,
  { size, before, after, undone }: NumbersChange,
): NumberSnakeJudgments {
  const changeCount = judgments.changeCount + 1;
  const cellsBefore = listNumberSnakeCellsByNumber(before);
  const cellsAfter = listNumberSnakeCellsByNumber(after);
  const kept = {
    ...judgments,
    pending: Object.fromEntries(
      listByNumber(judgments.pending).filter(
        ([number, { cellIndex }]) => cellsAfter.get(number) === cellIndex,
      ),
    ),
  };
  const current = undone ? kept : decidePendingNumberSnakeNumbers(kept, size);

  const [left, stayed] = [true, false].map((leaves) =>
    listByNumber(current.decided).filter(
      ([number, { cellIndex }]) =>
        (cellsAfter.get(number) !== cellIndex) === leaves,
    ),
  );
  const placed = [...cellsAfter].filter(
    ([number, cellIndex]) => cellsBefore.get(number) !== cellIndex,
  );
  return {
    ...current,
    changeCount,
    pending: {
      ...current.pending,
      ...Object.fromEntries(
        placed.map(([number, cellIndex]) => [
          number,
          { cellIndex, since: changeCount },
        ]),
      ),
    },
    decided: Object.fromEntries(stayed ?? []),
    departed: {
      ...current.departed,
      ...Object.fromEntries(
        (left ?? []).map(([number, stay]) => [
          number,
          { ...stay, until: changeCount, revised: false },
        ]),
      ),
    },
  };
}
