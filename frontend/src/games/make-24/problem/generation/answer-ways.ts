import {
  calculateMake24Operation,
  type Make24Operator,
} from "@/games/make-24/puzzle/operator";
import {
  createMake24Rational,
  isSameMake24Rational,
  type Make24Rational,
} from "@/games/make-24/puzzle/rational";
import { MAKE_24_TARGET } from "@/games/make-24/puzzle/rules";

/**
 * 足し算どうし・掛け算どうしを平らにした式。値は 0 以上にそろえ、マイナスは {@link Make24Way} の `sign` が持つ。
 * `key` は、同じ考え方の式で等しくなる表記。
 */
export type Make24WayNode = { value: Make24Rational; key: string } & (
  | { kind: "number" }
  | {
      kind: "sum";
      added: readonly Make24WayNode[];
      subtracted: readonly Make24WayNode[];
    }
  | {
      kind: "product";
      multiplied: readonly Make24WayNode[];
      divided: readonly Make24WayNode[];
    }
);

/** 1を掛ける・割る（`one`）、0を足す・引く（`zero`）だけで、何もしない部分。 */
type Make24IdlePart = { kind: "one" | "zero"; node: Make24WayNode };

/**
 * 作り方の標準形。順番と括弧だけが違う式を1つにまとめ、何もしない部分は、式のどこに置いても同じ考えなので外へ出す。
 */
export type Make24Way = {
  sign: 1 | -1;
  node: Make24WayNode;
  idleParts: readonly Make24IdlePart[];
};

type SignedNode = Pick<Make24Way, "sign" | "node">;

const zero = createMake24Rational(0);
const one = createMake24Rational(1);
const target = createMake24Rational(MAKE_24_TARGET);

/** 0で割らないと分かっている計算。 */
export function calculateMake24Value(
  left: Make24Rational,
  operator: Make24Operator,
  right: Make24Rational,
): Make24Rational {
  const value = calculateMake24Operation(left, operator, right);
  if (value === null) {
    throw new RangeError("Make 24 way must not divide by zero");
  }
  return value;
}

export function negateMake24Value(value: Make24Rational): Make24Rational {
  return calculateMake24Value(zero, "subtract", value);
}

export function isMake24ValueOne(value: Make24Rational): boolean {
  return isSameMake24Rational(value, one);
}

function isZero(value: Make24Rational): boolean {
  return value.numerator === 0;
}

function compareValues(left: Make24Rational, right: Make24Rational): number {
  return (
    left.numerator - right.numerator || left.denominator - right.denominator
  );
}

function compareLists<T>(
  left: readonly T[],
  right: readonly T[],
  compare: (left: T, right: T) => number,
): number {
  for (const [index, leftItem] of left.entries()) {
    const rightItem = right[index];
    if (rightItem === undefined) {
      return 1;
    }
    const order = compare(leftItem, rightItem);
    if (order !== 0) {
      return order;
    }
  }
  return left.length - right.length;
}

const kindOrder = {
  product: 0,
  sum: 1,
  number: 2,
} as const satisfies Record<Make24WayNode["kind"], number>;

function compareNodes(left: Make24WayNode, right: Make24WayNode): number {
  if (left.kind === "sum" && right.kind === "sum") {
    return (
      compareLists(left.added, right.added, compareNodes) ||
      compareLists(left.subtracted, right.subtracted, compareNodes)
    );
  }
  if (left.kind === "product" && right.kind === "product") {
    return (
      compareLists(left.multiplied, right.multiplied, compareNodes) ||
      compareLists(left.divided, right.divided, compareNodes)
    );
  }
  return (
    kindOrder[left.kind] - kindOrder[right.kind] ||
    compareValues(left.value, right.value)
  );
}

function compareIdleParts(left: Make24IdlePart, right: Make24IdlePart): number {
  if (left.kind !== right.kind) {
    return left.kind === "zero" ? -1 : 1;
  }
  return compareNodes(left.node, right.node);
}

/** 同じ段の作り方から、いつも同じ1つを選ぶための順。 */
export function compareMake24Ways(left: Make24Way, right: Make24Way): number {
  return (
    left.sign - right.sign ||
    compareNodes(left.node, right.node) ||
    compareLists(left.idleParts, right.idleParts, compareIdleParts)
  );
}

function joinKeys(nodes: readonly Make24WayNode[]): string {
  return nodes.map(({ key }) => key).join(",");
}

function createNumberNode(number: number): Make24WayNode {
  return {
    kind: "number",
    value: createMake24Rational(number),
    key: String(number),
  };
}

function createSumNode(
  added: readonly Make24WayNode[],
  subtracted: readonly Make24WayNode[],
  value: Make24Rational,
): Make24WayNode {
  return {
    kind: "sum",
    added,
    subtracted,
    value,
    key: `+(${joinKeys(added)}|${joinKeys(subtracted)})`,
  };
}

function createProductNode(
  multiplied: readonly Make24WayNode[],
  divided: readonly Make24WayNode[],
  value: Make24Rational,
): Make24WayNode {
  return {
    kind: "product",
    multiplied,
    divided,
    value,
    key: `*(${joinKeys(multiplied)}|${joinKeys(divided)})`,
  };
}

/** 打ち消し合う同じ部分を、`canRemove` の間、両側から1つずつ取り除いて返す。 */
function removeSharedNodes(
  left: Make24WayNode[],
  right: Make24WayNode[],
  canRemove: () => boolean,
): Make24WayNode[] {
  return [...right].filter((node) => {
    const leftIndex = left.findIndex(({ key }) => key === node.key);
    if (leftIndex < 0 || !canRemove()) {
      return false;
    }
    left.splice(leftIndex, 1);
    right.splice(
      right.findIndex(({ key }) => key === node.key),
      1,
    );
    return true;
  });
}

function createSumWay(terms: readonly SignedNode[]): Make24Way {
  const added: Make24WayNode[] = [];
  const subtracted: Make24WayNode[] = [];
  for (const { sign, node } of terms) {
    const [same, other] = sign > 0 ? [added, subtracted] : [subtracted, added];
    if (node.kind === "sum") {
      same.push(...node.added);
      other.push(...node.subtracted);
    } else {
      same.push(node);
    }
  }
  const idleParts = removeSharedNodes(
    added,
    subtracted,
    () => added.length + subtracted.length > 2,
  ).map(
    (node): Make24IdlePart => ({
      kind: "zero",
      node: createSumNode([node], [node], zero),
    }),
  );
  added.sort(compareNodes);
  subtracted.sort(compareNodes);

  const [first, second] = [...added, ...subtracted];
  if (first && !second) {
    return { sign: added.length > 0 ? 1 : -1, node: first, idleParts };
  }
  const total = subtracted.reduce(
    (sum, { value }) => calculateMake24Value(sum, "subtract", value),
    added.reduce(
      (sum, { value }) => calculateMake24Value(sum, "add", value),
      zero,
    ),
  );
  const isReversed =
    total.numerator < 0 ||
    (isZero(total) && compareLists(subtracted, added, compareNodes) > 0);
  return isReversed
    ? {
        sign: -1,
        node: createSumNode(subtracted, added, negateMake24Value(total)),
        idleParts,
      }
    : { sign: 1, node: createSumNode(added, subtracted, total), idleParts };
}

function createProductWay(
  factors: readonly SignedNode[],
): Pick<Make24Way, "node" | "idleParts"> {
  const multiplied: Make24WayNode[] = [];
  const divided: Make24WayNode[] = [];
  for (const { sign, node } of factors) {
    const [same, other] =
      sign > 0 ? [multiplied, divided] : [divided, multiplied];
    if (node.kind === "product") {
      same.push(...node.multiplied);
      other.push(...node.divided);
    } else {
      same.push(node);
    }
  }
  const keptMultiplied = multiplied.filter(
    ({ value }) => !isMake24ValueOne(value),
  );
  const keptDivided = divided.filter(({ value }) => !isMake24ValueOne(value));
  const idleParts = [...multiplied, ...divided]
    .filter(({ value }) => isMake24ValueOne(value))
    .map((node): Make24IdlePart => ({ kind: "one", node }));
  const cancelled = removeSharedNodes(
    keptMultiplied,
    keptDivided,
    () => keptMultiplied.length > 1,
  ).map(
    (node): Make24IdlePart => ({
      kind: "one",
      node: createProductNode([node], [node], one),
    }),
  );

  const keepsOnes = keptMultiplied.length === 0;
  const top = (keepsOnes ? multiplied : keptMultiplied).sort(compareNodes);
  const bottom = (keepsOnes ? divided : keptDivided).sort(compareNodes);
  const outside = keepsOnes ? [] : [...idleParts, ...cancelled];
  const [first] = top;
  if (first && top.length === 1 && bottom.length === 0) {
    return { node: first, idleParts: outside };
  }
  const total = bottom.reduce(
    (product, { value }) => calculateMake24Value(product, "divide", value),
    top.reduce(
      (product, { value }) => calculateMake24Value(product, "multiply", value),
      one,
    ),
  );
  return { node: createProductNode(top, bottom, total), idleParts: outside };
}

function combineAdditively(left: Make24Way, right: Make24Way): Make24Way {
  if (isZero(left.node.value)) {
    return { ...right, idleParts: [{ kind: "zero", node: left.node }] };
  }
  if (isZero(right.node.value)) {
    return { ...left, idleParts: [{ kind: "zero", node: right.node }] };
  }
  return createSumWay([left, right]);
}

function combineMultiplicatively(
  left: Make24Way,
  operator: "multiply" | "divide",
  right: Make24Way,
): Make24Way {
  const sign = left.sign === right.sign ? 1 : -1;
  if (isMake24ValueOne(right.node.value)) {
    return {
      sign,
      node: left.node,
      idleParts: [{ kind: "one", node: right.node }],
    };
  }
  if (operator === "multiply" && isMake24ValueOne(left.node.value)) {
    return {
      sign,
      node: right.node,
      idleParts: [{ kind: "one", node: left.node }],
    };
  }
  return {
    sign,
    ...createProductWay([
      { sign: 1, node: left.node },
      { sign: operator === "multiply" ? 1 : -1, node: right.node },
    ]),
  };
}

export function createMake24NumberWay(number: number): Make24Way {
  return { sign: 1, node: createNumberNode(number), idleParts: [] };
}

/** 2つの作り方を1つの計算でつないだ標準形。0で割るときは `null`。 */
export function combineMake24Ways(
  left: Make24Way,
  operator: Make24Operator,
  right: Make24Way,
): Make24Way | null {
  if (operator === "divide" && isZero(right.node.value)) {
    return null;
  }
  const combined =
    operator === "multiply" || operator === "divide"
      ? combineMultiplicatively(left, operator, right)
      : combineAdditively(
          left,
          operator === "add"
            ? right
            : { ...right, sign: right.sign > 0 ? -1 : 1 },
        );
  return {
    ...combined,
    idleParts: [
      ...left.idleParts,
      ...right.idleParts,
      ...combined.idleParts,
    ].sort(compareIdleParts),
  };
}

function getMake24WayValue({ sign, node }: Make24Way): Make24Rational {
  return sign > 0 ? node.value : negateMake24Value(node.value);
}

export function getMake24WayKey({ sign, node, idleParts }: Make24Way): string {
  return [
    sign,
    node.key,
    ...idleParts.map((part) => `${part.kind}:${part.node.key}`),
  ].join(";");
}

type WaysByKey = ReadonlyMap<string, Make24Way>;

const orderedCombinations = [
  { operator: "add", isSwapped: false },
  { operator: "subtract", isSwapped: false },
  { operator: "subtract", isSwapped: true },
  { operator: "multiply", isSwapped: false },
  { operator: "divide", isSwapped: false },
  { operator: "divide", isSwapped: true },
] as const satisfies readonly {
  operator: Make24Operator;
  isSwapped: boolean;
}[];

function combineEveryWay(
  left: WaysByKey,
  right: WaysByKey,
  acceptsValue: (value: Make24Rational) => boolean,
): Make24Way[] {
  const ways: Make24Way[] = [];
  for (const leftWay of left.values()) {
    const leftValue = getMake24WayValue(leftWay);
    for (const rightWay of right.values()) {
      const rightValue = getMake24WayValue(rightWay);
      for (const { operator, isSwapped } of orderedCombinations) {
        const value = isSwapped
          ? calculateMake24Operation(rightValue, operator, leftValue)
          : calculateMake24Operation(leftValue, operator, rightValue);
        if (value === null || !acceptsValue(value)) {
          continue;
        }
        const combined = isSwapped
          ? combineMake24Ways(rightWay, operator, leftWay)
          : combineMake24Ways(leftWay, operator, rightWay);
        if (combined) {
          ways.push(combined);
        }
      }
    }
  }
  return ways;
}

function indexWays(ways: readonly Make24Way[]): WaysByKey {
  return new Map(ways.map((way) => [getMake24WayKey(way), way]));
}

/** 24になる作り方を、手元の数の部分集合ごとの作り方から組み立てて、全部返す。 */
export function listMake24Ways(numbers: readonly number[]): Make24Way[] {
  const everyNumber = (1 << numbers.length) - 1;
  const waysBySubset = new Map<number, WaysByKey>(
    numbers.map((number, index) => [
      1 << index,
      indexWays([createMake24NumberWay(number)]),
    ]),
  );
  for (let subset = 1; subset <= everyNumber; subset += 1) {
    if (waysBySubset.has(subset)) {
      continue;
    }
    const ways: Make24Way[] = [];
    for (
      let part = (subset - 1) & subset;
      part > 0;
      part = (part - 1) & subset
    ) {
      const left = waysBySubset.get(part);
      const right = waysBySubset.get(subset ^ part);
      if (part > (subset ^ part) && left && right) {
        ways.push(
          ...combineEveryWay(
            left,
            right,
            (value) =>
              subset !== everyNumber || isSameMake24Rational(value, target),
          ),
        );
      }
    }
    waysBySubset.set(subset, indexWays(ways));
  }
  return [...(waysBySubset.get(everyNumber)?.values() ?? [])];
}
