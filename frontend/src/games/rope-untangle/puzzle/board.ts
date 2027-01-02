export type RopeUntangleBoard = {
  /** 穴は、盤の真上のすぐ右から時計回りに 0 から数える。 */
  holeCount: number;
  /** ロープの端が留めてあって、動かせない穴。 */
  pinnedHoles: readonly number[];
};

export type RopeUntangleRope = {
  /** 動かしても変わらない番号。 */
  id: number;
  holes: readonly [number, number];
};

/** 下から上への重ね順。 */
export type RopeUntangleRopes = readonly RopeUntangleRope[];

export function assertRopeUntangleBoard(
  { holeCount, pinnedHoles }: RopeUntangleBoard,
  ropes: RopeUntangleRopes,
): void {
  const occupiedHoles = ropes.flatMap(({ holes }) => holes);
  if (!Number.isInteger(holeCount) || holeCount <= 0) {
    throw new RangeError("Rope Untangle board must have holes");
  }
  if (
    occupiedHoles.some(
      (hole) => !Number.isInteger(hole) || hole < 0 || hole >= holeCount,
    )
  ) {
    throw new RangeError("Rope Untangle ropes must end in the holes");
  }
  if (new Set(occupiedHoles).size !== occupiedHoles.length) {
    throw new RangeError("Rope Untangle hole must hold at most one rope end");
  }
  if (new Set(ropes.map(({ id }) => id)).size !== ropes.length) {
    throw new RangeError("Rope Untangle rope must be stacked only once");
  }
  if (
    new Set(pinnedHoles).size !== pinnedHoles.length ||
    pinnedHoles.some((hole) => !occupiedHoles.includes(hole))
  ) {
    throw new RangeError("Rope Untangle pin must hold a rope end");
  }
  if (
    ropes.some(({ holes }) => holes.every((hole) => pinnedHoles.includes(hole)))
  ) {
    throw new RangeError("Rope Untangle rope must have a movable end");
  }
}

export function findRopeAtHole(
  ropes: RopeUntangleRopes,
  hole: number,
): RopeUntangleRope | null {
  return ropes.find(({ holes }) => holes.includes(hole)) ?? null;
}

export function listRopeUntangleHoles({
  holeCount,
}: RopeUntangleBoard): number[] {
  return Array.from({ length: holeCount }, (_, hole) => hole);
}

export function listEmptyHoles(
  board: RopeUntangleBoard,
  ropes: RopeUntangleRopes,
): number[] {
  return listRopeUntangleHoles(board).filter(
    (hole) => findRopeAtHole(ropes, hole) === null,
  );
}
