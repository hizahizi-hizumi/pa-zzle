/** 行の途中から見せている位置も引き継ぐため、行の位置は小数で持つ。 */
let openingRow = 0;

export function handOpeningZukanSheetRow(row: number): void {
  openingRow = row;
}

export function peekOpeningZukanSheetRow(): number {
  return openingRow;
}

export function clearOpeningZukanSheetRow(): void {
  openingRow = 0;
}
