import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";

const HORIZONTAL_SHARE = { minimum: 0.25, maximum: 0.75 };
/** 幅320の端末で、盤面の広さを残せる行数。 */
const MAXIMUM_QUEUE_ROWS = 3;
/** 単位は px。列に使える幅は、幅320の端末での304より狭く見積もり、ほかは `ShuttleParkingQueue` が長い列を描く寸法に合わせる。 */
const NARROW_QUEUE_WIDTH = 288;
const RUN_GAP = 4;
const SINGLE_RUN_WIDTH = 8;
const PERSON_WIDTH = 6;

function countNarrowQueueRows(passengers: readonly string[]): number {
  let rows = 1;
  let used = 0;
  for (const { length } of passengers.join("").match(/(.)\1*/g) ?? []) {
    const width = length === 1 ? SINGLE_RUN_WIDTH : length * PERSON_WIDTH;
    if (used > 0 && used + RUN_GAP + width > NARROW_QUEUE_WIDTH) {
      rows += 1;
      used = width;
    } else {
      used += (used > 0 ? RUN_GAP : 0) + width;
    }
  }
  return rows;
}

export function isShuttleParkingPresentable({
  lot,
  passengers,
}: ShuttleParkingProblem): boolean {
  const horizontalShare =
    lot.cars.filter(({ orientation }) => orientation === "horizontal").length /
    lot.cars.length;
  return (
    horizontalShare >= HORIZONTAL_SHARE.minimum &&
    horizontalShare <= HORIZONTAL_SHARE.maximum &&
    countNarrowQueueRows(passengers) <= MAXIMUM_QUEUE_ROWS
  );
}
