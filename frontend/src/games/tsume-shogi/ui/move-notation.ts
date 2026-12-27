import type { TsumeShogiPlayedMove } from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import {
  isSameTsumeShogiSquare,
  type TsumeShogiSquare,
} from "@/games/tsume-shogi/puzzle/position";
import {
  formatTsumeShogiSquare,
  tsumeShogiPieceCharacters,
  tsumeShogiUnpromotedPieceTypes,
} from "@/games/tsume-shogi/ui/piece-label";

const sideMarks = { attacker: "▲", defender: "△" } as const;

export function formatTsumeShogiMoveNotation(
  { side, move, pieceType, promotable, dropAmbiguous }: TsumeShogiPlayedMove,
  previousMoveTo: TsumeShogiSquare | null = null,
): string {
  const square =
    previousMoveTo && isSameTsumeShogiSquare(previousMoveTo, move.to)
      ? "同"
      : formatTsumeShogiSquare(move.to);
  if (move.kind === "drop") {
    return `${sideMarks[side]}${square}${tsumeShogiPieceCharacters[move.pieceType]}${dropAmbiguous ? "打" : ""}`;
  }
  if (move.promote && pieceType in tsumeShogiUnpromotedPieceTypes) {
    const unpromoted =
      tsumeShogiUnpromotedPieceTypes[
        pieceType as keyof typeof tsumeShogiUnpromotedPieceTypes
      ];
    return `${sideMarks[side]}${square}${tsumeShogiPieceCharacters[unpromoted]}成`;
  }
  const declinedPromotion = promotable && !move.promote ? "不成" : "";
  return `${sideMarks[side]}${square}${tsumeShogiPieceCharacters[pieceType]}${declinedPromotion}`;
}
