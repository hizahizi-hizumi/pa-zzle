import type { LineConnectCut } from "@/games/line-connect/puzzle/drawing-notice";

/** 切れた線と、切った操作の番号。同じ線をもう一度切ったことを、番号で区別する。 */
export type LineConnectRecentCut = LineConnectCut & { noticeId: number };
