import type { TsumeReversiPlacement } from "@/games/tsume-reversi/session/session";

/** 盤が変わったか、押しても変わらなかった知らせ。盤の動きと音は、番号が変わったときに1度だけ出す。 */
export type TsumeReversiOperation = { id: number } & (
  | { type: "placed"; placement: TsumeReversiPlacement }
  /** 石を置けない空きマスを押した。どちらも打てなくなった盤では、石のあるマスも含む。 */
  | { type: "rejected"; cellIndex: number }
);
