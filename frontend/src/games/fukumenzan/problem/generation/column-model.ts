import {
  type FukumenzanEquation,
  getFukumenzanEquationStructure,
} from "@/games/fukumenzan/puzzle/equation";

export const ANY_DIGIT_MASK = 0b11_1111_1111;

const NONZERO_DIGIT_MASK = 0b11_1111_1110;

export const digitsOfMask: readonly (readonly number[])[] = Array.from(
  { length: ANY_DIGIT_MASK + 1 },
  (_, mask) =>
    Array.from({ length: 10 }, (_, digit) => digit).filter(
      (digit) => (mask >> digit) & 1,
    ),
);

export const digitCountOfMask: readonly number[] = digitsOfMask.map(
  (digits) => digits.length,
);

export type FukumenzanColumnTerm = {
  variable: number;
  multiplicity: number;
};

export type FukumenzanSumColumn = {
  terms: readonly FukumenzanColumnTerm[];
  resultVariable: number;
};

export type FukumenzanSumColumns = {
  letterCount: number;
  leadingLetters: ReadonlySet<number>;
  columns: readonly FukumenzanSumColumn[];
};

export function listFukumenzanSumColumns(
  equation: FukumenzanEquation,
): FukumenzanSumColumns {
  const { letters, leadingLetters, columns } =
    getFukumenzanEquationStructure(equation);
  return {
    letterCount: letters.length,
    leadingLetters: new Set(leadingLetters),
    columns: columns.map(({ addendLetters, resultLetter }) => {
      const multiplicities = new Map<number, number>();
      for (const letter of addendLetters) {
        multiplicities.set(letter, (multiplicities.get(letter) ?? 0) + 1);
      }
      return {
        terms: [...multiplicities]
          .sort(([left], [right]) => left - right)
          .map(([variable, multiplicity]) => ({ variable, multiplicity })),
        resultVariable: resultLetter,
      };
    }),
  };
}

export type FukumenzanModelColumn = FukumenzanSumColumn & {
  carryInVariable: number;
  carryOutVariable: number;
};

export type FukumenzanColumnModel = {
  letterCount: number;
  addendCount: number;
  columnCount: number;
  variableCount: number;
  columns: readonly FukumenzanModelColumn[];
  leadingLetters: ReadonlySet<number>;
  columnLetters: readonly ReadonlySet<number>[];
  zeroCarries: ReadonlySet<number>;
};

export function createFukumenzanColumnModel(
  equation: FukumenzanEquation,
): FukumenzanColumnModel {
  const { letterCount, leadingLetters, columns } =
    listFukumenzanSumColumns(equation);
  const longestAddendLength = Math.max(
    ...equation.addends.map((addend) => addend.length),
  );
  const columnCount = longestAddendLength;
  const grows = columns.length > longestAddendLength;
  const resultHead = columns[columns.length - 1]!.resultVariable;
  function carryVariable(column: number): number {
    return letterCount + column;
  }
  const topCarryOut = grows ? resultHead : carryVariable(columnCount);
  const modelColumns = columns.slice(0, columnCount).map(
    (column, index): FukumenzanModelColumn => ({
      ...column,
      carryInVariable: carryVariable(index),
      carryOutVariable:
        index === columnCount - 1 ? topCarryOut : carryVariable(index + 1),
    }),
  );
  return {
    letterCount,
    addendCount: equation.addends.length,
    columnCount,
    variableCount: letterCount + columnCount + (grows ? 0 : 1),
    columns: modelColumns,
    leadingLetters,
    columnLetters: modelColumns.map(
      ({ terms, resultVariable, carryOutVariable }) =>
        new Set([
          ...terms.map(({ variable }) => variable),
          resultVariable,
          ...(carryOutVariable < letterCount ? [carryOutVariable] : []),
        ]),
    ),
    zeroCarries: new Set(
      grows
        ? [carryVariable(0)]
        : [carryVariable(0), carryVariable(columnCount)],
    ),
  };
}

function getTopColumnSumMax(model: FukumenzanColumnModel): number {
  const top = model.columns[model.columnCount - 1]!;
  const carryInMax = model.columnCount > 1 ? model.addendCount - 1 : 0;
  return top.terms
    .map(({ multiplicity }) => multiplicity)
    .toSorted((left, right) => right - left)
    .reduce(
      (sum, multiplicity, index) => sum + multiplicity * (9 - index),
      carryInMax,
    );
}

export function createInitialDomains(model: FukumenzanColumnModel): number[] {
  const carryMask = (1 << model.addendCount) - 1;
  const topCarryOut = model.columns[model.columnCount - 1]!.carryOutVariable;
  const headMask =
    carryMask &
    NONZERO_DIGIT_MASK &
    ((1 << (Math.floor(getTopColumnSumMax(model) / 10) + 1)) - 1);
  return Array.from({ length: model.variableCount }, (_, variable) => {
    if (variable === topCarryOut && variable < model.letterCount) {
      return headMask;
    }
    if (variable < model.letterCount) {
      return model.leadingLetters.has(variable)
        ? NONZERO_DIGIT_MASK
        : ANY_DIGIT_MASK;
    }
    return model.zeroCarries.has(variable) ? 1 : carryMask;
  });
}

export function areAllLettersDecided(
  model: FukumenzanColumnModel,
  domains: readonly number[],
): boolean {
  for (let letter = 0; letter < model.letterCount; letter += 1) {
    if (digitCountOfMask[domains[letter]!] !== 1) {
      return false;
    }
  }
  return true;
}

export function getDomainsKey(domains: readonly number[]): string {
  return String.fromCharCode(...domains);
}
