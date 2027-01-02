import { memo } from "react";

import {
  PLAY_LIFTED_SHADOW,
  playLiftedOutlineClassNames,
} from "@/components/play-part-styles";
import { cn } from "@/lib/utils";

type TangramPieceFaceProps = {
  /** ピースの中心を原点にした px の面（`createPieceFacePath`）。 */
  path: string;
  lifted?: boolean;
  /** 形の外まで、どれだけ離れた所でつかめるか。 */
  touchMarginPx: number;
};

/** 濃いピースの隣でも背景の上でも見えるよう、濃い線の内側に明るい線を重ねる。 */
const focusRings = [
  { className: "stroke-ring", widthPx: 8 },
  { className: "stroke-play-touch", widthPx: 4 },
] as const;

/** ピースの中心を、置いた要素の左上に合わせて描く。 */
function TangramPieceFaceArt({
  path,
  lifted = false,
  touchMarginPx,
}: TangramPieceFaceProps) {
  return (
    <svg
      aria-hidden="true"
      className="block size-px overflow-visible"
      style={lifted ? { filter: PLAY_LIFTED_SHADOW } : undefined}
    >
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
    </svg>
  );
}

export const TangramPieceFace = memo(TangramPieceFaceArt);
