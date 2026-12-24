import { useMemo } from "react";

import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";
import {
  BODY_WIDTH,
  SHAPE_CELL_SIZE,
} from "@/games/number-snake/ui/board/board-geometry";
import {
  listBodyJoints,
  listBodyLinks,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/body-shape";

type NumberSnakeBodyProps = {
  size: number;
  links: readonly NumberSnakeLink[];
  /** 1から最後の数字までつながったか。 */
  completed: boolean;
};

/** 数字の下に敷く蛇の胴。完成した色は、クリア演出でしっぽから通せるよう、胴の上に重ねる。 */
export function NumberSnakeBody({
  size,
  links,
  completed,
}: NumberSnakeBodyProps) {
  const bodyLinks = useMemo(() => listBodyLinks(size, links), [size, links]);
  const joints = useMemo(() => listBodyJoints(size, links), [size, links]);
  const shapeSize = size * SHAPE_CELL_SIZE;
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${shapeSize} ${shapeSize}`}
      className="pointer-events-none absolute inset-0 size-full"
      fill="none"
      strokeWidth={BODY_WIDTH}
    >
      <g stroke="var(--snake-body)">
        {bodyLinks.map(({ number, paths }) => (
          <g key={number} data-link={number}>
            {paths.map((d) => (
              <path key={d} d={d} pathLength={1} />
            ))}
          </g>
        ))}
      </g>
      <g fill="var(--snake-body)" stroke="none">
        {joints.map(({ number, x, y }) => (
          <circle key={number} cx={x} cy={y} r={BODY_WIDTH / 2} />
        ))}
      </g>
      {completed && (
        <g stroke="var(--snake-body-done)" fill="var(--snake-body-done)">
          {joints.map(({ number, x, y }) => (
            <circle
              key={number}
              data-done-joint={number}
              cx={x}
              cy={y}
              r={BODY_WIDTH / 2}
              stroke="none"
              className="origin-center [transform-box:fill-box]"
            />
          ))}
          {bodyLinks.map(({ number, paths }) => (
            <g key={number} data-done-link={number}>
              {paths.map((d) => (
                <path key={d} d={d} pathLength={1} fill="none" />
              ))}
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
