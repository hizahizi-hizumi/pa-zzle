import { pointerDistance } from "@dnd-kit/collision";
import { useSortable } from "@dnd-kit/react/sortable";
import { Eye, EyeOff, GripVertical } from "lucide-react";
import { GamePictogramPlate } from "@/components/GamePictogramPlate";
import type { GameCatalogOption } from "@/features/settings/GameCatalogContext";
import type { SettingsPlacement } from "@/features/settings/settings-panel";
import {
  MOTION_DURATION_MS,
  MOTION_EASING,
  prefersReducedMotion,
} from "@/lib/motion";

type GameSelectionSortItemProps = {
  placement: SettingsPlacement;
  game: GameCatalogOption;
  index: number;
  isHidden: boolean;
  canHide: boolean;
  onToggleHidden: () => void;
};

export function GameSelectionSortItem({
  placement,
  game,
  index,
  isHidden,
  canHide,
  onToggleHidden,
}: GameSelectionSortItemProps) {
  const { ref, handleRef, isDragSource } = useSortable({
    id: game.id,
    index,
    collisionDetector: pointerDistance,
    transition: prefersReducedMotion()
      ? null
      : {
          duration: MOTION_DURATION_MS.normal,
          easing: MOTION_EASING.standard,
          idle: true,
        },
  });

  return (
    <div
      ref={ref}
      role="listitem"
      data-sort-item={game.id}
      className={`flex min-h-12 items-center gap-2 border-b border-border py-1 last:border-b-0 ${placement === "wall" ? "px-4" : ""} ${isDragSource ? "opacity-30" : ""}`}
    >
      {game.pictogram && (
        <span className={`size-9 shrink-0 ${isHidden ? "opacity-40" : ""}`}>
          <GamePictogramPlate source={game.pictogram} />
        </span>
      )}
      <span
        className={`min-w-0 flex-1 truncate text-body ${isHidden ? "text-muted-foreground" : ""}`}
      >
        {game.name}
      </span>
      <button
        type="button"
        aria-label={`${game.name}を${isHidden ? "表示" : "非表示"}にする`}
        aria-pressed={!isHidden}
        disabled={!isHidden && !canHide}
        onClick={onToggleHidden}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50 outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-30"
      >
        {isHidden ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
      <button
        ref={handleRef}
        type="button"
        data-sort-handle=""
        data-game-id={game.id}
        aria-label={`${game.name}を並び替え`}
        aria-describedby="game-order-help"
        className="inline-flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50 outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring active:cursor-grabbing"
      >
        <GripVertical className="pointer-events-none size-5 shrink-0" />
      </button>
    </div>
  );
}
