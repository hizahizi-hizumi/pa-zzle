export type NumberSnakeCellView = {
  number: number | null;
  given: boolean;
  separated: boolean;
};

export function getNumberSnakeCellAccessibleName(
  { row, column }: { row: number; column: number },
  { number, given, separated }: NumberSnakeCellView,
): string {
  return [
    `${row + 1}行${column + 1}列`,
    number === null ? "空き" : String(number),
    ...(given ? ["最初の数字"] : []),
    ...(separated ? ["離れている"] : []),
  ].join(" ");
}
