/** マスごとに分けて塗っても継ぎ目に下の海が透けない、隣の空白への重なり。 */
export const BLANK_SEAM_OVERLAP = 0.03;

/**
 * 空白のマスの形。
 * `overlap` は、右と下の隣も空白のときに、そちらへはみ出させる幅。
 */
export function getBlankPath(
  size: number,
  blankCells: ReadonlySet<number>,
  cellIndex: number,
  overlap = 0,
): string {
  const row = Math.floor(cellIndex / size);
  const column = cellIndex % size;

  function isBlank(rowOffset: number, columnOffset: number): boolean {
    const nextRow = row + rowOffset;
    const nextColumn = column + columnOffset;
    const outside = nextRow >= size || nextColumn >= size;
    return outside || blankCells.has(nextRow * size + nextColumn);
  }

  const right = column + 1 + (isBlank(0, 1) ? overlap : 0);
  const bottom = row + 1 + (isBlank(1, 0) ? overlap : 0);
  // 斜め右下が空白でなければ、その角へははみ出させない。
  const bottomRightCorner = isBlank(1, 1)
    ? `V${bottom}`
    : `V${row + 1}H${column + 1}V${bottom}`;
  return `M${column} ${row}H${right}${bottomRightCorner}H${column}Z`;
}
