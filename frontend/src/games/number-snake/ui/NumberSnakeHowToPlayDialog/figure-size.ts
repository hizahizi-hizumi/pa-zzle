/** 例のマスの一辺。本番と同じく、指で押せる 44px にする。 */
const EXAMPLE_CELL_PX = 44;

/** 流れの図のマスの一辺。いちばん狭い端末の面に、2つの盤面と間の矢印を並べて収める。 */
const FLOW_CELL_PX = 38;

export function getExampleBoardWidth(size: number): string {
  return `${size * EXAMPLE_CELL_PX}px`;
}

/** 数字の欄の、数字1つの幅・数字の間・左右の余白。`NumberSnakeNumberPad` の並べ方と同じ値。 */
const PAD_NUMBER_PX = 44;
const PAD_GAP_PX = 4;
const PAD_PADDING_PX = 16;

/** 始めの数字がちょうど収まる幅。置いて減っても、本番と同じく欄の幅は変えない。 */
export function getExamplePadWidth(numberCount: number): string {
  return `${numberCount * (PAD_NUMBER_PX + PAD_GAP_PX) - PAD_GAP_PX + PAD_PADDING_PX}px`;
}

export function getFlowBoardWidth(size: number): string {
  return `${size * FLOW_CELL_PX}px`;
}
