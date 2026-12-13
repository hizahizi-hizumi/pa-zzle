import { DetailedPieceGlyph } from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph/DetailedPieceGlyph";
import { MiniaturePieceGlyph } from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph/MiniaturePieceGlyph";
import {
  isMiniatureGlyphSize,
  type TsumeShogiPieceGlyphProps,
} from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph/piece-glyph-frame";

export function TsumeShogiPieceGlyph(props: TsumeShogiPieceGlyphProps) {
  return isMiniatureGlyphSize(props.size) ? (
    <MiniaturePieceGlyph {...props} />
  ) : (
    <DetailedPieceGlyph {...props} />
  );
}
