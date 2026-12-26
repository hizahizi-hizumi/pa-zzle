import {
  getHakoiriMusumeCellPosition,
  type HakoiriMusumeCellPosition,
  type HakoiriMusumeExitSide,
  type HakoiriMusumeGoal,
  type HakoiriMusumeLayout,
  type HakoiriMusumePieceShape,
} from "@/games/hakoiri-musume/puzzle/board";

/** 箱と駒の寸法を決めるときの、1マスの大きさと、縁までの箱の幅の上限（px）。この大きさのスマホの画面で描いた寸法を、ほかの大きさでも比率で保つ。 */
const REFERENCE_MAX_CELL_PX = 75.2;
const REFERENCE_CELLS_HEIGHT_PX = 376;
const REFERENCE_BOX_WIDTH_PX = 345;

const REFERENCE_RIM_PX = 7;
const REFERENCE_PASSAGE_PX = 15;
const REFERENCE_PIECE_GAP_PX = 1.5;
const REFERENCE_PIECE_CORNER_RADIUS_PX = 2;

/** 箱の外形を決める盤の作り。出口のある辺は、延ばした床の分だけ外形が広い。 */
export type HakoiriMusumeBoxLayout = Pick<
  HakoiriMusumeLayout,
  "columns" | "rows" | "goals"
>;

function hasExitOn(
  { goals }: HakoiriMusumeBoxLayout,
  ...sides: readonly HakoiriMusumeExitSide[]
): boolean {
  return goals.some((goal) => sides.includes(goal.exitSide));
}

/** 箱と駒の寸法（マス幅を 1 とする）。マスの多い盤でも縁や隙間が細らないよう、マス幅が小さい盤ほど値を大きくする。 */
type HakoiriMusumeBoxDimensions = {
  /** 箱の縁の太さ。 */
  rim: number;
  /** 出口で、箱の床と両側の縁を、縁の外の面からさらに外へ延ばす長さ。 */
  passage: number;
  /** 隣り合う駒の間にあける隙間の半分。 */
  pieceGap: number;
  /** 駒の角の丸みの半径。 */
  pieceCornerRadius: number;
  /** 寸法を決めた大きさの画面での 1px。 */
  pixel: number;
};

export function getBoxDimensions(
  layout: HakoiriMusumeBoxLayout,
): HakoiriMusumeBoxDimensions {
  const cellPx = Math.min(
    REFERENCE_MAX_CELL_PX,
    REFERENCE_CELLS_HEIGHT_PX / layout.rows,
    (REFERENCE_BOX_WIDTH_PX - REFERENCE_RIM_PX * 2) / layout.columns,
  );
  return {
    rim: REFERENCE_RIM_PX / cellPx,
    passage: REFERENCE_PASSAGE_PX / cellPx,
    pieceGap: REFERENCE_PIECE_GAP_PX / cellPx,
    pieceCornerRadius: REFERENCE_PIECE_CORNER_RADIUS_PX / cellPx,
    pixel: 1 / cellPx,
  };
}

/** 箱の外形の端から、箱の中のマスまでの幅（マス幅を 1 とする）。 */
function getBoxMargins(layout: HakoiriMusumeBoxLayout) {
  const { rim, passage } = getBoxDimensions(layout);
  return {
    // 横の出口は、箱が画面の中央からずれないよう、反対の辺も同じ幅にする。
    side: rim + (hasExitOn(layout, "left", "right") ? passage : 0),
    top: rim + (hasExitOn(layout, "top") ? passage : 0),
    bottom: rim + (hasExitOn(layout, "bottom") ? passage : 0),
  };
}

/** 箱の外形の左上から、左上のマスの左上まで（マス幅を 1 とする）。 */
export function getBoxCellOrigin(layout: HakoiriMusumeBoxLayout): {
  x: number;
  y: number;
} {
  const { side, top } = getBoxMargins(layout);
  return { x: side, y: top };
}

/** 箱の外形の幅と高さ（マス幅を 1 とする）。 */
export function getBoxExtent(layout: HakoiriMusumeBoxLayout): {
  width: number;
  height: number;
} {
  const { side, top, bottom } = getBoxMargins(layout);
  return {
    width: layout.columns + side * 2,
    height: layout.rows + top + bottom,
  };
}

/** 箱の中の左上のマスの左上を原点に、マス幅を 1 とする。 */
export type CellRect = { x: number; y: number; width: number; height: number };

/** 出口の辺から箱の内側へ `inward`、外側へ `outward` までの帯。出口の幅を両側へ `sideways` ずつ広げる。 */
export function getExitBand(
  { columns, rows }: HakoiriMusumeBoxLayout,
  goal: HakoiriMusumeGoal,
  {
    inward = 0,
    outward,
    sideways = 0,
  }: { inward?: number; outward: number; sideways?: number },
): CellRect {
  const positions = goal.exitCells.map((cell) =>
    getHakoiriMusumeCellPosition({ columns, rows }, cell),
  );
  const row = Math.min(...positions.map((position) => position.row));
  const column = Math.min(...positions.map((position) => position.column));
  const depth = inward + outward;
  const length = positions.length + sideways * 2;
  switch (goal.exitSide) {
    case "bottom":
      return {
        x: column - sideways,
        y: rows - inward,
        width: length,
        height: depth,
      };
    case "top":
      return {
        x: column - sideways,
        y: -outward,
        width: length,
        height: depth,
      };
    case "right":
      return {
        x: columns - inward,
        y: row - sideways,
        width: depth,
        height: length,
      };
    case "left":
      return { x: -outward, y: row - sideways, width: depth, height: length };
  }
}

/** 出口の両側の縁。箱の縁の内側の面から、延ばした床の先まで。 */
export function getExitJambs(
  layout: HakoiriMusumeBoxLayout,
  goal: HakoiriMusumeGoal,
): CellRect[] {
  const { rim, passage } = getBoxDimensions(layout);
  const { x, y, width, height } = getExitBand(layout, goal, {
    outward: rim + passage,
    sideways: rim,
  });
  return goal.exitSide === "top" || goal.exitSide === "bottom"
    ? [
        { x, y, width: rim, height },
        { x: x + width - rim, y, width: rim, height },
      ]
    : [
        { x, y, width, height: rim },
        { x, y: y + height - rim, width, height: rim },
      ];
}

/** 箱の縁を、四辺で同じ太さの、出口の所で切れた帯に分ける。 */
export function getRimSegments(layout: HakoiriMusumeBoxLayout): CellRect[] {
  const { columns, rows, goals } = layout;
  const { rim } = getBoxDimensions(layout);
  return (["top", "bottom", "left", "right"] as const).flatMap((side) => {
    const horizontal = side === "top" || side === "bottom";
    const length = horizontal ? columns : rows;
    const openings = goals
      .filter((goal) => goal.exitSide === side)
      .map((goal) => {
        const band = getExitBand(layout, goal, { outward: rim });
        return horizontal
          ? { start: band.x, end: band.x + band.width }
          : { start: band.y, end: band.y + band.height };
      })
      .sort((one, other) => one.start - other.start);
    const starts = [-rim, ...openings.map((opening) => opening.end)];
    const ends = [...openings.map((opening) => opening.start), length + rim];
    const across = side === "bottom" ? rows : side === "right" ? columns : -rim;
    return starts.map((start, index) => {
      const span = ends[index]! - start;
      return horizontal
        ? { x: start, y: across, width: span, height: rim }
        : { x: across, y: start, width: rim, height: span };
    });
  });
}

/** % で持つ。 */
export type BoxRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/** 箱の中の、左上 `position` から `columns` 列 × `rows` 行を占める所の、箱の外形に対する位置と大きさ。 */
export function getBoxRect(
  layout: HakoiriMusumeBoxLayout,
  { row, column }: HakoiriMusumeCellPosition,
  { columns, rows }: Pick<HakoiriMusumePieceShape, "columns" | "rows">,
  inset = 0,
): BoxRect {
  const extent = getBoxExtent(layout);
  const origin = getBoxCellOrigin(layout);
  return {
    left: ((origin.x + column + inset) / extent.width) * 100,
    top: ((origin.y + row + inset) / extent.height) * 100,
    width: ((columns - inset * 2) / extent.width) * 100,
    height: ((rows - inset * 2) / extent.height) * 100,
  };
}

export function toBoxRect(
  layout: HakoiriMusumeBoxLayout,
  { x, y, width, height }: CellRect,
): BoxRect {
  return getBoxRect(
    layout,
    { row: y, column: x },
    { columns: width, rows: height },
  );
}

function isRectangular(shape: HakoiriMusumePieceShape): boolean {
  return shape.cells.length === shape.columns * shape.rows;
}

/**
 * 駒の見た目の所を、外接矩形からどれだけ内側にするか。長方形の駒は隙間の分だけ内側にし、長方形でない駒（L字）は外接矩形いっぱいにして、
 * 隙間は `getPieceOutline` の輪郭で空ける。
 */
function getPieceInset(
  layout: HakoiriMusumeBoxLayout,
  shape: HakoiriMusumePieceShape,
): number {
  return isRectangular(shape) ? getBoxDimensions(layout).pieceGap : 0;
}

export function getPieceRect(
  layout: HakoiriMusumeBoxLayout,
  position: HakoiriMusumeCellPosition,
  shape: HakoiriMusumePieceShape,
): BoxRect {
  return getBoxRect(layout, position, shape, getPieceInset(layout, shape));
}

/** 駒の輪郭を、`getPieceRect` の所いっぱいに描く SVG の `viewBox`。 */
export function getPieceViewBox(
  layout: HakoiriMusumeBoxLayout,
  shape: HakoiriMusumePieceShape,
): string {
  const inset = getPieceInset(layout, shape);
  return `${inset} ${inset} ${shape.columns - inset * 2} ${shape.rows - inset * 2}`;
}

type OutlinePoint = { x: number; y: number };

/**
 * 駒の輪郭（SVG の `path` の `d`）。占めるマスの外周を隙間の分だけ内側へずらし、角を丸める。座標は外接矩形の左上を原点に、
 * マス幅を 1 とする。
 */
export function getPieceOutline(
  layout: HakoiriMusumeBoxLayout,
  shape: HakoiriMusumePieceShape,
): string {
  const { pieceGap, pieceCornerRadius: radius } = getBoxDimensions(layout);
  // マスごとの4辺を時計回りの向きで集め、隣のマスと共有する辺（逆向きの辺が別のマスにある）を除くと外周が残る。
  function key(point: OutlinePoint) {
    return `${point.x},${point.y}`;
  }
  const edges = new Map<string, { from: OutlinePoint; to: OutlinePoint }>();
  for (const { row, column } of shape.cells) {
    const corners = [
      { x: column, y: row },
      { x: column + 1, y: row },
      { x: column + 1, y: row + 1 },
      { x: column, y: row + 1 },
    ];
    corners.forEach((from, index) => {
      const to = corners[(index + 1) % corners.length]!;
      const reverse = `${key(to)}>${key(from)}`;
      if (edges.has(reverse)) {
        edges.delete(reverse);
      } else {
        edges.set(`${key(from)}>${key(to)}`, { from, to });
      }
    });
  }
  const nextByStart = new Map(
    [...edges.values()].map(({ from, to }) => [key(from), to]),
  );
  const start = [...edges.values()][0]!.from;
  const loop: OutlinePoint[] = [start];
  for (
    let point = nextByStart.get(key(start))!;
    key(point) !== key(start);
    point = nextByStart.get(key(point))!
  ) {
    loop.push(point);
  }
  // 向きの変わる所だけを頂点に残し、頂点の前後の辺の内側（時計回りに進む向きの右手）へ、それぞれ隙間の分だけずらす。
  const vertices = loop.flatMap((point, index) => {
    const previous = loop[(index - 1 + loop.length) % loop.length]!;
    const next = loop[(index + 1) % loop.length]!;
    const incoming = { x: point.x - previous.x, y: point.y - previous.y };
    const outgoing = { x: next.x - point.x, y: next.y - point.y };
    if (incoming.x === outgoing.x && incoming.y === outgoing.y) {
      return [];
    }
    return [
      {
        x: point.x - pieceGap * (incoming.y + outgoing.y),
        y: point.y + pieceGap * (incoming.x + outgoing.x),
        incoming,
        outgoing,
      },
    ];
  });
  const corners = vertices.map(({ x, y, incoming, outgoing }, index) => {
    const convex = incoming.x * outgoing.y - incoming.y * outgoing.x > 0;
    const arcStart = `${x - incoming.x * radius} ${y - incoming.y * radius}`;
    const arcEnd = `${x + outgoing.x * radius} ${y + outgoing.y * radius}`;
    return `${index === 0 ? "M" : "L"}${arcStart}A${radius} ${radius} 0 0 ${convex ? 1 : 0} ${arcEnd}`;
  });
  return `${corners.join("")}Z`;
}

/** 箱の外形の上の点（外形の左上を原点に、幅・高さを 1 とした割合）を、箱の中のマス幅を 1 とした座標にする。 */
export function toBoxCellPoint(
  layout: HakoiriMusumeBoxLayout,
  xRatio: number,
  yRatio: number,
): { row: number; column: number } {
  const extent = getBoxExtent(layout);
  const origin = getBoxCellOrigin(layout);
  return {
    row: yRatio * extent.height - origin.y,
    column: xRatio * extent.width - origin.x,
  };
}

export function toBoxStyle({ left, top, width, height }: BoxRect) {
  return {
    left: `${left}%`,
    top: `${top}%`,
    width: `${width}%`,
    height: `${height}%`,
  };
}
