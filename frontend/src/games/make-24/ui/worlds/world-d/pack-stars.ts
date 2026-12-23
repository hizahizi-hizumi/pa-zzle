import { palette } from "@/games/make-24/ui/worlds/world-d/scene";

/** 合わせる動きの時刻（ミリ秒）。音の鳴る約120ミリ秒に、2つの玉がぶつかって割れる。 */
export const PACK_TIMES = { meet: 115, close: 300, end: 350 } as const;

const GRAINS_PER_NUMBER = 16;
const GRAIN_RADIUS = 1.75;
const GRAIN_PITCH = 3.7;

type Point = { x: number; y: number };
export type PackedBall = { center: Point; radius: number; count: number };

/** 星を丸く詰めた並び（中心から外へ）。 */
function listPackedGrains(count: number): Point[] {
  const points: Point[] = [];
  for (let row = -8; row <= 8; row += 1) {
    for (let column = -8; column <= 8; column += 1) {
      points.push({
        x: (column + (row % 2 === 0 ? 0.2 : 0.7)) * GRAIN_PITCH,
        y: (row * 0.866 + 0.15) * GRAIN_PITCH,
      });
    }
  }
  return points
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
    .slice(0, count);
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const easeInOut = (value: number) => value * value * (3 - 2 * value);

export type StarPacking = {
  first: PackedBall;
  second: PackedBall;
  result: PackedBall;
};

/** 割れた2つの玉の星が、1つの玉に詰め合わされるところを描く。`time` は押してからのミリ秒。 */
export function drawStarPacking(
  context: CanvasRenderingContext2D,
  { first, second, result }: StarPacking,
  time: number,
): void {
  const progress = clamp(
    (time - PACK_TIMES.meet) / (PACK_TIMES.close - PACK_TIMES.meet),
  );
  if (time < PACK_TIMES.meet || time >= PACK_TIMES.close + 20) {
    return;
  }
  const angle = Math.atan2(
    first.center.y - second.center.y,
    first.center.x - second.center.x,
  );
  const gather = easeInOut(clamp(progress / 0.62));
  const disc = (center: Point, radius: number, fill: string) => {
    context.fillStyle = fill;
    context.beginPath();
    context.arc(center.x, center.y, radius, 0, Math.PI * 2);
    context.fill();
  };

  // 新しい玉の内側。
  context.globalAlpha = clamp(progress / 0.3);
  disc(result.center, result.radius, palette.paperShade);
  disc(result.center, result.radius - 1.2, palette.label);

  // 割れた殻。
  context.globalAlpha = 1 - clamp((progress - 0.25) / 0.4);
  for (const ball of [first, second]) {
    const open = 1 - (1 - clamp(progress / 0.5)) ** 2;
    for (const side of [-1, 1]) {
      context.save();
      context.translate(ball.center.x, ball.center.y);
      context.rotate(angle);
      context.translate(0, side * ball.radius * 0.75 * open);
      context.rotate(side * 0.7 * open);
      context.fillStyle = palette.paper;
      context.beginPath();
      context.arc(0, 0, ball.radius, 0, Math.PI, side < 0);
      context.arc(0, 0, ball.radius * 0.84, Math.PI, 0, side > 0);
      context.fill();
      context.restore();
    }
  }
  context.globalAlpha = 1;

  // 星。先の玉は朱、後の玉は墨で、詰めた後も両方が混ざって残る。
  const total = (first.count + second.count) * GRAINS_PER_NUMBER;
  const targets = listPackedGrains(total);
  const firstCount = first.count * GRAINS_PER_NUMBER;
  const firstStart = listPackedGrains(firstCount);
  const secondStart = listPackedGrains(total - firstCount);
  let firstIndex = 0;
  let secondIndex = 0;
  targets.forEach((target, index) => {
    const share = Math.round(((index + 1) * firstCount) / total);
    const fromFirst = share > firstIndex && firstIndex < firstCount;
    const ball = fromFirst ? first : second;
    const start = fromFirst
      ? firstStart[firstIndex++]
      : secondStart[secondIndex++];
    if (!start) {
      return;
    }
    const from = { x: ball.center.x + start.x, y: ball.center.y + start.y };
    const to = { x: result.center.x + target.x, y: result.center.y + target.y };
    disc(
      {
        x: from.x + (to.x - from.x) * gather,
        y: from.y + (to.y - from.y) * gather,
      },
      GRAIN_RADIUS,
      fromFirst ? palette.red : palette.ink,
    );
  });

  // 両側から紙が閉じる。
  const closing = easeInOut(clamp((progress - 0.66) / 0.34));
  if (closing > 0) {
    context.save();
    context.beginPath();
    context.arc(
      result.center.x,
      result.center.y,
      result.radius,
      0,
      Math.PI * 2,
    );
    context.clip();
    for (const side of [-1, 1]) {
      disc(
        {
          x: result.center.x + side * result.radius * (2.6 - 1.7 * closing),
          y: result.center.y,
        },
        result.radius * 1.5,
        side < 0 ? palette.paperLight : palette.paper,
      );
    }
    context.restore();
  }
}
