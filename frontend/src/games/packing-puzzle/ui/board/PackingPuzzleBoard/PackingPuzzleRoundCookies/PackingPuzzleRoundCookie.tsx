import { CRINKLE_RADIUS_RATIO } from "@/games/packing-puzzle/ui/board/cell-outline";

type PackingPuzzleRoundCookieProps = {
  row: number;
  column: number;
};

const SCALLOP_COUNT = 14;
const SCALLOP_BASE_RADIUS_CELLS = 0.38;
const RING_HOLE_RADIUS_CELLS = 0.13;

function createCirclePath(radius: number): string {
  return `M${radius} 0A${radius} ${radius} 0 1 0 ${-radius} 0A${radius} ${radius} 0 1 0 ${radius} 0Z`;
}

function createScallopedCirclePath(baseRadius: number): string {
  const points = Array.from({ length: SCALLOP_COUNT }, (_, index) => {
    const angle = (index / SCALLOP_COUNT) * Math.PI * 2;
    return `${(baseRadius * Math.cos(angle)).toFixed(3)} ${(baseRadius * Math.sin(angle)).toFixed(3)}`;
  });
  const scallopRadius =
    ((baseRadius * Math.PI * 2) / SCALLOP_COUNT) * CRINKLE_RADIUS_RATIO;
  const arcs = [...points.slice(1), points[0]!].map(
    (point) =>
      `A${scallopRadius.toFixed(3)} ${scallopRadius.toFixed(3)} 0 0 1 ${point}`,
  );
  return `M${points[0]}${arcs.join("")}Z`;
}

const ringHolePath = createCirclePath(RING_HOLE_RADIUS_CELLS);
const edgePath = `${createScallopedCirclePath(SCALLOP_BASE_RADIUS_CELLS)}${ringHolePath}`;
const toastedPath = `${createCirclePath(0.355)}${createCirclePath(0.16)}`;
const facePath = `${createCirclePath(0.31)}${createCirclePath(0.2)}`;

/** 始めから缶に入っている、真ん中に穴のあいた丸いクッキー。 */
export function PackingPuzzleRoundCookie({
  row,
  column,
}: PackingPuzzleRoundCookieProps) {
  return (
    <g transform={`translate(${column + 0.5} ${row + 0.5})`} fillRule="evenodd">
      <path
        d={edgePath}
        transform="translate(0.03 0.045)"
        fill="var(--packing-shadow)"
      />
      <path d={edgePath} fill="var(--packing-round-cookie-edge)" />
      <path d={toastedPath} fill="var(--packing-round-cookie-toasted)" />
      <path d={facePath} fill="var(--packing-round-cookie)" />
    </g>
  );
}
