import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayTransition } from "@/components/HowToPlayTransition";
import type { TsumeShogiPieceType } from "@/games/tsume-shogi/puzzle/position";
import { TsumeShogiPieceGlyph } from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph";
import { tsumeShogiPieceNames } from "@/games/tsume-shogi/ui/piece-label";
import { tsumeShogiFigureSceneAttributes } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/figure-scene";

const promotions = [
  ["rook", "dragon"],
  ["bishop", "horse"],
  ["silver", "promSilver"],
  ["knight", "promKnight"],
  ["lance", "promLance"],
  ["pawn", "promPawn"],
] as const satisfies readonly (readonly [
  TsumeShogiPieceType,
  TsumeShogiPieceType,
])[];

export function PromotionFigure() {
  return (
    <HowToPlayExample
      figure={
        <ul
          {...tsumeShogiFigureSceneAttributes}
          className="grid grid-cols-2 gap-x-8 gap-y-3"
        >
          {promotions.map(([type, promotedType]) => (
            <li
              key={type}
              aria-label={`${tsumeShogiPieceNames[type]}が成ると${tsumeShogiPieceNames[promotedType]}`}
            >
              <HowToPlayTransition>
                <TsumeShogiPieceGlyph type={type} side="attacker" size="hand" />
                <TsumeShogiPieceGlyph
                  type={promotedType}
                  side="attacker"
                  size="hand"
                />
              </HowToPlayTransition>
            </li>
          ))}
        </ul>
      }
    />
  );
}

export const _private = { promotions };
