import { placeCenters } from "@/games/make-24/ui/worlds/world-a/foundry-layout";
import {
  getDropsDistance,
  sampleGrid,
  traceContour,
} from "@/games/make-24/ui/worlds/world-a/heat-field";
import { getLumpDrops } from "@/games/make-24/ui/worlds/world-a/lump-shapes";

type Point = readonly [number, number];

function getSegmentDistance(
  x: number,
  y: number,
  [startX, startY]: Point,
  [endX, endY]: Point,
): number {
  const alongX = endX - startX;
  const alongY = endY - startY;
  const ratio = Math.min(
    Math.max(
      ((x - startX) * alongX + (y - startY) * alongY) /
        (alongX * alongX + alongY * alongY),
      0,
    ),
    1,
  );
  return Math.hypot(x - startX - alongX * ratio, y - startY - alongY * ratio);
}

function getBoxDistance(
  x: number,
  y: number,
  [left, top]: Point,
  [right, bottom]: Point,
): number {
  const outsideX = Math.max(left - x, x - right);
  const outsideY = Math.max(top - y, y - bottom);
  return outsideX > 0 && outsideY > 0
    ? Math.hypot(outsideX, outsideY)
    : Math.max(outsideX, outsideY);
}

// 「24」の彫り。太さをそろえた字を、丸い刃で彫った溝として組む。
const TOP = 2.7;
const BOTTOM = 23.4;
const STROKE = 5.9;
const HALF = STROKE / 2;

const twoCenter: Point = [40.1, 10.9];
const twoRadius = 8.2 - HALF;
const twoFoot: Point = [35, BOTTOM - HALF];
/** 弧から、足もとへまっすぐ下る接線に移る角度。 */
const twoTurn = (() => {
  const dx = twoFoot[0] - twoCenter[0];
  const dy = twoFoot[1] - twoCenter[1];
  return Math.atan2(dy, dx) - Math.acos(twoRadius / Math.hypot(dx, dy));
})();
const twoTurnPoint: Point = [
  twoCenter[0] + twoRadius * Math.cos(twoTurn),
  twoCenter[1] + twoRadius * Math.sin(twoTurn),
];
const twoStart = Math.PI * 1.08;

function getTwoDistance(x: number, y: number): number {
  const dx = x - twoCenter[0];
  const dy = y - twoCenter[1];
  const ring = Math.abs(Math.hypot(dx, dy) - twoRadius) - HALF;
  // 弧の無い側（左下）を、2つの端の向きで切り取る。
  const beforeStart = dx * Math.sin(twoStart) - dy * Math.cos(twoStart);
  const afterTurn = -dx * Math.sin(twoTurn) + dy * Math.cos(twoTurn);
  const arc = Math.max(ring, Math.min(beforeStart, afterTurn));
  const slope = Math.max(
    getSegmentDistance(x, y, twoTurnPoint, twoFoot) - HALF,
    y - BOTTOM,
  );
  const base = getBoxDistance(
    x,
    y,
    [31.6, BOTTOM - STROKE * 0.94],
    [48.4, BOTTOM],
  );
  return Math.min(arc, slope, base);
}

const fourStem = 63.6;
const fourBar = 17.2;
const fourTip: Point = [53.4, fourBar - 0.4];

function getFourDistance(x: number, y: number): number {
  const stem = getBoxDistance(
    x,
    y,
    [fourStem - HALF, TOP],
    [fourStem + HALF, BOTTOM],
  );
  const bar = getBoxDistance(
    x,
    y,
    [50.6, fourBar - 2.5],
    [69.4, fourBar + 2.5],
  );
  const slope = Math.max(
    getSegmentDistance(x, y, [fourStem - 0.4, TOP - 1], fourTip) - HALF * 0.96,
    TOP - y,
    y - fourBar - 2.5,
    50.6 - x,
  );
  return Math.min(stem, bar, slope);
}

const digitsGrid = sampleGrid(
  (x, y) => Math.min(getTwoDistance(x, y), getFourDistance(x, y)),
  { left: 5, top: -24, right: 96, bottom: 49 },
  0.45,
);

/** 型の彫りと、そこで固まった金属の等高線。 */
export const digitsContours = {
  lip: traceContour(digitsGrid, { level: 0.35, shiftY: 0.75 }),
  wall: traceContour(digitsGrid, { level: 0 }),
  floor: traceContour(digitsGrid, { level: 0, shiftY: 2 }),
  rim: traceContour(digitsGrid, { level: 0 }),
  skin: traceContour(digitsGrid, { level: -0.45, shiftY: -0.25 }),
  crest: traceContour(digitsGrid, { level: -0.75, shiftY: -0.45 }),
  core: traceContour(digitsGrid, { level: -1.05, shiftY: 0 }),
  sandNear: traceContour(digitsGrid, {
    level: 2.8,
    roughness: { amount: 0.8, scale: 0.09, seed: 11 },
  }),
  sandRim: traceContour(digitsGrid, {
    level: 11.5,
    roughness: { amount: 2.2, scale: 0.06, seed: 13 },
  }),
  sandFar: traceContour(digitsGrid, {
    level: 6.2,
    roughness: { amount: 1.4, scale: 0.08, seed: 12 },
  }),
};

const blockGrid = sampleGrid(
  (x, y) => getBoxDistance(x, y, [16.5, 2.4], [83.5, 23.4]) - 3,
  { left: 8, top: -6, right: 92, bottom: 32 },
  0.7,
);
const blockNoise = { amount: 0.9, scale: 0.09, seed: 41 };

/** 突き固めた鋳型の砂。まわりの砂より細かく明るい。 */
export const blockContours = {
  shade: traceContour(blockGrid, {
    level: 0.2,
    shiftY: 0.9,
    roughness: blockNoise,
  }),
  crest: traceContour(blockGrid, { level: 0, roughness: blockNoise }),
  face: traceContour(blockGrid, {
    level: -0.35,
    shiftY: 0.45,
    roughness: blockNoise,
  }),
};

/** 彫りを満たしていく流れの芯。湯口から入って字の端まで届く。 */
export const digitsFlows = [
  {
    // 2: 足もとの右から入り、斜めを上って弧を回る。
    path: `M44 ${BOTTOM + 2}V${BOTTOM - HALF}H${twoFoot[0]}L${twoTurnPoint[0]} ${twoTurnPoint[1]}A${twoRadius} ${twoRadius} 0 1 0 ${twoCenter[0] + twoRadius * Math.cos(twoStart + 0.25)} ${twoCenter[1] + twoRadius * Math.sin(twoStart + 0.25)}`,
    start: 0,
    end: 1,
  },
  {
    // 4: 軸を上り切って、斜めを下る。
    path: `M${fourStem} ${BOTTOM + 2}V${TOP + 1.5}L${fourTip[0]} ${fourTip[1]}`,
    start: 0.04,
    end: 0.92,
  },
  { path: `M${fourStem} ${fourBar}H50`, start: 0.32, end: 0.85 },
  { path: `M${fourStem} ${fourBar}H70`, start: 0.32, end: 0.6 },
] as const;
export const DIGITS_FLOW_WIDTH = STROKE * 1.55;

// 湯道。4つの置き場所から真ん中に集まり、上で二股に分かれて24の2つの字に入る。
const TRUNK_X = 50;
const FORK_Y = 32;
const forks = [
  [
    [TRUNK_X, FORK_Y],
    [TRUNK_X, 27.4],
    [44, 28.4],
    [44, BOTTOM - 1],
  ],
  [
    [TRUNK_X, FORK_Y],
    [TRUNK_X, 26.4],
    [63.6, 30],
    [63.6, BOTTOM - 1],
  ],
] as const satisfies readonly (readonly Point[])[];

const forkSegments = forks.flatMap(([start, near, far, end]) => {
  const points = Array.from({ length: 11 }, (_, index): Point => {
    const ratio = index / 10;
    const rest = 1 - ratio;
    const at = (axis: 0 | 1) =>
      rest ** 3 * start[axis] +
      3 * rest ** 2 * ratio * near[axis] +
      3 * rest * ratio ** 2 * far[axis] +
      ratio ** 3 * end[axis];
    return [at(0), at(1)];
  });
  return points
    .slice(1)
    .map((point, index) => [points[index]!, point] as const);
});

const channelSegments: readonly (readonly [Point, Point])[] = [
  ...forkSegments,
  [
    [TRUNK_X, placeCenters[2].y],
    [TRUNK_X, FORK_Y],
  ],
  [
    [placeCenters[0].x, placeCenters[0].y],
    [placeCenters[1].x, placeCenters[1].y],
  ],
  [
    [placeCenters[2].x, placeCenters[2].y],
    [placeCenters[3].x, placeCenters[3].y],
  ],
];

const hollowDistances = placeCenters.map((_, place) =>
  getDropsDistance(
    getLumpDrops(place, 1).map((drop) => ({
      ...drop,
      a: drop.a - 2.6,
      b: drop.b - 2.6,
    })),
    1,
  ),
);

const channelsGrid = sampleGrid(
  (x, y) =>
    Math.min(
      ...channelSegments.map(
        ([start, end]) => getSegmentDistance(x, y, start, end) - 1.15,
      ),
      ...hollowDistances.map((distanceAt) => distanceAt(x, y)),
    ),
  { left: -4, top: 16, right: 104, bottom: 108 },
  0.7,
);
const channelsNoise = { amount: 0.8, scale: 0.09, seed: 21 };

/** 塊を置いたくぼみと湯道の等高線。 */
export const channelsContours = {
  lip: traceContour(channelsGrid, {
    level: 0.1,
    shiftY: 0.6,
    roughness: channelsNoise,
  }),
  wall: traceContour(channelsGrid, { level: 0, roughness: channelsNoise }),
  floor: traceContour(channelsGrid, {
    level: 0,
    shiftY: 0.9,
    roughness: channelsNoise,
  }),
};

/** 塊の湯が、湯道へ落ちていく口。 */
export function getRunnerMouth(place: number): number {
  const { x } = placeCenters[place]!;
  return x + Math.sign(TRUNK_X - x) * 17;
}

/** 置き場所から、24の2つの字の入り口までの道。 */
export function getRunnerPaths(place: number): readonly string[] {
  const { y } = placeCenters[place]!;
  return forks.map(
    ([start, near, far, end]) =>
      `M${getRunnerMouth(place)} ${y}H${TRUNK_X}V${start[1]}C${near.join(" ")} ${far.join(" ")} ${end.join(" ")}`,
  );
}
