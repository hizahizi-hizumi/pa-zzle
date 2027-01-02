import type { BoardArea } from "@/components/play-board-area";
import {
  getTangramPieceShape,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import {
  type DecimalPoint,
  type TangramPoint,
  type TangramPolygon,
  toDecimalPoint,
} from "@/games/tangram/puzzle/geometry";
import {
  countTangramTurns,
  getTangramPiecePolygon,
  getTangramPolygonCenter,
  isTangramPieceFlippable,
  TANGRAM_SMALL_LEG,
  type TangramPieceKind,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";

/** 盤面の左上を原点にした、px の点。 */
export type BoardPoint = { x: number; y: number };
export type BoardRect = BoardPoint & BoardArea;

/** 手元で1枚のピースを置く四角。どの向きに回しても中に収まる。 */
export type TraySlot = BoardPoint & { size: number };

/** 影と手元は同じ縮尺で描く。ピースの番号で引く `traySlots` には、手元に出さないピースの分が無い。 */
export type BoardLayout = {
  /** 影の座標の 1 を何 px で描くか。 */
  unitPx: number;
  /** 影の座標の原点。 */
  origin: BoardPoint;
  silhouette: BoardRect;
  traySlots: Partial<Record<number, TraySlot>>;
  /** 裏返すボタンの真ん中。裏返せるピースを手元に出さなければ `null`。 */
  flipButton: BoardPoint | null;
};

const SLOT_PADDING_PX = 3;
const SMALLEST_SLOT_PX = 44;
const SLOT_GAP_PX = 2;
const FLIP_BUTTON_SLOT_PX = 56;
const SILHOUETTE_TO_TRAY_GAP_PX = { below: 18, beside: 48 } as const;
/** 横に長い場所では、影の右に手元を置く。 */
const SIDE_BY_SIDE_ASPECT_RATIO = 1.1;
const LARGEST_SMALL_LEG_PX = 72;

type TrayItem = number | "flip";

const [largeA, largeB, medium, parallelogram, square, smallA, smallB] = [
  ...tangramPieces.keys(),
] as [number, number, number, number, number, number, number];

const trayRows = {
  below: [
    [largeA, largeB, medium],
    [parallelogram, "flip", square, smallA, smallB],
  ],
  beside: [
    [largeA, largeB],
    [medium, parallelogram, "flip"],
    [square, smallA, smallB],
  ],
} as const satisfies Record<string, readonly (readonly TrayItem[])[]>;

function listTrayRows(
  arrangement: keyof typeof trayRows,
  handPieces: readonly number[],
): TrayItem[][] {
  return trayRows[arrangement]
    .map((row: readonly TrayItem[]) =>
      row.filter((item) =>
        handPieces.includes(item === "flip" ? parallelogram : item),
      ),
    )
    .filter((row) => row.length > 0);
}

function measureBounds(points: readonly DecimalPoint[]): BoardRect {
  const left = Math.min(...points.map(({ x }) => x));
  const top = Math.min(...points.map(({ y }) => y));
  return {
    x: left,
    y: top,
    width: Math.max(...points.map(({ x }) => x)) - left,
    height: Math.max(...points.map(({ y }) => y)) - top,
  };
}

function measureLongestSpan(kind: TangramPieceKind): number {
  return Math.max(
    ...Array.from({ length: countTangramTurns(kind) }, (_, turn) => {
      const { width, height } = measureBounds(
        getTangramPiecePolygon(kind, { turn, flipped: false }).map(
          toDecimalPoint,
        ),
      );
      return Math.max(width, height);
    }),
  );
}

const longestSpans = tangramPieces.map(measureLongestSpan);

type PackedTray = BoardArea & {
  items: readonly (TraySlot & { item: TrayItem })[];
};

function getItemSize(item: TrayItem, unitPx: number): number {
  return item === "flip"
    ? FLIP_BUTTON_SLOT_PX
    : Math.max(
        SMALLEST_SLOT_PX,
        longestSpans[item]! * unitPx + SLOT_PADDING_PX * 2,
      );
}

function packTray(
  rows: readonly (readonly TrayItem[])[],
  unitPx: number,
): PackedTray {
  const measuredRows = rows.map((row) => {
    const sizes = row.map((item) => getItemSize(item, unitPx));
    return {
      row,
      sizes,
      width:
        sizes.reduce((sum, size) => sum + size, 0) +
        SLOT_GAP_PX * (row.length - 1),
      height: Math.max(...sizes),
    };
  });
  const width = Math.max(0, ...measuredRows.map((row) => row.width));
  const items: PackedTray["items"][number][] = [];
  let top = 0;
  for (const { row, sizes, ...measured } of measuredRows) {
    let left = (width - measured.width) / 2;
    row.forEach((item, index) => {
      const size = sizes[index]!;
      items.push({
        item,
        x: left,
        y: top + (measured.height - size) / 2,
        size,
      });
      left += size + SLOT_GAP_PX;
    });
    top += measured.height + SLOT_GAP_PX;
  }
  return { width, height: Math.max(0, top - SLOT_GAP_PX), items };
}

/** `fits` が小さい値で真、大きい値で偽になるとき、真になるいちばん大きい値に近い値。 */
function findLargest(
  maximum: number,
  fits: (value: number) => boolean,
): number {
  if (fits(maximum)) {
    return maximum;
  }
  let [low, high] = [0, maximum];
  for (let count = 0; count < 16; count += 1) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return low;
}

/**
 * 影と手元が場所に収まる、いちばん大きい縮尺で並べる。縦に長い場所では、手元を下の端に置き、影をその上の真ん中に置く。
 * `handPieces` は、手元に置き場所を作るピース。
 */
export function createBoardLayout(
  outline: TangramPolygon,
  area: BoardArea,
  handPieces: readonly number[] = [...tangramPieces.keys()],
): BoardLayout {
  const bounds = measureBounds(outline.map(toDecimalPoint));
  const sideBySide = area.width >= area.height * SIDE_BY_SIDE_ASPECT_RATIO;
  const arrangement = sideBySide ? "beside" : "below";
  const rows = listTrayRows(arrangement, handPieces);
  const gap = rows.length === 0 ? 0 : SILHOUETTE_TO_TRAY_GAP_PX[arrangement];

  const unitPx = findLargest(
    LARGEST_SMALL_LEG_PX / TANGRAM_SMALL_LEG,
    (value) => {
      const tray = packTray(rows, value);
      const [width, height] = [bounds.width * value, bounds.height * value];
      return sideBySide
        ? width + gap + tray.width <= area.width &&
            Math.max(height, tray.height) <= area.height
        : Math.max(width, tray.width) <= area.width &&
            height + gap + tray.height <= area.height;
    },
  );
  const tray = packTray(rows, unitPx);
  const [width, height] = [bounds.width * unitPx, bounds.height * unitPx];
  const silhouette = {
    x: (area.width - width - (sideBySide ? gap + tray.width : 0)) / 2,
    y: (area.height - height - (sideBySide ? 0 : gap + tray.height)) / 2,
    width,
    height,
  };
  const trayOrigin = sideBySide
    ? {
        x: silhouette.x + width + gap,
        y: (area.height - tray.height) / 2,
      }
    : { x: (area.width - tray.width) / 2, y: area.height - tray.height };
  const items = tray.items.map(({ item, x, y, size }) => ({
    item,
    slot: { x: trayOrigin.x + x, y: trayOrigin.y + y, size },
  }));
  const flipSlot = items.find(({ item }) => item === "flip")?.slot;
  return {
    unitPx,
    origin: {
      x: silhouette.x - bounds.x * unitPx,
      y: silhouette.y - bounds.y * unitPx,
    },
    silhouette,
    traySlots: Object.fromEntries(
      items.flatMap(({ item, slot }) =>
        item === "flip" ? [] : [[item, slot]],
      ),
    ),
    flipButton:
      flipSlot === undefined
        ? null
        : {
            x: flipSlot.x + flipSlot.size / 2,
            y: flipSlot.y + flipSlot.size / 2,
          },
  };
}

/** 小さい三角形の短い辺の長さに比例する分と、大きさによらない分。 */
export type ScaledLength = { legs: number; fixedPx: number };

/** 手元を影の下に置く並べ方で、影と手元がちょうど収まる場所の大きさ。幅は `widths` のうちいちばん長いもの。 */
export function measureBoardSize(
  outline: TangramPolygon,
  handPieces: readonly number[],
): { widths: readonly ScaledLength[]; height: ScaledLength } {
  const bounds = measureBounds(outline.map(toDecimalPoint));
  const rows = listTrayRows("below", handPieces).map((row) => {
    const pieces = row.filter((item) => item !== "flip");
    const spans = pieces.map((item) => longestSpans[item]! / TANGRAM_SMALL_LEG);
    return {
      width: {
        legs: spans.reduce((sum, span) => sum + span, 0),
        fixedPx:
          SLOT_PADDING_PX * 2 * pieces.length +
          FLIP_BUTTON_SLOT_PX * (row.length - pieces.length) +
          SLOT_GAP_PX * (row.length - 1),
      },
      heightLegs: Math.max(...spans),
    };
  });
  return {
    widths: [
      { legs: bounds.width / TANGRAM_SMALL_LEG, fixedPx: 0 },
      ...rows.map(({ width }) => width),
    ],
    height: {
      legs:
        bounds.height / TANGRAM_SMALL_LEG +
        rows.reduce((sum, { heightLegs }) => sum + heightLegs, 0),
      fixedPx:
        SILHOUETTE_TO_TRAY_GAP_PX.below +
        rows.length * SLOT_PADDING_PX * 2 +
        (rows.length - 1) * SLOT_GAP_PX,
    },
  };
}

export const flippablePieceIndex = tangramPieces.findIndex(
  isTangramPieceFlippable,
);

export function toBoardPoint(
  { origin, unitPx }: BoardLayout,
  { x, y }: DecimalPoint,
): BoardPoint {
  return { x: origin.x + x * unitPx, y: origin.y + y * unitPx };
}

export function toSilhouettePoint(
  { origin, unitPx }: BoardLayout,
  { x, y }: BoardPoint,
): DecimalPoint {
  return { x: (x - origin.x) / unitPx, y: (y - origin.y) / unitPx };
}

/** ピースの中心を原点にした、px の角。 */
export function getPieceCorners(
  { unitPx }: BoardLayout,
  shape: TangramPolygon,
): BoardPoint[] {
  const center = getTangramPolygonCenter(shape);
  return shape.map(toDecimalPoint).map(({ x, y }) => ({
    x: (x - center.x) * unitPx,
    y: (y - center.y) * unitPx,
  }));
}

/** `position` に置いたピースの中心。 */
export function getPlacedCenter(
  layout: BoardLayout,
  shape: TangramPolygon,
  position: TangramPoint,
): BoardPoint {
  const center = getTangramPolygonCenter(shape);
  const { x, y } = toDecimalPoint(position);
  return toBoardPoint(layout, { x: x + center.x, y: y + center.y });
}

/** ピースの中心を見せる所。手元では、形の端から端までが四角の真ん中に来るようにする。手元に置き場所の無いピースは `null`。 */
export function getPieceCenter(
  layout: BoardLayout,
  state: TangramState,
  pieceIndex: number,
): BoardPoint | null {
  const shape = getTangramPieceShape(state, pieceIndex);
  const position = state[pieceIndex]!.position;
  if (position !== null) {
    return getPlacedCenter(layout, shape, position);
  }
  const slot = layout.traySlots[pieceIndex];
  if (slot === undefined) {
    return null;
  }
  const { x, y, width, height } = measureBounds(getPieceCorners(layout, shape));
  return {
    x: slot.x + slot.size / 2 - x - width / 2,
    y: slot.y + slot.size / 2 - y - height / 2,
  };
}

/** `center` に中心を置いた形の、外接する四角。 */
export function getPieceBounds(
  layout: BoardLayout,
  shape: TangramPolygon,
  center: BoardPoint,
): BoardRect {
  const { x, y, width, height } = measureBounds(getPieceCorners(layout, shape));
  return { x: center.x + x, y: center.y + y, width, height };
}

/** 手元のピースは間が空いているので、どのピースも同じだけ、形の外まで受ける所を広げる。 */
const HAND_TOUCH_MARGIN_PX = 10;

/** 影の上では隣のピースと詰まるので、押し外しやすい小さいピースほど広げる。 */
const placedTouchMarginsPx: Record<TangramPieceKind, number> = {
  "large-triangle": 0,
  "medium-triangle": 0,
  parallelogram: 4,
  square: 4,
  "small-triangle": 8,
};

/** へこみの無い多角形の縁までの距離。中にあれば負にする。 */
function getSignedDistance(
  corners: readonly BoardPoint[],
  { x, y }: BoardPoint,
): number {
  let inside = true;
  let nearest = Number.POSITIVE_INFINITY;
  corners.forEach((start, index) => {
    const end = corners[(index + 1) % corners.length]!;
    const [edgeX, edgeY] = [end.x - start.x, end.y - start.y];
    const [fromX, fromY] = [x - start.x, y - start.y];
    if (edgeX * fromY - edgeY * fromX < 0) {
      inside = false;
    }
    const along = Math.min(
      1,
      Math.max(
        0,
        (fromX * edgeX + fromY * edgeY) / (edgeX * edgeX + edgeY * edgeY),
      ),
    );
    nearest = Math.min(
      nearest,
      Math.hypot(fromX - edgeX * along, fromY - edgeY * along),
    );
  });
  return inside ? -nearest : nearest;
}

/** 形の外まで、どれだけ離れた所を受けるか。 */
export function getTouchMarginPx(pieceIndex: number, inHand: boolean): number {
  return inHand
    ? HAND_TOUCH_MARGIN_PX
    : placedTouchMarginsPx[tangramPieces[pieceIndex]!];
}

/** その点で受けるピース。受ける所を広げた形のうち、いちばん近いもので受ける。 */
export function findPieceAt(
  layout: BoardLayout,
  state: TangramState,
  point: BoardPoint,
): number | null {
  let found: { pieceIndex: number; distance: number } | null = null;
  for (const [pieceIndex, { position }] of state.entries()) {
    const center = getPieceCenter(layout, state, pieceIndex);
    if (center === null) {
      continue;
    }
    const corners = getPieceCorners(
      layout,
      getTangramPieceShape(state, pieceIndex),
    );
    const distance =
      getSignedDistance(corners, {
        x: point.x - center.x,
        y: point.y - center.y,
      }) - getTouchMarginPx(pieceIndex, position === null);
    if (distance <= 0 && (found === null || distance < found.distance)) {
      found = { pieceIndex, distance };
    }
  }
  return found?.pieceIndex ?? null;
}

/** 持ち上げきったピースの下端を、指の中心からこれだけ上に離す。指の太さの半分に当たる。 */
const FINGER_CLEARANCE_PX = 30;
/** 指がつかんだ所からこれだけ離れると、持ち上げきる。 */
export const FULL_LIFT_REACH_PX = 120;

/**
 * 運んでいるピースの中心。つかんだ所がポインターの下に来る。`grip` はピースの中心から見た、つかんだ所。
 * 指で運ぶときは、つかんだ瞬間に跳ねないよう、つかんだ所から離れたいちばん長い距離 `liftReachPx` に合わせて、指で隠れない
 * 高さまで少しずつ持ち上げる。マウスでは 0 を渡す。
 */
export function getCarriedCenter(
  layout: BoardLayout,
  shape: TangramPolygon,
  grip: BoardPoint,
  pointer: BoardPoint,
  liftReachPx: number,
): BoardPoint {
  const { y, height } = measureBounds(getPieceCorners(layout, shape));
  const fullLift = FINGER_CLEARANCE_PX + y + height - grip.y;
  return {
    x: pointer.x - grip.x,
    y:
      pointer.y -
      grip.y -
      fullLift * Math.min(1, liftReachPx / FULL_LIFT_REACH_PX),
  };
}

function toPathData(points: readonly BoardPoint[]): string {
  return `M${points
    .map(({ x, y }) => `${x.toFixed(3)} ${y.toFixed(3)}`)
    .join("L")}Z`;
}

/** 影の輪郭。盤面の左上を原点にした px で描く。 */
export function createOutlinePath(
  layout: BoardLayout,
  outline: TangramPolygon,
): string {
  return toPathData(
    outline.map((point) => toBoardPoint(layout, toDecimalPoint(point))),
  );
}

/** 隣り合うピースの境目が見えるよう、面をピースの縁からこれだけ内側に描く。 */
const PIECE_FACE_INSET_PX = 0.75;

/** ピースの面。ピースの中心を原点にした px で描く。 */
export function createPieceFacePath(
  layout: BoardLayout,
  shape: TangramPolygon,
): string {
  const corners = getPieceCorners(layout, shape);
  return toPathData(
    corners.map((corner, index) => {
      const previous = corners[(index + corners.length - 1) % corners.length]!;
      const next = corners[(index + 1) % corners.length]!;
      const toPrevious = getUnitVector(corner, previous);
      const toNext = getUnitVector(corner, next);
      const sine = Math.abs(toPrevious.x * toNext.y - toPrevious.y * toNext.x);
      return {
        x: corner.x + ((toPrevious.x + toNext.x) / sine) * PIECE_FACE_INSET_PX,
        y: corner.y + ((toPrevious.y + toNext.y) / sine) * PIECE_FACE_INSET_PX,
      };
    }),
  );
}

function getUnitVector(from: BoardPoint, to: BoardPoint): BoardPoint {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
}
