import {
  countPipeTurns,
  getOppositePipeDirection,
  listPipeOpenings,
  type PipeDirection,
  type PipeKind,
  pipeDirections,
} from "@/games/pipe-puzzle/puzzle/pipe";

/** 開いている口の集まり。`pipeDirections` の順の番号を、その数のビットで表す。 */
export type OpeningMask = number;

/** 1本のパイプに残っている向きの集まり。向きの `OpeningMask` を、その数のビットで表す。 */
export type OrientationSet = number;

export const DIRECTION_COUNT = pipeDirections.length;

/** `pipeDirections` の順の番号。 */
export const directionIndexes: readonly number[] = pipeDirections.map(
  (_, direction) => direction,
);

export const allOpenings: OpeningMask = (1 << DIRECTION_COUNT) - 1;
const orientationSetCount = 1 << (allOpenings + 1);

export const oppositeDirections: readonly number[] = pipeDirections.map(
  (direction) => pipeDirections.indexOf(getOppositePipeDirection(direction)),
);

function toOpeningMask(directions: readonly PipeDirection[]): OpeningMask {
  return directions.reduce(
    (mask, direction) => mask | (1 << pipeDirections.indexOf(direction)),
    0,
  );
}

/** 添字は、上を向いた形から右に90度回した回数。 */
const openingMasksByTurn: Readonly<Record<PipeKind, readonly OpeningMask[]>> = {
  end: listTurnedMasks("end"),
  straight: listTurnedMasks("straight"),
  curve: listTurnedMasks("curve"),
  tee: listTurnedMasks("tee"),
};

function listTurnedMasks(kind: PipeKind): OpeningMask[] {
  return Array.from({ length: countPipeTurns(kind) }, (_, turn) =>
    toOpeningMask(listPipeOpenings(kind, turn)),
  );
}

const pipeKinds = Object.keys(openingMasksByTurn) as PipeKind[];

const pipeKindByOpenings = new Map(
  pipeKinds.flatMap((kind) =>
    openingMasksByTurn[kind].map((openings) => [openings, kind] as const),
  ),
);

export function getPipeKindOfOpenings(openings: OpeningMask): PipeKind {
  return pipeKindByOpenings.get(openings)!;
}

export function getPipeTurnOfOpenings(
  kind: PipeKind,
  openings: OpeningMask,
): number {
  return openingMasksByTurn[kind].indexOf(openings);
}

export function listOrientations(kind: PipeKind): readonly OpeningMask[] {
  return openingMasksByTurn[kind];
}

export function getEveryOrientation(kind: PipeKind): OrientationSet {
  return openingMasksByTurn[kind].reduce(
    (orientations, openings) => orientations | (1 << openings),
    0,
  );
}

export function countOpenings(openings: OpeningMask): number {
  let count = 0;
  for (let rest = openings; rest !== 0; rest &= rest - 1) {
    count += 1;
  }
  return count;
}

export function isSettled(orientations: OrientationSet): boolean {
  return (orientations & (orientations - 1)) === 0;
}

const openingsByOrientationSet = new Array<readonly OpeningMask[]>(
  orientationSetCount,
);

/** 残った向きを、`OpeningMask` の小さい順に並べる。 */
export function listOpeningsInSet(
  orientations: OrientationSet,
): readonly OpeningMask[] {
  return openingsByOrientationSet[orientations]!;
}

/** 残った向きの全部で開いている口。 */
export const sharedOpenings = new Uint8Array(orientationSetCount);

/** 残った向きのどれかで開いている口。 */
export const possibleOpenings = new Uint8Array(orientationSetCount);

/** 添字は `開くと分かった口 | 閉じると分かった口 << DIRECTION_COUNT`。値は、それと食い違わない向きの全部。 */
export const orientationsByKnownOpenings = new Uint16Array(
  1 << (DIRECTION_COUNT * 2),
);

function fillOrientationSetTables(): void {
  for (const kind of pipeKinds) {
    const every = getEveryOrientation(kind);
    for (let subset = every; subset !== 0; subset = (subset - 1) & every) {
      const list: OpeningMask[] = [];
      let shared = allOpenings;
      let possible = 0;
      for (let openings = 1; openings <= allOpenings; openings += 1) {
        if ((subset >> openings) & 1) {
          list.push(openings);
          shared &= openings;
          possible |= openings;
        }
      }
      openingsByOrientationSet[subset] = list;
      sharedOpenings[subset] = shared;
      possibleOpenings[subset] = possible;
    }
  }
}

function fillKnownOpeningsTable(): void {
  for (let known = 0; known < orientationsByKnownOpenings.length; known += 1) {
    const opened = known & allOpenings;
    const closed = known >> DIRECTION_COUNT;
    let orientations = 0;
    for (let openings = 1; openings <= allOpenings; openings += 1) {
      if ((openings & opened) === opened && (openings & closed) === 0) {
        orientations |= 1 << openings;
      }
    }
    orientationsByKnownOpenings[known] = orientations;
  }
}

fillOrientationSetTables();
fillKnownOpeningsTable();
