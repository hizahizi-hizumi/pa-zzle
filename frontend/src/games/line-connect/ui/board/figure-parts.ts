/** 動きの対象にする、図の部品の印。 */
export const lineConnectFigureParts = {
  terminal: "data-terminal",
  terminalLine: "data-terminal-line",
  heldHead: "data-held-head",
  unreachedMark: "data-unreached-mark",
  refusalRing: "data-refusal-ring",
  connectedThread: "data-connected-thread",
  connectedStitches: "data-connected-stitches",
  tighteningThread: "data-tightening-thread",
  unravelingLine: "data-unraveling-line",
  unravelingCloth: "data-unraveling-cloth",
  unravelingThread: "data-unraveling-thread",
  unravelingStitches: "data-unraveling-stitches",
  finishedCloth: "data-finished-cloth",
  leftoverCell: "data-leftover-cell",
  clearCell: "data-clear-cell",
  clearHem: "data-clear-hem",
} as const;

/** 部品のあるマス。糸に沿った順に動かすために、線の部品に付ける。 */
export const LINE_CONNECT_PART_CELL_ATTRIBUTE = "data-part-cell";

/** 切れた線の部品が、切れた所から道筋に沿って何マス離れているか。切れた所より手前なら負。 */
export const LINE_CONNECT_CUT_DISTANCE_ATTRIBUTE = "data-cut-distance";

/** 大きさの変わる動きを、部品の中心から始めるための指定。 */
export const lineConnectPartOriginStyle = {
  transformBox: "fill-box",
  transformOrigin: "center",
} as const;
