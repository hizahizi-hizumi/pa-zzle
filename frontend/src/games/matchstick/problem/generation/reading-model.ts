/** 変わる字のうち、最後に計算で出す字。 */
export type CalculatedEnd = "first" | "last";

/** 調べる順に決まりが無い組の中では、答えが平均して真ん中で見つかるとして数える。 */
function averageUntilFound(before: number, same: number): number {
  return before + (same + 1) / 2;
}

export function countChangedCharacters(from: string, to: string): number {
  return [...from].filter((character, index) => character !== to[index]).length;
}

type NumberRange = readonly [minimum: number, maximum: number];

/** 式の数が、それぞれ `readRange` の範囲のどれかだとすると、両辺が同じになることがあるか。 */
function canBalance(
  equation: string,
  readRange: (digits: string) => NumberRange,
): boolean {
  let lowest = 0;
  let highest = 0;
  equation.split("=").forEach((side, sideIndex) => {
    for (const term of side.match(/[+-]?\d+/g) ?? []) {
      const [minimum, maximum] = readRange(term.replace(/[+-]/, ""));
      const adds = term.startsWith("-") !== (sideIndex === 0);
      lowest += adds ? minimum : -maximum;
      highest += adds ? maximum : -minimum;
    }
  });
  return lowest <= 0 && 0 <= highest;
}

/** 数のけた数と記号だけを見て、両辺が同じになることがあるか。「2けた＋2けた＝1けた」には無い。 */
export function canBalanceByDigitCounts(equation: string): boolean {
  return canBalance(equation, ({ length }) =>
    length === 1 ? [0, 9] : [10, 99],
  );
}

/** 十の位と記号だけを見て、一の位しだいで両辺が同じになることがあるか。「2□−3□＝□」には無い。 */
export function canBalanceByTens(equation: string): boolean {
  return canBalance(equation, (digits) => {
    const tens = digits.length === 1 ? 0 : Number(digits[0]) * 10;
    return [tens, tens + 9];
  });
}

/** 変わる字の1つを計算で出すので、そこだけが違う式は1回の計算で確かめられる。 */
function countCalculations(
  startEquation: string,
  equations: readonly string[],
  calculatedEnd: CalculatedEnd,
): number {
  return new Set(
    equations.map((equation) => {
      const changed = [...equation].flatMap((character, index) =>
        character === startEquation[index] ? [] : [index],
      );
      const hidden = calculatedEnd === "last" ? changed.at(-1)! : changed[0]!;
      return `${equation.slice(0, hidden)}?${equation.slice(hidden + 1)}`;
    }),
  ).size;
}

/** 変わる字が少ない組から順に確かめる人が、答えに当たるまでに計算する数の平均。 */
export function countCalculationsByChanges(
  startEquation: string,
  equations: readonly string[],
  answerChangeCount: number,
  calculatedEnd: CalculatedEnd,
): number {
  function countWhere(matches: (changeCount: number) => boolean): number {
    return countCalculations(
      startEquation,
      equations.filter((equation) =>
        matches(countChangedCharacters(startEquation, equation)),
      ),
      calculatedEnd,
    );
  }
  return averageUntilFound(
    countWhere((changeCount) => changeCount < answerChangeCount),
    countWhere((changeCount) => changeCount === answerChangeCount),
  );
}

/** 変わる字の数を気にせずに確かめる人が、答えに当たるまでに計算する数の平均。 */
export function countCalculationsInAnyOrder(
  startEquation: string,
  equations: readonly string[],
  calculatedEnd: CalculatedEnd,
): number {
  return averageUntilFound(
    0,
    countCalculations(startEquation, equations, calculatedEnd),
  );
}
