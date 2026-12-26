import { memo } from "react";

import {
  isPackingPuzzleOpenCell,
  type PackingPuzzleFrame,
} from "@/games/packing-puzzle/puzzle/board";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  getTinGeometry,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { COOKIE_WAVE_DEPTH_CELLS } from "@/games/packing-puzzle/ui/board/cell-outline";

type PackingPuzzleNestProps = {
  frame: PackingPuzzleFrame;
  layout: BoardLayout;
  /** ピースを詰めたマス。始めから入っている丸いクッキーのマスは含めない。 */
  packedCells: readonly PackingPuzzleCell[];
  /** 描き始めてから、影を見せるまでの時間。 */
  delayMs?: number;
};

/** 丸い角が集まる所にできるすき間を覆う、円の半径。 */
const CORNER_GAP_RADIUS_CELLS = 0.15;

/** 缶の壁の色を、壁ぎわのクッキーの下へ入れる深さ。縁の波の谷と、角の丸みを覆う。 */
const WALL_REACH_CELLS = 0.16;
/** 隣が空いたマスなら、クッキーの角の丸みの外へ壁の色がはみ出さないよう引っ込める長さ。 */
const WALL_OPEN_END_INSET_CELLS = 0.14;

const sideSteps = [
  { row: -1, column: 0 },
  { row: 1, column: 0 },
  { row: 0, column: -1 },
  { row: 0, column: 1 },
];

/** 台紙と、延ばした分の継ぎ目に、缶の底が細く覗かないよう重ねる長さ（px）。 */
const CARD_OVERLAP_PX = 0.5;

/** 1つの向きで、1マスの始まりから見た、延ばした分の始まりと長さ。 */
function getReachSpan(toward: number, reach: number, overlap: number) {
  if (toward === 0) {
    return { start: 0, length: 1 };
  }
  return {
    start: toward < 0 ? -reach : 1 - overlap,
    length: reach + overlap,
  };
}

/** 丸いクッキーのマスの台紙を、`toward` の向きに隣り合う詰めたマスへ延ばした分。 */
function getCardReach(
  { row, column }: PackingPuzzleCell,
  toward: PackingPuzzleCell,
  overlap: number,
) {
  const horizontal = getReachSpan(
    toward.column,
    COOKIE_WAVE_DEPTH_CELLS,
    overlap,
  );
  const vertical = getReachSpan(toward.row, COOKIE_WAVE_DEPTH_CELLS, overlap);
  return {
    x: column + horizontal.start,
    y: row + vertical.start,
    width: horizontal.length,
    height: vertical.length,
  };
}

/**
 * 詰めたクッキーの間に、缶の底の代わりに見せる物。ピースの角が集まるすき間を覆う丸と、丸いクッキーの台紙を隣の縁の波の谷まで延ばした分と、
 * 缶の壁を壁ぎわの縁の波の谷まで延ばした分を描く。クッキーと一緒に動かさない。
 */
function PackingPuzzleNestArt({
  frame,
  layout,
  packedCells,
  delayMs = 0,
}: PackingPuzzleNestProps) {
  const { rowCount, columnCount } = frame;
  const packedKeys = new Set(
    packedCells.map(({ row, column }) => `${row},${column}`),
  );
  function isPacked({ row, column }: PackingPuzzleCell) {
    return packedKeys.has(`${row},${column}`);
  }
  /** 4つのマスがどれもクッキーで埋まり、ピースの角が集まるマスの角。丸いクッキーのマスが混ざる所は、台紙の色で覆う。 */
  const cornerGaps = Array.from(
    { length: (rowCount - 1) * (columnCount - 1) },
    (_, index) => ({
      row: Math.floor(index / (columnCount - 1)) + 1,
      column: (index % (columnCount - 1)) + 1,
    }),
  ).flatMap(({ row, column }) => {
    const corner = [
      { row: row - 1, column: column - 1 },
      { row: row - 1, column },
      { row, column: column - 1 },
      { row, column },
    ];
    const packedCount = corner.filter(isPacked).length;
    const filled = corner.every(
      (cell) => isPacked(cell) || !isPackingPuzzleOpenCell(frame, cell),
    );
    return filled && packedCount > 0
      ? [{ row, column, besideCard: packedCount < corner.length }]
      : [];
  });
  /** 丸いクッキーのマスと、その向きに隣り合う詰めたマスの組。 */
  const cardReaches = Array.from(
    { length: rowCount * columnCount },
    (_, cell) => ({
      row: Math.floor(cell / columnCount),
      column: cell % columnCount,
    }),
  )
    .filter((cell) => !isPackingPuzzleOpenCell(frame, cell))
    .flatMap(({ row, column }) =>
      sideSteps
        .filter((toward) =>
          isPacked({ row: row + toward.row, column: column + toward.column }),
        )
        .map((toward) => ({ row, column, toward })),
    );
  const { cellPx } = layout.frame;
  const tin = getTinGeometry(layout, frame);
  const margin = tin.floorMargin / cellPx;

  function isInFrame({ row, column }: PackingPuzzleCell) {
    return row >= 0 && row < rowCount && column >= 0 && column < columnCount;
  }
  /** 壁ぎわのマスの辺に沿った帯を、隣のマスの側へ延ばす長さ。負なら引っ込める。 */
  function getWallEndReach(neighbor: PackingPuzzleCell): number {
    if (!isInFrame(neighbor)) {
      return margin;
    }
    return isPacked(neighbor) || !isPackingPuzzleOpenCell(frame, neighbor)
      ? 0
      : -WALL_OPEN_END_INSET_CELLS;
  }
  /** 詰めたマスのうち、`side` の向きで壁に接するマスの、壁の内側に沿った帯。 */
  function getWallReach(
    { row, column }: PackingPuzzleCell,
    side: PackingPuzzleCell,
  ) {
    const thickness = margin + WALL_REACH_CELLS;
    if (side.row !== 0) {
      const left = getWallEndReach({ row, column: column - 1 });
      const right = getWallEndReach({ row, column: column + 1 });
      return {
        x: column - left,
        y: side.row < 0 ? -margin : rowCount - WALL_REACH_CELLS,
        width: 1 + left + right,
        height: thickness,
      };
    }
    const top = getWallEndReach({ row: row - 1, column });
    const bottom = getWallEndReach({ row: row + 1, column });
    return {
      x: side.column < 0 ? -margin : columnCount - WALL_REACH_CELLS,
      y: row - top,
      width: thickness,
      height: 1 + top + bottom,
    };
  }
  const wallReaches = packedCells.flatMap((cell) =>
    sideSteps
      .filter(
        (step) =>
          !isInFrame({
            row: cell.row + step.row,
            column: cell.column + step.column,
          }),
      )
      .map((side) => ({ cell, side })),
  );
  return (
    <svg
      aria-hidden="true"
      data-nest=""
      className="packing-nest pointer-events-none absolute overflow-hidden"
      style={{
        left: tin.rect.x + tin.wall,
        top: tin.rect.y + tin.wall,
        width: tin.rect.width - tin.wall * 2,
        height: tin.rect.height - tin.wall * 2,
        borderRadius: tin.floorCornerRadius,
        animationDelay: `${delayMs}ms`,
      }}
      viewBox={`${-margin} ${-margin} ${columnCount + margin * 2} ${rowCount + margin * 2}`}
    >
      {wallReaches.map(({ cell, side }) => (
        <rect
          key={`wall-${cell.row},${cell.column},${side.row},${side.column}`}
          {...getWallReach(cell, side)}
          fill="var(--packing-tin)"
        />
      ))}
      {cardReaches.map(({ row, column, toward }) => (
        <rect
          key={`${row},${column},${toward.row},${toward.column}`}
          {...getCardReach({ row, column }, toward, CARD_OVERLAP_PX / cellPx)}
          fill="var(--packing-round-cookie-card)"
        />
      ))}
      {cornerGaps.map(({ row, column, besideCard }) => (
        <circle
          key={`${row},${column}`}
          cx={column}
          cy={row}
          r={CORNER_GAP_RADIUS_CELLS}
          fill={
            besideCard
              ? "var(--packing-round-cookie-card)"
              : "var(--play-line-color)"
          }
        />
      ))}
    </svg>
  );
}

export const PackingPuzzleNest = memo(PackingPuzzleNestArt);
