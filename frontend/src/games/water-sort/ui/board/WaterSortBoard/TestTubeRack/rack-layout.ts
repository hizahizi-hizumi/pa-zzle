import { readHeldTubeLiftY } from "@/games/water-sort/ui/board/held-tube";

export type RackRow = {
  top: number;
  bottom: number;
};

export type RackLayout = {
  width: number;
  height: number;
  tubeWidth: number;
  tubeHeight: number;
  left: number;
  right: number;
  rows: RackRow[];
};

export function measureRackLayout(
  container: HTMLElement,
  bottles: readonly HTMLElement[],
): RackLayout | null {
  const containerRect = container.getBoundingClientRect();
  const tubes = bottles.map((element) => {
    const rect = element.getBoundingClientRect();
    return {
      left: rect.left - containerRect.left,
      top: rect.top - readHeldTubeLiftY(element) - containerRect.top,
      width: rect.width,
      height: rect.height,
    };
  });
  const first = tubes[0];
  if (!first || first.width <= 0) {
    return null;
  }

  const rows: RackRow[] = [];
  for (const tube of [...tubes].sort((a, b) => a.top - b.top)) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(tube.top - row.top) < tube.height / 2) {
      continue;
    }
    rows.push({ top: tube.top, bottom: tube.top + tube.height });
  }

  return {
    width: containerRect.width,
    height: containerRect.height,
    tubeWidth: first.width,
    tubeHeight: first.height,
    left: Math.min(...tubes.map((tube) => tube.left)),
    right: Math.max(...tubes.map((tube) => tube.left + tube.width)),
    rows,
  };
}
