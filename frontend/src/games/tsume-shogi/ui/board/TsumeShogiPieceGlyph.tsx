import type {
  TsumeShogiPieceType,
  TsumeShogiSide,
} from "@/games/tsume-shogi/puzzle/position";
import { tsumeShogiPieceGlyphPaths } from "@/games/tsume-shogi/ui/board/piece-glyph-paths";
import { tsumeShogiPieceShapes } from "@/games/tsume-shogi/ui/board/piece-shape";
import {
  centeredSquareViewBox,
  getPieceGlyphLayout,
  glyphSizeClassNames,
  pieceMotionAttribute,
  promotedTypes,
  type TsumeShogiPieceGlyphSize,
} from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph/piece-glyph-frame";
import { tsumeShogiToneClassNames as tone } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { cn } from "@/lib/utils";

/** 動かせる攻方の駒を、玉方の駒より太い縁で見分ける。持ち上げた駒は影で浮きを示すので細くする。太さは駒の座標0.1mm単位。 */
const outlineWidths = {
  attacker: 11.7,
  defender: 4.5,
  lifted: 8.4,
} as const satisfies Record<TsumeShogiSide | "lifted", number>;

const liftedPose = "translate(0px, -23px) scale(1.08)";
const restingPose = "translate(0px, 0px) scale(1)";
const liftTransition =
  "duration-(--duration-normal) ease-(--ease-standard) motion-reduce:transition-none";

type TsumeShogiPieceGlyphProps = {
  type: TsumeShogiPieceType;
  side: TsumeShogiSide;
  size: TsumeShogiPieceGlyphSize;
  lifted?: boolean;
};

export function TsumeShogiPieceGlyph({
  type,
  side,
  size,
  lifted = false,
}: TsumeShogiPieceGlyphProps) {
  const { outline, bodyTransform, glyphTransform } = getPieceGlyphLayout(
    tsumeShogiPieceShapes[type],
    side,
  );

  return (
    <svg
      viewBox={centeredSquareViewBox}
      aria-hidden="true"
      className={cn(
        "pointer-events-none shrink-0 overflow-visible transition-[filter]",
        liftTransition,
        glyphSizeClassNames[size],
        lifted && tone.liftedPieceShadow,
      )}
    >
      <g {...{ [pieceMotionAttribute]: "" }}>
        <g
          className={cn("transition-transform", liftTransition)}
          style={{ transform: lifted ? liftedPose : restingPose }}
        >
          <g transform={bodyTransform}>
            <path
              d={outline}
              strokeWidth={outlineWidths[lifted ? "lifted" : side]}
              strokeLinejoin="round"
              className={tone.pieceFace}
            />
            <path
              d={tsumeShogiPieceGlyphPaths[type]}
              transform={glyphTransform}
              className={promotedTypes.has(type) ? tone.vermilion : tone.ink}
            />
          </g>
        </g>
      </g>
    </svg>
  );
}
