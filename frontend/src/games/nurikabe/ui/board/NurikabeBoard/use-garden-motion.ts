import { type RefObject, useLayoutEffect, useRef } from "react";

import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import {
  CELL_ATTRIBUTE,
  ISLAND_MARK_ATTRIBUTE,
  UNPAINTED_COVER_ATTRIBUTE,
} from "@/games/nurikabe/ui/board/NurikabeBoard/garden-attributes";
import {
  findPaintHeading,
  type PaintHeading,
} from "@/games/nurikabe/ui/board/NurikabeBoard/paint-heading";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

const PAINT_DURATION_MS = 160;
const PAINT_EASING = "cubic-bezier(0.3, 0.2, 0.2, 1)";
const MARK_DURATION_MS = 160;

/** 塗り終えた側から覆いを切り取る。押した瞬間に手応えが見えるよう、少し塗った所から始める。値は `inset()` の上・右・下・左。 */
const paintInsets = {
  right: ["0 0 0 25%", "0 0 0 100%"],
  left: ["0 25% 0 0", "0 100% 0 0"],
  down: ["25% 0 0 0", "100% 0 0 0"],
  up: ["0 0 25% 0", "0 0 100% 0"],
} as const satisfies Record<PaintHeading, readonly [string, string]>;

function animatePainting(cell: Element | null, heading: PaintHeading) {
  return cell?.querySelector(`[${UNPAINTED_COVER_ATTRIBUTE}]`)?.animate?.(
    paintInsets[heading].map((inset) => ({
      opacity: 1,
      clipPath: `inset(${inset})`,
    })),
    { duration: PAINT_DURATION_MS, easing: PAINT_EASING },
  );
}

function animateMarking(mark: Element | null) {
  return mark?.animate?.(
    [{ transform: "scale(0.3)" }, { transform: "scale(1)" }],
    {
      duration: MARK_DURATION_MS,
      easing: MOTION_EASING.celebrate,
    },
  );
}

/** なぞり始めのマスか、直前に変えたマスから、縦横に数えて近い順。まっすぐ進むなぞりでは、進んだ順になる。 */
function sortByDistance(
  width: number,
  fromCell: number,
  cellIndices: readonly number[],
): number[] {
  const from = getNurikabeCellPosition(width, fromCell);

  function getDistance(cellIndex: number): number {
    const { row, column } = getNurikabeCellPosition(width, cellIndex);
    return Math.abs(row - from.row) + Math.abs(column - from.column);
  }
  return cellIndices.toSorted((a, b) => getDistance(a) - getDistance(b));
}

/** 変わったマスだけを動かす。完成した盤面は完成の演出に任せ、途中の動きも止める。 */
export function useGardenMotion(
  containerRef: RefObject<HTMLElement | null>,
  width: number,
  cells: readonly NurikabeCellView[],
  solved: boolean,
): { noteStrokeStart: (cellIndex: number) => void } {
  const previousRef = useRef({ cells, lastChangedCell: 0 });
  const animationsRef = useRef<Animation[]>([]);
  const paintingRef = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const { cells: before, lastChangedCell } = previousRef.current;
    if (before === cells) {
      return;
    }
    const changedCells = sortByDistance(
      width,
      lastChangedCell,
      cells.flatMap((view, cellIndex) =>
        view.cell === before[cellIndex]?.cell ? [] : [cellIndex],
      ),
    );
    previousRef.current = {
      cells,
      lastChangedCell: changedCells.at(-1) ?? lastChangedCell,
    };
    if (solved) {
      for (const animation of animationsRef.current) {
        animation.cancel();
      }
      animationsRef.current = [];
      return;
    }
    const container = containerRef.current;
    if (container === null || prefersReducedMotion()) {
      return;
    }

    // 前のマスの塗り残しが次のマスとの間に見えないよう、塗っている途中のマスは次へ進んだら塗り終える。
    paintingRef.current?.cancel();
    const lastChangeIndex = changedCells.length - 1;
    const changeAnimations = changedCells.map((cellIndex, index) => {
      const cellSelector = `[${CELL_ATTRIBUTE}="${cellIndex}"]`;
      switch (cells[cellIndex]?.cell) {
        case "sea": {
          if (index < lastChangeIndex) {
            return undefined;
          }
          const painting = animatePainting(
            container.querySelector(cellSelector),
            findPaintHeading(
              width,
              changedCells[index - 1] ?? lastChangedCell,
              cellIndex,
            ),
          );
          paintingRef.current = painting ?? null;
          return painting;
        }
        case "island":
          return animateMarking(
            container.querySelector(
              `${cellSelector} [${ISLAND_MARK_ATTRIBUTE}]`,
            ),
          );
        default:
          return undefined;
      }
    });
    animationsRef.current = [
      ...animationsRef.current.filter(
        ({ playState }) => playState === "running",
      ),
      ...changeAnimations.filter((animation) => animation !== undefined),
    ];
  }, [containerRef, width, cells, solved]);

  return {
    // 塗ってある壁からなぞり始めると盤面が変わらないので、塗る向きの起点を別に受け取る。
    noteStrokeStart(cellIndex) {
      previousRef.current = {
        ...previousRef.current,
        lastChangedCell: cellIndex,
      };
    },
  };
}
