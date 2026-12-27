import { BODY_WIDTH } from "@/games/number-snake/ui/board/board-geometry";
import {
  BEAD_RADIUS,
  getBeadPath,
  getBeadScale,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/bead-shape";
import { NumberSnakeEyes } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/NumberSnakeBead/NumberSnakeEyes";
import { NumberSnakeBeadFrame } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/NumberSnakeBeadFrame";
import type {
  BeadEnd,
  NumberBead,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/number-beads";

type NumberSnakeBeadProps = {
  bead: NumberBead;
  given: boolean;
  /** 続く数字が離れているか。 */
  separated: boolean;
  nearestToSelected: boolean;
  /** 1から最後の数字までつながったか。 */
  completed: boolean;
  /** 線の太さの単位。 */
  boardUnit: number;
};

/** 1匹になった後の大きさ。頭のほかは、胴の太さに収まるまで縮める。 */
const completedScales = {
  // 曲がり角の胴は角の内側を通るので、マスの中心の丸がはみ出さない大きさにする。
  middle: 0.25,
  tail: BODY_WIDTH / 2 / BEAD_RADIUS,
  head: 1,
} as const satisfies Record<BeadEnd["kind"] | "middle", number>;

/** 最初から見えている数字は外せないので、面を残して赤い線で囲む。 */
const separatedGivenOutlines = [
  { color: "var(--play-wrong)", widthUnits: 4.6 },
  { color: "var(--play-touch)", widthUnits: 1.5 },
] as const;

function getUnfinishedColor(given: boolean, separated: boolean): string {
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
  completed,
  boardUnit,
}: NumberSnakeBeadProps) {
  const shape = bead.end?.kind ?? "middle";
  const path = getBeadPath(bead, nearestToSelected);
  const unfinishedColor = getUnfinishedColor(given, separated);
  return (
    <NumberSnakeBeadFrame bead={bead} nearestToSelected={nearestToSelected}>
      <g
        data-bead-face={bead.number}
        data-unfinished-color={completed ? unfinishedColor : undefined}
        fill="currentColor"
        style={{
          color: completed ? "var(--snake-completed)" : unfinishedColor,
          transform: `scale(${completed ? completedScales[shape] : 1})`,
          transformOrigin: "0 0",
        }}
      >
        {given &&
          separated &&
          separatedGivenOutlines.map(({ color, widthUnits }) => (
            <path
              key={color}
              d={path}
              fill={color}
              stroke={color}
              // 大きくした数字でも、囲みの太さはそろえる。
              strokeWidth={
                (boardUnit * widthUnits * 2) /
                getBeadScale(bead, nearestToSelected)
              }
              strokeLinejoin="round"
            />
          ))}
        <path d={path} />
        {shape === "head" && (
          <NumberSnakeEyes snoutShortened={nearestToSelected} />
        )}
      </g>
    </NumberSnakeBeadFrame>
  );
}
