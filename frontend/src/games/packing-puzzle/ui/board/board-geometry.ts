import type { BoardArea } from "@/components/play-board-area";
import type {
  PackingPuzzleBoard,
  PackingPuzzleFrame,
} from "@/games/packing-puzzle/puzzle/board";
import {
  getPackingPuzzleRotationKey,
  getPackingPuzzleShapeLength,
  type PackingPuzzleCell,
  type PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";

/** スマホの画面での盤面の大きさと寸法（px）。ほかの大きさでは `getDimensionScale` の比率で決める。 */
const REFERENCE_AREA = { width: 361, height: 535 } as const;
const REFERENCE_FRAME_CELL_PX = 48;
/** 枠の底の周りに空ける幅。 */
const REFERENCE_FRAME_PADDING_PX = 7;
const REFERENCE_FRAME_TO_TRAY_GAP_PX = 18;

/** 枠と手元のピースの周りの余白（1マスを 1 とした長さ）。 */
export const CELL_MARGIN_CELLS = 0.045;

/** 手元として受ける所を、並べた四角の外へ広げる幅。 */
const TRAY_MARGIN_PX = 8;
const TRAY_SLOT_GAP_PX = 2;
/** 四角の中で、いちばん長い向きのピースの周りに空ける幅。 */
export const TRAY_SLOT_PADDING_PX = 3;
const TRAY_SLOT_MINIMUM_SIZE_PX = 44;
const FRAME_CELL_MAXIMUM_PX = 84;

/** 幅が高さのこの倍率より広ければ、枠の右に手元を置く。 */
const SIDE_BY_SIDE_ASPECT_RATIO = 1.2;

/** 枠の右に置く手元の幅の、枠の幅に対する上限。 */
const SIDE_TRAY_MAXIMUM_WIDTH_RATIO = 1.12;

/** 手元の1マスの大きさを決めるとき、枠の1マスのこの割合より小さくせず、足りなければ枠を縮めて手元へ場所を譲る。 */
const TRAY_CELL_MINIMUM_RATIO = 0.465;
/** 手元のピースを枠のピースより小さく見せ、まだ置いていないと分かるようにする上限。 */
const TRAY_CELL_MAXIMUM_RATIO = 0.7;
const CELL_SEARCH_STEP_PX = 0.1;
/** 手元の間を求める二分探索の回数。盤面の幅を 0.01px より細かく分ける。 */
const GAP_SEARCH_STEPS = 18;

/** 遊び方の図のように、スマホの盤面より小さい所に描く枠の、マスの端から余白の外側まで（枠の1マスを 1 とした長さ）。 */
export const FIGURE_FRAME_INSET_CELLS =
  CELL_MARGIN_CELLS + REFERENCE_FRAME_PADDING_PX / REFERENCE_FRAME_CELL_PX;
/** 同じ所に描く枠と手元の間（枠の1マスを 1 とした長さ）。 */
export const FIGURE_FRAME_TO_TRAY_GAP_CELLS =
  REFERENCE_FRAME_TO_TRAY_GAP_PX / REFERENCE_FRAME_CELL_PX;

/** 長さはどれも px。座標は盤面の部品（枠と手元の全体）の左上を原点とする。 */

export type BoardPoint = { x: number; y: number };

export type TraySlot = BoardPoint & { size: number };

export type BoardRect = BoardPoint & BoardArea;

export function getRectCenter({ x, y, width, height }: BoardRect): BoardPoint {
  return { x: x + width / 2, y: y + height / 2 };
}

/**
 * `frame` は左上のマスの角の座標、`tray` は手元として受ける所。`traySlots` は `pieces` と同じ並び。
 */
export type BoardLayout = {
  frame: BoardPoint & { cellPx: number };
  tray: BoardRect | null;
  trayCellPx: number;
  traySlots: readonly TraySlot[];
};

type TraySlotSize = { pieceIndex: number; size: number };

type PackedTray = {
  height: number;
  rows: readonly (readonly TraySlotSize[])[];
};

/** 盤面の広さに合わせる。広さに比べてマスが大きい図では、マスの大きさに合わせる。 */
function getDimensionScale(area: BoardArea, cellPx: number): number {
  return Math.max(getAreaScale(area), cellPx / REFERENCE_FRAME_CELL_PX);
}

function getAreaScale({ width, height }: BoardArea): number {
  return Math.min(width / REFERENCE_AREA.width, height / REFERENCE_AREA.height);
}

/** 枠のマスの端から余白の外側まで。 */
function getFrameInset(cellPx: number, scale: number): number {
  return cellPx * CELL_MARGIN_CELLS + REFERENCE_FRAME_PADDING_PX * scale;
}

/** 並びから答えの隣どうしを読めないよう、形だけで順を決める。 */
export function listTrayOrder(pieces: readonly PackingPuzzleShape[]): number[] {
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

/** 段の高さの和がいちばん小さい分け方。同じ高さなら、いちばん広い段が狭い（段の幅がそろう）方を選ぶ。 */
function splitTrayRows(
  sizes: readonly TraySlotSize[],
  width: number,
): TraySlotSize[][] | null {
  type Split = { rows: TraySlotSize[][]; height: number; widest: number };
  const splitsFrom = new Array<Split | null>(sizes.length + 1).fill(null);
  splitsFrom[sizes.length] = { rows: [], height: 0, widest: 0 };
  for (let start = sizes.length - 1; start >= 0; start -= 1) {
    let rowWidth = -TRAY_SLOT_GAP_PX;
    let rowHeight = 0;
    for (let end = start + 1; end <= sizes.length; end += 1) {
      const { size } = sizes[end - 1]!;
      rowWidth += TRAY_SLOT_GAP_PX + size;
      rowHeight = Math.max(rowHeight, size);
      if (rowWidth > width) {
        break;
      }
      const rest = splitsFrom[end];
      if (!rest) {
        continue;
      }
      const height = rowHeight + TRAY_SLOT_GAP_PX + rest.height;
      const widest = Math.max(rowWidth, rest.widest);
      const best = splitsFrom[start];
      if (
        !best ||
        height < best.height ||
        (height === best.height && widest < best.widest)
      ) {
        splitsFrom[start] = {
          rows: [sizes.slice(start, end), ...rest.rows],
          height,
          widest,
        };
      }
    }
  }
  return splitsFrom[0]?.rows ?? null;
}

type TraySlotSpacing = { size: number; shapeWidth: number };

/**
 * 1段の四角の左端の並び。始めの向きで見えるピースの間が揃うように空け、両端はその半分にする。
 * 回しても隣に重ならないよう、四角どうしは重ねない。
 */
function spreadTrayRow(
  row: readonly TraySlotSpacing[],
  width: number,
): number[] {
  /** 四角どうしの間に足す幅。先頭と末尾は、段の端までの幅。 */
  function getSpacings(shapeGap: number): number[] {
    const sides = row.map(({ size, shapeWidth }) => (size - shapeWidth) / 2);
    return [...sides, 0].map((side, index) => {
      const previousSide = index === 0 ? 0 : sides[index - 1]!;
      const isEnd = index === 0 || index === sides.length;
      return Math.max(
        0,
        (isEnd ? shapeGap / 2 : shapeGap) - side - previousSide,
      );
    });
  }
  const free = width - row.reduce((sum, { size }) => sum + size, 0);
  let minimum = 0;
  let maximum = width;
  for (let step = 0; step < GAP_SEARCH_STEPS; step += 1) {
    const shapeGap = (minimum + maximum) / 2;
    const used = getSpacings(shapeGap).reduce((sum, gap) => sum + gap, 0);
    if (used > free) {
      maximum = shapeGap;
    } else {
      minimum = shapeGap;
    }
  }
  const spacings = getSpacings(minimum);
  let x = 0;
  return row.map(({ size }, index) => {
    const left = x + spacings[index]!;
    x = left + size;
    return left;
  });
}

/** 長い順に左から並べて段に分ける。 */
function packTray(
  pieces: readonly PackingPuzzleShape[],
  order: readonly number[],
  width: number,
  cellPx: number,
): PackedTray | null {
  const rows = splitTrayRows(
    order.map((pieceIndex) => ({
      pieceIndex,
      size: Math.max(
        TRAY_SLOT_MINIMUM_SIZE_PX,
        (getPackingPuzzleShapeLength(pieces[pieceIndex]!) +
          CELL_MARGIN_CELLS * 2) *
          cellPx +
          TRAY_SLOT_PADDING_PX * 2,
      ),
    })),
    width,
  );
  if (rows === null) {
    return null;
  }
  const rowsHeight = rows.reduce((sum, row) => sum + getTrayRowHeight(row), 0);
  return {
    height: rowsHeight + TRAY_SLOT_GAP_PX * Math.max(0, rows.length - 1),
    rows,
  };
}

function getTrayRowHeight(row: readonly TraySlotSize[]): number {
  return Math.max(...row.map(({ size }) => size));
}

/** 段に分けた四角の置き場所。左上を原点とし、`pieces` と同じ並びで返す。 */
function placeTraySlots(
  pieces: readonly PackingPuzzleShape[],
  { rows }: PackedTray,
  width: number,
  cellPx: number,
): TraySlot[] {
  const slots = new Array<TraySlot>(pieces.length);
  let y = 0;
  for (const row of rows) {
    const rowHeight = getTrayRowHeight(row);
    const lefts = spreadTrayRow(
      row.map(({ pieceIndex, size }) => ({
        size,
        shapeWidth: pieces[pieceIndex]!.columnCount * cellPx,
      })),
      width,
    );
    row.forEach(({ pieceIndex, size }, index) => {
      slots[pieceIndex] = {
        x: lefts[index]!,
        y: y + (rowHeight - size) / 2,
        size,
      };
    });
    y += rowHeight + TRAY_SLOT_GAP_PX;
  }
  return slots;
}

function findLargestTray(
  pieces: readonly PackingPuzzleShape[],
  order: readonly number[],
  { width, height }: BoardArea,
  cellRange: { minimum: number; maximum: number },
): (PackedTray & { cellPx: number }) | null {
  function packAt(cellPx: number) {
    const tray = packTray(pieces, order, width, cellPx);
    return tray !== null && tray.height <= height ? { ...tray, cellPx } : null;
  }
  let largest = packAt(cellRange.minimum);
  while (largest !== null && largest.cellPx < cellRange.maximum) {
    const larger = packAt(
      Math.min(cellRange.maximum, largest.cellPx + CELL_SEARCH_STEP_PX),
    );
    if (larger === null) {
      break;
    }
    largest = larger;
  }
  return largest;
}

function measureFrame(
  { rowCount, columnCount }: PackingPuzzleFrame,
  cellPx: number,
  scale: number,
): BoardArea {
  const inset = getFrameInset(cellPx, scale);
  return {
    width: columnCount * cellPx + inset * 2,
    height: rowCount * cellPx + inset * 2,
  };
}

/** 枠が `length` に収まるいちばん大きいマス。枠の周りの余白は `getDimensionScale` の比率で変わるので、両方の比率で求めて小さい方を採る。 */
function getLargestCellPx(
  cellCount: number,
  length: number,
  areaScale: number,
): number {
  return Math.min(
    (length - REFERENCE_FRAME_PADDING_PX * areaScale * 2) /
      (cellCount + CELL_MARGIN_CELLS * 2),
    length / (cellCount + FIGURE_FRAME_INSET_CELLS * 2),
  );
}

function createFrameOnlyLayout(
  { frame }: PackingPuzzleBoard,
  area: BoardArea,
): BoardLayout {
  const cellPx = Math.min(
    FRAME_CELL_MAXIMUM_PX,
    area.width / (frame.columnCount + FIGURE_FRAME_INSET_CELLS * 2),
    area.height / (frame.rowCount + FIGURE_FRAME_INSET_CELLS * 2),
  );
  return {
    frame: {
      x: (area.width - frame.columnCount * cellPx) / 2,
      y: (area.height - frame.rowCount * cellPx) / 2,
      cellPx,
    },
    tray: null,
    trayCellPx: 0,
    traySlots: [],
  };
}

type ArrangementSearch = {
  board: PackingPuzzleBoard;
  area: BoardArea;
  sideBySide: boolean;
  getMinimumTrayCellPx: (frameCellPx: number) => number;
};

/** 手元の1マスを下限より小さくしない範囲で、枠のマスをいちばん大きくした置き方。 */
function findLargestArrangement({
  board: { frame, pieces },
  area,
  sideBySide,
  getMinimumTrayCellPx,
}: ArrangementSearch) {
  const order = listTrayOrder(pieces);
  const areaScale = getAreaScale(area);
  for (
    let cellPx = Math.min(
      FRAME_CELL_MAXIMUM_PX,
      getLargestCellPx(frame.columnCount, area.width, areaScale),
      getLargestCellPx(frame.rowCount, area.height, areaScale),
    );
    cellPx > CELL_SEARCH_STEP_PX;
    cellPx -= CELL_SEARCH_STEP_PX
  ) {
    const scale = getDimensionScale(area, cellPx);
    const paddedFrame = measureFrame(frame, cellPx, scale);
    const gap = REFERENCE_FRAME_TO_TRAY_GAP_PX * scale;
    const trayArea = sideBySide
      ? {
          width: Math.min(
            paddedFrame.width * SIDE_TRAY_MAXIMUM_WIDTH_RATIO,
            area.width - paddedFrame.width - gap,
          ),
          height: area.height,
        }
      : { width: area.width, height: area.height - paddedFrame.height - gap };
    const packed = findLargestTray(pieces, order, trayArea, {
      minimum: getMinimumTrayCellPx(cellPx),
      maximum: cellPx * TRAY_CELL_MAXIMUM_RATIO,
    });
    if (packed !== null) {
      return {
        cellPx,
        scale,
        paddedFrame,
        gap,
        trayWidth: trayArea.width,
        packed,
      };
    }
  }
  return null;
}

/**
 * 縦長の場所では枠の下に、横長の場所では枠の右に手元を置く。まず手元と枠の割合から手元の1マスの大きさを決め、その大きさを保てる範囲で、
 * 枠をいちばん大きくする。
 */
export function createBoardLayout(
  board: PackingPuzzleBoard,
  area: BoardArea,
): BoardLayout {
  const sideBySide = area.width >= area.height * SIDE_BY_SIDE_ASPECT_RATIO;
  const balanced = findLargestArrangement({
    board,
    area,
    sideBySide,
    getMinimumTrayCellPx: (frameCellPx) =>
      frameCellPx * TRAY_CELL_MINIMUM_RATIO,
  });
  if (balanced === null) {
    return createFrameOnlyLayout(board, area);
  }
  const { cellPx, scale, paddedFrame, gap, trayWidth, packed } =
    findLargestArrangement({
      board,
      area,
      sideBySide,
      getMinimumTrayCellPx: () => balanced.packed.cellPx,
    }) ?? balanced;

  const totalWidth = sideBySide
    ? paddedFrame.width + gap + trayWidth
    : paddedFrame.width;
  const totalHeight = sideBySide
    ? paddedFrame.height
    : paddedFrame.height + gap + packed.height;
  const frameLeft = (area.width - totalWidth) / 2;
  const frameTop = (area.height - totalHeight) / 2;
  const inset = getFrameInset(cellPx, scale);
  const slotsLeft = sideBySide ? frameLeft + paddedFrame.width + gap : 0;
  const slotsTop = sideBySide
    ? (area.height - packed.height) / 2
    : frameTop + paddedFrame.height + gap;
  return {
    frame: { x: frameLeft + inset, y: frameTop + inset, cellPx },
    tray: {
      x: slotsLeft - TRAY_MARGIN_PX,
      y: slotsTop - TRAY_MARGIN_PX,
      width: trayWidth + TRAY_MARGIN_PX * 2,
      height: packed.height + TRAY_MARGIN_PX * 2,
    },
    trayCellPx: packed.cellPx,
    traySlots: placeTraySlots(
      board.pieces,
      packed,
      trayWidth,
      packed.cellPx,
    ).map(({ x, y, size }) => ({
      x: slotsLeft + x,
      y: slotsTop + y,
      size,
    })),
  };
}

export function isOverTray({ tray }: BoardLayout, { x, y }: BoardPoint) {
  return (
    tray !== null &&
    x >= tray.x &&
    x <= tray.x + tray.width &&
    y >= tray.y &&
    y <= tray.y + tray.height
  );
}

/** 枠の底の四角。 */
export function getFrameFloorRect(
  { frame: { x, y, cellPx } }: BoardLayout,
  { rowCount, columnCount }: PackingPuzzleFrame,
): BoardRect {
  return { x, y, width: columnCount * cellPx, height: rowCount * cellPx };
}

export type PiecePlacement = BoardPoint & { cellPx: number };

/** ピースの外接する四角の左上と1マスの大きさ。手元では四角の中央に置く。 */
export function getPiecePlacement(
  layout: BoardLayout,
  shape: PackingPuzzleShape,
  pieceIndex: number,
  position: PackingPuzzleCell | null,
): PiecePlacement | null {
  if (position !== null) {
    return { ...getCellPoint(layout, position), cellPx: layout.frame.cellPx };
  }
  const { trayCellPx, traySlots } = layout;
  const slot = traySlots[pieceIndex];
  return slot === undefined
    ? null
    : {
        x: slot.x + (slot.size - shape.columnCount * trayCellPx) / 2,
        y: slot.y + (slot.size - shape.rowCount * trayCellPx) / 2,
        cellPx: trayCellPx,
      };
}

/** ピースのうち、外接する四角の中心にいちばん近い1マス。置いたピースは形の上でしか押せないので、押す所や着く所はここを指す。 */
export function getPieceCoreRect(
  { x, y, cellPx }: PiecePlacement,
  { cells, rowCount, columnCount }: PackingPuzzleShape,
): BoardRect {
  function getDistance({ row, column }: PackingPuzzleCell): number {
    return Math.hypot(row + 0.5 - rowCount / 2, column + 0.5 - columnCount / 2);
  }
  const { row, column } = cells.toSorted(
    (first, second) => getDistance(first) - getDistance(second),
  )[0]!;
  return {
    x: x + column * cellPx,
    y: y + row * cellPx,
    width: cellPx,
    height: cellPx,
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

/** タッチで運ぶピースの下端を、指の中心からこれだけ上に離す。指の太さの半分に当たる。 */
const FINGER_CLEARANCE_PX = 30;

/**
 * 運んでいるピースの外接する四角の左上。枠の大きさで描いたときに、つかんだ所がポインターの下に来る。
 * `lifted` なら、指で隠れないようピースの全体を指の上へ出す。
 */
export function getCarriedPiecePoint(
  { frame }: BoardLayout,
  { rowCount }: PackingPuzzleShape,
  grip: BoardPoint,
  pointer: BoardPoint,
  lifted: boolean,
): BoardPoint {
  return {
    x: pointer.x - grip.x * frame.cellPx,
    y: lifted
      ? pointer.y - FINGER_CLEARANCE_PX - rowCount * frame.cellPx
      : pointer.y - grip.y * frame.cellPx,
  };
}

export function getCellPoint(
  { frame }: BoardLayout,
  { row, column }: PackingPuzzleCell,
): BoardPoint {
  return {
    x: frame.x + column * frame.cellPx,
    y: frame.y + row * frame.cellPx,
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

/** 見えている位置からこの距離（枠の1マスを 1 とした長さ）までの、置ける所へ吸い付ける。 */
const LANDING_REACH_CELLS = 0.75;

/** 今離したら入るマス。届く所に置ける所が無ければ `null`。 */
export function findLandingCell(
  layout: BoardLayout,
  point: BoardPoint,
  canPlace: (cell: PackingPuzzleCell) => boolean,
): PackingPuzzleCell | null {
  const nearest = getNearestCell(layout, point);
  const candidates = [-1, 0, 1].flatMap((rowOffset) =>
    [-1, 0, 1].map((columnOffset) => {
      const cell = {
        row: nearest.row + rowOffset,
        column: nearest.column + columnOffset,
      };
      const { x, y } = getCellPoint(layout, cell);
      return {
        cell,
        distance: Math.hypot(point.x - x, point.y - y) / layout.frame.cellPx,
      };
    }),
  );
  return (
    candidates
      .filter(({ distance }) => distance <= LANDING_REACH_CELLS)
      .toSorted((first, second) => first.distance - second.distance)
      .find(({ cell }) => canPlace(cell))?.cell ?? null
  );
}
