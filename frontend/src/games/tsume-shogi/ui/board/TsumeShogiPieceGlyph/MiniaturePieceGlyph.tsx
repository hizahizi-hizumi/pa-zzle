import { tsumeShogiPieceGlyphPaths } from "@/games/tsume-shogi/ui/board/piece-glyph-paths";
import { tsumeShogiPieceShapes } from "@/games/tsume-shogi/ui/board/piece-shape";
import {
  centeredSquareViewBox,
  getPieceGlyphLayout,
  glyphSizeClassNames,
  promotedTypes,
  type TsumeShogiPieceGlyphProps,
} from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph/piece-glyph-frame";
import { tsumeShogiToneClassNames as tone } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { cn } from "@/lib/utils";

const groundShadowOffset = { x: 3, y: 5 } as const;

export function MiniaturePieceGlyph({
  type,
  side,
  size,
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
        "pointer-events-none shrink-0 overflow-visible",
        glyphSizeClassNames[size],
      )}
    >
      <g transform={bodyTransform}>
        <path
          d={outline}
          transform={`translate(${groundShadowOffset.x} ${groundShadowOffset.y})`}
          opacity={0.4}
          className={tone.pieceShadow}
        />
        <path
          d={outline}
          strokeWidth={4}
          strokeLinejoin="round"
          className={cn(tone.pieceFace, tone.miniaturePieceOutline)}
        />
        <path
          d={tsumeShogiPieceGlyphPaths[type]}
          transform={glyphTransform}
          className={
            promotedTypes.has(type) ? tone.vermilionFlat : tone.inkFlat
          }
        />
      </g>
    </svg>
  );
}
