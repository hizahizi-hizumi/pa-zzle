/** どの盤も、線の太さ・余白・影の幅を、幅をこの長さとみなして決める。 */
const BOARD_WIDTH_UNITS = 345;

type BoardLineUnitOptions = {
  /** 盤の横に並ぶマスの数。 */
  columnCount: number;
  /** 問題のいちばん狭い盤の、横に並ぶマスの数。 */
  minimumColumnCount: number;
  /** 図の座標での、マスの一辺。 */
  cellSize?: number;
  /** 盤の左右それぞれの、マスの外の余白。返す長さの倍数で渡す。 */
  marginUnits?: number;
};

/**
 * 盤の幅の345分の1の、図の座標での長さ。マスの大きさによらない線の太さ・余白・影の幅を、この倍数で決める。
 * 遊び方の幅の狭い盤では、問題のいちばん狭い盤と、マスに対する太さをそろえる。
 */
export function getBoardLineUnit({
  columnCount,
  minimumColumnCount,
  cellSize = 1,
  marginUnits = 0,
}: BoardLineUnitOptions): number {
  return (
    (Math.max(columnCount, minimumColumnCount) * cellSize) /
    (BOARD_WIDTH_UNITS - marginUnits * 2)
  );
}
