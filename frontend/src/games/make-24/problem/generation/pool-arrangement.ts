import type { Make24Difficulty } from "@/games/make-24/difficulty";
import {
  isMake24ValueOne,
  type Make24Way,
  type Make24WayNode,
} from "@/games/make-24/problem/generation/answer-ways";
import {
  isMake24CardDivision,
  listMake24ChildNodes,
} from "@/games/make-24/problem/generation/form-stage";
import type { Make24Rational } from "@/games/make-24/puzzle/rational";
import {
  createProblemSeededRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";

/** 問題集に入れる候補。`easiestWay` は、いちばん気づきやすい作り方。 */
export type Make24PoolCandidate = {
  numbers: readonly number[];
  easiestWay: Make24Way;
};

/** レベル 1 は候補が余るので、同じ形の繰り返しが増えない数に絞る。ほかのレベルは全部出す。 */
export const make24PoolMaximumCounts = {
  "1": 300,
  "2": Number.POSITIVE_INFINITY,
  "3": Number.POSITIVE_INFINITY,
  "4": Number.POSITIVE_INFINITY,
  "5": Number.POSITIVE_INFINITY,
} as const satisfies Record<Make24Difficulty, number>;

const shuffleSeed = "make-24-pool-1";

/** 並びで、最後の計算を違わせる直前の問題の数。 */
const lastStepWindow = 2;

/** 並びで、3つの数が重ならないようにする直前の問題の数。 */
const sharedNumbersWindow = 10;

const similarSharedNumberCount = 3;

function formatValue({ numerator, denominator }: Make24Rational): string {
  return denominator === 1 ? `${numerator}` : `${numerator}/${denominator}`;
}

function compareValues(left: Make24Rational, right: Make24Rational): number {
  return (
    left.numerator / left.denominator - right.numerator / right.denominator
  );
}

/** 24を作る最後の計算。3×8、72÷3、つくった数に足し引き、足し引きだけ、のどれか。 */
function describeMake24LastStep({ node }: Make24Way): string {
  switch (node.kind) {
    case "number":
      return formatValue(node.value);
    case "product": {
      const top = node.multiplied
        .map(({ value }) => value)
        .sort(compareValues)
        .map(formatValue)
        .join("×");
      return [
        top,
        ...node.divided.map(({ value }) => `÷${formatValue(value)}`),
      ].join("");
    }
    case "sum": {
      const madeValues = listMake24ChildNodes(node)
        .filter(({ kind }) => kind !== "number")
        .map(({ value }) => formatValue(value))
        .sort();
      return madeValues.length > 0 ? `±${madeValues.join()}` : "足し引きだけ";
    }
  }
}

/** `formatWhole` が文字列を返す部分は中を見ず、`null` を返す部分は中の部分を並べて書く。 */
function formatShape(
  node: Make24WayNode,
  formatWhole: (node: Make24WayNode) => string | null,
): string {
  function formatEvery(nodes: readonly Make24WayNode[]): string {
    return nodes
      .map((child) => formatShape(child, formatWhole))
      .sort()
      .join();
  }
  const whole = formatWhole(node);
  if (whole !== null) {
    return whole;
  }
  switch (node.kind) {
    case "number":
      return formatValue(node.value);
    case "sum":
      return `+(${formatEvery(node.added)}|${formatEvery(node.subtracted)})`;
    case "product":
      return `*(${formatEvery(node.multiplied)}|${formatEvery(node.divided)})`;
  }
}

/** 数を消した式の形と最後の計算の組。考える数が3つに減る問題は、まとめて1種類とみなす。 */
function getMake24WayFamily(way: Make24Way): string {
  return way.idleParts.length > 0
    ? "idle"
    : [
        formatShape(way.node, ({ kind }) => (kind === "number" ? "n" : null)),
        describeMake24LastStep(way),
      ].join(" ");
}

/** 5×5−9÷9 と 5×5−10÷10 のように、打ち消す数だけが違う作り方で等しくなる表記。 */
export function getMake24WayLook({ node, idleParts }: Make24Way): string {
  const look = formatShape(node, (part) =>
    isMake24CardDivision(part) && isMake24ValueOne(part.value) ? "1" : null,
  );
  return [look, ...idleParts.map(({ kind }) => kind)].join(" ");
}

function compareNumbers(
  { numbers: left }: Make24PoolCandidate,
  { numbers: right }: Make24PoolCandidate,
): number {
  return left.reduce(
    (order, number, index) => order || number - (right[index] ?? 0),
    0,
  );
}

function shuffleCandidates<T extends Make24PoolCandidate>(
  candidates: readonly T[],
): T[] {
  return shuffleProblemValues(
    [...candidates].sort(compareNumbers),
    createProblemSeededRandom(shuffleSeed),
  );
}

/** 打ち消す数だけが違う問題を、1問ずつにする。 */
function keepOnePerLook<T extends Make24PoolCandidate>(
  candidates: readonly T[],
): T[] {
  const candidatesByLook = new Map<string, T>();
  for (const candidate of shuffleCandidates(candidates)) {
    const look = getMake24WayLook(candidate.easiestWay);
    if (!candidatesByLook.has(look)) {
      candidatesByLook.set(look, candidate);
    }
  }
  return [...candidatesByLook.values()];
}

/** 式の形と最後の計算の種類を1問ずつ巡って、`maximumCount` 問まで選ぶ。 */
function chooseAcrossFamilies<T extends Make24PoolCandidate>(
  candidates: readonly T[],
  maximumCount: number,
): T[] {
  const families = new Map<string, T[]>();
  for (const candidate of shuffleCandidates(candidates)) {
    const family = getMake24WayFamily(candidate.easiestWay);
    families.set(family, [...(families.get(family) ?? []), candidate]);
  }
  const queues = [...families.values()];
  const longest = Math.max(0, ...queues.map(({ length }) => length));
  return Array.from({ length: longest })
    .flatMap((_, turn) => queues.flatMap((queue) => queue[turn] ?? []))
    .slice(0, maximumCount);
}

function countSharedNumbers(
  left: readonly number[],
  right: readonly number[],
): number {
  const rest = [...right];
  return left.filter((number) => {
    const index = rest.indexOf(number);
    if (index >= 0) {
      rest.splice(index, 1);
    }
    return index >= 0;
  }).length;
}

/** 直前までの並びの次に置いたとき、続けて似て見える理由の数。 */
export function countMake24OrderClashes(
  candidate: Make24PoolCandidate,
  previous: readonly Make24PoolCandidate[],
): number {
  const lastStep = describeMake24LastStep(candidate.easiestWay);
  return (
    previous
      .slice(-lastStepWindow)
      .filter(
        ({ easiestWay }) => describeMake24LastStep(easiestWay) === lastStep,
      ).length +
    previous
      .slice(-sharedNumbersWindow)
      .filter(
        ({ numbers }) =>
          countSharedNumbers(numbers, candidate.numbers) >=
          similarSharedNumberCount,
      ).length
  );
}

function findMostFrequent(values: readonly string[]): {
  value: string;
  count: number;
} {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].reduce(
    (most, [value, count]) => (count > most.count ? { value, count } : most),
    { value: "", count: 0 },
  );
}

/**
 * 混ぜた順に見て、直前の問題と似ていない最初の問題を次に置く。無ければ、似る理由が最も少ない問題を置く。
 * 最後の計算が偏った残りが終わりに固まらないよう、残りの多くを占める最後の計算の問題は先に置く。
 */
function arrangeApart<T extends Make24PoolCandidate>(
  candidates: readonly T[],
): T[] {
  const rest = shuffleCandidates(candidates).map((candidate) => ({
    candidate,
    lastStep: describeMake24LastStep(candidate.easiestWay),
  }));
  const arranged: T[] = [];
  while (rest.length > 0) {
    const mostFrequent = findMostFrequent(rest.map(({ lastStep }) => lastStep));
    const clashCounts = rest.map(({ candidate }) =>
      countMake24OrderClashes(candidate, arranged),
    );
    const isCrowded = mostFrequent.count * (lastStepWindow + 1) >= rest.length;
    const crowdedIndex = isCrowded
      ? rest.findIndex(
          ({ lastStep }, index) =>
            clashCounts[index] === 0 && lastStep === mostFrequent.value,
        )
      : -1;
    const index =
      crowdedIndex >= 0
        ? crowdedIndex
        : clashCounts.indexOf(Math.min(...clashCounts));
    const [next] = rest.splice(index, 1);
    if (next) {
      arranged.push(next.candidate);
    }
  }
  return arranged;
}

/** 1つのレベルに分類された問題から、似た問題を除いて選び、続けて似た問題が出ないように並べる。 */
export function arrangeMake24PoolLevel<T extends Make24PoolCandidate>(
  candidates: readonly T[],
  difficulty: Make24Difficulty,
): T[] {
  return arrangeApart(
    chooseAcrossFamilies(
      keepOnePerLook(candidates),
      make24PoolMaximumCounts[difficulty],
    ),
  );
}
