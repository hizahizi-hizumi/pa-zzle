import { type RefObject, useLayoutEffect, useState } from "react";

import type { FukumenzanEquation } from "@/games/fukumenzan/puzzle/equation";
import type { FukumenzanGroundGrid } from "@/games/fukumenzan/ui/FukumenzanGround";

const EQUATION_ATTRIBUTE = "data-fukumenzan-example-equation";
const NUDGE_TARGET_ATTRIBUTE = "data-fukumenzan-grid-nudge";

export function getExampleEquationAttributes(problem: FukumenzanEquation) {
  return { [EQUATION_ATTRIBUTE]: problem.result.length + 1 };
}

export const gridNudgeTargetAttributes = { [NUDGE_TARGET_ATTRIBUTE]: "" };

export const gridNudgeClassName =
  "ml-(--fukumenzan-grid-nudge-x,0px) mt-(--fukumenzan-grid-nudge-y,0px)";

const CELLS_PER_TILE = 2;

export type EquationBox = {
  left: number;
  top: number;
  width: number;
  height: number;
  columnCount: number;
  nudgeX: number;
  nudgeY: number;
};

export type EquationGridLayout = {
  grid: FukumenzanGroundGrid;
  nudges: readonly { x: number; y: number }[];
};

function roundUpGap(gap: number, cell: number): number {
  const rest = gap % cell;
  return rest < 0.5 || cell - rest < 0.5 ? 0 : cell - rest;
}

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
