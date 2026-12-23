import { useEffect, useRef } from "react";
import type { GameCatalogEntry } from "@/app/game-integration/game-catalog-entry";
import { GamePictogramPlate } from "@/components/GamePictogramPlate";
import type { CollectionGame } from "@/features/collection/collection";
import { CollectionTowerBoard } from "@/views/PlayRecordsView/CollectionScreen/CollectionTowers/CollectionTowerBoard";

export type CollectionTowerItem = {
  game: CollectionGame;
  info: GameCatalogEntry;
};

type CollectionTowersProps = {
  items: readonly CollectionTowerItem[];
  selectedId: string;
  maxCount: number;
  onSelect: (id: string) => void;
};

export function CollectionTowers({
  items,
  selectedId,
  maxCount,
  onSelect,
}: CollectionTowersProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const selectedIndex = items.findIndex(({ game }) => game.id === selectedId);

  useEffect(() => {
    const container = scrollRef.current;
    const selected =
      container?.querySelectorAll<HTMLElement>("[data-game-id]")[selectedIndex];
    if (!container || !selected) return;
    const left = selected.offsetLeft;
    const right = left + selected.offsetWidth;
    if (left < container.scrollLeft) container.scrollLeft = left;
    else if (right > container.scrollLeft + container.clientWidth) {
      container.scrollLeft = right - container.clientWidth;
    }
  }, [selectedIndex]);

  return (
    <div className="border-(length:--border-width-frame) bg-frame-mat [border-color:var(--frame-edge-sides)] shadow-frame">
      <div
        ref={scrollRef}
        role="group"
        aria-label="パズルの積み上げ"
        className="relative flex overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
      >
        {items.map(({ game, info }) => {
          const isSelected = selectedId === game.id;
          return (
            <button
              key={game.id}
              type="button"
              data-game-id={game.id}
              aria-label={`${info.name} ${game.total}問、Perfect ${game.counts.perfect}問。内訳を見る`}
              aria-pressed={isSelected}
              onClick={() => onSelect(game.id)}
              className="group flex min-w-16 flex-1 flex-col items-stretch text-center outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:min-w-16"
            >
              <span
                className={`pt-3 pb-1.5 text-meta font-semibold tabular-nums ${game.total === 0 ? "text-muted-foreground" : ""}`}
              >
                {game.total}
              </span>
              <span className="mx-auto mb-3.5 block w-12 border border-[#cdd2d4]">
                <CollectionTowerBoard game={game} maxCount={maxCount} />
              </span>
              <span
                className={`flex justify-center border-t border-[#11181d] py-1.5 ${isSelected ? "bg-[color-mix(in_srgb,var(--frame-edge),#fff_20%)]" : "bg-frame-rail"}`}
              >
                <span
                  className={`block size-11 sm:size-12 ${isSelected ? "" : "opacity-60 group-hover:opacity-100"}`}
                >
                  <GamePictogramPlate
                    svg={info.pictogramShowcaseSvg ?? info.pictogramSvg}
                  />
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
