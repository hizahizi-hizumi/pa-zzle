import type { TsumeShogiSquare } from "@/games/tsume-shogi/puzzle/position";

const BOARD_SIZE = 9;
const PICKER_COLUMNS = 2;

export type TsumeShogiPromotionPickerPlacement = {
  column: number;
  row: number;
};

export function placeTsumeShogiPromotionPicker(
  to: TsumeShogiSquare,
): TsumeShogiPromotionPickerPlacement {
  const row = to.rank - 1;
  const column = BOARD_SIZE - to.file;
  return {
    column: Math.min(column, BOARD_SIZE - PICKER_COLUMNS),
    row: row > 0 ? row - 1 : row + 1,
  };
}
