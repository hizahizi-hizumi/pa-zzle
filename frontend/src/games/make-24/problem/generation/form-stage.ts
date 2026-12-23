import {
  calculateMake24Value,
  isMake24ValueOne,
  type Make24Way,
  type Make24WayNode,
  negateMake24Value,
} from "@/games/make-24/problem/generation/answer-ways";
import type { Make24FormStage } from "@/games/make-24/problem/problem";
import type { Make24Rational } from "@/games/make-24/puzzle/rational";
import { MAKE_24_TARGET } from "@/games/make-24/puzzle/rules";

/** 掛けた数がこれを越えてから引いて戻すと、行き過ぎとみなす。5×5−1 は見慣れた形なので、25 は含めない。 */
const familiarProductMaximum = MAKE_24_TARGET + 1;

/** 割って戻すとき、途中がこの数までなら小さい回り道とみなす。 */
const smallDetourMaximum = 12;

/** 途中で分数を通るか（通るなら 1）と、途中の最大の数。 */
type Make24WayPath = { passesFraction: 0 | 1; peak: number };

type ProductNode = Extract<Make24WayNode, { kind: "product" }>;

/** `side` は、足す・掛ける側なら 1、引く・割る側なら -1。 */
type Term = { value: Make24Rational; side: 1 | -1 };

export function listMake24ChildNodes(
  node: Make24WayNode,
): readonly Make24WayNode[] {
  switch (node.kind) {
    case "number":
      return [];
    case "sum":
      return [...node.added, ...node.subtracted];
    case "product":
      return [...node.multiplied, ...node.divided];
  }
}

export function listMake24NodesWithin(node: Make24WayNode): Make24WayNode[] {
  return [node, ...listMake24ChildNodes(node).flatMap(listMake24NodesWithin)];
}

/** 6÷3 のような、手元の数どうしの割り算。 */
export function isMake24CardDivision(node: Make24WayNode): boolean {
  return (
    node.kind === "product" &&
    node.multiplied.length === 1 &&
    node.divided.length === 1 &&
    node.multiplied[0]?.kind === "number" &&
    node.divided[0]?.kind === "number"
  );
}

/** 手元の数どうしの割り算は、掛け算の仲間に数えない。 */
export function isMake24RealProduct(node: Make24WayNode): node is ProductNode {
  return node.kind === "product" && !isMake24CardDivision(node);
}

function toNumber({ numerator, denominator }: Make24Rational): number {
  return numerator / denominator;
}

function toTerms(node: Exclude<Make24WayNode, { kind: "number" }>): Term[] {
  const [front, back] =
    node.kind === "sum"
      ? [node.added, node.subtracted]
      : [node.multiplied, node.divided];
  return [
    ...front.map(({ value }): Term => ({ value, side: 1 })),
    ...back.map(({ value }): Term => ({ value, side: -1 })),
  ];
}

function mergeSumTerms(first: Term, second: Term): Term[] {
  if (first.side === second.side) {
    return [
      {
        value: calculateMake24Value(first.value, "add", second.value),
        side: first.side,
      },
    ];
  }
  const value = calculateMake24Value(first.value, "subtract", second.value);
  return [
    value.numerator < 0
      ? { value: negateMake24Value(value), side: second.side }
      : { value, side: first.side },
  ];
}

function mergeProductTerms(first: Term, second: Term): Term[] {
  if (first.side === second.side) {
    return [
      {
        value: calculateMake24Value(first.value, "multiply", second.value),
        side: first.side,
      },
    ];
  }
  const [top, bottom] = first.side > 0 ? [first, second] : [second, first];
  return [
    { value: calculateMake24Value(top.value, "divide", bottom.value), side: 1 },
    {
      value: calculateMake24Value(bottom.value, "divide", top.value),
      side: -1,
    },
  ];
}

type Merge = { merged: Term; rest: readonly Term[] };

function listMerges(
  terms: readonly Term[],
  merge: (first: Term, second: Term) => Term[],
): Merge[] {
  return terms.flatMap((first, firstIndex) =>
    terms.slice(firstIndex + 1).flatMap((second) => {
      const rest = terms.filter((term) => term !== first && term !== second);
      return merge(first, second).map((merged) => ({ merged, rest }));
    }),
  );
}

export function compareMake24WayPaths(
  left: Make24WayPath,
  right: Make24WayPath,
): number {
  return left.passesFraction - right.passesFraction || left.peak - right.peak;
}

function pickLighterPath(
  best: Make24WayPath | null,
  path: Make24WayPath | null,
): Make24WayPath | null {
  return best && path
    ? compareMake24WayPaths(path, best) < 0
      ? path
      : best
    : (best ?? path);
}

/** 2つずつ計算する順を全部試し、分数を通らず、途中の最大の数が最も小さい順を採る。 */
export function findLightestMake24Path(node: Make24WayNode): Make24WayPath {
  if (node.kind === "number") {
    return { passesFraction: 0, peak: node.value.numerator };
  }
  const childPaths = listMake24ChildNodes(node).map(findLightestMake24Path);
  const merge = node.kind === "sum" ? mergeSumTerms : mergeProductTerms;

  function search(
    terms: readonly Term[],
    path: Make24WayPath,
  ): Make24WayPath | null {
    const [last, other] = terms;
    if (last && !other) {
      return node.kind === "sum" || last.side > 0 ? path : null;
    }
    return listMerges(terms, merge).reduce<Make24WayPath | null>(
      (best, { merged, rest }) =>
        pickLighterPath(
          best,
          search([...rest, merged], {
            passesFraction:
              merged.value.denominator > 1 ? 1 : path.passesFraction,
            peak: Math.max(path.peak, Math.abs(merged.value.numerator)),
          }),
        ),
      null,
    );
  }

  const path = search(toTerms(node), {
    passesFraction: childPaths.some(({ passesFraction }) => passesFraction)
      ? 1
      : 0,
    peak: Math.max(...childPaths.map(({ peak }) => peak)),
  });
  if (!path) {
    throw new Error("Make 24 way must have an order of calculation");
  }
  return path;
}

function isSmallInteger({ numerator, denominator }: Make24Rational): boolean {
  return denominator === 1 && numerator <= smallDetourMaximum;
}

/** (10−1)×8÷3 のように、割り算を含む掛け算を、途中が小さい整数だけの順で計算できるか。 */
function dividesWithinSmallIntegers(node: ProductNode): boolean {
  function search(terms: readonly Term[]): boolean {
    const [last, other] = terms;
    if (last && !other) {
      return last.side > 0;
    }
    return listMerges(terms, mergeProductTerms).some(
      ({ merged, rest }) =>
        merged.value.denominator === 1 &&
        (rest.length === 0 || isSmallInteger(merged.value)) &&
        search([...rest, merged]),
    );
  }

  const terms = toTerms(node);
  return terms.every(({ value }) => isSmallInteger(value)) && search(terms);
}

function listFactorKeys(node: Make24WayNode): string[] {
  if (node.kind === "number") {
    return [node.key];
  }
  return isMake24RealProduct(node) && node.divided.length === 0
    ? node.multiplied.flatMap((factor) =>
        factor.kind === "number" ? [factor.key] : [],
      )
    : [];
}

/** 5×12−3×12 のように、足し引きする部分がみな同じ数を持ち、くくって見つけられるか。 */
export function hasMake24CommonFactor({ node }: Make24Way): boolean {
  return listMake24NodesWithin(node).some((part) => {
    const terms = listMake24ChildNodes(part);
    const [firstKeys = [], ...otherKeys] = terms.map(listFactorKeys);
    return (
      part.kind === "sum" &&
      terms.some(isMake24RealProduct) &&
      firstKeys.some((key) => otherKeys.every((keys) => keys.includes(key)))
    );
  });
}

/** (3×5−7)×3 のように、掛けた数を使った式に、もう一度掛ける・割る。 */
export function hasMake24NestedProduct(
  parts: readonly Make24WayNode[],
): boolean {
  return parts
    .filter(isMake24RealProduct)
    .flatMap(listMake24ChildNodes)
    .flatMap(listMake24NodesWithin)
    .some(isMake24RealProduct);
}

/** 掛けた数が24を大きく越えてから、引いて戻す部分か。 */
export function isMake24Overshoot(part: Make24WayNode): boolean {
  return (
    part.kind === "sum" &&
    part.subtracted.length > 0 &&
    part.added
      .filter(isMake24RealProduct)
      .reduce((sum, { value }) => sum + toNumber(value), 0) >
      familiarProductMaximum
  );
}

export function isMake24DividedProduct(
  part: Make24WayNode,
): part is ProductNode {
  return isMake24RealProduct(part) && part.divided.length > 0;
}

function isDifferenceOfCards(node: Make24WayNode): boolean {
  return (
    node.kind === "sum" &&
    node.subtracted.length > 0 &&
    !listMake24ChildNodes(node).some(isMake24RealProduct)
  );
}

function usesOnlyAdditionAndMultiplication(
  parts: readonly Make24WayNode[],
): boolean {
  return parts.every(
    (part) =>
      part.kind === "number" ||
      (part.kind === "sum" ? part.subtracted : part.divided).length === 0,
  );
}

function measureDetourStage(parts: readonly Make24WayNode[]): Make24FormStage {
  const makesDifferenceFactor = parts
    .filter(({ kind }) => kind === "product")
    .flatMap(listMake24ChildNodes)
    .some(isDifferenceOfCards);
  const stages = parts.map((part): Make24FormStage => {
    if (
      part.kind === "sum" &&
      listMake24ChildNodes(part).some(isMake24DividedProduct)
    ) {
      return 4;
    }
    if (isMake24Overshoot(part)) {
      return makesDifferenceFactor ? 3 : 4;
    }
    if (isMake24DividedProduct(part)) {
      return dividesWithinSmallIntegers(part) ? 3 : 4;
    }
    return 1;
  });
  return Math.max(...stages) as Make24FormStage;
}

function measureStraightStage(
  node: Make24WayNode,
  parts: readonly Make24WayNode[],
): Make24FormStage {
  const children = listMake24ChildNodes(node);
  const madeCount = children.filter(({ kind }) => kind !== "number").length;
  const dividesCards = parts.some(
    (part) => isMake24CardDivision(part) && !isMake24ValueOne(part.value),
  );
  const adjustsProduct = node.kind === "sum" && parts.some(isMake24RealProduct);
  const makesBothFactors =
    node.kind === "product" &&
    madeCount > 0 &&
    children.length - 1 + madeCount > 2;
  return dividesCards || adjustsProduct || makesBothFactors ? 2 : 1;
}

function measureStageWithoutShortcut(node: Make24WayNode): Make24FormStage {
  if (findLightestMake24Path(node).passesFraction) {
    return 5;
  }
  const parts = listMake24NodesWithin(node);
  const isNested = hasMake24NestedProduct(parts);
  if (isNested && !usesOnlyAdditionAndMultiplication(parts)) {
    return 5;
  }
  const detourStage = Math.max(isNested ? 3 : 1, measureDetourStage(parts));
  return detourStage > 1
    ? (detourStage as Make24FormStage)
    : measureStraightStage(node, parts);
}

/**
 * 作り方1つの形の段。見慣れた形（3×8 など）からどれだけ意外な数を通るかを表す。
 * 1: すぐ見える、2: ひと手間、3: 小さな回り道、4: 大きな回り道、5: 思いがけない道。
 * 段2〜4 は、考える数が減る（何もしない部分がある）か、くくって近道できるなら1段下げる。
 */
export function measureMake24FormStage(way: Make24Way): Make24FormStage {
  if (way.node.kind === "number") {
    return 1;
  }
  const stage = measureStageWithoutShortcut(way.node);
  const hasShortcut = way.idleParts.length > 0 || hasMake24CommonFactor(way);
  return stage > 1 && stage < 5 && hasShortcut
    ? ((stage - 1) as Make24FormStage)
    : stage;
}
