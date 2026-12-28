import { playFigureProportions } from "@/components/play-figure-proportions";
import {
  type BridgesBoard,
  type BridgesDirection,
  type BridgesIsland,
  findBridgesEdgeToward,
  getBridgesNetwork,
} from "@/games/bridges/puzzle/board";
import type { BridgeCount } from "@/games/bridges/puzzle/state";

/** マス幅を1とし、左上のマスの左上の角を原点とする盤面座標。 */
export type BoardPoint = { x: number; y: number };

export const ISLAND_RADIUS = playFigureProportions.largestDiscRadius;

/** 画面端からのタッチがブラウザの戻る操作に取られないよう、外周の島を端から離す。 */
export const BOARD_MARGIN = 0.4;

export const WIDE_BOARD_MARGIN = 0.2;
const WIDE_BOARD_SIDE = 9;

export type BoardView = {
  board: BridgesBoard;
  margin: number;
  width: number;
  height: number;
};

export function createBoardView(board: BridgesBoard): BoardView {
  const margin =
    Math.max(board.width, board.height) >= WIDE_BOARD_SIDE
      ? WIDE_BOARD_MARGIN
      : BOARD_MARGIN;
  return {
    board,
    margin,
    width: board.width + 2 * margin,
    height: board.height + 2 * margin,
  };
}

const PHONE_BOARD_SIDE = 345;
const SMALLEST_FULL_WIDTH_BOARD_SIDE = 7;

/** 島から島までの外側の縁の幅。マス幅を1とする。 */
export function getIslandSpan({ width, height }: BridgesBoard): number {
  return Math.max(width, height) - 1 + 2 * ISLAND_RADIUS;
}

/** スマートフォンの画面でのマス幅。小さい図では、7マスの盤面のマス幅にそろえる。 */
export function getPhoneCellSize(board: BridgesBoard): number {
  const smallestSpan = SMALLEST_FULL_WIDTH_BOARD_SIDE - 1 + 2 * ISLAND_RADIUS;
  return PHONE_BOARD_SIDE / Math.max(getIslandSpan(board), smallestSpan);
}

export type BoardFrame = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export function toViewPoint(
  { margin }: BoardView,
  { x, y }: BoardPoint,
): BoardPoint {
  return { x: x + margin, y: y + margin };
}

export function toBoardPoint(
  view: BoardView,
  frame: BoardFrame,
  clientX: number,
  clientY: number,
): BoardPoint {
  const viewX = ((clientX - frame.left) / frame.width) * view.width;
  const viewY = ((clientY - frame.top) / frame.height) * view.height;
  return {
    x: viewX - view.margin,
    y: viewY - view.margin,
  };
}

export function getIslandCenter(island: BridgesIsland): BoardPoint {
  return { x: island.column + 0.5, y: island.row + 0.5 };
}

export type BoardSegment = { start: BoardPoint; end: BoardPoint };

/** 橋は島の陸の下に描くので、線分の端は陸に隠れる。 */
export function getEdgeViewSegment(
  view: BoardView,
  edge: number,
): BoardSegment {
  const { from, to } = getBridgesNetwork(view.board).edges[edge]!;
  return {
    start: toViewPoint(view, getIslandCenter(view.board.islands[from]!)),
    end: toViewPoint(view, getIslandCenter(view.board.islands[to]!)),
  };
}

export type BoardRect = { x: number; y: number; width: number; height: number };

const EDGE_BAND_WIDTH = 0.5;

function getBand(
  fromCenter: BoardPoint,
  toCenter: BoardPoint,
  { thickness, endInset }: { thickness: number; endInset: number },
): BoardRect {
  const half = thickness / 2;
  return fromCenter.y === toCenter.y
    ? {
        x: fromCenter.x + endInset,
        y: fromCenter.y - half,
        width: toCenter.x - fromCenter.x - 2 * endInset,
        height: thickness,
      }
    : {
        x: fromCenter.x - half,
        y: fromCenter.y + endInset,
        width: thickness,
        height: toCenter.y - fromCenter.y - 2 * endInset,
      };
}

export function isPointInEdgeBand(
  board: BridgesBoard,
  edge: number,
  { x, y }: BoardPoint,
): boolean {
  const { from, to } = getBridgesNetwork(board).edges[edge]!;
  const band = getBand(
    getIslandCenter(board.islands[from]!),
    getIslandCenter(board.islands[to]!),
    { thickness: LINE_HIT_HALF_WIDTH * 2, endInset: LINE_HIT_END_INSET },
  );
  return (
    x >= band.x &&
    x <= band.x + band.width &&
    y >= band.y &&
    y <= band.y + band.height
  );
}

export function getEdgeViewBand(view: BoardView, edge: number): BoardRect {
  const { start, end } = getEdgeViewSegment(view, edge);
  return getBand(start, end, {
    thickness: EDGE_BAND_WIDTH,
    endInset: ISLAND_RADIUS,
  });
}

export function getIslandViewRect(view: BoardView, island: number): BoardRect {
  const { x, y } = toViewPoint(
    view,
    getIslandCenter(view.board.islands[island]!),
  );
  return {
    x: x - ISLAND_RADIUS,
    y: y - ISLAND_RADIUS,
    width: ISLAND_RADIUS * 2,
    height: ISLAND_RADIUS * 2,
  };
}

export function getBridgeLineOffsets(
  count: BridgeCount,
  spacing: number,
): readonly number[] {
  if (count === 0) return [];
  return count === 1 ? [0] : [-spacing / 2, spacing / 2];
}

export type BoardTarget =
  | { kind: "island"; island: number }
  | { kind: "edge"; edge: number }
  | { kind: "ambiguous"; ascendingEdges: readonly [number, number] };

export const ISLAND_HIT_RADIUS = 0.5;

export const LINE_HIT_HALF_WIDTH = 0.5;

/** 島の丸より広く取り、丸のすぐ外を押した手を、線ではなく島への手として受ける。 */
const LINE_HIT_END_INSET = 0.46;

export const AMBIGUOUS_DISTANCE_GAP = 0.2;

const pointTolerance = 1e-9;

function distanceToIsland(
  board: BridgesBoard,
  island: number,
  point: BoardPoint,
): number {
  const center = getIslandCenter(board.islands[island]!);
  return Math.hypot(point.x - center.x, point.y - center.y);
}

function findIslandNear(
  board: BridgesBoard,
  point: BoardPoint,
  islands: readonly number[] = board.islands.map((_, index) => index),
): number | null {
  let nearest: number | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const index of islands) {
    const distance = distanceToIsland(board, index, point);
    if (
      distance <= ISLAND_HIT_RADIUS + pointTolerance &&
      distance < nearestDistance
    ) {
      nearest = index;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function listLinesInRange(
  board: BridgesBoard,
  point: BoardPoint,
): { edge: number; distance: number }[] {
  return getBridgesNetwork(board)
    .edges.flatMap(({ from, to, orientation }, edge) => {
      const start = getIslandCenter(board.islands[from]!);
      const end = getIslandCenter(board.islands[to]!);
      const [along, across, low, high, line] =
        orientation === "horizontal"
          ? [point.x, point.y, start.x, end.x, start.y]
          : [point.y, point.x, start.y, end.y, start.x];
      const distance = Math.abs(across - line);
      return low < along &&
        along < high &&
        distance <= LINE_HIT_HALF_WIDTH + pointTolerance
        ? [{ edge, distance }]
        : [];
    })
    .sort(
      (left, right) => left.distance - right.distance || left.edge - right.edge,
    );
}

/** 交わる別の橋に阻まれていても辺をそのまま返す（架けようとして阻まれたことを盤面で返す）。 */
export function findBoardTarget(
  board: BridgesBoard,
  point: BoardPoint,
): BoardTarget | null {
  const island = findIslandNear(board, point);
  if (island !== null) {
    return { kind: "island", island };
  }
  const [nearest, second] = listLinesInRange(board, point);
  if (nearest === undefined) {
    return null;
  }
  if (
    second !== undefined &&
    second.distance - nearest.distance < AMBIGUOUS_DISTANCE_GAP
  ) {
    const [first, last] = [nearest.edge, second.edge].sort(
      (left, right) => left - right,
    );
    return { kind: "ambiguous", ascendingEdges: [first!, last!] };
  }
  return { kind: "edge", edge: nearest.edge };
}

export function isPointOnIsland(
  board: BridgesBoard,
  island: number,
  point: BoardPoint,
): boolean {
  return findIslandNear(board, point, [island]) !== null;
}

function listNeighbors(
  board: BridgesBoard,
  island: number,
): { neighbor: number; edge: number }[] {
  const { edges, islandEdges } = getBridgesNetwork(board);
  return islandEdges[island]!.map((edge) => {
    const { from, to } = edges[edge]!;
    return { neighbor: from === island ? to : from, edge };
  });
}

export function findEdgeBetween(
  board: BridgesBoard,
  island: number,
  other: number,
): number | null {
  return (
    listNeighbors(board, island).find(({ neighbor }) => neighbor === other)
      ?.edge ?? null
  );
}

const DRAG_ANGLE_TOLERANCE = (25 * Math.PI) / 180;

const DRAG_LANDING_REACH = 0.7;

export type DragAim = { edge: number; cyclesOnRelease: boolean };

export function findDragAim(
  board: BridgesBoard,
  island: number,
  point: BoardPoint,
): DragAim | null {
  const center = getIslandCenter(board.islands[island]!);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  if (Math.hypot(dx, dy) <= ISLAND_HIT_RADIUS) {
    return null;
  }
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const along = horizontal ? Math.abs(dx) : Math.abs(dy);
  const across = horizontal ? Math.abs(dy) : Math.abs(dx);
  if (Math.atan2(across, along) > DRAG_ANGLE_TOLERANCE) {
    return null;
  }
  const direction: BridgesDirection = horizontal
    ? dx > 0
      ? "right"
      : "left"
    : dy > 0
      ? "down"
      : "up";
  const edge = findBridgesEdgeToward(board, island, direction);
  if (edge === null) {
    return null;
  }
  const { from, to } = getBridgesNetwork(board).edges[edge]!;
  const target = getIslandCenter(board.islands[from === island ? to : from]!);
  const span = Math.hypot(target.x - center.x, target.y - center.y);
  return {
    edge,
    cyclesOnRelease:
      along >= span - DRAG_LANDING_REACH && across <= DRAG_LANDING_REACH,
  };
}

const directionVectors = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
} as const satisfies Record<BridgesDirection, BoardPoint>;

export function findIslandToward(
  board: BridgesBoard,
  island: number,
  direction: BridgesDirection,
): number | null {
  const edge = findBridgesEdgeToward(board, island, direction);
  if (edge !== null) {
    const { from, to } = getBridgesNetwork(board).edges[edge]!;
    return from === island ? to : from;
  }
  const origin = board.islands[island]!;
  const vector = directionVectors[direction];
  let best: number | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const [index, other] of board.islands.entries()) {
    const dx = other.column - origin.column;
    const dy = other.row - origin.row;
    const along = dx * vector.x + dy * vector.y;
    if (along <= 0) {
      continue;
    }
    const score = along + 2 * Math.abs(dx * vector.y + dy * vector.x);
    if (score < bestScore) {
      best = index;
      bestScore = score;
    }
  }
  return best;
}
