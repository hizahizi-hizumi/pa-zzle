import kayaBoardUrl from "@/games/tsume-shogi/assets/wood/kaya-board.webp";
import kayaKomadaiUrl from "@/games/tsume-shogi/assets/wood/kaya-komadai.webp";
import tsugePieceUrl from "@/games/tsume-shogi/assets/wood/tsuge-piece.webp";
import tsugeToraUrl from "@/games/tsume-shogi/assets/wood/tsuge-tora.webp";

/** 実行時に木目を生成しないよう、手続き生成した画像を使う。再生成はscripts/assets/tsume_shogi_wood_textures.mjs。 */
export const tsumeShogiWoodTextures = {
  boardTop: kayaBoardUrl,
  komadaiTop: kayaKomadaiUrl,
  pieceFace: tsugePieceUrl,
  pieceFigure: tsugeToraUrl,
} as const;
