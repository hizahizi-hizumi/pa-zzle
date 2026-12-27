import { type CSSProperties, type ReactNode, useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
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
  getExitJambs,
  getRimSegments,
  toBoxRect,
  toBoxStyle,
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

/** 目標の駒が抜け切ったときに出口に差す光が、箱の中へ届く長さ（マス幅に対する割合）。 */
const EXIT_LIGHT_REACH_CELLS = 1.6;

/** 娘が2人のとき、出口の床に置く行き先の娘の字の大きさ（px）。 */
const EXIT_MARK_PX = 17;

/** 出口の床を、箱の床とつなげるために箱の中へ重ねる長さ（px）。 */
const EXIT_FLOOR_OVERLAP_PX = 1;

/** 床の端のにじみが縁や壁との間に残らないよう、床を縁の下へ、壁を隣の壁と縁の上へ広げる長さ（px）。 */
const SEAM_SPREAD_PX = 0.5;

function toRectPath({ x, y, width, height }: CellRect): string {
  return `M${x} ${y}h${width}v${height}h${-width}z`;
}

/** `toRectPath` と逆に回り、塗った所を抜く。 */
function toHolePath({ x, y, width, height }: CellRect): string {
  return `M${x} ${y}v${height}h${width}v${-height}z`;
}

type HakoiriMusumeBoxProps = {
  layout: HakoiriMusumeLayout;
  /** 箱の中に置く駒。箱の外形に対する位置（`board-geometry` の割合）で置き、箱の外形からはみ出した所は見せない。 */
  children: ReactNode;
  /** 目標の駒が出口を抜けていく間か。 */
  clearing?: boolean;
};

/** 出口の先が閉じて見えないよう、延ばした床と光と、そこを抜ける駒を、外へ向けて薄れさせるマスク。 */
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
  const exitFadeStyle = getExitFadeStyle(layout);
  const seam = SEAM_SPREAD_PX * pixel;
  const wallRects = walls.map((wall) => {
    const { row, column } = getHakoiriMusumeCellPosition(layout, wall);
    return { x: column, y: row, width: 1, height: 1 };
  });
  const floorPath = [
    toRectPath({
      x: -seam,
      y: -seam,
      width: columns + seam * 2,
      height: rows + seam * 2,
    }),
    ...goals.map((goal) =>
      toRectPath(
        getExitBand(layout, goal, {
          inward: EXIT_FLOOR_OVERLAP_PX * pixel,
          outward: exitDepth * 2,
          sideways: seam,
        }),
      ),
    ),
    // 壁も、縁と同じように床へ影を落とす。
    ...wallRects.map(toHolePath),
  ].join("");
  const viewBox = `${-origin.x} ${-origin.y} ${extent.width} ${extent.height}`;
  return (
    <div
      data-box=""
      className="relative size-full [container-type:inline-size]"
      style={{ aspectRatio: `${extent.width} / ${extent.height}` }}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox={viewBox}
        className="absolute inset-0 size-full"
        style={exitFadeStyle}
      >
        <PlayRecessFilter
          id={floorFilterId}
          depth="deep"
          unitsPerPixel={pixel}
          rim={false}
        />
        <path
          d={floorPath}
          filter={`url(#${floorFilterId})`}
          className="fill-play-recess"
        />
      </svg>
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox={viewBox}
        className="absolute inset-0 size-full overflow-visible"
      >
        {getRimSegments(layout).map((segment) => (
          <rect
            key={`rim-${segment.x},${segment.y}`}
            data-box-rim=""
            {...segment}
            className="fill-play-line"
          />
        ))}
        {wallRects.map(({ x, y, width, height }) => (
          <rect
            key={`wall-${x},${y}`}
            data-box-wall=""
            x={x - seam}
            y={y - seam}
            width={width + seam * 2}
            height={height + seam * 2}
            className="fill-play-wall"
          />
        ))}
        {goals.flatMap((goal, target) =>
          getExitJambs(layout, goal).map((jamb) => (
            <rect
              key={`exit-jamb-${jamb.x},${jamb.y}`}
              data-box-exit-jamb={target}
              {...jamb}
              fill={
                goals.length > 1
                  ? targetPieceColors[target]
                  : "var(--play-line-color)"
              }
            />
          )),
        )}
        {goals.length > 1 &&
          goals.map((goal, target) => {
            const { x, y, width, height } = getExitBand(layout, goal, {
              outward: exitDepth,
            });
            const mark = getHakoiriMusumeTargetMark(target, goals.length);
            return (
              <path
                key={`exit-mark-${mark}`}
                data-box-exit-mark={mark}
                d={hakoiriMusumeTargetMarkPaths[mark]}
                transform={`translate(${x + width / 2} ${y + height / 2}) scale(${(EXIT_MARK_PX * pixel) / HAKOIRI_MUSUME_TARGET_MARK_EM})`}
                className="fill-play-given"
              />
            );
          })}
      </svg>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={exitFadeStyle}
      >
        {goals.map((goal, target) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: 行き先の番号は目標の駒の番号で、問題の間は変わらない
            key={`exit-light-${target}`}
            data-box-exit-light={target}
            className={`absolute opacity-0 ${hakoiriMusumeToneClassNames.exitLight[goal.exitSide]}`}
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
      </div>
      {/* 出口を抜けた目標の駒が箱の外へはみ出さないよう、駒は箱の外形で切り取る。 */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={clearing ? exitFadeStyle : undefined}
      >
        {children}
      </div>
    </div>
  );
}
