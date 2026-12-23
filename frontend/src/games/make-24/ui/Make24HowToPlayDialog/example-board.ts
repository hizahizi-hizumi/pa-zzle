import type { HowToPlayVerdictLabels } from "@/components/HowToPlayVerdict";
import type { Make24Selection } from "@/games/make-24/play/press";
import {
  listRemainingMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import {
  calculateMake24Operation,
  type Make24Operator,
  make24OperatorSymbols,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import type { Make24Rational } from "@/games/make-24/puzzle/rational";
import {
  isLastMake24CardLeft,
  isMake24Solved,
  MAKE_24_TARGET,
} from "@/games/make-24/puzzle/rules";
import type { Make24Combination } from "@/games/make-24/puzzle/transitions";
import type { Make24KeyTarget } from "@/games/make-24/ui/board/keyboard-input";
import type { Make24HowToPlayExample } from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";

const DIVISION_BY_ZERO_REASON = "0では割れない";
/** 盤面が変わらないので、押した結果だと言葉で分かるようにする。 */
const REFUSED_DIVISION_REASON = "0では割れず元のまま";

/** 例で最後に試した手と、その前の盤面。弾かれた手も含む。 */
export type Make24ExampleAttempt = {
  cards: Make24Cards;
  combination: Make24Combination;
};

export type Make24ExampleJudgement = {
  verdict: "allowed" | "disallowed" | "incomplete";
  labels: HowToPlayVerdictLabels;
  /** 例が教えることのほかに、試した手が成り立たなかったわけ。 */
  reason?: string;
  ruleReason?: string;
};

const targetLabels = {
  allowed: `${MAKE_24_TARGET}ができた`,
  disallowed: `${MAKE_24_TARGET}ではない`,
} as const satisfies HowToPlayVerdictLabels;

function isSameCombination(
  left: Make24Combination,
  right: Make24Combination,
): boolean {
  return (
    left.firstIndex === right.firstIndex &&
    left.operator === right.operator &&
    left.secondIndex === right.secondIndex
  );
}

export type Make24ExampleHint = Make24KeyTarget | { kind: "undo" };

/** 例が見せる手の続きで、次に押す所。見せる手から外れたときと、手を終えたときは `null` を返す。 */
export function findMake24ExampleHint(
  { moves, past }: Make24HowToPlayExample,
  {
    cards,
    performed,
    selection,
  }: {
    cards: Make24Cards;
    performed: readonly Make24Combination[];
    selection: Make24Selection | null;
  },
): Make24ExampleHint | null {
  if (isMake24Solved(cards)) {
    return null;
  }
  if (past && isLastMake24CardLeft(cards)) {
    return { kind: "undo" };
  }
  const next = moves[performed.length];
  const onTrack = performed.every((combination, index) => {
    const move = moves[index];
    return move !== undefined && isSameCombination(combination, move);
  });
  if (next === undefined || !onTrack) {
    return null;
  }
  if (selection?.cardIndex === next.firstIndex) {
    return selection.operator === next.operator
      ? { kind: "card", index: next.secondIndex }
      : { kind: "operator", index: make24Operators.indexOf(next.operator) };
  }
  // 別の数と記号を選んだまま数を押すと、見せる手と違う計算になる。
  return selection?.operator ? null : { kind: "card", index: next.firstIndex };
}

function formatValue({ numerator, denominator }: Make24Rational): string {
  const magnitude = Math.abs(numerator);
  return [
    numerator < 0 ? make24OperatorSymbols.subtract : "",
    denominator === 1 ? magnitude : `${magnitude}/${denominator}`,
  ].join("");
}

function formatRightValue(
  value: Make24Rational,
  operator: Make24Operator,
): string {
  const formatted = formatValue(value);
  const ambiguous =
    value.numerator < 0 || (operator === "divide" && value.denominator !== 1);
  return ambiguous ? `(${formatted})` : formatted;
}

function formatEquation(
  cards: Make24Cards,
  { firstIndex, operator, secondIndex }: Make24Combination,
): { equation: string; calculable: boolean } | null {
  const first = cards[firstIndex];
  const second = cards[secondIndex];
  if (!first || !second) {
    return null;
  }
  const operation = [
    formatValue(first.value),
    make24OperatorSymbols[operator],
    formatRightValue(second.value, operator),
  ].join("");
  const value = calculateMake24Operation(first.value, operator, second.value);
  return value === null
    ? { equation: operation, calculable: false }
    : { equation: `${operation} = ${formatValue(value)}`, calculable: true };
}

/** 触る前は例が見せる手の、触った後は最後に試した手の、式と答え。 */
export function describeMake24ExampleMove(
  { cards, moves }: Make24HowToPlayExample,
  attempt: Make24ExampleAttempt | null,
): { equation: string; calculable: boolean } {
  const [firstMove] = moves;
  const description = attempt
    ? formatEquation(attempt.cards, attempt.combination)
    : firstMove && formatEquation(cards, firstMove);
  if (!description) {
    throw new RangeError("Make 24 how-to-play example has no move to describe");
  }
  return description;
}

/** 盤面の2枚で試せる手の、式と答え。同じ数の2枚で同じになる式は1つにまとめる。 */
export function listMake24PairEquations(cards: Make24Cards): string[] {
  const indexes = cards.flatMap((card, index) => (card ? [index] : []));
  const equations = indexes.flatMap((firstIndex) =>
    indexes
      .filter((secondIndex) => secondIndex !== firstIndex)
      .flatMap((secondIndex) =>
        make24Operators.flatMap(
          (operator) =>
            formatEquation(cards, { firstIndex, operator, secondIndex })
              ?.equation ?? [],
        ),
      ),
  );
  return [...new Set(equations)];
}

function judgeCalculation(
  example: Make24HowToPlayExample,
  attempt: Make24ExampleAttempt | null,
): Make24ExampleJudgement {
  const { equation, calculable } = describeMake24ExampleMove(example, attempt);
  const labels = { allowed: equation, disallowed: equation };
  return calculable
    ? { verdict: "allowed", labels }
    : {
        verdict: "disallowed",
        labels,
        ruleReason: attempt ? REFUSED_DIVISION_REASON : DIVISION_BY_ZERO_REASON,
      };
}

function judgeTarget(
  cards: Make24Cards,
  dividedByZero: boolean,
): Make24ExampleJudgement {
  if (isMake24Solved(cards)) {
    return { verdict: "allowed", labels: targetLabels };
  }
  if (isLastMake24CardLeft(cards)) {
    return { verdict: "disallowed", labels: targetLabels };
  }
  return {
    verdict: "incomplete",
    labels: targetLabels,
    reason: dividedByZero ? REFUSED_DIVISION_REASON : undefined,
    ruleReason: `まだ数が${listRemainingMake24Cards(cards).length}つ残っている`,
  };
}

/** 触る前は例が見せる手の、触った後は今の盤面か最後に試した手の判定。判定を添えない例では `null` を返す。 */
export function judgeMake24Example(
  example: Make24HowToPlayExample,
  {
    cards,
    attempt,
    dividedByZero,
  }: {
    cards: Make24Cards;
    attempt: Make24ExampleAttempt | null;
    /** 0で割る手が弾かれたままか。 */
    dividedByZero: boolean;
  },
): Make24ExampleJudgement | null {
  switch (example.caption) {
    case undefined:
    case "outcome":
      return null;
    case "target":
      return judgeTarget(cards, dividedByZero);
    case "calculation":
      return judgeCalculation(example, attempt);
  }
}
