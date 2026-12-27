import type { TsumeShogiSession } from "@/games/tsume-shogi/session/session";

export type TsumeShogiOperationType =
  | "moved"
  | "replied"
  | "refuted"
  | "rejected";

export type TsumeShogiOperation = {
  /** 同じ操作の効果音を重複して鳴らさないための識別子。 */
  id: number;
  type: TsumeShogiOperationType;
};

export function describeTsumeShogiOperation(
  previous: TsumeShogiSession,
  next: TsumeShogiSession,
): TsumeShogiOperationType | null {
  if (next.turns.length > previous.turns.length) return "moved";

  const replied =
    previous.defenderReplyPending &&
    !next.defenderReplyPending &&
    next.turns.length === previous.turns.length;
  if (replied) {
    return next.turns.at(-1)?.line === "wrong" ? "refuted" : "replied";
  }

  if (next.rejection !== null && next.rejection !== previous.rejection) {
    return "rejected";
  }
  return null;
}
