import type { MatchstickCandidate } from "@/games/matchstick/problem/generation/candidate";

function listSignedTerms(side: string): string[] {
  return (/^[+-]/.test(side) ? side : `+${side}`).match(/[+-]\d+/g) ?? [];
}

/** 足し引きする数の順と、「＝」の左右を入れ替えただけの式で同じになる鍵。 */
export function getEquationKey(equation: string): string {
  return equation
    .split("=")
    .map((side) => listSignedTerms(side).sort().join(""))
    .sort()
    .join("=");
}

/** 引く数を反対の辺へ移して、足し算だけの式にした両辺の数。 */
function listAdditionSides(equation: string): [string[], string[]] {
  const [left = [], right = []] = equation.split("=").map(listSignedTerms);
  function gather(added: readonly string[], subtracted: readonly string[]) {
    return [
      ...added.filter((term) => term.startsWith("+")),
      ...subtracted.filter((term) => term.startsWith("-")),
    ]
      .map((term) => term.slice(1))
      .sort();
  }
  return [gather(left, right), gather(right, left)];
}

/** 「15−8＝7」と「7＋8＝15」のように、同じ計算になる式で同じになる鍵。 */
export function getCalculationKey(equation: string): string {
  return listAdditionSides(equation)
    .map((side) => side.join("+"))
    .sort()
    .join("=");
}

/** 足し算だけの式に直したとき、一の位で繰り上がるか。引き算の繰り下がりも同じに数える。 */
export function carriesOnes(equation: string): boolean {
  const [left, right] = listAdditionSides(equation);
  const addends = left.length > right.length ? left : right;
  return addends.reduce((sum, term) => sum + (Number(term) % 10), 0) >= 10;
}

/** 問題と答えで違う字の組。「2が3に」を `23` と書く。 */
export function listCharacterChanges(
  startEquation: string,
  answerEquation: string,
): string[] {
  return [...startEquation]
    .map((character, index) => character + answerEquation[index])
    .filter(([before, after]) => before !== after)
    .sort();
}

/** 似た問題を見分けるための見方。 */
export type MatchstickPoolCandidate = MatchstickCandidate & {
  startKey: string;
  answerKey: string;
  calculationKey: string;
  changes: readonly string[];
  changeKey: string;
  /** 数のけた数と記号の並び。 */
  shape: string;
  /** 記号の変わり方。`none` は変わらない。 */
  operatorChangeKey: string;
  carries: boolean;
};

function getOperatorChangeKey(
  { features: { operatorChange } }: MatchstickCandidate,
  changes: readonly string[],
): string {
  return operatorChange === "operator"
    ? [...new Set(changes.filter((change) => /^[+-]/.test(change)))].join()
    : operatorChange;
}

export function createMatchstickPoolCandidate(
  candidate: MatchstickCandidate,
): MatchstickPoolCandidate {
  const { startEquation, answerEquation } = candidate;
  const changes = listCharacterChanges(startEquation, answerEquation);
  return {
    ...candidate,
    startKey: getEquationKey(startEquation),
    answerKey: getEquationKey(answerEquation),
    calculationKey: getCalculationKey(answerEquation),
    changes,
    changeKey: changes.join(),
    shape: startEquation.replace(/\d/g, "d"),
    operatorChangeKey: getOperatorChangeKey(candidate, changes),
    carries: carriesOnes(answerEquation),
  };
}

const firstAddendsPattern = /^(\d+)\+(\d+)/;

/**
 * 始めの式と答えの式の両方で、足す最初の2つの数を入れ替えられるとき、2つのうち残す方の始めの式。
 * 渡した問題が残す方か、入れ替えられなければ `null`。
 */
export function findPreferredSwappedStart({
  startEquation,
  answerEquation,
}: Pick<MatchstickCandidate, "startEquation" | "answerEquation">):
  | string
  | null {
  const [, first, second] = firstAddendsPattern.exec(startEquation) ?? [];
  if (
    first === undefined ||
    second === undefined ||
    !firstAddendsPattern.test(answerEquation)
  ) {
    return null;
  }
  const prefersSwapped =
    first.length === second.length
      ? first > second
      : first.length < second.length;
  return prefersSwapped
    ? startEquation.replace(firstAddendsPattern, `${second}+${first}`)
    : null;
}
