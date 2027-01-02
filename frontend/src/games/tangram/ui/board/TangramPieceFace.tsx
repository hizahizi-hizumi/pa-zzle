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
  /** 置いたピースでは、四角の空いた所に手を出す印を見せず、形の上でだけ見せる。 */
  grabbableByShape?: boolean;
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
  grabbableByShape = false,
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
          lifted && playLiftedOutlineClassNames.onDarkFace,
          grabbableByShape && "pointer-events-auto",
        )}
      />
    </svg>
  );
}

export const TangramPieceFace = memo(TangramPieceFaceArt);
