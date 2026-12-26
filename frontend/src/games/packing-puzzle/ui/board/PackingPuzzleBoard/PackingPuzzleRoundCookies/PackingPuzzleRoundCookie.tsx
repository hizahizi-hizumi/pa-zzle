type PackingPuzzleRoundCookieProps = {
  row: number;
  column: number;
};

const RADIUS_CELLS = 0.4;
const HOLE_RADIUS_CELLS = 0.13;
const SCALLOP_COUNT = 16;
const OUTLINE_POINT_COUNT = 180;

const scallopedPath = `M${Array.from(
  { length: OUTLINE_POINT_COUNT },
  (_, index) => {
    const angle = (index / OUTLINE_POINT_COUNT) * Math.PI * 2;
    const radius =
      RADIUS_CELLS *
      (0.95 + 0.06 * Math.abs(Math.sin((SCALLOP_COUNT / 2) * angle)));
    return `${(radius * Math.cos(angle)).toFixed(4)} ${(radius * Math.sin(angle)).toFixed(4)}`;
  },
).join("L")}Z`;

/** 始めから缶に入っている、真ん中に穴のあいた丸いクッキー。 */
export function PackingPuzzleRoundCookie({
  row,
  column,
}: PackingPuzzleRoundCookieProps) {
  return (
    <g transform={`translate(${column + 0.5} ${row + 0.5})`}>
      <path d={scallopedPath} fill="var(--packing-round-cookie)" />
      <circle r={HOLE_RADIUS_CELLS} fill="var(--packing-round-cookie-card)" />
    </g>
  );
}
