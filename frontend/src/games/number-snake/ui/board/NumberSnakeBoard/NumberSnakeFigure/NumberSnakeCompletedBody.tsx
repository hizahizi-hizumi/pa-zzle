import { BODY_WIDTH } from "@/games/number-snake/ui/board/board-geometry";
import type { CompletedSnake } from "@/games/number-snake/ui/board/NumberSnakeBoard/completed-snake";

type NumberSnakeCompletedBodyProps = {
  snake: CompletedSnake;
};

/** 1匹につながった蛇の胴。 */
export function NumberSnakeCompletedBody({
  snake: { path, distances, crossings },
}: NumberSnakeCompletedBodyProps) {
  return (
    <g stroke="var(--snake-completed)" strokeWidth={BODY_WIDTH}>
      <path data-body-distances={distances.join(" ")} d={path} />
      {crossings.map(({ number, outlinePath, outlineWidth, facePath }) => (
        <g key={number} data-crossing={number}>
          <path
            d={outlinePath}
            stroke="var(--play-ground-color)"
            strokeWidth={outlineWidth}
          />
          <path d={facePath} />
        </g>
      ))}
    </g>
  );
}
