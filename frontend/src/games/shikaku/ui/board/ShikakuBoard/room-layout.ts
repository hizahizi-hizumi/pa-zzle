import {
  getShikakuCellPosition,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
  type ShikakuCellPosition,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";

export type RoomSide = "top" | "right" | "bottom" | "left";

/** 家具の置き場所。`large` は 2×2、`long` は 1×2、`small` は1マス。 */
export type FurnitureSpot = {
  size: "large" | "long" | "small";
  area: ShikakuRectangle;
};

export function isHorizontalSide(side: RoomSide): boolean {
  return side === "top" || side === "bottom";
}

export type RoomLayout = {
  furniture: FurnitureSpot;
  /** `row`・`column` は、戸が開くマス。 */
  door: { side: RoomSide } & ShikakuCellPosition;
  windowSides: readonly RoomSide[];
};

const doorSidePreference = ["bottom", "top", "right", "left"] as const;

const shapesBySize = [
  { size: "large", shapes: [{ height: 2, width: 2 }] },
  {
    size: "long",
    shapes: [
      { height: 1, width: 2 },
      { height: 2, width: 1 },
    ],
  },
  { size: "small", shapes: [{ height: 1, width: 1 }] },
] as const satisfies readonly {
  size: FurnitureSpot["size"];
  shapes: readonly Pick<ShikakuRectangle, "height" | "width">[];
}[];

function contains(
  { top, left, height, width }: ShikakuRectangle,
  { row, column }: ShikakuCellPosition,
): boolean {
  return (
    row >= top && row < top + height && column >= left && column < left + width
  );
}

/** 部屋の4つの角のどれかに寄せて置ける所。 */
function listCornerAreas(
  room: ShikakuRectangle,
  { height, width }: Pick<ShikakuRectangle, "height" | "width">,
): ShikakuRectangle[] {
  if (height > room.height || width > room.width) {
    return [];
  }
  const lastTop = room.top + room.height - height;
  const lastLeft = room.left + room.width - width;
  return [room.top, lastTop].flatMap((top) =>
    [room.left, lastLeft].map((left) => ({ top, left, height, width })),
  );
}

/** 数字の札を空けて、いちばん大きな家具を、札からいちばん遠い角に置く。 */
function chooseFurnitureSpot(
  room: ShikakuRectangle,
  clue: ShikakuCellPosition,
): FurnitureSpot {
  function getDistance(area: ShikakuRectangle): number {
    return (
      Math.abs(area.top + (area.height - 1) / 2 - clue.row) +
      Math.abs(area.left + (area.width - 1) / 2 - clue.column)
    );
  }

  for (const { size, shapes } of shapesBySize) {
    const [first, ...others] = shapes
      .flatMap((shape) => listCornerAreas(room, shape))
      .filter((area) => !contains(area, clue));
    if (first) {
      return {
        size,
        area: others.reduce(
          (best, area) => (getDistance(area) > getDistance(best) ? area : best),
          first,
        ),
      };
    }
  }
  throw new Error("Shikaku room must have a corner without a clue");
}

function listSideCells(
  { top, left, height, width }: ShikakuRectangle,
  side: RoomSide,
): ShikakuCellPosition[] {
  const isHorizontal = isHorizontalSide(side);
  return Array.from({ length: isHorizontal ? width : height }, (_, index) =>
    isHorizontal
      ? { row: side === "top" ? top : top + height - 1, column: left + index }
      : { row: top + index, column: side === "left" ? left : left + width - 1 },
  );
}

/** 家具にふさがれない、札にいちばん近い所に戸を開ける。 */
function chooseDoor(
  room: ShikakuRectangle,
  sides: readonly RoomSide[],
  clue: ShikakuCellPosition,
  furniture: ShikakuRectangle,
): RoomLayout["door"] {
  function getCost(cell: ShikakuCellPosition): number {
    const distance =
      Math.abs(cell.row - clue.row) + Math.abs(cell.column - clue.column);
    return contains(furniture, cell)
      ? distance + room.height + room.width
      : distance;
  }

  const [first, ...others] = sides.flatMap((side) =>
    listSideCells(room, side).map((cell) => ({ side, ...cell })),
  );
  if (first === undefined) {
    throw new Error("Shikaku room must not cover the whole board");
  }
  return others.reduce(
    (best, cell) => (getCost(cell) < getCost(best) ? cell : best),
    first,
  );
}

/** 決まりに合う四角を、戸・窓・家具のある1部屋にする。同じ四角はいつも同じ部屋になる。 */
export function getRoomLayout(
  board: ShikakuBoard,
  room: ShikakuRectangle,
): RoomLayout {
  const clueCellIndex = listShikakuRectangleCellIndices(board, room).find(
    (cellIndex) => (board.clues[cellIndex] ?? null) !== null,
  );
  if (clueCellIndex === undefined) {
    throw new Error("Shikaku room must have a clue");
  }
  const clue = getShikakuCellPosition(board, clueCellIndex);
  const isOuterSide: Record<RoomSide, boolean> = {
    top: room.top === 0,
    right: room.left + room.width === board.columns,
    bottom: room.top + room.height === board.rows,
    left: room.left === 0,
  };
  const innerSides = doorSidePreference.filter((side) => !isOuterSide[side]);
  const furniture = chooseFurnitureSpot(room, clue);
  const door = chooseDoor(room, innerSides, clue, furniture.area);

  return {
    furniture,
    door,
    windowSides: doorSidePreference.filter(
      (side) => isOuterSide[side] && side !== door.side,
    ),
  };
}
