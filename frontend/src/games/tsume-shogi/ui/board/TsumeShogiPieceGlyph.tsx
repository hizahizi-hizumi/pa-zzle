import { PLAY_LIFTED_SHADOW } from "@/components/play-part-styles";
import { LIFT_MS } from "@/games/play-motion";
import type {
  TsumeShogiPieceType,
  TsumeShogiSide,
} from "@/games/tsume-shogi/puzzle/position";
import { tsumeShogiPieceGlyphPaths } from "@/games/tsume-shogi/ui/board/piece-glyph-paths";
import { tsumeShogiPieceShapes } from "@/games/tsume-shogi/ui/board/piece-shape";
import {
  centeredSquareViewBox,
  getPieceGlyphLayout,
  getPiecePose,
  glyphSizeClassNames,
  pieceMotionAttribute,
  promotedTypes,
  type TsumeShogiPieceGlyphSize,
} from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph/piece-glyph-frame";
import { tsumeShogiToneClassNames as tone } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { cn } from "@/lib/utils";

/** 動かせる攻方の駒を、玉方の駒より太い縁で見分ける。太さは駒の座標0.1mm単位。 */
const outlineWidths = {
  attacker: 11.7,
  defender: 4.5,
} as const satisfies Record<TsumeShogiSide, number>;

const liftTransition = "ease-settle motion-reduce:transition-none";
const liftDuration = { transitionDuration: `${LIFT_MS}ms` };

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
      )}
      style={{
        ...liftDuration,
        filter: lifted ? PLAY_LIFTED_SHADOW : undefined,
      }}
    >
      <g {...{ [pieceMotionAttribute]: "" }}>
        <g
          className={cn("transition-transform", liftTransition)}
          style={{
            ...liftDuration,
            transform: getPiecePose({ lifted }),
          }}
        >
          <g transform={bodyTransform}>
            <path
              d={outline}
              strokeWidth={outlineWidths[side]}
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
