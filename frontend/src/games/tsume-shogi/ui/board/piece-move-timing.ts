import { getMoveMs } from "@/games/play-motion";
import type { TsumeShogiMove } from "@/games/tsume-shogi/puzzle/moves";
import type { TsumeShogiSession } from "@/games/tsume-shogi/session/session";

const TYPICAL_SQUARE_PX = 40;
const MOVE_MAX_MS = 480;
/** `settle` で動く駒が、着いたように見える時点。動き全体に対する割合。 */
const LANDING_RATIO = 0.7;

/** 玉方の駒が動き始めてから、升に止まるまで。盤の動きと音の両方で使うので、画面の大きさによらず升の数で決める。 */
export function getTsumeShogiMoveMs(move: TsumeShogiMove): number {
  if (move.kind === "drop") return 0;
  const squares = Math.hypot(
    move.to.file - move.from.file,
    move.to.rank - move.from.rank,
  );
  return Math.min(MOVE_MAX_MS, getMoveMs(squares * TYPICAL_SQUARE_PX));
}

export function getTsumeShogiLandingMs(move: TsumeShogiMove): number {
  return getTsumeShogiMoveMs(move) * LANDING_RATIO;
}

/** 盤に最後に見せた手。玉方の応手を待つ間は、攻方の手を返す。 */
export function findTsumeShogiLastMove({
  turns,
  defenderReplyPending,
}: Pick<
  TsumeShogiSession,
  "turns" | "defenderReplyPending"
>): TsumeShogiMove | null {
  const turn = turns.at(-1);
  if (!turn) return null;
  return (defenderReplyPending ? null : turn.defenderMove) ?? turn.attackerMove;
}
