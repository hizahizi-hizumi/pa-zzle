/** 動きの対象にする、図の部品の印。 */
export const lineConnectFigureParts = {
  terminal: "data-terminal",
  terminalLine: "data-terminal-line",
  heldHead: "data-held-head",
  unreachedMark: "data-unreached-mark",
  refusalRing: "data-refusal-ring",
  connectedThread: "data-connected-thread",
  connectedStitches: "data-connected-stitches",
  finishedCloth: "data-finished-cloth",
  leftoverCell: "data-leftover-cell",
  clearCell: "data-clear-cell",
  clearTrace: "data-clear-trace",
} as const;

/** 大きさの変わる動きを、部品の中心から始めるための指定。 */
export const lineConnectPartOriginStyle = {
  transformBox: "fill-box",
  transformOrigin: "center",
} as const;
