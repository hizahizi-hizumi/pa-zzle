import { getNumberSnakeCellPosition } from "@/games/number-snake/puzzle/board";
import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";

type NumberSnakeCordProps = {
  size: number;
  links: readonly NumberSnakeLink[];
};

/** 太さはマスの一辺を1とした長さ。 */
const CORD_WIDTH = 0.16;

function getCellCenter(size: number, cellIndex: number) {
  const { row, column } = getNumberSnakeCellPosition(size, cellIndex);
  return { x: column + 0.5, y: row + 0.5 };
}

export function NumberSnakeCord({ size, links }: NumberSnakeCordProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${size} ${size}`}
      className="pointer-events-none absolute inset-0 size-full"
    >
      {links.map(function renderLink(link) {
        if (link.state !== "connected") {
          return null;
        }
        const [from, to] = link.cellIndices.map((cellIndex) =>
          getCellCenter(size, cellIndex),
        );
        return (
          <line
            key={link.number}
            data-link={link.number}
            x1={from?.x}
            y1={from?.y}
            x2={to?.x}
            y2={to?.y}
            stroke="var(--bead-cord)"
            strokeWidth={CORD_WIDTH}
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}
