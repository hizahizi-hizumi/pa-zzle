import type { TangramPolygon } from "@/games/tangram/puzzle/geometry";
import {
  type BoardLayout,
  createOutlinePath,
} from "@/games/tangram/ui/board/board-geometry";
import { cn } from "@/lib/utils";

type TargetCueProps = {
  layout: BoardLayout;
  target: TangramPolygon;
  recallId: number | null;
};

/** 運ぶピースの着く所を、ピースと同じ形の輪郭で囲む。 */
export function TargetCue({ layout, target, recallId }: TargetCueProps) {
  const path = createOutlinePath(layout, target);
  return (
    <svg
      key={recallId}
      aria-hidden="true"
      data-target-cue=""
      className={cn(
        "pointer-events-none absolute inset-0 z-10 size-full overflow-visible fill-none",
        recallId !== null &&
          "fade-in-0 animate-in duration-(--duration-slow) motion-reduce:animate-none",
      )}
    >
      {/* 影の上でもピースの上でも読めるよう、濃い線の下に明るい線を敷く。 */}
      <path d={path} className="stroke-6 stroke-play-touch" />
      <path d={path} className="stroke-2 stroke-play-given" />
    </svg>
  );
}
