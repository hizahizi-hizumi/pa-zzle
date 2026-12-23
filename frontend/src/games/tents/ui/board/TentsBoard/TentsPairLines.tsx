import {
  getTentsBoardSpan,
  getTentsCellCenter,
} from "@/games/tents/ui/board/board-geometry";
import type { TentsClearStep } from "@/games/tents/ui/board/clear/clear-steps";

type TentsPairLinesProps = {
  size: number;
  steps: readonly TentsClearStep[];
};

export function TentsPairLines({ size, steps }: TentsPairLinesProps) {
  const span = getTentsBoardSpan(size);
  return (
    <svg
      viewBox={`0 0 ${span} ${span}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    >
      {steps.map(function renderPair({ treeIndex, tentIndex, step }) {
        const tree = getTentsCellCenter(size, treeIndex);
        const tent = getTentsCellCenter(size, tentIndex);
        return (
          <line
            key={tentIndex}
            data-clear-part="pair"
            data-clear-step={step}
            x1={tree.x}
            y1={tree.y}
            x2={tent.x}
            y2={tent.y}
            className="stroke-(--camp-pair)"
            strokeWidth="0.12"
            strokeLinecap="round"
            strokeDasharray="0 0.2"
          />
        );
      })}
    </svg>
  );
}
