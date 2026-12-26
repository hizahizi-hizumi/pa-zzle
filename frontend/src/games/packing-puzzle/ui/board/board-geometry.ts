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
import { COOKIE_WAVE_DEPTH_CELLS } from "@/games/packing-puzzle/ui/board/cell-outline";

/** スマホの画面での盤面の大きさと寸法（px）。ほかの大きさでは `getDimensionScale` の比率で決める。 */
const REFERENCE_AREA = { width: 361, height: 535 } as const;
const REFERENCE_FRAME_CELL_PX = 48;
const REFERENCE_TIN_WALL_PX = 7;
/** 缶の壁の内側から、クッキーの縁の波の山まで。 */
const REFERENCE_TIN_CLEARANCE_PX = 0.65;
const REFERENCE_FRAME_TO_TRAY_GAP_PX = 18;

/** 手元として受ける所を、並べた四角の外へ広げる幅。 */
const TRAY_MARGIN_PX = 8;
const TRAY_SLOT_GAP_PX = 2;
/** 四角の中で、いちばん長い向きのピースの縁の波の周りに空ける幅。 */
export const TRAY_SLOT_PADDING_PX = 3;
const TRAY_SLOT_MINIMUM_SIZE_PX = 44;
const FRAME_CELL_MAXIMUM_PX = 84;

/** 幅が高さのこの倍率より広ければ、枠の右に手元を置く。 */
const SIDE_BY_SIDE_ASPECT_RATIO = 1.2;

/** 枠の右に置く手元の幅の、缶の幅に対する上限。 */
const SIDE_TRAY_MAXIMUM_WIDTH_RATIO = 1.12;

/** 手元の1マスの大きさを決めるとき、枠の1マスのこの割合より小さくせず、足りなければ枠を縮めて手元へ場所を譲る。 */
const TRAY_CELL_MINIMUM_RATIO = 0.465;
/** 手元のピースを枠のピースより小さく見せ、まだ置いていないと分かるようにする上限。 */
const TRAY_CELL_MAXIMUM_RATIO = 0.7;
const CELL_SEARCH_STEP_PX = 0.1;

/** 遊び方の図のように、スマホの盤面より小さい所に描く枠の、マスの端から缶の外側まで（枠の1マスを 1 とした長さ）。 */
export const FIGURE_FRAME_INSET_CELLS =
  COOKIE_WAVE_DEPTH_CELLS +
  (REFERENCE_TIN_WALL_PX + REFERENCE_TIN_CLEARANCE_PX) /
    REFERENCE_FRAME_CELL_PX;
/** 同じ所に描く枠と手元の間（枠の1マスを 1 とした長さ）。 */
export const FIGURE_FRAME_TO_TRAY_GAP_CELLS =
  REFERENCE_FRAME_TO_TRAY_GAP_PX / REFERENCE_FRAME_CELL_PX;

/** 長さはどれも px。座標は盤面の部品（枠と手元の全体）の左上を原点とする。 */
export type BoardArea = { width: number; height: number };

export type BoardPoint = { x: number; y: number };

export type TraySlot = BoardPoint & { size: number };

export type BoardRect = BoardPoint & BoardArea;

export function getRectCenter({ x, y, width, height }: BoardRect): BoardPoint {
  return { x: x + width / 2, y: y + height / 2 };
}

/**
 * `frame` は左上のマスの角の座標、`tray` は手元として受ける所。`traySlots` は `pieces` と同じ並び。`scale` は、スマホの画面での
 * 寸法に掛ける比率。
 */
export type BoardLayout = {
  frame: BoardPoint & { cellPx: number };
  scale: number;
  tray: BoardRect | null;
  trayCellPx: number;
  traySlots: readonly TraySlot[];
};

type PackedTray = {
  height: number;
  slots: readonly TraySlot[];
};

/** 盤面の広さに合わせる。広さに比べてマスが大きい図では、マスの大きさに合わせる。 */
function getDimensionScale(area: BoardArea, cellPx: number): number {
  return Math.max(getAreaScale(area), cellPx / REFERENCE_FRAME_CELL_PX);
}

function getAreaScale({ width, height }: BoardArea): number {
  return Math.min(width / REFERENCE_AREA.width, height / REFERENCE_AREA.height);
}

/** 枠のマスの端から缶の壁の内側まで。 */
function getTinFloorMargin(cellPx: number, scale: number): number {
  return cellPx * COOKIE_WAVE_DEPTH_CELLS + REFERENCE_TIN_CLEARANCE_PX * scale;
}

/** 枠のマスの端から缶の外側まで。 */
function getFrameInset(cellPx: number, scale: number): number {
  return getTinFloorMargin(cellPx, scale) + REFERENCE_TIN_WALL_PX * scale;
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

type TraySlotSize = { pieceIndex: number; size: number };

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

/** 長い順に左から並べて段に分け、段ごとに四角の左右を同じだけ空ける。 */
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
          COOKIE_WAVE_DEPTH_CELLS * 2) *
          cellPx +
          TRAY_SLOT_PADDING_PX * 2,
      ),
    })),
    width,
  );
  if (rows === null) {
    return null;
  }

  const slots = new Array<TraySlot>(pieces.length);
  let y = 0;
  for (const row of rows) {
    const rowHeight = Math.max(...row.map(({ size }) => size));
    const spacing =
      (width - row.reduce((sum, { size }) => sum + size, 0)) / row.length;
    let x = spacing / 2;
    for (const { pieceIndex, size } of row) {
      slots[pieceIndex] = { x, y: y + (rowHeight - size) / 2, size };
      x += size + spacing;
    }
    y += rowHeight + TRAY_SLOT_GAP_PX;
  }
  return { height: Math.max(0, y - TRAY_SLOT_GAP_PX), slots };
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

function measureTin(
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

/** 缶が `length` に収まるいちばん大きいマス。缶の壁の太さは `getDimensionScale` の比率で変わるので、両方の比率で求めて小さい方を採る。 */
function getLargestCellPx(
  cellCount: number,
  length: number,
  areaScale: number,
): number {
  const fixedInsetPx = REFERENCE_TIN_WALL_PX + REFERENCE_TIN_CLEARANCE_PX;
  return Math.min(
    (length - fixedInsetPx * areaScale * 2) /
      (cellCount + COOKIE_WAVE_DEPTH_CELLS * 2),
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
    scale: cellPx / REFERENCE_FRAME_CELL_PX,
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
    const tin = measureTin(frame, cellPx, scale);
    const gap = REFERENCE_FRAME_TO_TRAY_GAP_PX * scale;
    const trayArea = sideBySide
      ? {
          width: Math.min(
            tin.width * SIDE_TRAY_MAXIMUM_WIDTH_RATIO,
            area.width - tin.width - gap,
          ),
          height: area.height,
        }
      : { width: area.width, height: area.height - tin.height - gap };
    const packed = findLargestTray(pieces, order, trayArea, {
      minimum: getMinimumTrayCellPx(cellPx),
      maximum: cellPx * TRAY_CELL_MAXIMUM_RATIO,
    });
    if (packed !== null) {
      return { cellPx, scale, tin, gap, trayWidth: trayArea.width, packed };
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
  const { cellPx, scale, tin, gap, trayWidth, packed } =
    findLargestArrangement({
      board,
      area,
      sideBySide,
      getMinimumTrayCellPx: () => balanced.packed.cellPx,
    }) ?? balanced;

  const totalWidth = sideBySide ? tin.width + gap + trayWidth : tin.width;
  const totalHeight = sideBySide
    ? tin.height
    : tin.height + gap + packed.height;
  const tinLeft = (area.width - totalWidth) / 2;
  const tinTop = (area.height - totalHeight) / 2;
  const inset = getFrameInset(cellPx, scale);
  const slotsLeft = sideBySide ? tinLeft + tin.width + gap : 0;
  const slotsTop = sideBySide
    ? (area.height - packed.height) / 2
    : tinTop + tin.height + gap;
  return {
    frame: { x: tinLeft + inset, y: tinTop + inset, cellPx },
    scale,
    tray: {
      x: slotsLeft - TRAY_MARGIN_PX,
      y: slotsTop - TRAY_MARGIN_PX,
      width: trayWidth + TRAY_MARGIN_PX * 2,
      height: packed.height + TRAY_MARGIN_PX * 2,
    },
    trayCellPx: packed.cellPx,
    traySlots: packed.slots.map(({ x, y, size }) => ({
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

type TinGeometry = {
  /** 壁まで含めた缶の外形。 */
  rect: BoardRect;
  wall: number;
  /** 缶の壁の内側から、枠のマスの端まで。 */
  floorMargin: number;
  cornerRadius: number;
  floorCornerRadius: number;
  /** 壁の上に入れる細い線の、缶の外側からの距離。 */
  lipInset: number;
  lipCornerRadius: number;
};

export function getTinGeometry(
  { frame: { x, y, cellPx }, scale }: BoardLayout,
  frame: PackingPuzzleFrame,
): TinGeometry {
  const inset = getFrameInset(cellPx, scale);
  return {
    rect: { x: x - inset, y: y - inset, ...measureTin(frame, cellPx, scale) },
    wall: REFERENCE_TIN_WALL_PX * scale,
    floorMargin: getTinFloorMargin(cellPx, scale),
    cornerRadius: 10 * scale,
    floorCornerRadius: 3 * scale,
    lipInset: 3 * scale,
    lipCornerRadius: 7 * scale,
  };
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
