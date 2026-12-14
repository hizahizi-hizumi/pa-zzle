import { FukumenzanCardFace } from "@/games/fukumenzan/ui/board/FukumenzanCardFace";
import type { FukumenzanCardDrag } from "@/games/fukumenzan/ui/board/use-fukumenzan-input";
import { cn } from "@/lib/utils";

type FukumenzanDraggedCardProps = {
  drag: FukumenzanCardDrag;
  size?: "play" | "compact";
};

export function FukumenzanDraggedCard({
  drag,
  size = "play",
}: FukumenzanDraggedCardProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        // 落とし先をelementFromPointで取得できるよう、運搬中の札はポインターを受けない。
        "pointer-events-none fixed top-0 left-0 z-10 h-13 w-12 [container-type:size]",
        size === "play" && "sm:h-[4.5rem] sm:w-16",
      )}
      style={{
        transform: `translate(${drag.x}px, ${drag.y}px) translate(-50%, -50%)`,
      }}
    >
      <FukumenzanCardFace digit={drag.digit} />
    </div>
  );
}
