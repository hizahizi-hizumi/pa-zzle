import { useId } from "react";

import {
  PLAY_RECESS_RIM_RATIO,
  playRecessDepths,
} from "@/components/play-recess-depths";

export const PLAY_GROUND_SPLIT_ATTRIBUTE = "data-play-ground-split";

type PlayPartColor =
  | "ground-cut"
  | "rule"
  | "rule-strong"
  | "fixed"
  | "given"
  | "recess"
  | "memo"
  | "mark"
  | "selected"
  | "related"
  | "done";

export type PlayGroundDesign = {
  /** 題材を象徴する物の影絵。右上の角に合わせて描いた `MOTIF_SIZE` の SVG で、押す所だけを塗る。 */
  motifUrl: string;
  /** 見出しのすぐ横まで伸びる影絵で渡す。見出しは画面の真ん中に置くので、狭い画面では影絵も同じだけ右へ寄せる。 */
  motifReachesHeading?: boolean;
  /** 盤と重なって見分けにくくならない大きさにする、影絵の倍率。 */
  motifScale?: number;
  groundColor: string;
  lineColor: string;
  ownColor: string;
  partColors?: Partial<Record<PlayPartColor, string>>;
};

type PlayGroundOverlayProps = {
  design: PlayGroundDesign;
  showsMotif: boolean;
};

const MOTIF_SIZE = { width: 240, height: 280 } as const;

const DEFAULT_MOTIF_SCALE = 0.62;

/** 影絵の位置を決めたときの、画面の幅 393px から狭くなった分の半分。 */
const NARROW_SCREEN_MOTIF_CLASS_NAME =
  "[transform:translateX(max(0px,calc(196.5px-50vw)))]";

/** 境目は、ロゴの斜めの切り口と同じく、左上から右下へ、横1に対して縦3の傾きで下りる。 */
const SPLIT_ANGLE_DEG = 90 - (Math.atan(1 / 3) * 180) / Math.PI;

const IMPRINT_RIM_OFFSET = playRecessDepths.deep.offset * PLAY_RECESS_RIM_RATIO;

export function PlayGroundOverlay({
  design: {
    motifUrl,
    motifReachesHeading = false,
    motifScale = DEFAULT_MOTIF_SCALE,
    lineColor,
    partColors,
  },
  showsMotif,
}: PlayGroundOverlayProps) {
  const filterId = `play-ground-motif-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // 海の波など、背景に描いた物を消さないよう、濃い側は線の色を薄く重ねて作る。
  const shade =
    partColors?.["ground-cut"] ??
    `color-mix(in srgb, ${lineColor} 10%, transparent)`;

  return (
    <>
      <div
        {...{ [PLAY_GROUND_SPLIT_ATTRIBUTE]: "" }}
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(${SPLIT_ANGLE_DEG}deg, transparent calc(50% - 0.5px), ${shade} calc(50% + 0.5px))`,
        }}
      />
      {showsMotif && (
        <svg
          className="absolute top-0 right-0 origin-top-right"
          style={{ scale: motifScale }}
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
              dx={playRecessDepths.deep.offset}
              dy={playRecessDepths.deep.offset}
              result="moved-outside"
            />
            <feGaussianBlur
              in="moved-outside"
              stdDeviation={playRecessDepths.deep.blur}
              result="soft-outside"
            />
            <feComposite
              in="soft-outside"
              in2="SourceAlpha"
              operator="in"
              result="shadow-area"
            />
            <feFlood
              floodOpacity={playRecessDepths.deep.shade}
              style={{
                floodColor: `color-mix(in oklab, ${lineColor} 45%, black)`,
              }}
            />
            <feComposite in2="shadow-area" operator="in" result="shadow" />
            <feOffset
              in="SourceAlpha"
              dx={IMPRINT_RIM_OFFSET}
              dy={IMPRINT_RIM_OFFSET}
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
          <image
            href={motifUrl}
            {...MOTIF_SIZE}
            filter={`url(#${filterId})`}
            className={
              motifReachesHeading ? NARROW_SCREEN_MOTIF_CLASS_NAME : undefined
            }
          />
        </svg>
      )}
    </>
  );
}
