import type { BoardPoint } from "@/games/fleet-puzzle/ui/board/board-geometry";
import type { MistOpeningFrame } from "@/games/fleet-puzzle/ui/board/clear/clear-steps";

type FleetPuzzleMistOpeningProps = {
  center: BoardPoint;
  frames: readonly MistOpeningFrame[];
};

const EDGE_POINT_COUNT = 48;
/** 縁のうねり。1周の山の数が違うものを重ね、花びらのようにそろって見えないようにする。 */
const EDGE_WAVES = [
  { count: 3, depth: 0.03, phase: 0.8 },
  { count: 5, depth: 0.028, phase: 2 },
] as const;
const EDGE_WAVE_DEPTH = EDGE_WAVES.reduce(
  (total, { depth }) => total + depth,
  0,
);

type Point = readonly [number, number];

function getMiddle([leftX, leftY]: Point, [rightX, rightY]: Point): Point {
  return [(leftX + rightX) / 2, (leftY + rightY) / 2];
}

function formatPoint([x, y]: Point): string {
  return `${x.toFixed(4)} ${y.toFixed(4)}`;
}

/** 霧の切れ間の形。半径 1 の円を含み、ゆるくうねる丸い縁にする。 */
function createOpeningPath(): string {
  const points = Array.from({ length: EDGE_POINT_COUNT }, (_, index): Point => {
    const angle = (index / EDGE_POINT_COUNT) * Math.PI * 2;
    const radius = EDGE_WAVES.reduce(
      (total, { count, depth, phase }) =>
        total + depth * Math.cos(angle * count + phase),
      1 + EDGE_WAVE_DEPTH,
    );
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
  const [first = [1, 0] as const] = points;
  const start = getMiddle(points.at(-1) ?? first, first);
  const curves = points.map(
    (point, index) =>
      `Q${formatPoint(point)} ${formatPoint(getMiddle(point, points[index + 1] ?? first))}`,
  );
  return `M${formatPoint(start)}${curves.join("")}Z`;
}

const openingPath = createOpeningPath();

/**
 * クリアで広がる霧の切れ間。晴れた海も霧もそれぞれ1色なので、霧に穴を開けずに、海の色の形を霧の上で広げる。
 */
export function FleetPuzzleMistOpening({
  center,
  frames,
}: FleetPuzzleMistOpeningProps) {
  return (
    <g transform={`translate(${center.x} ${center.y})`}>
      <path
        data-clear-part="mist-opening"
        data-clear-frames={JSON.stringify(frames)}
        d={openingPath}
        className="fill-(--sea-water) opacity-0"
      />
    </g>
  );
}
