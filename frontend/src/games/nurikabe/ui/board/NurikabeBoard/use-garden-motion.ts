import { type RefObject, useLayoutEffect, useRef } from "react";

import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import {
  CELL_ATTRIBUTE,
  ISLAND_MARK_ATTRIBUTE,
  PREVIOUS_GARDEN_ATTRIBUTE,
  WALLS_ATTRIBUTE,
} from "@/games/nurikabe/ui/board/NurikabeBoard/garden-attributes";
import { findPaintHeading } from "@/games/nurikabe/ui/board/NurikabeBoard/paint-heading";
import type { GardenChange } from "@/games/nurikabe/ui/board/NurikabeBoard/shown-garden";
import { playWipe, type WipeBox } from "@/games/rule-motion";

/** なぞり始めのマスか、直前に変えたマスから、縦横に数えていちばん遠いマス。まっすぐ進むなぞりでは、指のあるマスになる。 */
function findFarthestCell(
  width: number,
  fromCell: number,
  cellIndices: readonly number[],
): number {
  const from = getNurikabeCellPosition(width, fromCell);

  function getDistance(cellIndex: number): number {
    const { row, column } = getNurikabeCellPosition(width, cellIndex);
    return Math.abs(row - from.row) + Math.abs(column - from.column);
  }
  return cellIndices.reduce(
    (farthest, cellIndex) =>
      getDistance(cellIndex) > getDistance(farthest) ? cellIndex : farthest,
    cellIndices[0] ?? fromCell,
  );
}

/** マス幅を1とし、盤の左上を原点とする、マスをすべて囲む箱。 */
function getCellsBox(width: number, cellIndices: readonly number[]): WipeBox {
  const positions = cellIndices.map((cellIndex) =>
    getNurikabeCellPosition(width, cellIndex),
  );
  const left = Math.min(...positions.map(({ column }) => column));
  const top = Math.min(...positions.map(({ row }) => row));
  return {
    left,
    top,
    width: Math.max(...positions.map(({ column }) => column)) + 1 - left,
    height: Math.max(...positions.map(({ row }) => row)) + 1 - top,
  };
}

/** 変わったマスを囲む箱に境目を1回通し、通った所から今の姿へ替える。次に変わったら、前の動きは止める。 */
export function useGardenMotion(
  containerRef: RefObject<HTMLElement | null>,
  width: number,
  change: GardenChange | null,
): { noteStrokeStart: (cellIndex: number) => void } {
  const lastChangedCellRef = useRef(0);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (change === null || container === null) {
      return;
    }
    const { changedCells } = change;
    const lastChangedCell = findFarthestCell(
      width,
      lastChangedCellRef.current,
      changedCells,
    );
    const direction = findPaintHeading(
      width,
      lastChangedCellRef.current,
      lastChangedCell,
    );
    lastChangedCellRef.current = lastChangedCell;

    const box = getCellsBox(width, changedCells);
    const animations = [
      playWipe(container.querySelector(`[${WALLS_ATTRIBUTE}="all"]`), {
        direction,
        box,
        referenceBox: "view-box",
      }),
      playWipe(container.querySelector(`[${PREVIOUS_GARDEN_ATTRIBUTE}]`), {
        direction,
        box,
        referenceBox: "view-box",
        disappear: true,
      }),
      ...changedCells.map((cellIndex) => {
        const mark = container.querySelector(
          `[${CELL_ATTRIBUTE}="${cellIndex}"] [${ISLAND_MARK_ATTRIBUTE}]`,
        );
        const cellSize = mark?.getBoundingClientRect().width ?? 0;
        const { row, column } = getNurikabeCellPosition(width, cellIndex);
        return playWipe(mark, {
          direction,
          box: {
            left: (box.left - column) * cellSize,
            top: (box.top - row) * cellSize,
            width: box.width * cellSize,
            height: box.height * cellSize,
          },
        });
      }),
    ];
    return () => {
      for (const animation of animations) {
        animation?.cancel();
      }
    };
  }, [containerRef, width, change]);

  return {
    // 塗ってある壁からなぞり始めると盤面が変わらないので、塗る向きの起点を別に受け取る。
    noteStrokeStart(cellIndex) {
      lastChangedCellRef.current = cellIndex;
    },
  };
}
