import { playPartStyles } from "@/components/play-part-styles";
import type { FukumenzanCardDrag } from "@/games/fukumenzan/ui/board/use-fukumenzan-input";
import { LIFT_MS } from "@/games/play-motion";
import { cn } from "@/lib/utils";

type FukumenzanDraggedCardProps = {
  drag: FukumenzanCardDrag;
};

export function FukumenzanDraggedCard({ drag }: FukumenzanDraggedCardProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        // 落とし先をelementFromPointで取得できるよう、運搬中の札はポインターを受けない。
        "pointer-events-none fixed top-0 left-0 z-10 flex h-12.5 w-17 items-center justify-center text-[1.625rem] drop-shadow-[0_6px_5px_color-mix(in_oklab,transparent_65%,var(--play-own-color))]",
        "transition-[filter] ease-settle starting:drop-shadow-none motion-reduce:transition-none",
        playPartStyles.touch,
        playPartStyles.own,
      )}
      style={{
        transform: `translate(${drag.x}px, ${drag.y}px) translate(-50%, -50%)`,
        transitionDuration: `${LIFT_MS}ms`,
      }}
    >
      {drag.digit}
    </div>
  );
}
