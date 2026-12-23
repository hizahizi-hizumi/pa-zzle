import { createSeededRandom } from "@/games/make-24/ui/worlds/world-c/chalk-texture";

export type Point = { x: number; y: number };

const round = (value: number) => Math.round(value * 100) / 100;

/** 点をなめらかにつないだ線。 */
export function toSmoothPath(points: readonly Point[]): string {
  const at = (index: number) =>
    points[Math.min(points.length - 1, Math.max(0, index))] as Point;
  let path = `M${round(at(0).x)} ${round(at(0).y)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const [before, start, end, after] = [-1, 0, 1, 2].map((step) =>
      at(index + step),
    ) as [Point, Point, Point, Point];
    const numbers = [
      start.x + (end.x - before.x) / 6,
      start.y + (end.y - before.y) / 6,
      end.x - (after.x - start.x) / 6,
      end.y - (after.y - start.y) / 6,
      end.x,
      end.y,
    ];
    path += `C${numbers.map(round).join(" ")}`;
  }
  return path;
}

/** なめらかにつないだ線の上の点。ほかの字に重ならないかを調べるのに使う。 */
export function sampleCurve(points: readonly Point[]): Point[] {
  const steps = 8;
  const at = (index: number) =>
    points[Math.min(points.length - 1, Math.max(0, index))] as Point;
  const samples = [at(0)];
  for (let index = 0; index < points.length - 1; index += 1) {
    for (let step = 1; step <= steps; step += 1) {
      const progress = step / steps;
      const blend = (pick: (point: Point) => number) => {
        const [before, start, end, after] = [-1, 0, 1, 2].map((offset) =>
          pick(at(index + offset)),
        ) as [number, number, number, number];
        return (
          start +
          0.5 *
            progress *
            (end -
              before +
              progress * (2 * before - 5 * start + 4 * end - after) +
              progress ** 2 * (3 * (start - end) + after - before))
        );
      };
      samples.push({ x: blend(({ x }) => x), y: blend(({ y }) => y) });
    }
  }
  return samples;
}

type LoopShape = {
  center?: Point;
  halfWidth: number;
  halfHeight: number;
  /** 書き始めの向き（ラジアン）。 */
  startAngle?: number;
  /** 2 で楕円。大きいほど四角に近い。 */
  squareness?: number;
  /** 何周するか。1を超えた分だけ、書き終わりが重なる。 */
  turns?: number;
  clockwise?: boolean;
  /** 書き終わりが、書き始めからずれる割合。 */
  drift?: number;
  seed: number;
};

export function getLoopPoint(
  angle: number,
  halfWidth: number,
  halfHeight: number,
  squareness = 2,
): Point {
  const power = (value: number) =>
    Math.sign(value) * Math.abs(value) ** (2 / squareness);
  return {
    x: halfWidth * power(Math.cos(angle)),
    y: halfHeight * power(Math.sin(angle)),
  };
}

/** 手で描いた囲み。少し歪み、書き始めと書き終わりがぴったりは合わない。 */
export function drawLoop({
  center = { x: 0, y: 0 },
  halfWidth,
  halfHeight,
  startAngle = -2.2,
  squareness = 2.3,
  turns = 1.07,
  clockwise = true,
  drift = 0.05,
  seed,
}: LoopShape): string {
  const random = createSeededRandom(seed);
  const [phaseA, phaseB] = [random() * 6.3, random() * 6.3];
  const count = Math.round(22 * turns);
  const points = Array.from({ length: count + 1 }, (_, index) => {
    const progress = index / count;
    const angle =
      startAngle + (clockwise ? 1 : -1) * progress * turns * Math.PI * 2;
    const swell =
      1 +
      0.02 * Math.sin(2 * angle + phaseA) +
      0.013 * Math.sin(3 * angle + phaseB) +
      // 1周ごとに違う所を通るようにする。
      0.012 * Math.sin(1.5 * angle + phaseA) +
      (progress - 0.5) * drift;
    const point = getLoopPoint(angle, halfWidth, halfHeight, squareness);
    return { x: center.x + point.x * swell, y: center.y + point.y * swell };
  });
  return toSmoothPath(points);
}

/** 手で引いた線が通る点。まっすぐから、わずかに反る。 */
export function bendLine(from: Point, to: Point, seed: number): Point[] {
  const random = createSeededRandom(seed);
  const bend = (random() < 0.5 ? -1 : 1) * (0.05 + random() * 0.04);
  const across = { x: from.y - to.y, y: to.x - from.x };
  return [
    from,
    {
      x: from.x * 0.62 + to.x * 0.38 + across.x * bend,
      y: from.y * 0.62 + to.y * 0.38 + across.y * bend,
    },
    {
      x: from.x * 0.28 + to.x * 0.72 + across.x * bend * 0.7,
      y: from.y * 0.28 + to.y * 0.72 + across.y * bend * 0.7,
    },
    to,
  ];
}

/** 盤面全体を勢いよく2周囲む線。隅に残る数の外側と画面の端の間を通り、下の空きで2本に開く。 */
export function getSurroundingPoints(): Point[] {
  const center = { x: 50, y: 59 };
  const turns = 2.14;
  const count = 56;
  return Array.from({ length: count + 1 }, (_, index) => {
    const progress = index / count;
    const angle = -2 + progress * turns * Math.PI * 2;
    const lower = Math.sin(angle) > 0;
    const point = getLoopPoint(angle, 52.3, 61.4, lower ? 5.6 : 3.4);
    const swell =
      1 + 0.008 * Math.sin(1.5 * angle + 1) + (progress - 0.5) * 0.018;
    return {
      x: center.x + point.x * swell,
      y: center.y + point.y * swell * (lower ? 0.94 + progress * 0.06 : 1),
    };
  });
}
