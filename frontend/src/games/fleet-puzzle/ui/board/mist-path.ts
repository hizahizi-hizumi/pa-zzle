const CORNER_RADIUS = 0.3;

/** 霧のかかったマスの形。両隣とも晴れている角だけを丸め、続いた霧はひと続きの面にする。 */
export function getMistPath(
  size: number,
  mistCells: ReadonlySet<number>,
  cellIndex: number,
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
  const right = column + 1;
  const bottom = row + 1;
  return [
    `M${column + topLeft} ${row}`,
    `H${right - topRight}Q${right} ${row} ${right} ${row + topRight}`,
    `V${bottom - bottomRight}Q${right} ${bottom} ${right - bottomRight} ${bottom}`,
    `H${column + bottomLeft}Q${column} ${bottom} ${column} ${bottom - bottomLeft}`,
    `V${row + topLeft}Q${column} ${row} ${column + topLeft} ${row}Z`,
  ].join("");
}
