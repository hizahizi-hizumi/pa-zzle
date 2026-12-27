import { pointerDistance } from "@dnd-kit/collision";
import { useSortable } from "@dnd-kit/react/sortable";
import type { GameCatalogOption } from "@/features/settings/GameCatalogContext";
import { GameTile } from "@/features/settings/GameSelectionOrderPanel/GameTile";
import { GameVisibilityButton } from "@/features/settings/GameSelectionOrderPanel/GameVisibilityButton";
import {
  MOTION_DURATION_MS,
  MOTION_EASING,
  prefersReducedMotion,
} from "@/lib/motion";

type SortableGameTileProps = {
  game: GameCatalogOption;
  index: number;
  canHide: boolean;
  onHide: () => void;
};

export function SortableGameTile({
  game,
  index,
  canHide,
  onHide,
}: SortableGameTileProps) {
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
      className={`relative [counter-increment:game] ${isDragSource ? "opacity-30" : ""}`}
    >
      {/* パズル選択と同じ番号。動かしている間は描き直さずに要素の順だけが変わるので、CSS で数える。 */}
      <span
        aria-hidden="true"
        className="absolute bottom-full mb-1 left-[calc(50%-var(--spacing)*6)] text-meta text-muted-foreground tabular-nums before:content-[counter(game,decimal-leading-zero)] sm:left-[calc(50%-var(--spacing)*7)]"
      />
      <button
        ref={handleRef}
        type="button"
        aria-label={`${game.name}を並び替え`}
        aria-describedby="game-order-help"
        // 長押しで動かすので、iOS の文字の選択とメニューを出さない。
        className="block w-full cursor-grab rounded-md outline-none select-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid active:cursor-grabbing"
      >
        <GameTile game={game} />
      </button>
      <GameVisibilityButton
        game={game}
        isHidden={false}
        disabled={!canHide}
        onToggle={onHide}
      />
    </div>
  );
}
