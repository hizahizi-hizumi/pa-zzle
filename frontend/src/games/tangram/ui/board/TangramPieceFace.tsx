import { memo } from "react";

import {
  PLAY_LIFTED_SHADOW,
  playLiftedOutlineClassNames,
} from "@/components/play-part-styles";
import { cn } from "@/lib/utils";

type TangramPieceFaceProps = {
  /** ピースの中心を原点にした px の面（`createPieceFacePath`）。 */
  path: string;
  /** 置いた要素の左上から、ピースの中心まで。 */
  offsetX: number;
  offsetY: number;
  lifted?: boolean;
  /** 形の外まで、どれだけ離れた所でつかめるか。 */
  touchMarginPx: number;
};

/** 濃いピースの隣でも背景の上でも見えるよう、濃い線の内側に明るい線を重ねる。 */
const focusRings = [
  { className: "stroke-ring", widthPx: 8 },
  { className: "stroke-play-touch", widthPx: 4 },
] as const;

/** HTML の要素の端数の位置は、ブラウザが要素ごとに画素へ丸める。隣のピースとずれないよう、端数は図形の側で持つ。 */
function TangramPieceFaceArt({
  path,
  offsetX,
  offsetY,
  lifted = false,
  touchMarginPx,
}: TangramPieceFaceProps) {
  return (
    <svg
      aria-hidden="true"
      className="block size-px overflow-visible"
      style={lifted ? { filter: PLAY_LIFTED_SHADOW } : undefined}
    >
      <g transform={`translate(${offsetX} ${offsetY})`}>
        <g className="pointer-events-none hidden group-focus-visible/piece:inline">
          {focusRings.map(({ className, widthPx }) => (
            <path
              key={className}
              d={path}
              className={cn("fill-none", className)}
              strokeWidth={widthPx}
            />
          ))}
        </g>
        <path
          d={path}
          data-piece-face=""
          className={cn(
            "fill-play-own",
            lifted && [
              playLiftedOutlineClassNames.onDarkFace,
              // 運んでいる間も、下にある影の縁と落ちる先の形が見えるようにする。
              "[fill-opacity:0.5]",
            ],
          )}
        />
        <path
          d={path}
          className="pointer-events-auto fill-transparent stroke-transparent"
          strokeWidth={touchMarginPx * 2}
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

export const TangramPieceFace = memo(TangramPieceFaceArt);
