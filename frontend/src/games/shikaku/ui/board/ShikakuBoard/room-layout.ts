import {
  getShikakuCellPosition,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
  type ShikakuCellPosition,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  CELL_UNIT,
  getWallWidth,
} from "@/games/shikaku/ui/board/board-geometry";

export type RoomSide = "top" | "right" | "bottom" | "left";

/** 家具の置き場所。`large` は 2×2、`long` は 1×2。 */
export type FurnitureSpot = {
  size: "large" | "long";
  area: ShikakuRectangle;
};

export function isHorizontalSide(side: RoomSide): boolean {
  return side === "top" || side === "bottom";
}

/** `row`・`column` は、戸が開くマス。 */
export type RoomDoor = { side: RoomSide } & ShikakuCellPosition & {
    /** 開いた戸を描く。家具か数字にかかる所と、幅が1マスの部屋では、口だけにする。 */
    hasLeaf: boolean;
  };

/** 壁の口。`line` は壁のある方眼の線、`middle` は線に沿った口の中央で、どちらもマスを1とする。 */
export type WallOpening = {
  horizontal: boolean;
  line: number;
  middle: number;
};

type Point = { x: number; y: number };

export type WallSegment = { side: RoomSide; from: Point; to: Point };

/** 窓。`start`・`length` は壁に沿った所で、SVG の座標。 */
export type RoomWindow = { side: RoomSide; start: number; length: number };

export type RoomLayout = {
  /** 幅が1マスの部屋と、家具を置かない家では `null`。 */
  furniture: FurnitureSpot | null;
  /** 隣の部屋の戸の口を分け合う部屋では `null`。 */
  door: RoomDoor | null;
  window: RoomWindow | null;
  walls: readonly WallSegment[];
};

export type HouseLayout = {
  rooms: ReadonlyMap<ShikakuRectangle, RoomLayout>;
  openings: readonly WallOpening[];
};

/** SVG の座標での、壁に開ける口の幅。 */
export const WALL_OPENING_LENGTH = CELL_UNIT * 0.52;

const furnitureShapesBySize = [
  [{ height: 2, width: 2 }],
  [
    { height: 1, width: 2 },
    { height: 2, width: 1 },
  ],
  [{ height: 1, width: 1 }],
] as const satisfies readonly (readonly Pick<
  ShikakuRectangle,
  "height" | "width"
>[])[];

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

/** 数字のマスを空けて、いちばん大きな家具を、数字からいちばん遠い角に置く。 */
function chooseFurnitureArea(
  room: ShikakuRectangle,
  clue: ShikakuCellPosition,
): ShikakuRectangle {
  function getDistance(area: ShikakuRectangle): number {
    return (
      Math.abs(area.top + (area.height - 1) / 2 - clue.row) +
      Math.abs(area.left + (area.width - 1) / 2 - clue.column)
    );
  }

  for (const shapes of furnitureShapesBySize) {
    const [first, ...others] = shapes
      .flatMap((shape) => listCornerAreas(room, shape))
      .filter((area) => !contains(area, clue));
    if (first) {
      return others.reduce(
        (best, area) => (getDistance(area) > getDistance(best) ? area : best),
        first,
      );
    }
  }
  throw new Error("Shikaku room must have a corner without a clue");
}

type DoorCandidate = { side: RoomSide } & ShikakuCellPosition & {
    outside: ShikakuCellPosition;
  };

/** 部屋の内側の壁に沿った、戸を開けられる所。 */
function listDoorCandidates(
  { rows, columns }: ShikakuBoard,
  { top, left, height, width }: ShikakuRectangle,
): DoorCandidate[] {
  const bottom = top + height;
  const right = left + width;
  const horizontal = Array.from({ length: width }, (_, index) => left + index);
  const vertical = Array.from({ length: height }, (_, index) => top + index);
  return [
    ...horizontal.flatMap((column): DoorCandidate[] => [
      {
        side: "bottom",
        row: bottom - 1,
        column,
        outside: { row: bottom, column },
      },
      { side: "top", row: top, column, outside: { row: top - 1, column } },
    ]),
    ...vertical.flatMap((row): DoorCandidate[] => [
      {
        side: "right",
        row,
        column: right - 1,
        outside: { row, column: right },
      },
      { side: "left", row, column: left, outside: { row, column: left - 1 } },
    ]),
  ].filter(
    ({ outside: { row, column } }) =>
      row >= 0 && row < rows && column >= 0 && column < columns,
  );
}

function areSamePositions(
  one: ShikakuCellPosition,
  other: ShikakuCellPosition,
): boolean {
  return one.row === other.row && one.column === other.column;
}

const OWN_FURNITURE_COST = 100;
const NEIGHBOR_FURNITURE_COST = 40;
const CLUE_COST = 10;
/** 前からある部屋の壁に、新しい口をなるべく開けない。 */
const EXISTING_ROOM_COST = 60;

/** 家具にも数字にもふさがれない、数字にいちばん近い所を選ぶ。 */
function chooseDoorCandidate(
  candidates: readonly DoorCandidate[],
  clue: ShikakuCellPosition,
  furniture: ShikakuRectangle,
  others: readonly ShikakuRectangle[],
  otherFurniture: readonly ShikakuRectangle[],
): DoorCandidate | null {
  function getCost(candidate: DoorCandidate): number {
    return (
      (contains(furniture, candidate) ? OWN_FURNITURE_COST : 0) +
      (otherFurniture.some((area) => contains(area, candidate.outside))
        ? NEIGHBOR_FURNITURE_COST
        : 0) +
      (others.some((other) => contains(other, candidate.outside))
        ? EXISTING_ROOM_COST
        : 0) +
      (areSamePositions(candidate, clue) ? CLUE_COST : 0) +
      Math.abs(candidate.row - clue.row) +
      Math.abs(candidate.column - clue.column)
    );
  }
  return candidates.reduce<DoorCandidate | null>(
    (best, candidate) =>
      best === null || getCost(candidate) < getCost(best) ? candidate : best,
    null,
  );
}

function getOpening({ side, row, column }: DoorCandidate): WallOpening {
  return isHorizontalSide(side)
    ? {
        horizontal: true,
        line: side === "top" ? row : row + 1,
        middle: column + 0.5,
      }
    : {
        horizontal: false,
        line: side === "left" ? column : column + 1,
        middle: row + 0.5,
      };
}

function isNarrowRoom({ height, width }: ShikakuRectangle): boolean {
  return Math.min(height, width) === 1;
}

const WINDOW_MAXIMUM_LENGTH = 150;
/** 窓の両側に残す壁の長さ。 */
const WINDOW_MARGIN = 40;

/** 窓は、いちばん長い外の壁の中央に1つだけ開ける。 */
function placeWindow(
  { rows, columns }: ShikakuBoard,
  room: ShikakuRectangle,
): RoomWindow | null {
  if (isNarrowRoom(room)) {
    return null;
  }
  const sides = [
    { side: "top", length: room.width, outer: room.top === 0 },
    {
      side: "bottom",
      length: room.width,
      outer: room.top + room.height === rows,
    },
    { side: "left", length: room.height, outer: room.left === 0 },
    {
      side: "right",
      length: room.height,
      outer: room.left + room.width === columns,
    },
  ] as const;
  const [longest] = sides
    .filter(({ outer }) => outer)
    .toSorted((one, other) => other.length - one.length);
  if (longest === undefined) {
    return null;
  }
  const wallStart = isHorizontalSide(longest.side) ? room.left : room.top;
  const length = Math.min(
    longest.length * CELL_UNIT - WINDOW_MARGIN * 2,
    WINDOW_MAXIMUM_LENGTH,
  );
  return {
    side: longest.side,
    start: wallStart * CELL_UNIT + (longest.length * CELL_UNIT - length) / 2,
    length,
  };
}

/** 方眼の線にある壁の中心。盤面の端の壁は、紙の縁にそろうよう内側へ寄せる。 */
export function getWallCenter(
  line: number,
  lastLine: number,
  wallWidth: number,
): number {
  const shift =
    line === 0 ? wallWidth / 2 : line === lastLine ? -wallWidth / 2 : 0;
  return line * CELL_UNIT + shift;
}

function cutOpening(
  segments: readonly (readonly [number, number])[],
  middle: number,
): (readonly [number, number])[] {
  const start = middle * CELL_UNIT - WALL_OPENING_LENGTH / 2;
  const end = middle * CELL_UNIT + WALL_OPENING_LENGTH / 2;
  return segments.flatMap(([from, to]) =>
    from <= start && end <= to
      ? [[from, start] as const, [end, to] as const]
      : [[from, to] as const],
  );
}

/** 四角を囲む4辺の壁。隣の部屋の戸の口も、同じ所を空ける。 */
export function listWallSegments(
  board: ShikakuBoard,
  { top, left, height, width }: ShikakuRectangle,
  openings: readonly WallOpening[],
): WallSegment[] {
  const wallWidth = getWallWidth(board);
  const bottom = top + height;
  const right = left + width;
  const sides = [
    { side: "top", line: top, start: left, end: right },
    { side: "left", line: left, start: top, end: bottom },
    { side: "bottom", line: bottom, start: left, end: right },
    { side: "right", line: right, start: top, end: bottom },
  ] as const;
  return sides.flatMap(({ side, line, start, end }) => {
    const horizontal = isHorizontalSide(side);
    const [lastLine, lastAlong] = horizontal
      ? [board.rows, board.columns]
      : [board.columns, board.rows];
    const across = getWallCenter(line, lastLine, wallWidth);
    const whole = [
      getWallCenter(start, lastAlong, wallWidth) - wallWidth / 2,
      getWallCenter(end, lastAlong, wallWidth) + wallWidth / 2,
    ] as const;
    return openings
      .filter(
        (opening) =>
          opening.horizontal === horizontal &&
          opening.line === line &&
          opening.middle > start &&
          opening.middle < end,
      )
      .reduce<readonly (readonly [number, number])[]>(
        (segments, { middle }) => cutOpening(segments, middle),
        [whole],
      )
      .map(([from, to]) =>
        horizontal
          ? { side, from: { x: from, y: across }, to: { x: to, y: across } }
          : { side, from: { x: across, y: from }, to: { x: across, y: to } },
      );
  });
}

function findCluePosition(
  board: ShikakuBoard,
  room: ShikakuRectangle,
): ShikakuCellPosition {
  const clueCellIndex = listShikakuRectangleCellIndices(board, room).find(
    (cellIndex) => (board.clues[cellIndex] ?? null) !== null,
  );
  if (clueCellIndex === undefined) {
    throw new Error("Shikaku room must have a clue");
  }
  return getShikakuCellPosition(board, clueCellIndex);
}

/** 部屋から外へ出る口。隣の部屋の壁に開いていた口を分け合うときは、`isShared` にする。 */
type Doorway = DoorCandidate & { isShared: boolean };

type RoomOpenings = {
  doorway: Doorway | null;
  /** 部屋の壁に開いた、すべての口。隣の部屋が開けた口も、その部屋が消えた後まで残す。 */
  openings: readonly WallOpening[];
};

/**
 * キーは四角の場所。消した部屋の口も残し、待ったで戻した部屋も、引き直した部屋も、前と同じ姿にする。
 * 保存した盤面を読み直すと四角は別のオブジェクトになるので、四角そのものをキーにしない。
 */
export type RoomDoorways = ReadonlyMap<string, RoomOpenings>;

function getRoomKey({ top, left, height, width }: ShikakuRectangle): string {
  return `${top}:${left}:${height}:${width}`;
}

export function findRoomDoorway(
  doorways: RoomDoorways,
  room: ShikakuRectangle,
): Doorway | null {
  return doorways.get(getRoomKey(room))?.doorway ?? null;
}

function areSameOpenings(one: WallOpening, other: WallOpening): boolean {
  return (
    one.horizontal === other.horizontal &&
    one.line === other.line &&
    one.middle === other.middle
  );
}

function openDoorway(
  board: ShikakuBoard,
  others: readonly ShikakuRectangle[],
  otherOpenings: readonly WallOpening[],
  room: ShikakuRectangle,
): Doorway | null {
  const clue = findCluePosition(board, room);
  const furniture = chooseFurnitureArea(room, clue);
  const candidates = listDoorCandidates(board, room);
  const shared = otherOpenings.flatMap((opening) =>
    candidates.filter(
      (candidate) =>
        areSameOpenings(getOpening(candidate), opening) &&
        (isNarrowRoom(room) || !contains(furniture, candidate)),
    ),
  )[0];
  if (shared) {
    return { ...shared, isShared: true };
  }
  const chosen = chooseDoorCandidate(
    candidates,
    clue,
    furniture,
    others,
    others
      .filter((other) => !isNarrowRoom(other))
      .map((other) =>
        chooseFurnitureArea(other, findCluePosition(board, other)),
      ),
  );
  return chosen && { ...chosen, isShared: false };
}

/**
 * まだ口の無い部屋に、引いた順に口を1つずつ開ける。隣に部屋を引いたり消したりしても前からある部屋の口が動かないよう、
 * `doorways` で開けてある口は選び直さない。
 */
export function openRoomDoorways(
  board: ShikakuBoard,
  rooms: readonly ShikakuRectangle[],
  doorways: RoomDoorways = new Map(),
): RoomDoorways {
  if (rooms.every((room) => doorways.has(getRoomKey(room)))) {
    return doorways;
  }
  const opened = new Map(doorways);
  const present = rooms.filter((room) => doorways.has(getRoomKey(room)));
  for (const room of rooms) {
    if (present.includes(room)) {
      continue;
    }
    const doorway = openDoorway(
      board,
      present,
      present.flatMap((other) => opened.get(getRoomKey(other))?.openings ?? []),
      room,
    );
    present.push(room);
    opened.set(getRoomKey(room), {
      doorway,
      openings: doorway ? [getOpening(doorway)] : [],
    });
    shareOpenings(opened, present);
  }
  return opened;
}

/** 始めから今までの部屋の並びをたどり直し、途中で消した部屋があっても、引いていたときと同じ口にする。 */
export function replayRoomDoorways(
  board: ShikakuBoard,
  roomsInOrder: readonly (readonly ShikakuRectangle[])[],
): RoomDoorways {
  return roomsInOrder.reduce<RoomDoorways>(
    (doorways, rooms) => openRoomDoorways(board, rooms, doorways),
    new Map(),
  );
}

/** となり合う部屋の壁は1枚なので、片方に開いた口を、もう片方の口としても覚える。 */
function shareOpenings(
  opened: Map<string, RoomOpenings>,
  present: readonly ShikakuRectangle[],
): void {
  const all = present.flatMap(
    (room) => opened.get(getRoomKey(room))?.openings ?? [],
  );
  for (const room of present) {
    const key = getRoomKey(room);
    const own = opened.get(key);
    if (own) {
      const openings = all.filter(
        (opening, index) =>
          isOpeningInWall(room, opening) &&
          all.findIndex((other) => areSameOpenings(other, opening)) === index,
      );
      opened.set(key, { ...own, openings });
    }
  }
}

function isOpeningInWall(
  { top, left, height, width }: ShikakuRectangle,
  { horizontal, line, middle }: WallOpening,
): boolean {
  const [start, length, near, across] = horizontal
    ? [left, width, top, height]
    : [top, height, left, width];
  return (
    (line === near || line === near + across) &&
    middle > start &&
    middle < start + length
  );
}

/** 決まりに合う四角を、戸・窓・家具のある部屋にする。 */
export function getHouseLayout(
  board: ShikakuBoard,
  rooms: readonly ShikakuRectangle[],
  doorways: RoomDoorways,
  { furnished }: { furnished: boolean },
): HouseLayout {
  const openings = rooms.flatMap(
    (room) => doorways.get(getRoomKey(room))?.openings ?? [],
  );

  function getRoomLayout(room: ShikakuRectangle): RoomLayout {
    const clue = findCluePosition(board, room);
    const area = chooseFurnitureArea(room, clue);
    const narrow = isNarrowRoom(room);
    const doorway = findRoomDoorway(doorways, room);
    return {
      furniture:
        furnished && !narrow
          ? { size: area.height === area.width ? "large" : "long", area }
          : null,
      door:
        doorway && !doorway.isShared
          ? {
              side: doorway.side,
              row: doorway.row,
              column: doorway.column,
              hasLeaf:
                !narrow &&
                !contains(area, doorway) &&
                !areSamePositions(doorway, clue),
            }
          : null,
      window: placeWindow(board, room),
      walls: listWallSegments(board, room, openings),
    };
  }

  return {
    openings,
    rooms: new Map(rooms.map((room) => [room, getRoomLayout(room)] as const)),
  };
}
