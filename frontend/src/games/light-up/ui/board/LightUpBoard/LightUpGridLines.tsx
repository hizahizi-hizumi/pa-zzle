import { playPartStyles } from "@/components/play-part-styles";
import type { LightUpCellView } from "@/games/light-up/session/session";
import { getBeforeClearAttributes } from "@/games/light-up/ui/board/clear/before-clear-attribute";
import { cn } from "@/lib/utils";

type LightUpGridLinesProps = {
  size: number;
  cells: readonly LightUpCellView[];
  completed: boolean;
};

const CELL = 100;

function describeGridLines(
  size: number,
  cells: readonly LightUpCellView[],
): { betweenWalls: string; others: string } {
  function isWall(row: number, column: number): boolean {
    return cells[row * size + column]?.square.kind === "black";
  }
  const lines = { betweenWalls: "", others: "" };
  function addLine(beforeWall: boolean, afterWall: boolean, path: string) {
    lines[beforeWall && afterWall ? "betweenWalls" : "others"] += path;
  }
  for (let line = 0; line <= size; line += 1) {
    for (let index = 0; index < size; index += 1) {
      const start = index * CELL;
      const position = line * CELL;
      addLine(
        line > 0 && isWall(index, line - 1),
        line < size && isWall(index, line),
        `M${position} ${start}v${CELL}`,
      );
      addLine(
        line > 0 && isWall(line - 1, index),
        line < size && isWall(line, index),
        `M${start} ${position}h${CELL}`,
      );
    }
  }
  return lines;
}

export function LightUpGridLines({
  size,
  cells,
  completed,
}: LightUpGridLinesProps) {
  const { betweenWalls, others } = describeGridLines(size, cells);
  const extent = size * CELL;
  return (
    <svg
      viewBox={`0 0 ${extent} ${extent}`}
      aria-hidden="true"
      {...getBeforeClearAttributes(completed)}
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <path
        d={betweenWalls}
        // 共通の区切りの色は、濃い壁の面に沈んで見えない。
        className={cn(playPartStyles.rule, "stroke-(--blueprint-wall-rule)")}
      />
      <path d={others} className={playPartStyles.rule} />
    </svg>
  );
}
