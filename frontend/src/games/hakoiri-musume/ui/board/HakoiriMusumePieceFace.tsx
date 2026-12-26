import { playPartStyles } from "@/components/play-part-styles";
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
import { hakoiriMusumeTargetMarkPaths } from "@/games/hakoiri-musume/ui/board/target-mark-paths";
import {
  hakoiriMusumeToneClassNames,
  TARGET_PIECE_COLORS,
  woodPieceColors,
} from "@/games/hakoiri-musume/ui/hakoiri-musume-tone";

type HakoiriMusumePieceFaceProps = {
  kind: HakoiriMusumePieceKind;
  /** 目標の駒なら何番目の目標か。ほかの駒は `null`。 */
  target: number | null;
  /** 駒を置く盤。 */
  layout: HakoiriMusumeLayout;
};

/** `hakoiriMusumeTargetMarkPaths` の座標での 1em。 */
const TARGET_MARK_EM = 100;

/** 目標の駒の字の大きさ（マス幅に対する割合）。2マス幅以上の駒は大きく、1マス幅の腕しかない駒は腕に収める。 */
const TARGET_MARK_CELLS = { wide: 1.05, narrow: 0.66 } as const;

export function getHakoiriMusumeTargetMark(
  target: number,
  targetCount: number,
): keyof typeof hakoiriMusumeTargetMarkPaths {
  if (targetCount === 1) {
    return "娘";
  }
  return target === 0 ? "姉" : "妹";
}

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
        className={playPartStyles.touch}
        style={{
          fill:
            target === null
              ? woodPieceColors[kind]
              : TARGET_PIECE_COLORS[target],
        }}
      />
      {target !== null && (
        <path
          d={
            hakoiriMusumeTargetMarkPaths[
              getHakoiriMusumeTargetMark(target, layout.goals.length)
            ]
          }
          transform={`translate(${center.x} ${center.y}) scale(${markSize / TARGET_MARK_EM})`}
          className={hakoiriMusumeToneClassNames.targetMark}
        />
      )}
    </svg>
  );
}
