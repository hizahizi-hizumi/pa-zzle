import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";
import {
  CORD_CASING_WIDTH,
  CORD_WIDTH,
  getCellCenter,
} from "@/games/number-snake/ui/board/board-geometry";

type NumberSnakeCordProps = {
  size: number;
  links: readonly NumberSnakeLink[];
  /** 1から最後の数字までつながったか。 */
  completed: boolean;
};

/** 斜めに交わる所は、大きい数字の線を上に通す。`links` は数字の順に並ぶので、描く順がそのまま重なりになる。 */
export function NumberSnakeCord({
  size,
  links,
  completed,
}: NumberSnakeCordProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${size} ${size}`}
      className="pointer-events-none absolute inset-0 size-full"
    >
      {links.map((link) => {
        if (link.state !== "connected") {
          return null;
        }
        const [from, to] = link.cellIndices.map((cellIndex) =>
          getCellCenter(size, cellIndex),
        );
        const ends = { x1: from?.x, y1: from?.y, x2: to?.x, y2: to?.y };
        return (
          <g key={link.number} data-link={link.number}>
            <line
              {...ends}
              pathLength={1}
              stroke="var(--bead-tray)"
              strokeWidth={CORD_CASING_WIDTH}
            />
            <line
              {...ends}
              pathLength={1}
              stroke={
                completed ? "var(--bead-cord-bright)" : "var(--bead-cord)"
              }
              strokeWidth={CORD_WIDTH}
            />
          </g>
        );
      })}
    </svg>
  );
}
