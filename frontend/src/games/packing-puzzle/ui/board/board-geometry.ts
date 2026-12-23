import type { PackingPuzzleBoard } from "@/games/packing-puzzle/puzzle/board";
import {
  getPackingPuzzleRotationKey,
  getPackingPuzzleShapeLength,
  type PackingPuzzleCell,
  type PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";

/** 枠の外側の縁の太さ（枠の1マスを 1 とした長さ）。 */
export const FRAME_RIM_CELLS = 0.2;

const FRAME_TO_TRAY_GAP_PX = 16;
const TRAY_SLOT_GAP_PX = 4;
const TRAY_SLOT_PADDING_PX = 4;
const TRAY_SLOT_MINIMUM_SIZE_PX = 44;
const FRAME_CELL_MAXIMUM_PX = 64;

/** 手元の1マスを枠の1マスのこの割合より小さくせず、足りなければ枠を縮めて手元へ場所を譲る。 */
const TRAY_CELL_MINIMUM_RATIO = 0.45;
/** 手元のピースを枠のピースより小さく見せ、まだ置いていないと分かるようにする上限。 */
const TRAY_CELL_MAXIMUM_RATIO = 0.7;
const CELL_SEARCH_STEP_PX = 0.5;

/** 長さはどれも px。座標は盤面の部品（枠と手元の全体）の左上を原点とする。 */
export type BoardArea = { width: number; height: number };

export type BoardPoint = { x: number; y: number };

export type TraySlot = BoardPoint & { size: number };

/** `frame` は左上のマスの角の座標。`traySlots` は `pieces` と同じ並び。 */
export type BoardLayout = {
  frame: BoardPoint & { cellPx: number };
  trayCellPx: number;
  traySlots: readonly TraySlot[];
};

type PackedTray = {
  height: number;
  slots: readonly TraySlot[];
};

/** 並びから答えの隣どうしを読めないよう、形だけで順を決める。 */
function listTrayOrder(pieces: readonly PackingPuzzleShape[]): number[] {
  return pieces
    .map((shape, pieceIndex) => ({
      pieceIndex,
      length: getPackingPuzzleShapeLength(shape),
      cellCount: shape.cells.length,
      key: getPackingPuzzleRotationKey(shape),
    }))
    .toSorted(
      (first, second) =>
        second.length - first.length ||
        second.cellCount - first.cellCount ||
        (first.key < second.key ? -1 : 1),
    )
    .map(({ pieceIndex }) => pieceIndex);
}

/** 長い順に左から並べ、幅に入らなくなったら次の段へ送る。段ごとに左右の中央へ寄せる。 */
function packTray(
  pieces: readonly PackingPuzzleShape[],
  order: readonly number[],
  width: number,
  cellPx: number,
): PackedTray | null {
  const rows: { pieceIndex: number; size: number }[][] = [];
  let rowWidth = Number.POSITIVE_INFINITY;
  for (const pieceIndex of order) {
    const size = Math.max(
      TRAY_SLOT_MINIMUM_SIZE_PX,
      getPackingPuzzleShapeLength(pieces[pieceIndex]!) * cellPx +
        TRAY_SLOT_PADDING_PX * 2,
    );
    if (size > width) {
      return null;
    }
    if (rowWidth + TRAY_SLOT_GAP_PX + size > width) {
      rows.push([{ pieceIndex, size }]);
      rowWidth = size;
    } else {
      rows.at(-1)!.push({ pieceIndex, size });
      rowWidth += TRAY_SLOT_GAP_PX + size;
    }
  }

  const slots = new Array<TraySlot>(pieces.length);
  let y = 0;
  for (const row of rows) {
    const rowHeight = Math.max(...row.map(({ size }) => size));
    const usedWidth =
      row.reduce((sum, { size }) => sum + size, 0) +
      (row.length - 1) * TRAY_SLOT_GAP_PX;
    let x = (width - usedWidth) / 2;
    for (const { pieceIndex, size } of row) {
      slots[pieceIndex] = { x, y: y + (rowHeight - size) / 2, size };
      x += size + TRAY_SLOT_GAP_PX;
    }
    y += rowHeight + TRAY_SLOT_GAP_PX;
  }
  return { height: Math.max(0, y - TRAY_SLOT_GAP_PX), slots };
}

function findLargestTray(
  pieces: readonly PackingPuzzleShape[],
  order: readonly number[],
  { width, height }: BoardArea,
  frameCellPx: number,
): (PackedTray & { cellPx: number }) | null {
  for (
    let cellPx = frameCellPx * TRAY_CELL_MAXIMUM_RATIO;
    cellPx >= frameCellPx * TRAY_CELL_MINIMUM_RATIO;
    cellPx -= CELL_SEARCH_STEP_PX
  ) {
    const tray = packTray(pieces, order, width, cellPx);
    if (tray !== null && tray.height <= height) {
      return { ...tray, cellPx };
    }
  }
  return null;
}

/**
 * 枠を上、手元を下に置く。手元が `TRAY_CELL_MINIMUM_RATIO` を保てる範囲で、枠をいちばん大きくする。
 * `showsTray` が `false` なら手元の場所を取らず、`traySlots` を空にする。
 */
export function createBoardLayout(
  { frame, pieces }: PackingPuzzleBoard,
  area: BoardArea,
  showsTray: boolean,
): BoardLayout {
  const columnSpan = frame.columnCount + FRAME_RIM_CELLS * 2;
  const rowSpan = frame.rowCount + FRAME_RIM_CELLS * 2;
  const order = showsTray ? listTrayOrder(pieces) : [];
  const trayGapPx = showsTray ? FRAME_TO_TRAY_GAP_PX : 0;
  let cellPx = Math.min(
    FRAME_CELL_MAXIMUM_PX,
    area.width / columnSpan,
    area.height / rowSpan,
  );
  let tray = null;
  for (; cellPx > CELL_SEARCH_STEP_PX; cellPx -= CELL_SEARCH_STEP_PX) {
    tray = findLargestTray(
      pieces,
      order,
      {
        width: area.width,
        height: area.height - rowSpan * cellPx - trayGapPx,
      },
      cellPx,
    );
    if (tray !== null) {
      break;
    }
  }

  const frameHeight = rowSpan * cellPx;
  const top = (area.height - frameHeight - trayGapPx - (tray?.height ?? 0)) / 2;
  const trayTop = top + frameHeight + trayGapPx;
  return {
    frame: {
      x: (area.width - columnSpan * cellPx) / 2 + FRAME_RIM_CELLS * cellPx,
      y: top + FRAME_RIM_CELLS * cellPx,
      cellPx,
    },
    trayCellPx: tray?.cellPx ?? 0,
    traySlots: showsTray
      ? (tray?.slots ?? []).map((slot) => ({ ...slot, y: trayTop + slot.y }))
      : [],
  };
}

export type PiecePlacement = BoardPoint & { cellPx: number };

/** ピースの外接する四角の左上と1マスの大きさ。手元では四角の中央に置く。 */
export function getPiecePlacement(
  { frame, trayCellPx, traySlots }: BoardLayout,
  shape: PackingPuzzleShape,
  pieceIndex: number,
  position: PackingPuzzleCell | null,
): PiecePlacement | null {
  if (position !== null) {
    return {
      x: frame.x + position.column * frame.cellPx,
      y: frame.y + position.row * frame.cellPx,
      cellPx: frame.cellPx,
    };
  }
  const slot = traySlots[pieceIndex];
  return slot === undefined
    ? null
    : {
        x: slot.x + (slot.size - shape.columnCount * trayCellPx) / 2,
        y: slot.y + (slot.size - shape.rowCount * trayCellPx) / 2,
        cellPx: trayCellPx,
      };
}

/** つかんだ所の、ピースの外接する四角の左上からの距離（ピースの1マスを 1 とした長さ）。 */
export function getPieceGrip(
  { x, y, cellPx }: PiecePlacement,
  { rowCount, columnCount }: PackingPuzzleShape,
  point: BoardPoint,
): BoardPoint {
  function clamp(value: number, maximum: number) {
    return Math.min(maximum, Math.max(0, value));
  }
  return {
    x: clamp((point.x - x) / cellPx, columnCount),
    y: clamp((point.y - y) / cellPx, rowCount),
  };
}

/** 運んでいるピースの外接する四角の左上。枠の大きさで描いたときに、つかんだ所が指の下に来る。 */
export function getDraggedPiecePoint(
  { frame }: BoardLayout,
  grip: BoardPoint,
  point: BoardPoint,
): BoardPoint {
  return {
    x: point.x - grip.x * frame.cellPx,
    y: point.y - grip.y * frame.cellPx,
  };
}

/** 見えているピースの左上にいちばん近いマス。枠の外のマスも返す。 */
export function getNearestCell(
  { frame }: BoardLayout,
  { x, y }: BoardPoint,
): PackingPuzzleCell {
  // 枠の左上の近くで -0 にならないよう 0 を足す。
  return {
    row: Math.round((y - frame.y) / frame.cellPx) + 0,
    column: Math.round((x - frame.x) / frame.cellPx) + 0,
  };
}

type OutlinePoint = readonly [x: number, y: number];

function getPointKey([x, y]: OutlinePoint): string {
  return `${x},${y}`;
}

/** 占めるマスの外周を `inset` だけ内側へずらした輪郭（SVG の path。1マスを 1 とする）。 */
export function createShapeOutlinePath(
  { cells }: PackingPuzzleShape,
  inset: number,
): string {
  // マスごとの4辺を時計回りに集め、隣のマスと共有する辺（逆向きの辺がある）を除くと外周が残る。
  const nextPointByStart = new Map<string, OutlinePoint>();
  const occupied = new Set(cells.map(({ row, column }) => `${row},${column}`));
  function isOccupied(row: number, column: number) {
    return occupied.has(`${row},${column}`);
  }
  for (const { row, column } of cells) {
    const topLeft: OutlinePoint = [column, row];
    const topRight: OutlinePoint = [column + 1, row];
    const bottomRight: OutlinePoint = [column + 1, row + 1];
    const bottomLeft: OutlinePoint = [column, row + 1];
    const edges = [
      [topLeft, topRight, isOccupied(row - 1, column)],
      [topRight, bottomRight, isOccupied(row, column + 1)],
      [bottomRight, bottomLeft, isOccupied(row + 1, column)],
      [bottomLeft, topLeft, isOccupied(row, column - 1)],
    ] as const;
    for (const [from, to, shared] of edges) {
      if (!shared) {
        nextPointByStart.set(getPointKey(from), to);
      }
    }
  }

  const start: OutlinePoint = [cells[0]!.column, cells[0]!.row];
  const loop: OutlinePoint[] = [start];
  for (
    let point = nextPointByStart.get(getPointKey(start))!;
    getPointKey(point) !== getPointKey(start);
    point = nextPointByStart.get(getPointKey(point))!
  ) {
    loop.push(point);
  }

  // 向きの変わる所だけを頂点に残し、前後の辺の内側（時計回りに進む向きの右手）へずらす。
  const vertices = loop.flatMap(([x, y], index) => {
    const [previousX, previousY] = loop.at(index - 1)!;
    const [nextX, nextY] = loop[(index + 1) % loop.length]!;
    const incoming = [x - previousX, y - previousY] as const;
    const outgoing = [nextX - x, nextY - y] as const;
    return incoming[0] === outgoing[0] && incoming[1] === outgoing[1]
      ? []
      : [
          `${x - inset * (incoming[1] + outgoing[1])} ${y + inset * (incoming[0] + outgoing[0])}`,
        ];
  });
  return `M${vertices.join("L")}Z`;
}
