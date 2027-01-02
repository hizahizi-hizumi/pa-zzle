import {
  HEAD_DISTANCE,
  STICK_LENGTH,
} from "@/games/matchstick/ui/board/board-geometry";

const STICK_WIDTH = 0.12;
export const HEAD_RADIUS = { x: 0.11, y: 0.09 };

/** 軸と頭をつないだ、マッチ棒の外形。軸の端から頭の付け根までの長さは、頭の丸みに隠れる所まで取る。 */
export const silhouettePath = createSilhouettePath();

function createSilhouettePath(): string {
  const half = STICK_WIDTH / 2;
  const neck =
    HEAD_DISTANCE - HEAD_RADIUS.x * Math.sqrt(1 - (half / HEAD_RADIUS.y) ** 2);
  return `M${-STICK_LENGTH / 2} ${-half}H${neck}A${HEAD_RADIUS.x} ${HEAD_RADIUS.y} 0 1 1 ${neck} ${half}H${-STICK_LENGTH / 2}Z`;
}
