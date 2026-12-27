/** 例のマスの一辺。本番と同じく、指で押せる 44px にする。 */
const EXAMPLE_CELL_PX = 44;

/** 流れの図のマスの一辺。いちばん狭い端末の面に、2つの盤面と間の矢印を並べて収める。 */
const FLOW_CELL_PX = 38;

export function getExampleBoardWidth(size: number): string {
  return `${size * EXAMPLE_CELL_PX}px`;
}

/** 数字の欄の幅。数字が4つ並び、選んで大きくした数字に隣の数字の押す印が掛からない。数字が置かれて減っても変えない。 */
export const EXAMPLE_PAD_WIDTH = "256px";

export function getFlowBoardWidth(size: number): string {
  return `${size * FLOW_CELL_PX}px`;
}
