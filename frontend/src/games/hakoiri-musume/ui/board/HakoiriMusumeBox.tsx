import { type CSSProperties, type ReactNode, useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import {
  PLAY_RECESS_RIM_RATIO,
  playRecessDepths,
} from "@/components/play-recess-depths";
import {
  getHakoiriMusumeCellPosition,
  type HakoiriMusumeLayout,
} from "@/games/hakoiri-musume/puzzle/board";
import {
  type CellRect,
  getBoxCellOrigin,
  getBoxDimensions,
  getBoxExtent,
  getExitBand,
  toBoxRect,
  toBoxStyle,
} from "@/games/hakoiri-musume/ui/board/board-geometry";
import {
  BOX_WOOD_COLOR,
  hakoiriMusumeToneClassNames,
  TARGET_PIECE_COLORS,
} from "@/games/hakoiri-musume/ui/hakoiri-musume-tone";

/** 目標の駒が抜け切ったときに出口に差す光が、箱の中へ届く長さ（マス幅に対する割合）。 */
const EXIT_LIGHT_REACH_CELLS = 0.6;

/** 出口の床を、箱の床とつなげるために箱の中へ重ねる長さ（px）。 */
const EXIT_FLOOR_OVERLAP_PX = 1;

/** 出口の床を、両側の縁より外へ出す長さ（px）。 */
export const EXIT_FLOOR_OVERHANG_PX = 0.5;

/** 壁のマスを、隣の壁との継ぎ目に床の色が残らないよう、周りへ広げる長さ（px）。 */
const WALL_SPREAD_PX = 0.3;

/** 縁に接する壁を、床の色や床のへこみの外側に出る明るい線が縁との間に残らないよう、縁の上へ広げる長さ（px）。線の端のにじみまで覆う。 */
const WALL_RIM_SPREAD_PX =
  playRecessDepths.deep.offset * PLAY_RECESS_RIM_RATIO + 1;

function toRectPath({ x, y, width, height }: CellRect): string {
  return `M${x} ${y}h${width}v${height}h${-width}z`;
}

type HakoiriMusumeBoxProps = {
  layout: HakoiriMusumeLayout;
  /** 箱の中に置く駒。箱の外形に対する位置（`board-geometry` の割合）で置き、箱の外形からはみ出した所は見せない。 */
  children: ReactNode;
  /** 目標の駒が出口を抜けていく間か。 */
  clearing?: boolean;
};

/** 出口を抜けた駒が、何も無い所でまっすぐ切れて見えないよう、延ばした床の上で外へ向けて薄れさせるマスク。 */
function getExitFadeStyle(layout: HakoiriMusumeLayout): CSSProperties {
  const { width, height } = getBoxExtent(layout);
  const { passage } = getBoxDimensions(layout);
  const sides = [...new Set(layout.goals.map((goal) => goal.exitSide))];
  const maskImage = sides
    .map((side) => {
      const length = side === "top" || side === "bottom" ? height : width;
      return `linear-gradient(to ${side}, black ${(1 - passage / length) * 100}%, transparent)`;
    })
    .join(", ");
  return { maskImage, maskComposite: "intersect" };
}

export function HakoiriMusumeBox({
  layout,
  children,
  clearing = false,
}: HakoiriMusumeBoxProps) {
  const floorFilterId = `hakoiri-musume-floor-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const { columns, rows, goals, walls } = layout;
  const extent = getBoxExtent(layout);
  const origin = getBoxCellOrigin(layout);
  const { rim, passage, pixel } = getBoxDimensions(layout);
  const exitDepth = rim + passage;
  const floorPath = [
    { x: 0, y: 0, width: columns, height: rows },
    ...goals.map((goal) =>
      getExitBand(layout, goal, {
        inward: EXIT_FLOOR_OVERLAP_PX * pixel,
        outward: exitDepth + EXIT_FLOOR_OVERHANG_PX * pixel,
      }),
    ),
  ]
    .map(toRectPath)
    .join("");
  return (
    <div
      data-box=""
      className="relative size-full [container-type:inline-size]"
      style={{ aspectRatio: `${extent.width} / ${extent.height}` }}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox={`${-origin.x} ${-origin.y} ${extent.width} ${extent.height}`}
        className="absolute inset-0 size-full overflow-visible"
      >
        <PlayRecessFilter
          id={floorFilterId}
          depth="deep"
          unitsPerPixel={pixel}
        />
        <rect
          x={-rim}
          y={-rim}
          width={columns + rim * 2}
          height={rows + rim * 2}
          fill={BOX_WOOD_COLOR}
        />
        {goals.map((goal, target) => (
          <rect
            // biome-ignore lint/suspicious/noArrayIndexKey: 行き先の番号は目標の駒の番号で、問題の間は変わらない
            key={`exit-jambs-${target}`}
            {...getExitBand(layout, goal, {
              outward: exitDepth,
              sideways: rim,
            })}
            fill={TARGET_PIECE_COLORS[target]}
          />
        ))}
        <path
          d={floorPath}
          filter={`url(#${floorFilterId})`}
          className="fill-play-recess stroke-play-recess"
          strokeWidth={3 * pixel}
        />
        {walls.map((wall) => {
          const { row, column } = getHakoiriMusumeCellPosition(layout, wall);
          const spread = WALL_SPREAD_PX * pixel;
          const rimSpread = WALL_RIM_SPREAD_PX * pixel;
          const left = column === 0 ? rimSpread : spread;
          const right = column === columns - 1 ? rimSpread : spread;
          const top = row === 0 ? rimSpread : spread;
          const bottom = row === rows - 1 ? rimSpread : spread;
          return (
            <rect
              key={`wall-${wall}`}
              data-box-wall=""
              x={column - left}
              y={row - top}
              width={1 + left + right}
              height={1 + top + bottom}
              fill={BOX_WOOD_COLOR}
            />
          );
        })}
      </svg>
      {goals.map((goal, target) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: 行き先の番号は目標の駒の番号で、問題の間は変わらない
          key={`exit-light-${target}`}
          data-box-exit-light={target}
          aria-hidden="true"
          className={`pointer-events-none absolute opacity-0 ${hakoiriMusumeToneClassNames.exitLight[goal.exitSide]}`}
          style={toBoxStyle(
            toBoxRect(
              layout,
              getExitBand(layout, goal, {
                inward: EXIT_LIGHT_REACH_CELLS,
                outward: exitDepth,
              }),
            ),
          )}
        />
      ))}
      {/* 出口を抜けた目標の駒が箱の外へはみ出さないよう、駒は箱の外形で切り取る。 */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={clearing ? getExitFadeStyle(layout) : undefined}
      >
        {children}
      </div>
    </div>
  );
}
