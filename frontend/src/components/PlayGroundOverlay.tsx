import { useId } from "react";

import { cn } from "@/lib/utils";

export type PlayGroundDesign = {
  /** 題材を象徴する物の影絵。右上の角に合わせて描いた `MOTIF_SIZE` の SVG で、押す所だけを塗る。 */
  motifUrl: string;
  lineColor: string;
};

type PlayGroundOverlayProps = {
  design: PlayGroundDesign;
  showsMotif: boolean;
};

const MOTIF_SIZE = { width: 240, height: 280 } as const;

/** 境目は、ロゴの斜めの切り口と同じく、左上から右下へ、横1に対して縦3の傾きで下りる。 */
const SPLIT_ANGLE_DEG = 90 - (Math.atan(1 / 3) * 180) / Math.PI;

const IMPRINT_DEPTH = { offset: 3, blur: 2.8, rimOffset: 1.35 } as const;

const MENU_ICON_CLEARING_CLASS_NAME =
  "[mask-image:radial-gradient(circle_at_calc(100%-2.5rem-env(safe-area-inset-right))_calc(3.5rem+env(safe-area-inset-top)),transparent_11px,black_24px)]";

export function PlayGroundOverlay({
  design: { motifUrl, lineColor },
  showsMotif,
}: PlayGroundOverlayProps) {
  const filterId = `play-ground-motif-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const shade = `color-mix(in srgb, ${lineColor} 10%, transparent)`;

  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(${SPLIT_ANGLE_DEG}deg, transparent calc(50% - 0.5px), ${shade} calc(50% + 0.5px))`,
        }}
      />
      {showsMotif && (
        <svg
          className={cn(
            "absolute top-0 right-0",
            MENU_ICON_CLEARING_CLASS_NAME,
          )}
          {...MOTIF_SIZE}
        >
          <filter
            id={filterId}
            filterUnits="userSpaceOnUse"
            x={0}
            y={0}
            {...MOTIF_SIZE}
            colorInterpolationFilters="sRGB"
          >
            <feComponentTransfer in="SourceAlpha" result="outside">
              <feFuncA type="table" tableValues="1 0" />
            </feComponentTransfer>
            <feOffset
              in="outside"
              dx={IMPRINT_DEPTH.offset}
              dy={IMPRINT_DEPTH.offset}
              result="moved-outside"
            />
            <feGaussianBlur
              in="moved-outside"
              stdDeviation={IMPRINT_DEPTH.blur}
              result="soft-outside"
            />
            <feComposite
              in="soft-outside"
              in2="SourceAlpha"
              operator="in"
              result="shadow-area"
            />
            <feFlood
              floodOpacity={0.3}
              style={{
                floodColor: `color-mix(in oklab, ${lineColor} 45%, black)`,
              }}
            />
            <feComposite in2="shadow-area" operator="in" result="shadow" />
            <feOffset
              in="SourceAlpha"
              dx={IMPRINT_DEPTH.rimOffset}
              dy={IMPRINT_DEPTH.rimOffset}
              result="moved-shape"
            />
            <feFlood floodColor="white" floodOpacity={0.6} />
            <feComposite in2="moved-shape" operator="in" />
            <feComposite in2="SourceAlpha" operator="out" result="rim" />
            <feFlood floodOpacity={0.06} style={{ floodColor: lineColor }} />
            <feComposite in2="SourceAlpha" operator="in" result="floor" />
            <feMerge>
              <feMergeNode in="rim" />
              <feMergeNode in="floor" />
              <feMergeNode in="shadow" />
            </feMerge>
          </filter>
          <image href={motifUrl} {...MOTIF_SIZE} filter={`url(#${filterId})`} />
        </svg>
      )}
    </>
  );
}
