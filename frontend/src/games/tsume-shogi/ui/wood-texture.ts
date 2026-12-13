import kayaBoardUrl from "@/games/tsume-shogi/assets/wood/kaya-board.webp";
import kayaKomadaiUrl from "@/games/tsume-shogi/assets/wood/kaya-komadai.webp";
import tsugePieceUrl from "@/games/tsume-shogi/assets/wood/tsuge-piece.webp";
import tsugeToraUrl from "@/games/tsume-shogi/assets/wood/tsuge-tora.webp";

export const tsumeShogiWoodTextures = {
  boardTop: kayaBoardUrl,
  komadaiTop: kayaKomadaiUrl,
  pieceFace: tsugePieceUrl,
  pieceFigure: tsugeToraUrl,
} as const;
