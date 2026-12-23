type PackingPuzzleCandyCupProps = {
  row: number;
  column: number;
};

const PLEAT_COUNT = 14;
const PLEAT_OUTER_RADIUS = 0.47;
const PLEAT_INNER_RADIUS = 0.41;

const pleatedEdgePath = `M${Array.from(
  { length: PLEAT_COUNT * 2 },
  (_, index) => {
    const radius = index % 2 === 0 ? PLEAT_OUTER_RADIUS : PLEAT_INNER_RADIUS;
    const angle = (index / PLEAT_COUNT) * Math.PI;
    return `${(0.5 + radius * Math.cos(angle)).toFixed(3)} ${(0.5 + radius * Math.sin(angle)).toFixed(3)}`;
  },
).join("L")}Z`;

/** ひだのある紙カップに入った、丸いチョコレート。 */
export function PackingPuzzleCandyCup({
  row,
  column,
}: PackingPuzzleCandyCupProps) {
  return (
    <g transform={`translate(${column} ${row})`}>
      <path
        d={pleatedEdgePath}
        transform="translate(0.03 0.04)"
        fill="var(--packing-shadow)"
      />
      <path d={pleatedEdgePath} fill="var(--packing-cup-pleat)" />
      <circle cx={0.5} cy={0.5} r={0.385} fill="var(--packing-cup)" />
      <circle cx={0.5} cy={0.5} r={0.3} fill="var(--packing-candy)" />
      <path
        d="M0.33 0.52q0.085-0.15 0.17 0t0.17 0"
        fill="none"
        stroke="var(--packing-candy-drizzle)"
        strokeWidth={0.05}
        strokeLinecap="round"
      />
    </g>
  );
}
