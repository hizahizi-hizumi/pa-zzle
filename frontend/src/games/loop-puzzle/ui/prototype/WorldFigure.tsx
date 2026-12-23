import { type ComponentType, type Ref, useId } from "react";
import { countLoopPuzzleLines } from "@/games/loop-puzzle/puzzle/edge-state";
import { getDotPoint } from "@/games/loop-puzzle/ui/board/board-geometry";
import { getLightDurationMs } from "@/games/loop-puzzle/ui/board/play-loop-clear";
import { getEdgeSegment } from "@/games/loop-puzzle/ui/board/string-geometry";
import { CookieWorld } from "@/games/loop-puzzle/ui/prototype/CookieWorld";
import { FarmWorld } from "@/games/loop-puzzle/ui/prototype/FarmWorld";
import {
  getBoardBox,
  prototypeKeyframes,
  type WorldProps,
} from "@/games/loop-puzzle/ui/prototype/figure-parts";
import { NeonWorld } from "@/games/loop-puzzle/ui/prototype/NeonWorld";
import { RailWorld } from "@/games/loop-puzzle/ui/prototype/RailWorld";
import { SawWorld } from "@/games/loop-puzzle/ui/prototype/SawWorld";
import { ThreadWorld } from "@/games/loop-puzzle/ui/prototype/ThreadWorld";
import type { SelectableWorldId } from "@/games/loop-puzzle/ui/prototype/world-store";

const worlds: Record<
  SelectableWorldId,
  { World: ComponentType<WorldProps>; highlight: string }
> = {
  thread: { World: ThreadWorld, highlight: "#1d4f86" },
  cookie: { World: CookieWorld, highlight: "#ffffff" },
  rail: { World: RailWorld, highlight: "#ffffff" },
  farm: { World: FarmWorld, highlight: "#ffffff" },
  neon: { World: NeonWorld, highlight: "#ffffff" },
  saw: { World: SawWorld, highlight: "#ffffff" },
};

export function WorldFigure({
  ref,
  world,
  highlightedEdge,
  focusedDot,
  ...props
}: Omit<WorldProps, "id" | "closedAtMs"> & {
  ref?: Ref<SVGSVGElement>;
  world: SelectableWorldId;
  highlightedEdge: number | null;
  focusedDot: number | null;
}) {
  const id = useId();
  const { World, highlight } = worlds[world];
  const box = getBoardBox(props.board);
  const segment =
    highlightedEdge === null
      ? null
      : getEdgeSegment(props.board, props.edgeStates, highlightedEdge);
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      className="block size-full overflow-visible"
    >
      <style>{prototypeKeyframes}</style>
      <World
        {...props}
        id={id}
        key={world}
        closedAtMs={getLightDurationMs(countLoopPuzzleLines(props.edgeStates))}
      />
      {segment !== null && (
        <line
          x1={segment.start.x + (segment.end.x - segment.start.x) * 0.24}
          y1={segment.start.y + (segment.end.y - segment.start.y) * 0.24}
          x2={segment.end.x - (segment.end.x - segment.start.x) * 0.24}
          y2={segment.end.y - (segment.end.y - segment.start.y) * 0.24}
          strokeWidth={0.32}
          strokeLinecap="round"
          stroke={highlight}
          opacity={0.26}
        />
      )}
      {focusedDot !== null && (
        <circle
          cx={getDotPoint(props.board, focusedDot).x}
          cy={getDotPoint(props.board, focusedDot).y}
          r={0.24}
          fill="none"
          stroke={highlight}
          strokeWidth={0.05}
        />
      )}
    </svg>
  );
}
