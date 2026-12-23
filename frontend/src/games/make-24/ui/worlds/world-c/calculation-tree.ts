import {
  evaluateMake24Expression,
  type Make24Expression,
} from "@/games/make-24/puzzle/expression";
import { make24OperatorSymbols } from "@/games/make-24/puzzle/operator";
import {
  getCellCenter,
  liveLoop,
} from "@/games/make-24/ui/worlds/world-c/board-layout";
import { measureValue } from "@/games/make-24/ui/worlds/world-c/ChalkValue";
import {
  bendLine,
  getLoopPoint,
  type Point,
  sampleCurve,
  toSmoothPath,
} from "@/games/make-24/ui/worlds/world-c/hand-strokes";
import { placeSigns } from "@/games/make-24/ui/worlds/world-c/sign-placement";
import type {
  CalculationTree,
  UsedNumber,
} from "@/games/make-24/ui/worlds/world-c/tree-types";
import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";

type Value = Make24WorldCard["value"];

/** 計算した式ごとに、先に選んだ数があった場所。 */
export type FirstCells = ReadonlyMap<Make24Expression, number>;

const CORNER = { x: 20.2, y: 15.2 } as const;
/** 隅の字が、盤面の外側へ張り出してよい幅の半分。これより広い字は内側へ寄せる。 */
const CORNER_REACH = 3.3;
const FIRST_HEIGHT = 7.6;
const SECOND_HEIGHT = 5.6;
const SECOND_MAX_WIDTH = 9;

/** 式の木だけでは先に選んだ数の場所が分からないので、合わせたときに覚えておく。 */
const seenFirstCells = new WeakMap<Make24Expression, number>();
/** 再読み込みやほかの世界で合わせた式に、空いた場所から割り当てた場所。 */
const guessedFirstCells = new WeakMap<Make24Expression, number>();

export function rememberFirstCell(expression: Make24Expression, cell: number) {
  seenFirstCells.set(expression, cell);
}

/** 空いた場所の数は、済んだ計算の数といつも同じ。覚えの無い計算にも、残った場所を1つずつ割り当てる。 */
export function locateFirstCells(
  cards: readonly (Make24WorldCard | null)[],
): FirstCells {
  const located = new Map<Make24Expression, number>();
  const free = new Set(cards.flatMap((card, cell) => (card ? [] : [cell])));
  const visit = (
    expression: Make24Expression,
    cell: number,
    locate: (expression: Make24Expression, cell: number) => number | undefined,
  ) => {
    if (expression.kind === "number") {
      return;
    }
    let from = located.get(expression);
    if (from === undefined) {
      from = locate(expression, cell);
      if (from !== undefined && free.delete(from)) {
        located.set(expression, from);
      } else {
        from = undefined;
      }
    }
    visit(expression.left, from ?? cell, locate);
    visit(expression.right, cell, locate);
  };
  const visitAll = (locate: Parameters<typeof visit>[2]) => {
    for (const [cell, card] of cards.entries()) {
      if (card) {
        visit(card.expression, cell, locate);
      }
    }
  };
  visitAll((expression) => seenFirstCells.get(expression));
  visitAll((expression) => guessedFirstCells.get(expression));
  visitAll((expression, cell) => {
    // となりの場所を先に使い、斜めは最後にする。
    const guess = [cell ^ 2, cell ^ 1, cell ^ 3].find((near) => free.has(near));
    if (guess !== undefined) {
      guessedFirstCells.set(expression, guess);
    }
    return guess;
  });
  return located;
}

function getValue(expression: Make24Expression): Value {
  const value = evaluateMake24Expression(expression);
  return {
    numerator: value?.numerator ?? 0,
    denominator: value?.denominator ?? 1,
  };
}

function trim(center: Point, toward: Point, half: Point): Point {
  // 縦横の比をならした向きで、囲みの縁の点を取る。
  const angle = Math.atan2(
    (toward.y - center.y) / half.y,
    (toward.x - center.x) / half.x,
  );
  const edge = getLoopPoint(angle, half.x, half.y, 2.1);
  return { x: center.x + edge.x, y: center.y + edge.y };
}

type Corner = { horizontal: 1 | -1; vertical: 1 | -1 };

/**
 * 後に選んだ数は、できた数の場所の隅へよける。最初の数は盤面の外側の隅、計算でできた数は、
 * その計算の線が来る側の隅。斜めから来た線は盤面の真ん中で混み合うので、残っている側の隅へ回す。
 */
function getCorner(
  cell: number,
  madeFrom: number | null,
  neighborFrom: number | null,
): Corner {
  const outer: Corner = {
    horizontal: cell % 2 === 0 ? -1 : 1,
    vertical: cell < 2 ? -1 : 1,
  };
  if (madeFrom === null) {
    return outer;
  }
  const diagonal = cell ^ 3;
  const side =
    madeFrom !== diagonal
      ? madeFrom
      : neighborFrom === (cell ^ 1)
        ? cell ^ 2
        : cell ^ 1;
  return side === (cell ^ 1)
    ? { ...outer, horizontal: outer.horizontal === 1 ? -1 : 1 }
    : { ...outer, vertical: outer.vertical === 1 ? -1 : 1 };
}

type Node = {
  center: Point;
  half: Point;
  /** 隅へよけた数なら、その隅。 */
  corner: Corner | null;
  /** できた数の囲みの外側を、次の線も回るか。 */
  crowded: boolean;
};

/** 隅の数から、同じ場所のほかの隅へ。今の数の囲みを横切らず、外側を回る。 */
function routeAroundLoop(cell: number, from: Node, to: Node): Point[] {
  const center = getCellCenter(cell);
  const start = from.corner as Corner;
  const end = to.corner as Corner;
  const reach = { x: 22.8, y: 18.6 };
  if (start.horizontal === end.horizontal) {
    const x = center.x + start.horizontal * reach.x;
    return [
      trim(from.center, { x, y: center.y }, from.half),
      { x, y: center.y },
      trim(to.center, { x, y: center.y }, to.half),
    ];
  }
  if (start.vertical === end.vertical) {
    const y = center.y + start.vertical * reach.y;
    return [
      trim(from.center, { x: center.x, y }, from.half),
      { x: center.x, y },
      trim(to.center, { x: center.x, y }, to.half),
    ];
  }
  // 向かい合う隅どうしは、盤面の真ん中の側の隅を回る。
  const inner = {
    horizontal: cell % 2 === 0 ? 1 : -1,
    vertical: cell < 2 ? 1 : -1,
  };
  const beside = {
    x: center.x + inner.horizontal * reach.x,
    y: center.y - inner.vertical * 2,
  };
  const beyond = {
    x: center.x - inner.horizontal * 2,
    y: center.y + inner.vertical * reach.y,
  };
  const turn = {
    x: center.x + inner.horizontal * (reach.x - 4.2),
    y: center.y + inner.vertical * (reach.y - 3.2),
  };
  const startsBeside = start.horizontal === inner.horizontal;
  const waypoints = startsBeside
    ? [beside, turn, beyond]
    : [beyond, turn, beside];
  return [
    trim(from.center, waypoints[0] as Point, from.half),
    ...waypoints,
    trim(to.center, waypoints[2] as Point, to.half),
  ];
}

function routeLine(
  here: number,
  from: number,
  role: "first" | "second",
  used: Node,
  result: Node,
  seed: number,
): Point[] {
  if (role === "second" && result.corner) {
    return routeAroundLoop(here, used, result);
  }
  if (role === "first" && result.corner && from === (here ^ 3)) {
    // 斜めの場所から、残っている側の隅へは、場所と場所の間を通る。
    const center = getCellCenter(here);
    const inner = {
      x: Math.sign(50 - center.x),
      y: here < 2 ? 1 : -1,
    };
    const middle = {
      x: center.x + inner.x * 25,
      y: center.y + inner.y * 18.75,
    };
    if (result.crowded) {
      // 囲みの外側を回る線と並ぶので、空いたとなりの場所へ寄せて、2本を見分けられるようにする。
      const waypoints =
        result.corner.horizontal === inner.x
          ? [10, -4].map((y) => ({
              x: middle.x + inner.x * 4.5,
              y: center.y + inner.y * y,
            }))
          : [14, -4].map((x) => ({
              x: center.x + inner.x * x,
              y: middle.y + inner.y * 4.5,
            }));
      return [
        trim(used.center, waypoints[0] as Point, used.half),
        ...waypoints,
        trim(result.center, waypoints[1] as Point, result.half),
      ];
    }
    const alongside =
      result.corner.horizontal === inner.x
        ? { x: middle.x - inner.x * 0.6, y: center.y + inner.y * 2 }
        : { x: center.x + inner.x * 2, y: middle.y - inner.y * 0.6 };
    return [
      trim(used.center, middle, used.half),
      middle,
      alongside,
      trim(result.center, alongside, result.half),
    ];
  }
  return bendLine(
    trim(used.center, result.center, used.half),
    trim(result.center, used.center, result.half),
    seed,
  );
}

/** 1枚の札の式を、使った数の跡と線の木にする。 */
function growTree(
  expression: Make24Expression,
  cell: number,
  firstCells: FirstCells,
): CalculationTree {
  const tree: CalculationTree = { numbers: [], lines: [] };
  let step = 0;

  const leaveNumber = (
    used: Make24Expression,
    usedCell: number,
    corner: Corner | null,
  ) => {
    const value = getValue(used);
    const base = corner ? SECOND_HEIGHT : FIRST_HEIGHT;
    const integral = value.denominator === 1;
    // 分数は縦に長いので、隅では少し小さくして、囲みから離す。
    const height = integral ? base : base * (corner ? 1.2 : 1.35);
    const measured = measureValue(value, height);
    const half = {
      x: corner
        ? Math.min(measured.halfWidth, SECOND_MAX_WIDTH / 2)
        : measured.halfWidth,
      y: measured.halfHeight,
    };
    const cellCenter = getCellCenter(usedCell);
    const center = corner
      ? {
          x:
            cellCenter.x +
            corner.horizontal * (CORNER.x - Math.max(0, half.x - CORNER_REACH)),
          y:
            cellCenter.y +
            corner.vertical * (integral ? CORNER.y : CORNER.y + 1.6),
        }
      : cellCenter;
    const number: UsedNumber = {
      key: `${usedCell}-${corner ? `${corner.horizontal}${corner.vertical}` : "center"}`,
      value,
      center,
      half,
      height,
      step: 0,
      role: corner ? "second" : "first",
    };
    const node: Node = {
      center,
      half: { x: half.x + 1.6, y: half.y + 1.5 },
      corner,
      crowded: false,
    };
    tree.numbers.push(number);
    return { number, node };
  };

  const grow = (current: Make24Expression, here: number, node: Node) => {
    if (current.kind === "number") {
      return;
    }
    const from = firstCells.get(current) ?? here ^ 1;
    const { left, operator, right } = current;
    const first = leaveNumber(left, from, null);
    const madeFrom =
      right.kind === "operation" ? (firstCells.get(right) ?? here ^ 1) : null;
    const earlier =
      right.kind === "operation" && right.right.kind === "operation"
        ? (firstCells.get(right.right) ?? null)
        : null;
    // 斜めから来た数は、前の計算か次の計算が使わない側へ回す。
    const second = leaveNumber(
      right,
      here,
      getCorner(here, madeFrom, earlier ?? from),
    );
    grow(left, from, first.node);
    grow(right, here, { ...second.node, crowded: node.corner !== null });
    const currentStep = step;
    step += 1;
    for (const [role, { number, node: used }] of [
      ["first", first],
      ["second", second],
    ] as const) {
      number.step = currentStep;
      const points = routeLine(
        here,
        from,
        role,
        used,
        node,
        here * 7 + from * 3 + currentStep,
      );
      tree.lines.push({
        key: `${number.key}-line`,
        path: toSmoothPath(points),
        samples: sampleCurve(points),
        step: currentStep,
        role,
        sign:
          role === "first"
            ? { text: make24OperatorSymbols[operator], center: used.center }
            : null,
      });
    }
  };

  grow(expression, cell, {
    center: getCellCenter(cell),
    half: { x: liveLoop.halfWidth + 0.7, y: liveLoop.halfHeight + 0.7 },
    corner: null,
    crowded: false,
  });
  return tree;
}

/** 札ごとの木。場所の番号で並び、札の無い場所は `null`。 */
export function growTrees(
  cards: readonly (Make24WorldCard | null)[],
  firstCells: FirstCells,
): (CalculationTree | null)[] {
  const trees = cards.map((card, cell) =>
    card ? growTree(card.expression, cell, firstCells) : null,
  );
  placeSigns(
    trees.filter((tree) => tree !== null),
    cards.flatMap((card, cell) => (card ? [cell] : [])),
  );
  return trees;
}

/** できた数へ、先に選んだ数の線が届く向き。 */
export function getJointAngle(
  expression: Make24Expression,
  cell: number,
  firstCells: FirstCells,
): number | null {
  const from = firstCells.get(expression);
  return from === undefined ? null : getAngleBetween(cell, from);
}

export function getAngleBetween(cell: number, towardCell: number): number {
  const center = getCellCenter(cell);
  const toward = getCellCenter(towardCell);
  return Math.atan2(
    (toward.y - center.y) / liveLoop.halfHeight,
    (toward.x - center.x) / liveLoop.halfWidth,
  );
}
