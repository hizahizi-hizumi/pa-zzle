/** 変わる字のうち、最後に計算で出す字。 */
export type CalculatedEnd = "first" | "last";

/** 同じ字数の中では、答えが平均して真ん中で見つかるとして数える。 */
function averageUntilFound(before: number, same: number): number {
  return before + (same + 1) / 2;
}

export function countChangedCharacters(from: string, to: string): number {
  return [...from].filter((character, index) => character !== to[index]).length;
}

/** 数ごとのけた数と、左辺へ移したときの符号。 */
type SignedTerm = { digits: string; sign: 1 | -1 };

function listMovedTerms(equation: string): SignedTerm[] {
  return equation.split("=").flatMap((side, sideIndex) =>
    (side.match(/[+-]?\d+/g) ?? []).map((term) => ({
      digits: term.replace(/[+-]/, ""),
      sign: term.startsWith("-") === (sideIndex === 0) ? -1 : 1,
    })),
  );
}

/** それぞれの数が `minimum` から `maximum` までのどれかのとき、合計が `target` になりうるか。 */
function canReachSum(
  terms: readonly SignedTerm[],
  readRange: (digits: string) => readonly [minimum: number, maximum: number],
  target: number,
): boolean {
  let lowest = 0;
  let highest = 0;
  for (const { digits, sign } of terms) {
    const [minimum, maximum] = readRange(digits);
    lowest += sign * (sign === 1 ? minimum : maximum);
    highest += sign * (sign === 1 ? maximum : minimum);
  }
  return lowest <= target && target <= highest;
}

/** 数のけた数と記号だけを見て、両辺が同じになることがあるか。「2けた＋2けた＝1けた」には無い。 */
export function canBalanceByDigitCounts(equation: string): boolean {
  return canReachSum(
    listMovedTerms(equation),
    (digits) => (digits.length === 1 ? [0, 9] : [10, 99]),
    0,
  );
}

/**
 * 読める式のうち、合うかどうかを計算で確かめる式。次の式は、計算しなくても答えでないと分かる。
 * 始めの式と同じに読める式、アプリが認めない0で始まる数の入った式、けた数だけで両辺が合わないと分かる式。
 */
export function listEquationsToCalculate(
  startEquation: string,
  readableEquations: readonly string[],
): string[] {
  return readableEquations.filter(
    (equation) =>
      equation !== startEquation &&
      !/(?<!\d)0\d/.test(equation) &&
      canBalanceByDigitCounts(equation),
  );
}

/** 変わる字の1つを計算で出すので、そこだけが違う式は1回の計算で確かめられる。 */
function hideCalculatedCharacter(
  startEquation: string,
  equation: string,
  calculatedEnd: CalculatedEnd,
): string {
  const changed = [...equation].flatMap((character, index) =>
    character === startEquation[index] ? [] : [index],
  );
  const hidden = calculatedEnd === "last" ? changed.at(-1)! : changed[0]!;
  return `${equation.slice(0, hidden)}?${equation.slice(hidden + 1)}`;
}

/** 変わる字が少ない組から順に確かめる人が、答えに当たるまでに計算する式の数の平均。 */
export function countCalculationsByChanges(
  startEquation: string,
  equations: readonly string[],
  answerChangeCount: number,
  calculatedEnd: CalculatedEnd,
): number {
  function countCalculations(targets: readonly string[]): number {
    return new Set(
      targets.map((equation) =>
        hideCalculatedCharacter(startEquation, equation, calculatedEnd),
      ),
    ).size;
  }
  const changedEquations = equations.map((equation) => ({
    equation,
    changeCount: countChangedCharacters(startEquation, equation),
  }));
  return averageUntilFound(
    countCalculations(
      changedEquations
        .filter(({ changeCount }) => changeCount < answerChangeCount)
        .map(({ equation }) => equation),
    ),
    countCalculations(
      changedEquations
        .filter(({ changeCount }) => changeCount === answerChangeCount)
        .map(({ equation }) => equation),
    ),
  );
}

type EquationColumns = {
  operators: string;
  /** 1けたの数も含む、数ごとの一の位。 */
  ones: string;
  /** 2けたの数だけの十の位。 */
  tens: string;
  /** 一の位の計算が合い、十の位だけが残る。 */
  matchesOnes: boolean;
  /** 一の位からの繰り上がりか繰り下がりを入れれば、十の位の計算が合うことがある。 */
  canMatchTens: boolean;
};

function readColumns(equation: string): EquationColumns {
  const terms = listMovedTerms(equation);
  const twoDigitTerms = terms.filter(({ digits }) => digits.length === 2);
  const onesSum = terms.reduce(
    (sum, { digits, sign }) => sum + sign * Number(digits.slice(-1)),
    0,
  );
  const tensSum = twoDigitTerms.reduce(
    (sum, { digits, sign }) => sum + sign * Number(digits[0]),
    0,
  );
  return {
    operators: equation.replace(/\d/g, ""),
    ones: terms.map(({ digits }) => digits.slice(-1)).join(""),
    tens: twoDigitTerms.map(({ digits }) => digits[0]).join(""),
    matchesOnes: onesSum % 10 === 0,
    canMatchTens: canReachSum(terms, () => [0, 9], -10 * tensSum),
  };
}

/** 先に合わせる位。 */
type FirstColumn = "ones" | "tens";

function countCalculationsInColumns(
  columnsList: readonly EquationColumns[],
  firstColumn: FirstColumn,
  calculatedEnd: CalculatedEnd,
): number {
  function dropCalculated(digits: string): string {
    return calculatedEnd === "last" ? digits.slice(0, -1) : digits.slice(1);
  }
  const calculations = new Set<string>();
  for (const columns of columnsList) {
    const { operators, ones, tens, matchesOnes, canMatchTens } = columns;
    const [first, second, matchesFirst] =
      firstColumn === "ones"
        ? [ones, tens, matchesOnes]
        : [tens, ones, canMatchTens];
    calculations.add(`${operators} ${dropCalculated(first)}`);
    if (matchesFirst && second !== "") {
      calculations.add(`${operators} ${first} ${dropCalculated(second)}`);
    }
  }
  return calculations.size;
}

/**
 * 一の位（または十の位）が合う組だけを残してから、残りの位を確かめる人が、答えに当たるまでに計算する数の平均。
 * どちらの位から始めるかは、途中で変えない。
 */
export function countCalculationsByColumn(
  startEquation: string,
  equations: readonly string[],
  answerChangeCount: number,
  calculatedEnd: CalculatedEnd,
): number {
  const changedEquations = equations.map((equation) => ({
    columns: readColumns(equation),
    changeCount: countChangedCharacters(startEquation, equation),
  }));
  function countFrom(firstColumn: FirstColumn): number {
    const [before, upToAnswer] = [answerChangeCount - 1, answerChangeCount].map(
      (limit) =>
        countCalculationsInColumns(
          changedEquations
            .filter(({ changeCount }) => changeCount <= limit)
            .map(({ columns }) => columns),
          firstColumn,
          calculatedEnd,
        ),
    ) as [number, number];
    return averageUntilFound(before, upToAnswer - before);
  }
  const fromOnes = countFrom("ones");
  return /\d\d/.test(startEquation)
    ? Math.min(fromOnes, countFrom("tens"))
    : fromOnes;
}
