import type { TsumeReversiSide } from "@/games/tsume-reversi/puzzle/board";
import type { TsumeReversiOperation } from "@/games/tsume-reversi/session/operation";
import type { TsumeReversiSessionPhase } from "@/games/tsume-reversi/session/session";

/** 盤を押しても受けない間か。白の番と、どちらも打てなくなってから、残った白を囲むまで。 */
export function isTsumeReversiInputPaused(
  phase: TsumeReversiSessionPhase,
  stuckShown: boolean,
): boolean {
  return phase === "white" || (phase === "stuck" && !stuckShown);
}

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
