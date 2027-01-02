import type { TsumeReversiOperation } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import type { TsumeReversiSide } from "@/games/tsume-reversi/puzzle/board";
import type { TsumeReversiSessionPhase } from "@/games/tsume-reversi/session/session";

/** 次に打つ石として見せる側。どちらも打てなくなると、残った白を囲むのと同時に消す。 */
export function getTsumeReversiShownTurnSide(
  phase: TsumeReversiSessionPhase,
  operation: TsumeReversiOperation | null,
  stuckShown: boolean,
): TsumeReversiSide | null {
  switch (phase) {
    case "black":
    case "white":
      return phase;
    case "stuck":
      return !stuckShown && operation?.type === "placed"
        ? operation.placement.side
        : null;
    case "cleared":
      return null;
  }
}
