import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";

export const shikakuRoomKinds = [
  "dining",
  "bath",
  "bedroom",
  "tatami",
  "kitchen",
  "sunroom",
] as const;

export type ShikakuRoomKind = (typeof shikakuRoomKinds)[number];

/** `roomKind` は部屋の種類。決まりに反した四角は部屋にならないので `null`。 */
export type ShikakuDrawnRectangle = ShikakuRectangle & {
  roomKind: ShikakuRoomKind | null;
};

export type ShikakuRoomRectangle = ShikakuDrawnRectangle & {
  roomKind: ShikakuRoomKind;
};

export function isShikakuRoom(
  rectangle: ShikakuDrawnRectangle,
): rectangle is ShikakuRoomRectangle {
  return rectangle.roomKind !== null;
}

function getSharedLength(
  start: number,
  length: number,
  otherStart: number,
  otherLength: number,
): number {
  return (
    Math.min(start + length, otherStart + otherLength) -
    Math.max(start, otherStart)
  );
}

function areShikakuRectanglesAdjacent(
  one: ShikakuRectangle,
  other: ShikakuRectangle,
): boolean {
  const sharedRows = getSharedLength(
    one.top,
    one.height,
    other.top,
    other.height,
  );
  const sharedColumns = getSharedLength(
    one.left,
    one.width,
    other.left,
    other.width,
  );
  return (
    (sharedRows === 0 && sharedColumns > 0) ||
    (sharedColumns === 0 && sharedRows > 0)
  );
}

/** 比べる候補の数。増やすと、どの種類も接していて隣と同じ種類になる部屋が増える。 */
const CANDIDATE_COUNT = 2;

/** 辺で接する部屋と違う種類を選ぶ。どの種類も接しているときは、接する数が最も少ない種類にする。 */
export function chooseShikakuRoomKind(
  rectangles: readonly ShikakuDrawnRectangle[],
  room: ShikakuRectangle,
): ShikakuRoomKind {
  const kinds = shikakuRoomKinds.map((kind) => {
    const sameKind = rectangles.filter(({ roomKind }) => roomKind === kind);
    return {
      kind,
      count: sameKind.length,
      adjacentCount: sameKind.filter((other) =>
        areShikakuRectanglesAdjacent(other, room),
      ).length,
    };
  });
  const minimumAdjacentCount = Math.min(
    ...kinds.map(({ adjacentCount }) => adjacentCount),
  );
  // 同じ種類の部屋ばかりにならないよう、候補のうち少ない方を選ぶ。
  return kinds
    .filter(({ adjacentCount }) => adjacentCount === minimumAdjacentCount)
    .slice(0, CANDIDATE_COUNT)
    .reduce((fewest, other) => (other.count < fewest.count ? other : fewest))
    .kind;
}

export const _private = { areShikakuRectanglesAdjacent };
