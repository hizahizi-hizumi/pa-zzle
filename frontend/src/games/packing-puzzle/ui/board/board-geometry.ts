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

/** 枠の外側の縁の太さ（枠の1マスを 1 とした長さ）。 */
export const FRAME_RIM_CELLS = 0.26;
/** 缶と蓋の角の丸み（枠の1マスを 1 とした長さ）。 */
export const TIN_CORNER_RADIUS_CELLS = 0.34;

const FRAME_TO_TRAY_GAP_PX = 14;
/** 手元の天板の縁と、四角までの余白を合わせた幅。 */
const TRAY_RIM_PX = 8;
const TRAY_SLOT_GAP_PX = 2;
const TRAY_SLOT_PADDING_PX = 3;
const TRAY_SLOT_MINIMUM_SIZE_PX = 44;
const FRAME_CELL_MAXIMUM_PX = 84;

/** 幅が高さのこの倍率より広ければ、枠の右に手元を置く。 */
const SIDE_BY_SIDE_ASPECT_RATIO = 1.2;

/** 手元の1マスを枠の1マスのこの割合より小さくせず、足りなければ枠を縮めて手元へ場所を譲る。 */
const TRAY_CELL_MINIMUM_RATIO = 0.45;
/** 手元のピースを枠のピースより小さく見せ、まだ置いていないと分かるようにする上限。 */
const TRAY_CELL_MAXIMUM_RATIO = 0.7;
const CELL_SEARCH_STEP_PX = 0.5;

/** 長さはどれも px。座標は盤面の部品（枠と手元の全体）の左上を原点とする。 */
export type BoardArea = { width: number; height: number };

export type BoardPoint = { x: number; y: number };

export type TraySlot = BoardPoint & { size: number };

export type BoardRect = BoardPoint & BoardArea;

export function getRectCenter({ x, y, width, height }: BoardRect): BoardPoint {
  return { x: x + width / 2, y: y + height / 2 };
}

/** `frame` は左上のマスの角の座標、`tray` は天板の外形。`traySlots` は `pieces` と同じ並び。 */
export type BoardLayout = {
  frame: BoardPoint & { cellPx: number };
  tray: BoardRect | null;
  trayCellPx: number;
  traySlots: readonly TraySlot[];
};

type PackedTray = {
  height: number;
  slots: readonly TraySlot[];
};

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
  const innerWidth = width - TRAY_RIM_PX * 2;
  const innerHeight = height - TRAY_RIM_PX * 2;
  for (
    let cellPx = frameCellPx * TRAY_CELL_MAXIMUM_RATIO;
    cellPx >= frameCellPx * TRAY_CELL_MINIMUM_RATIO;
    cellPx -= CELL_SEARCH_STEP_PX
  ) {
    const tray = packTray(pieces, order, innerWidth, cellPx);
    if (tray !== null && tray.height <= innerHeight) {
      return { ...tray, cellPx };
    }
  }
  return null;
}

function createFrameOnlyLayout(
  { frame }: PackingPuzzleBoard,
  area: BoardArea,
): BoardLayout {
  const columnSpan = frame.columnCount + FRAME_RIM_CELLS * 2;
  const rowSpan = frame.rowCount + FRAME_RIM_CELLS * 2;
  const cellPx = Math.min(
    FRAME_CELL_MAXIMUM_PX,
    area.width / columnSpan,
    area.height / rowSpan,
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

/**
 * 縦長の場所では枠の下に、横長の場所では枠の右に手元を置く。手元が `TRAY_CELL_MINIMUM_RATIO` を保てる範囲で、枠をいちばん大きくする。
 * `showsTray` が `false` なら手元の場所を取らない。
 */
export function createBoardLayout(
  board: PackingPuzzleBoard,
  area: BoardArea,
  showsTray: boolean,
): BoardLayout {
  const frameOnly = createFrameOnlyLayout(board, area);
  if (!showsTray) {
    return frameOnly;
  }

  const { frame, pieces } = board;
  const columnSpan = frame.columnCount + FRAME_RIM_CELLS * 2;
  const rowSpan = frame.rowCount + FRAME_RIM_CELLS * 2;
  const order = listTrayOrder(pieces);
  const sideBySide = area.width >= area.height * SIDE_BY_SIDE_ASPECT_RATIO;
  for (
    let { cellPx } = frameOnly.frame;
    cellPx > CELL_SEARCH_STEP_PX;
    cellPx -= CELL_SEARCH_STEP_PX
  ) {
    const frameWidth = columnSpan * cellPx;
    const frameHeight = rowSpan * cellPx;
    const trayArea = sideBySide
      ? {
          width: Math.min(
            frameWidth,
            area.width - frameWidth - FRAME_TO_TRAY_GAP_PX * 2,
          ),
          height: area.height,
        }
      : {
          width: area.width,
          height: area.height - frameHeight - FRAME_TO_TRAY_GAP_PX,
        };
    const packed = findLargestTray(pieces, order, trayArea, cellPx);
    if (packed === null) {
      continue;
    }

    const trayHeight = packed.height + TRAY_RIM_PX * 2;
    const totalWidth = sideBySide
      ? frameWidth + FRAME_TO_TRAY_GAP_PX * 2 + trayArea.width
      : frameWidth;
    const totalHeight = sideBySide
      ? frameHeight
      : frameHeight + FRAME_TO_TRAY_GAP_PX + trayHeight;
    const frameLeft = (area.width - totalWidth) / 2;
    const frameTop = (area.height - totalHeight) / 2;
    const tray = {
      x: sideBySide ? frameLeft + frameWidth + FRAME_TO_TRAY_GAP_PX * 2 : 0,
      y: sideBySide
        ? (area.height - trayHeight) / 2
        : frameTop + frameHeight + FRAME_TO_TRAY_GAP_PX,
      width: trayArea.width,
      height: trayHeight,
    };
    return {
      frame: {
        x: frameLeft + FRAME_RIM_CELLS * cellPx,
        y: frameTop + FRAME_RIM_CELLS * cellPx,
        cellPx,
      },
      tray,
      trayCellPx: packed.cellPx,
      traySlots: packed.slots.map(({ x, y, size }) => ({
        x: tray.x + TRAY_RIM_PX + x,
        y: tray.y + TRAY_RIM_PX + y,
        size,
      })),
    };
  }
  return frameOnly;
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

/** 縁まで含めた缶の外形。 */
export function getTinRect(
  { frame }: BoardLayout,
  { rowCount, columnCount }: PackingPuzzleFrame,
): BoardRect {
  const rimPx = FRAME_RIM_CELLS * frame.cellPx;
  return {
    x: frame.x - rimPx,
    y: frame.y - rimPx,
    width: columnCount * frame.cellPx + rimPx * 2,
    height: rowCount * frame.cellPx + rimPx * 2,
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
