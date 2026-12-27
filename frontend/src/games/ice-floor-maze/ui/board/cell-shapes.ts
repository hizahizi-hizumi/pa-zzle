import type { IceFloorMazePoint } from "@/games/ice-floor-maze/ui/board/board-geometry";

/** パスの文字列を短く保つため、座標を丸める。 */
function roundIceFloorMazeCoordinate(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** 各形の座標もマスの左上を原点とし、1マスを1単位とする。 */

export const iceFloorMazeBrittleHalfTiltSigns = [-1, 1] as const;

const crackCenter = [0.44, 0.54] as const;

const crackBranches = [
  { knee: [0.6, 0.3], edge: [0.76, 0], reach: 0.6 },
  { knee: [0.7, 0.72], edge: [1, 0.84], reach: 0.35 },
  { knee: [0.22, 0.44], edge: [0, 0.3], reach: 0.45 },
] as const;

const cornersBetweenBranches = [
  [[1, 0]],
  [
    [1, 1],
    [0, 1],
  ],
  [[0, 0]],
] as const;

export const iceFloorMazeThinIceShardPolygons = crackBranches.map(
  (branch, index) => {
    const next = crackBranches[(index + 1) % crackBranches.length]!;
    return [
      crackCenter,
      branch.knee,
      branch.edge,
      ...cornersBetweenBranches[index]!,
      next.edge,
      next.knee,
    ];
  },
);

export const iceFloorMazeThinIceShardDirections = [
  { x: 0.8, y: -0.4 },
  { x: 0, y: 1 },
  { x: -0.6, y: -0.6 },
] as const satisfies readonly IceFloorMazePoint[];

function formatPoint(x: number, y: number): string {
  return `${Math.round(x * 1000) / 1000} ${Math.round(y * 1000) / 1000}`;
}

export function createIceFloorMazeCrackPath(): string {
  return crackBranches
    .map(({ knee, edge, reach }) => {
      const endX = knee[0] + reach * (edge[0] - knee[0]);
      const endY = knee[1] + reach * (edge[1] - knee[1]);
      return `M${formatPoint(crackCenter[0], crackCenter[1])}L${formatPoint(knee[0], knee[1])}L${formatPoint(endX, endY)}`;
    })
    .join("");
}

export function formatIceFloorMazePolygon(
  points: readonly (readonly [number, number])[],
): string {
  return points.map(([x, y]) => `${x},${y}`).join(" ");
}

type Point = readonly [number, number];

function mid(a: Point, b: Point): Point {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}

/** 点を順に丸くつないだ閉じた形。各点を制御点に、辺の中点を通る。 */
function createIceFloorMazeBlobPath(points: readonly Point[]): string {
  const last = points[points.length - 1]!;
  const start = mid(last, points[0]!);
  const segments = points.map((point, index) => {
    const next = points[(index + 1) % points.length]!;
    const end = mid(point, next);
    return `Q${roundIceFloorMazeCoordinate(point[0])} ${roundIceFloorMazeCoordinate(point[1])} ${roundIceFloorMazeCoordinate(end[0])} ${roundIceFloorMazeCoordinate(end[1])}`;
  });
  return `M${roundIceFloorMazeCoordinate(start[0])} ${roundIceFloorMazeCoordinate(start[1])}${segments.join("")}Z`;
}

/** 通れるマスに戻ったことが分かるよう、少なく小さく残す。 */
export const iceFloorMazeRubbleChips: readonly string[] = [
  createIceFloorMazeBlobPath([
    [0.24, 0.3],
    [0.4, 0.24],
    [0.44, 0.38],
    [0.28, 0.44],
  ]),
  createIceFloorMazeBlobPath([
    [0.58, 0.44],
    [0.74, 0.42],
    [0.74, 0.58],
    [0.58, 0.58],
  ]),
  createIceFloorMazeBlobPath([
    [0.3, 0.66],
    [0.44, 0.62],
    [0.48, 0.76],
    [0.32, 0.78],
  ]),
];

export const iceFloorMazeSnowDrift = createIceFloorMazeBlobPath([
  [0.14, 0.2],
  [0.5, 0.08],
  [0.86, 0.18],
  [0.94, 0.5],
  [0.84, 0.84],
  [0.5, 0.94],
  [0.16, 0.86],
  [0.06, 0.52],
]);
