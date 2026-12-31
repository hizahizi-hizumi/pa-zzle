import { getBeadPath } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/bead-shape";
import { NumberSnakeEyes } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/NumberSnakeBead/NumberSnakeEyes";
import { NumberSnakeBeadFrame } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/NumberSnakeBeadFrame";
import type { NumberBead } from "@/games/number-snake/ui/board/NumberSnakeBoard/number-beads";

type NumberSnakeBeadProps = {
  bead: NumberBead;
  given: boolean;
  /** 続く数字が離れているか。 */
  separated: boolean;
  nearestToSelected: boolean;
};

/** 最初から見えている数字は外せないので、面を残して赤い線で囲む。 */
const separatedGivenOutlines = [
  {
    color: "var(--play-wrong)",
    reach: "(var(--border-width-play-line) + var(--border-width-play-wrong))",
  },
  { color: "var(--play-touch)", reach: "var(--border-width-play-line)" },
] as const;

function getFaceColor(given: boolean, separated: boolean): string {
  if (given) {
    return "var(--play-fixed)";
  }
  return separated ? "var(--play-wrong)" : "var(--play-touch)";
}

/** 数字を載せる丸。1はしっぽの先、最後の数字は蛇の頭になる。 */
export function NumberSnakeBead({
  bead,
  given,
  separated,
  nearestToSelected,
}: NumberSnakeBeadProps) {
  const path = getBeadPath(bead, nearestToSelected);
  return (
    <NumberSnakeBeadFrame bead={bead} nearestToSelected={nearestToSelected}>
      <g
        data-bead-face={bead.number}
        fill="currentColor"
        style={{ color: getFaceColor(given, separated) }}
      >
        {given &&
          separated &&
          separatedGivenOutlines.map(({ color, reach }) => (
            <path
              key={color}
              d={path}
              fill={color}
              stroke={color}
              // 線の内側の半分は、上に重ねる丸に隠れる。
              style={{ strokeWidth: `calc(${reach} * 2)` }}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        <path d={path} />
        {bead.end?.kind === "head" && (
          <NumberSnakeEyes snoutShortened={nearestToSelected} />
        )}
      </g>
    </NumberSnakeBeadFrame>
  );
}
