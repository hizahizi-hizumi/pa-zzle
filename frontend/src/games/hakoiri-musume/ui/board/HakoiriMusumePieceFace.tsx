import {
  playLiftedOutlineClassNames,
  playPartStyles,
} from "@/components/play-part-styles";
import {
  type HakoiriMusumeLayout,
  type HakoiriMusumePieceKind,
  type HakoiriMusumePieceShape,
  hakoiriMusumePieceShapes,
} from "@/games/hakoiri-musume/puzzle/board";
import {
  getPieceOutline,
  getPieceViewBox,
} from "@/games/hakoiri-musume/ui/board/board-geometry";
import {
  getHakoiriMusumeTargetMark,
  HAKOIRI_MUSUME_TARGET_MARK_EM,
  hakoiriMusumeTargetMarkPaths,
} from "@/games/hakoiri-musume/ui/board/target-mark-paths";
import {
  hakoiriMusumeToneClassNames,
  targetPieceColors,
} from "@/games/hakoiri-musume/ui/hakoiri-musume-tone";
import { cn } from "@/lib/utils";

type HakoiriMusumePieceFaceProps = {
  kind: HakoiriMusumePieceKind;
  /** 目標の駒なら何番目の目標か。ほかの駒は `null`。 */
  target: number | null;
  /** 駒を置く盤。 */
  layout: HakoiriMusumeLayout;
  lifted?: boolean;
};

/** 目標の駒の字の大きさ（マス幅に対する割合）。2マス幅以上の駒は大きく、1マス幅の腕しかない駒は腕に収める。 */
const TARGET_MARK_CELLS = { wide: 1.05, narrow: 0.66 } as const;

/** 駒の占めるマスの中心の平均。字を、L字でも駒の上に置く。 */
function getCellsCenter({ cells }: HakoiriMusumePieceShape) {
  function average(values: readonly number[]) {
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }
  return {
    x: average(cells.map((cell) => cell.column)) + 0.5,
    y: average(cells.map((cell) => cell.row)) + 0.5,
  };
}

export function HakoiriMusumePieceFace({
  kind,
  target,
  layout,
  lifted = false,
}: HakoiriMusumePieceFaceProps) {
  const shape = hakoiriMusumePieceShapes[kind];
  const center = getCellsCenter(shape);
  const markSize = TARGET_MARK_CELLS[kind === "square" ? "wide" : "narrow"];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={getPieceViewBox(layout, shape)}
      preserveAspectRatio="none"
      className="block size-full overflow-visible"
    >
      <path
        d={getPieceOutline(layout, shape)}
        className={cn(
          playPartStyles.touch,
          "pointer-fine:group-enabled:group-hover:fill-[color-mix(in_oklab,var(--play-touch)_85%,var(--play-ground-color))]",
          lifted &&
            playLiftedOutlineClassNames[
              target === null ? "onLightFace" : "onDarkFace"
            ],
        )}
        style={
          target === null ? undefined : { fill: targetPieceColors[target] }
        }
      />
      {target !== null && (
        <path
          d={
            hakoiriMusumeTargetMarkPaths[
              getHakoiriMusumeTargetMark(target, layout.goals.length)
            ]
          }
          transform={`translate(${center.x} ${center.y}) scale(${markSize / HAKOIRI_MUSUME_TARGET_MARK_EM})`}
          className={hakoiriMusumeToneClassNames.targetMark}
        />
      )}
    </svg>
  );
}
