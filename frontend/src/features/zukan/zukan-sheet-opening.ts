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
