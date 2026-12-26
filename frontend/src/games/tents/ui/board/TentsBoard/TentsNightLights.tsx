import { useId } from "react";

import {
  getTentsBoardLayout,
  getTentsCellCenter,
  type TentsBoardPoint,
  type TentsLineNumbers,
} from "@/games/tents/ui/board/board-geometry";
import type { TentsClearLight } from "@/games/tents/ui/board/clear/clear-steps";
import { getClearLightOffsetMs } from "@/games/tents/ui/board/clear/clear-timing";
import { CAMP_ICON_CELL_SPAN } from "@/games/tents/ui/board/TentsBoard/camp-icon-geometry";
import { TentShape } from "@/games/tents/ui/board/TentsBoard/TentShape";
import { TreeShape } from "@/games/tents/ui/board/TentsBoard/TreeShape";

type TentsNightLightsProps = {
  size: number;
  lineNumbers: TentsLineNumbers;
  lights: readonly TentsClearLight[];
};

/** 灯りの広がり。ぼかさず、段のある円を重ねる。 */
const glowRings = [
  { radius: 0.98, opacity: 0.12 },
  { radius: 0.76, opacity: 0.15 },
  { radius: 0.55, opacity: 0.2 },
] as const;
/** 木の中心から、ロープの端までの長さ。 */
const ROPE_TREE_INSET = 0.28;
/** テントの中心から、横のロープの端までの長さ。幕の細い高さに結ぶので短くする。 */
const ROPE_TENT_SIDE_INSET = 0.14;
/** テントの中心から、縦のロープの端までの長さ。木が下なら幕の下の端から、上なら幕の先のすぐ上から出す。 */
const ROPE_TENT_VERTICAL_INSET = 0.36;
/** 横に張ったロープが、真ん中で下がる幅。 */
const ROPE_SAG = 0.07;
/** ロープに下げる灯りの位置。テントの端を0、木の端を1とする。 */
const bulbPositions = [0.14, 0.5, 0.86] as const;

type Rope = { path: string; bulbs: readonly TentsBoardPoint[] };

/** テントから木へ渡すロープ。両端を結ぶ2次曲線にする。 */
function hangRope(tent: TentsBoardPoint, tree: TentsBoardPoint): Rope {
  const from = {
    x: tent.x + (tree.x - tent.x) * ROPE_TENT_SIDE_INSET,
    y: tent.y + (tree.y - tent.y) * ROPE_TENT_VERTICAL_INSET,
  };
  const to = {
    x: tree.x - (tree.x - tent.x) * ROPE_TREE_INSET,
    y: tree.y - (tree.y - tent.y) * ROPE_TREE_INSET,
  };
  const sag = tent.y === tree.y ? ROPE_SAG : 0;
  const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + sag * 2 };
  return {
    path: `M${from.x} ${from.y}Q${middle.x} ${middle.y} ${to.x} ${to.y}`,
    bulbs: bulbPositions.map((position) => ({
      x: from.x + (to.x - from.x) * position,
      y:
        from.y +
        (to.y - from.y) * position +
        sag * 4 * position * (1 - position),
    })),
  };
}

function getIconTransform({ x, y }: TentsBoardPoint): string {
  return `translate(${x} ${y}) scale(${1 / CAMP_ICON_CELL_SPAN})`;
}

/** 日が暮れた盤面で光る物。テントの灯りと、組の木までロープで渡した灯り。 */
export function TentsNightLights({
  size,
  lineNumbers,
  lights,
}: TentsNightLightsProps) {
  const cellAreaId = useId();
  const { width, height, cellsLeft, cellsTop } = getTentsBoardLayout(
    size,
    lineNumbers,
  );
  const placedLights = lights.map((light) => ({
    ...light,
    delayMs: getClearLightOffsetMs(light),
    tree: getTentsCellCenter(size, light.treeIndex, lineNumbers),
    tent: getTentsCellCenter(size, light.tentIndex, lineNumbers),
  }));
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      data-clear-part="lights"
      className="pointer-events-none absolute inset-0 z-2 size-full"
    >
      <defs>
        <clipPath id={cellAreaId}>
          <rect x={cellsLeft} y={cellsTop} width={size} height={size} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${cellAreaId})`}>
        {placedLights.map(({ tentIndex, tent, delayMs }) => (
          <g
            key={tentIndex}
            data-clear-part="glow"
            data-clear-delay={delayMs}
            className="fill-(--camp-glow)"
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          >
            {glowRings.map(({ radius, opacity }) => (
              <circle
                key={radius}
                cx={tent.x}
                cy={tent.y}
                r={radius}
                opacity={opacity}
              />
            ))}
          </g>
        ))}
      </g>
      {placedLights.map(function renderPair({
        tentIndex,
        tent,
        tree,
        delayMs,
      }) {
        const rope = hangRope(tent, tree);
        return (
          <g key={tentIndex}>
            <g data-clear-part="tree" data-clear-delay={delayMs} opacity="0.9">
              <g transform={getIconTransform(tree)}>
                <TreeShape tone="lit" />
              </g>
            </g>
            <g data-clear-part="lantern" data-clear-delay={delayMs}>
              <g transform={getIconTransform(tent)}>
                <TentShape tone="lit" />
              </g>
            </g>
            <path
              data-clear-part="rope"
              data-clear-delay={delayMs}
              d={rope.path}
              pathLength="1"
              className="fill-none stroke-(--camp-rope)"
              strokeWidth="0.03"
              // 伸びる前の先端が点として残らないよう、間を線より長くする。
              strokeDasharray="1 2"
            />
            {rope.bulbs.map(({ x, y }, order) => (
              <circle
                key={bulbPositions[order]}
                data-clear-part={`bulb-${order}`}
                data-clear-delay={delayMs}
                cx={x}
                cy={y}
                r="0.052"
                className="fill-(--camp-lamp)"
              />
            ))}
          </g>
        );
      })}
    </svg>
  );
}
