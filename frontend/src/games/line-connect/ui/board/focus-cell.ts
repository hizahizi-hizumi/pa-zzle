import {
  getLineConnectNeighborCell,
  type LineConnectBoard,
  type LineConnectDirection,
} from "@/games/line-connect/puzzle/board";

function findCellButton(
  container: Element,
  selector: string,
): HTMLElement | null {
  return container.querySelector<HTMLElement>(`button[data-cell]${selector}`);
}

export function focusLineConnectCell(container: Element, cell: number): void {
  findCellButton(container, `[data-cell="${cell}"]`)?.focus();
}

/** マスにフォーカスが無ければ、Tab で入るマスへ入れる。あれば、その向きの隣のマスへ移す。 */
export function moveLineConnectCellFocus(
  container: Element,
  board: LineConnectBoard,
  direction: LineConnectDirection,
): void {
  const focused = findCellButton(container, ":focus");
  if (focused === null) {
    findCellButton(container, '[tabindex="0"]')?.focus();
    return;
  }
  const neighbor = getLineConnectNeighborCell(
    board,
    Number(focused.dataset.cell),
    direction,
  );
  if (neighbor !== null) {
    focusLineConnectCell(container, neighbor);
  }
}
