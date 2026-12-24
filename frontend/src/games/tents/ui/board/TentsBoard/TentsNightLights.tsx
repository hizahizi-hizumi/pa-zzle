import { useId } from "react";

import {
  getTentsBoardSpan,
  getTentsCellCenter,
  type TentsLineNumbers,
} from "@/games/tents/ui/board/board-geometry";
import type { TentsClearLight } from "@/games/tents/ui/board/clear/clear-steps";
import { getClearLightOffsetMs } from "@/games/tents/ui/board/clear/clear-timing";

type TentsNightLightsProps = {
  size: number;
  lineNumbers: TentsLineNumbers;
  lights: readonly TentsClearLight[];
};

const GLOW_RADIUS = 0.95;
/** 木とテントの中心から、点線の両端の点までの長さ。 */
const PAIR_LINE_INSET = 0.36;
/** 両端を含めて3つの点を並べる。長さの誤差で終わりの点が欠けないよう、間隔をわずかに詰める。 */
const PAIR_DOT_INTERVAL = (1 - PAIR_LINE_INSET * 2) / 2 - 0.001;

/** 日が暮れた盤面の、テントの明かりの広がりと、木とテントの組の点線。 */
export function TentsNightLights({
  size,
  lineNumbers,
  lights,
}: TentsNightLightsProps) {
  const glowId = useId();
  const cellAreaId = useId();
  const span = getTentsBoardSpan(size, lineNumbers);
  const cellAreaStart = span - size;
  return (
    <svg
      viewBox={`0 0 ${span} ${span}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-2 size-full"
    >
      <defs>
        <radialGradient id={glowId}>
          <stop offset="0" stopColor="var(--camp-lantern)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--camp-lantern)" stopOpacity="0" />
        </radialGradient>
        <clipPath id={cellAreaId}>
          <rect
            x={cellAreaStart}
            y={cellAreaStart}
            width={size}
            height={size}
          />
        </clipPath>
      </defs>
      {lights.map(function renderLight(light) {
        const tree = getTentsCellCenter(size, light.treeIndex, lineNumbers);
        const tent = getTentsCellCenter(size, light.tentIndex, lineNumbers);
        const insetX = (tent.x - tree.x) * PAIR_LINE_INSET;
        const insetY = (tent.y - tree.y) * PAIR_LINE_INSET;
        const delayMs = getClearLightOffsetMs(light);
        return (
          <g key={light.tentIndex}>
            <g clipPath={`url(#${cellAreaId})`}>
              <circle
                data-clear-part="glow"
                data-clear-delay={delayMs}
                cx={tent.x}
                cy={tent.y}
                r={GLOW_RADIUS}
                fill={`url(#${glowId})`}
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
              />
            </g>
            <line
              data-clear-part="pair"
              data-clear-delay={delayMs}
              x1={tree.x + insetX}
              y1={tree.y + insetY}
              x2={tent.x - insetX}
              y2={tent.y - insetY}
              className="stroke-(--camp-pair)"
              strokeWidth="0.11"
              strokeLinecap="round"
              strokeDasharray={`0 ${PAIR_DOT_INTERVAL}`}
            />
          </g>
        );
      })}
    </svg>
  );
}
