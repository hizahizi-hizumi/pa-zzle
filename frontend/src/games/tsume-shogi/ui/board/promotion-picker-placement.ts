import type { TsumeShogiSquare } from "@/games/tsume-shogi/puzzle/position";

const BOARD_SIZE = 9;
export const PICKER_COLUMNS = 2;
export const PICKER_ROWS = 1;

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
    row: row > 0 ? row - PICKER_ROWS : row + 1,
  };
}

export function isCoveredByTsumeShogiPromotionPicker(
  square: TsumeShogiSquare,
  to: TsumeShogiSquare,
): boolean {
  const picker = placeTsumeShogiPromotionPicker(to);
  const column = BOARD_SIZE - square.file;
  const row = square.rank - 1;
  return (
    column >= picker.column &&
    column + 1 <= picker.column + PICKER_COLUMNS &&
    row >= picker.row &&
    row + 1 <= picker.row + PICKER_ROWS
  );
}
