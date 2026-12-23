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

function listAreas(
  room: ShikakuRectangle,
  { height, width }: Pick<ShikakuRectangle, "height" | "width">,
): ShikakuRectangle[] {
  const rowCount = Math.max(0, room.height - height + 1);
  const columnCount = Math.max(0, room.width - width + 1);
  return Array.from({ length: rowCount * columnCount }, (_, index) => ({
    top: room.top + Math.floor(index / columnCount),
    left: room.left + (index % columnCount),
    height,
    width,
  }));
}

/** 数字の札と戸の前を空けて、いちばん大きな家具を、札からいちばん遠い所に置く。 */
function chooseFurnitureSpot(
  room: ShikakuRectangle,
  clue: ShikakuCellPosition,
  door: ShikakuCellPosition,
): FurnitureSpot {
  function getPreference(area: ShikakuRectangle): number {
    const distance =
      Math.abs(area.top + (area.height - 1) / 2 - clue.row) +
      Math.abs(area.left + (area.width - 1) / 2 - clue.column);
    // 戸の前は、ほかに同じ大きさで置ける所が無いときだけ使う。
    return contains(area, door)
      ? distance - (room.height + room.width)
      : distance;
  }

  for (const { size, shapes } of shapesBySize) {
    const areas = shapes
      .flatMap((shape) => listAreas(room, shape))
      .filter((area) => !contains(area, clue));
    const [first, ...others] = areas;
    if (first) {
      return {
        size,
        area: others.reduce(
          (best, area) =>
            getPreference(area) > getPreference(best) ? area : best,
          first,
        ),
      };
    }
  }
  throw new Error("Shikaku room must have a cell without a clue");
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
  const outerSides: Record<RoomSide, boolean> = {
    top: room.top === 0,
    right: room.left + room.width === board.columns,
    bottom: room.top + room.height === board.rows,
    left: room.left === 0,
  };
  const doorSide =
    doorSidePreference.find((side) => !outerSides[side]) ?? "bottom";
  const doorCell = {
    top: { row: room.top, column: clue.column },
    right: { row: clue.row, column: room.left + room.width - 1 },
    bottom: { row: room.top + room.height - 1, column: clue.column },
    left: { row: clue.row, column: room.left },
  }[doorSide];

  return {
    furniture: chooseFurnitureSpot(room, clue, doorCell),
    door: { side: doorSide, ...doorCell },
    windowSides: doorSidePreference.filter(
      (side) => outerSides[side] && side !== doorSide,
    ),
  };
}
