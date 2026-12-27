/** 動きの対象にする、図の部品の印。 */
export const lineConnectFigureParts = {
  terminal: "data-terminal",
  terminalLine: "data-terminal-line",
  heldHead: "data-held-head",
  unreachedMark: "data-unreached-mark",
  refusedTerminal: "data-refused-terminal",
  connectedThread: "data-connected-thread",
  tighteningThread: "data-tightening-thread",
  unravelingLine: "data-unraveling-line",
  unravelingThread: "data-unraveling-thread",
  solvedThread: "data-solved-thread",
  clearTrace: "data-clear-trace",
  leftoverCell: "data-leftover-cell",
} as const;

/** 重ねた線の部品の、細い方からの順番。 */
export const LINE_CONNECT_THREAD_LAYER_ATTRIBUTE = "data-thread-layer";

/** つながった線の、始めの丸から数えたマスの並び。線のどこから太くするかを決めるために付ける。 */
export const LINE_CONNECT_ROUTE_CELLS_ATTRIBUTE = "data-cells";

/** 大きさの変わる動きを、部品の中心から始めるための指定。 */
export const lineConnectPartOriginStyle = {
  transformBox: "fill-box",
  transformOrigin: "center",
} as const;
