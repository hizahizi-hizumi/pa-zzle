import { type RefObject, useLayoutEffect, useState } from "react";

import type { FukumenzanEquation } from "@/games/fukumenzan/puzzle/equation";
import type { FukumenzanGroundGrid } from "@/games/fukumenzan/ui/FukumenzanGround";

const EQUATION_ATTRIBUTE = "data-fukumenzan-example-equation";
const NUDGE_TARGET_ATTRIBUTE = "data-fukumenzan-grid-nudge";

/** 遊び方の図の式の置き場所に付ける印。値は式の列の数。地は、この印の付いた式に罫線をそろえる。 */
export function getExampleEquationAttributes(problem: FukumenzanEquation) {
  return { [EQUATION_ATTRIBUTE]: problem.result.length + 1 };
}

/**
 * 罫線にそろうよう地が動かす例の根に付ける印。地は、2つ目からの式を罫線にそろえる間を、この要素の
 * `--fukumenzan-grid-nudge-x`・`--fukumenzan-grid-nudge-y` に書き、根はそれを左と上の外側の間にする。
 */
export const gridNudgeTargetAttributes = { [NUDGE_TARGET_ATTRIBUTE]: "" };

export const gridNudgeClassName =
  "ml-(--fukumenzan-grid-nudge-x,0px) mt-(--fukumenzan-grid-nudge-y,0px)";

/** 式のマス1つを方眼の目の 2×2 にする。 */
const CELLS_PER_TILE = 2;

export type EquationBox = {
  left: number;
  top: number;
  width: number;
  height: number;
  columnCount: number;
  /** 今その式の根に足している間。 */
  nudgeX: number;
  nudgeY: number;
};

export type EquationGridLayout = {
  grid: FukumenzanGroundGrid;
  /** 2つ目からの式ごとの、罫線にそろえるために根に足す間。 */
  nudges: readonly { x: number; y: number }[];
};

function roundUpGap(gap: number, cell: number): number {
  const rest = gap % cell;
  return rest < 0.5 || cell - rest < 0.5 ? 0 : cell - rest;
}

/**
 * 地の罫線と、2つ目からの式に足す間。目の一辺は最初の式のマスの半分にし、罫線の交わる点を最初の式の左上に置く。
 * 2つ目からの式は、足している間を除いた位置で、最初の式と横に並んでいれば左との間を、縦に並んでいれば上との間を、
 * 目の倍数になるまで足す。足す間は例を並べる面の間の値に依らず、描いた位置から求める。
 */
export function layoutEquationGrid(
  ground: { left: number; top: number },
  equations: readonly EquationBox[],
): EquationGridLayout | null {
  const [first, ...rest] = equations;
  if (first === undefined || first.width <= 0) {
    return null;
  }
  const cellPx = first.width / first.columnCount / CELLS_PER_TILE;
  const firstLeft = first.left - first.nudgeX;
  const firstTop = first.top - first.nudgeY;
  return {
    grid: {
      cellPx,
      originXPx: first.left - ground.left,
      originYPx: first.top - ground.top,
    },
    nudges: rest.map((equation) => {
      const left = equation.left - equation.nudgeX;
      const top = equation.top - equation.nudgeY;
      const sideBySide =
        top < firstTop + first.height && firstTop < top + equation.height;
      return sideBySide
        ? { x: roundUpGap(left - firstLeft, cellPx), y: 0 }
        : { x: 0, y: roundUpGap(top - firstTop, cellPx) };
    }),
  };
}

function isSameGrid(
  left: FukumenzanGroundGrid | undefined,
  right: FukumenzanGroundGrid,
): boolean {
  return (
    left !== undefined &&
    left.cellPx === right.cellPx &&
    left.originXPx === right.originXPx &&
    left.originYPx === right.originYPx
  );
}

function readNudge(target: HTMLElement | null, axis: "x" | "y"): number {
  return (
    Number.parseFloat(
      target?.style.getPropertyValue(`--fukumenzan-grid-nudge-${axis}`) ?? "",
    ) || 0
  );
}

function readEquationBox(
  equation: HTMLElement,
  nudgeTarget: HTMLElement | null,
): EquationBox {
  const box = equation.getBoundingClientRect();
  return {
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    columnCount: Number(equation.getAttribute(EQUATION_ATTRIBUTE)),
    nudgeX: readNudge(nudgeTarget, "x"),
    nudgeY: readNudge(nudgeTarget, "y"),
  };
}

/**
 * 地の罫線を、`scope` の中の最初の式のマスの縁にそろえる方眼の目。2つ目からの式は、その例の根に間を足して罫線にそろえる。
 * 式が見つかる前と、地が描かれる前は `undefined`。地と式の大きさが変わるたびと、例を元に戻して式を作り直すたびに測り直す。
 */
export function useEquationGrid(
  groundRef: RefObject<HTMLElement | null>,
  scopeRef: RefObject<HTMLElement | null> | null,
): FukumenzanGroundGrid | undefined {
  const [grid, setGrid] = useState<FukumenzanGroundGrid>();

  useLayoutEffect(() => {
    const ground = groundRef.current;
    const scope = scopeRef?.current ?? ground;
    if (ground === null || scope === null) {
      return;
    }
    const resizes =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            measure(ground, scope);
          });
    function measure(groundElement: HTMLElement, scopeElement: HTMLElement) {
      const equations = Array.from(
        scopeElement.querySelectorAll<HTMLElement>(`[${EQUATION_ATTRIBUTE}]`),
      );
      const targets = equations.map((equation) =>
        equation.closest<HTMLElement>(`[${NUDGE_TARGET_ATTRIBUTE}]`),
      );
      const groundBox = groundElement.getBoundingClientRect();
      const layout = layoutEquationGrid(
        groundBox,
        equations.map((equation, index) =>
          readEquationBox(equation, targets[index] ?? null),
        ),
      );
      if (layout === null) {
        return;
      }
      layout.nudges.forEach(({ x, y }, index) => {
        const target = targets[index + 1];
        target?.style.setProperty("--fukumenzan-grid-nudge-x", `${x}px`);
        target?.style.setProperty("--fukumenzan-grid-nudge-y", `${y}px`);
      });
      // 足した間で最初の式も動く（中央にそろえた並び）ので、罫線は足した後の位置で取り直す。
      const settled = layoutEquationGrid(groundBox, [
        { ...readEquationBox(equations[0]!, null), nudgeX: 0, nudgeY: 0 },
      ]);
      if (settled !== null) {
        setGrid((current) =>
          isSameGrid(current, settled.grid) ? current : settled.grid,
        );
      }
      for (const equation of equations) {
        resizes?.observe(equation);
      }
    }
    measure(ground, scope);
    resizes?.observe(ground);
    resizes?.observe(scope);
    const rebuilds =
      typeof MutationObserver === "undefined"
        ? null
        : new MutationObserver(() => {
            measure(ground, scope);
          });
    rebuilds?.observe(scope, { childList: true, subtree: true });
    return () => {
      resizes?.disconnect();
      rebuilds?.disconnect();
    };
  }, [groundRef, scopeRef]);

  return grid;
}
