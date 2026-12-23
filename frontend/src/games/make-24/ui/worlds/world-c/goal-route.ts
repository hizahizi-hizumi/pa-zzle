import {
  getCellCenter,
  liveLoop,
  TARGET_Y,
} from "@/games/make-24/ui/worlds/world-c/board-layout";
import {
  type Point,
  sampleCurve,
} from "@/games/make-24/ui/worlds/world-c/hand-strokes";
import {
  getDistance,
  getDistanceToNumber,
} from "@/games/make-24/ui/worlds/world-c/sign-placement";
import type { CalculationTree } from "@/games/make-24/ui/worlds/world-c/tree-types";

/** 通ってみる縦の道。盤面の端からの長さで、良いと思う順に並べる。 */
const LANES = [13, 14.5, 11.5, 16, 10, 17.5] as const;
const NUMBER_ROOM = 2.4;
const SIGN_ROOM = 3.4;
const LINE_ROOM = 2;

/** できた24の囲みから、上の「24」の横へ届く線。跡の数と記号に触れない道を選ぶ。 */
export function routeGoal(cell: number, { numbers, lines }: CalculationTree) {
  const center = getCellCenter(cell);
  const loopTop = center.y - liveLoop.halfHeight;
  const mirrored = center.x > 50;
  const place = (points: readonly Point[]) =>
    mirrored ? points.map(({ x, y }) => ({ x: 100 - x, y })) : [...points];
  const end = [
    { x: 16.5, y: TARGET_Y + 3 },
    { x: 24.5, y: TARGET_Y },
  ];
  if (cell < 2) {
    return place([
      { x: 17, y: loopTop - 0.8 },
      { x: 13.8, y: loopTop - 8.5 },
      ...end,
    ]);
  }
  const routes = LANES.map((lane) =>
    place([
      { x: 12.5, y: loopTop + 0.6 },
      { x: lane, y: loopTop - 12 },
      { x: lane, y: loopTop - 30 },
      { x: 12.6, y: loopTop - 45 },
      ...end,
    ]),
  );
  const measureTrouble = (route: readonly Point[]) => {
    let trouble = 0;
    for (const point of sampleCurve(route)) {
      for (const number of numbers) {
        trouble +=
          20 * Math.max(0, NUMBER_ROOM - getDistanceToNumber(point, number));
      }
      for (const { sign, samples } of lines) {
        if (sign) {
          trouble +=
            60 * Math.max(0, SIGN_ROOM - getDistance(point, sign.center));
        }
        const nearest = Math.min(
          ...samples.map((sample) => getDistance(point, sample)),
        );
        trouble += Math.max(0, LINE_ROOM - nearest);
      }
    }
    return trouble;
  };
  return routes.reduce((best, route) =>
    measureTrouble(route) < measureTrouble(best) - 0.01 ? route : best,
  );
}
