/** マスごとに分けて塗っても継ぎ目に下の海が透けない、隣の霧への重なり。 */
export const MIST_SEAM_OVERLAP = 0.03;

/**
 * 霧のかかったマスの形。
 * `overlap` は、右と下の隣も霧のときに、そちらへはみ出させる幅。
 */
export function getMistPath(
  size: number,
  mistCells: ReadonlySet<number>,
  cellIndex: number,
  overlap = 0,
): string {
  const row = Math.floor(cellIndex / size);
  const column = cellIndex % size;

  function isMisty(rowOffset: number, columnOffset: number): boolean {
    const nextRow = row + rowOffset;
    const nextColumn = column + columnOffset;
    const outside = nextRow >= size || nextColumn >= size;
    return outside || mistCells.has(nextRow * size + nextColumn);
  }

  const right = column + 1 + (isMisty(0, 1) ? overlap : 0);
  const bottom = row + 1 + (isMisty(1, 0) ? overlap : 0);
  // 斜め右下が晴れていれば、その角へは霧をはみ出させない。
  const bottomRightCorner = isMisty(1, 1)
    ? `V${bottom}`
    : `V${row + 1}H${column + 1}V${bottom}`;
  return `M${column} ${row}H${right}${bottomRightCorner}H${column}Z`;
}
