const CORNER_RADIUS = 0.3;

/** マスごとに分けて塗っても継ぎ目に下の海が透けない、隣の霧への重なり。 */
export const MIST_SEAM_OVERLAP = 0.03;

/**
 * 霧のかかったマスの形。両隣とも晴れている角だけを丸め、続いた霧はひと続きの面にする。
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
    const outside =
      nextRow < 0 || nextColumn < 0 || nextRow >= size || nextColumn >= size;
    return outside || mistCells.has(nextRow * size + nextColumn);
  }
  function getRadius(rowOffset: number, columnOffset: number): number {
    return isMisty(rowOffset, 0) || isMisty(0, columnOffset)
      ? 0
      : CORNER_RADIUS;
  }

  const topLeft = getRadius(-1, -1);
  const topRight = getRadius(-1, 1);
  const bottomRight = getRadius(1, 1);
  const bottomLeft = getRadius(1, -1);
  const right = column + 1 + (isMisty(0, 1) ? overlap : 0);
  const bottom = row + 1 + (isMisty(1, 0) ? overlap : 0);
  // 右と下へはみ出しても、斜め右下が晴れていれば、その角へは霧をはみ出させない。
  const innerCorner =
    overlap > 0 && isMisty(0, 1) && isMisty(1, 0) && !isMisty(1, 1)
      ? `V${row + 1}H${column + 1}`
      : "";
  return [
    `M${column + topLeft} ${row}`,
    `H${right - topRight}Q${right} ${row} ${right} ${row + topRight}`,
    innerCorner ||
      `V${bottom - bottomRight}Q${right} ${bottom} ${right - bottomRight} ${bottom}`,
    `V${bottom}`,
    `H${column + bottomLeft}Q${column} ${bottom} ${column} ${bottom - bottomLeft}`,
    `V${row + topLeft}Q${column} ${row} ${column + topLeft} ${row}Z`,
  ].join("");
}
