/** 変わる字のうち、最後に計算で出す字。 */
export type CalculatedEnd = "first" | "last";

/** 同じ字数の中では、答えが平均して真ん中で見つかるとして数える。 */
function averageUntilFound(before: number, same: number): number {
  return before + (same + 1) / 2;
}

export function countChangedCharacters(from: string, to: string): number {
  return [...from].filter((character, index) => character !== to[index]).length;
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
        // 違う形の数字に変わっただけで、始めの式と同じに読める式は、計算しなくてよい。
        .filter(
          ({ changeCount }) =>
            0 < changeCount && changeCount < answerChangeCount,
        )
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
  /** 右辺を引いた、位ごとの合計。正しい式なら0。 */
  onesSum: number;
  tensSum: number;
};

function readColumns(equation: string): EquationColumns {
  const columns: EquationColumns = {
    operators: equation.replace(/\d/g, ""),
    ones: "",
    tens: "",
    onesSum: 0,
    tensSum: 0,
  };
  equation.split("=").forEach((side, sideIndex) => {
    for (const term of side.match(/[+-]?\d+/g) ?? []) {
      const sign = (term.startsWith("-") ? -1 : 1) * (sideIndex === 0 ? 1 : -1);
      const digits = term.replace(/[+-]/, "");
      const ones = digits.slice(-1);
      columns.ones += ones;
      columns.onesSum += sign * Number(ones);
      if (digits.length > 1) {
        columns.tens += digits[0];
        columns.tensSum += sign * Number(digits[0]);
      }
    }
  });
  return columns;
}

function countCalculationsInColumns(
  columnsList: readonly EquationColumns[],
  calculatedEnd: CalculatedEnd,
): number {
  function dropCalculated(digits: string): string {
    return calculatedEnd === "last" ? digits.slice(0, -1) : digits.slice(1);
  }
  const onesFirst = new Set<string>();
  const tensFirst = new Set<string>();
  for (const { operators, ones, tens, onesSum, tensSum } of columnsList) {
    onesFirst.add(`${operators} ${dropCalculated(ones)}`);
    if (tens === "") {
      continue;
    }
    if (onesSum % 10 === 0) {
      onesFirst.add(`${operators} ${ones} ${dropCalculated(tens)}`);
    }
    tensFirst.add(`${operators} ${dropCalculated(tens)}`);
    // 一の位からの繰り上がりと繰り下がりは、1つまでとして残す。
    if (Math.abs(tensSum) <= 1) {
      tensFirst.add(`${operators} ${tens} ${dropCalculated(ones)}`);
    }
  }
  return tensFirst.size === 0
    ? onesFirst.size
    : Math.min(onesFirst.size, tensFirst.size);
}

/** 一の位（または十の位）が合う組だけを残してから、残りの位を確かめる人が、答えに当たるまでに計算する数の平均。 */
export function countCalculationsByColumn(
  startEquation: string,
  equations: readonly string[],
  answerChangeCount: number,
  calculatedEnd: CalculatedEnd,
): number {
  function countUpTo(changeCount: number): number {
    return countCalculationsInColumns(
      equations
        .filter(
          (equation) =>
            countChangedCharacters(startEquation, equation) <= changeCount,
        )
        .map(readColumns),
      calculatedEnd,
    );
  }
  const before = countUpTo(answerChangeCount - 1);
  return averageUntilFound(before, countUpTo(answerChangeCount) - before);
}
