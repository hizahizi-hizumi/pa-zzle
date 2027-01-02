export const pipeDirections = ["up", "right", "down", "left"] as const;

export type PipeDirection = (typeof pipeDirections)[number];

export type PipeKind = "end" | "straight" | "curve" | "tee";

const unturnedOpenings = {
  end: ["up"],
  straight: ["up", "down"],
  curve: ["up", "right"],
  tee: ["up", "right", "down"],
} as const satisfies Record<PipeKind, readonly PipeDirection[]>;

/** 右に90度ずつ回して、始めと同じ形に戻るまでの回数。 */
const turnPeriods = {
  end: 4,
  straight: 2,
  curve: 4,
  tee: 4,
} as const satisfies Record<PipeKind, number>;

function rotateDirection(
  direction: PipeDirection,
  quarterTurns: number,
): PipeDirection {
  const index = pipeDirections.indexOf(direction) + quarterTurns;
  return pipeDirections[index % pipeDirections.length]!;
}

export function getOppositePipeDirection(
  direction: PipeDirection,
): PipeDirection {
  return rotateDirection(direction, 2);
}

/** `turn` は、上を向いた形から右に90度回した回数。 */
export function listPipeOpenings(
  kind: PipeKind,
  turn: number,
): PipeDirection[] {
  return unturnedOpenings[kind].map((direction) =>
    rotateDirection(direction, turn),
  );
}

/** 同じ形になる向きは同じ数で表すので、まっすぐは 0 と 1 だけになる。 */
export function countPipeTurns(kind: PipeKind): number {
  return turnPeriods[kind];
}

export function getNextPipeTurn(kind: PipeKind, turn: number): number {
  return (turn + 1) % turnPeriods[kind];
}
