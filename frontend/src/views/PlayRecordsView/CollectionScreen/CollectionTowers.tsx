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
    // 選んだゲームが端に来ても、その先に続きがあると分かるよう、隣を半分見せる。
    const neighborPeek = selected.offsetWidth / 2;
    const left = selected.offsetLeft - neighborPeek;
    const right = selected.offsetLeft + selected.offsetWidth + neighborPeek;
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
        className="relative flex overflow-x-auto overscroll-x-contain [scrollbar-width:none] sm:grid sm:grid-cols-[repeat(auto-fill,minmax(--spacing(16),1fr))] sm:overflow-clip pointer-fine:[scrollbar-width:thin]"
      >
        {items.map(({ game, info }, index) => {
          const isSelected = selectedId === game.id;
          return (
            <button
              key={game.id}
              type="button"
              data-game-id={game.id}
              aria-label={`${info.name} ${game.total}問、perfect ${game.counts.perfect}問。内訳を見る`}
              aria-pressed={isSelected}
              onClick={() => onSelect(game.id)}
              // 横に送る狭い画面では、端の1つを半分だけ見せて、続きがあると分かるようにする。
              className="group flex shrink-0 basis-[calc(100%/4.5)] flex-col items-stretch text-center outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring min-[22.5rem]:basis-[calc(100%/5.5)] min-[30rem]:basis-[calc(100%/7.5)]"
            >
              <span
                className={`pt-3 pb-2 text-meta font-semibold tabular-nums ${game.total === 0 ? "text-muted-foreground" : ""}`}
              >
                {game.total}
              </span>
              <span className="mx-auto mb-4 block w-12 border border-[#cdd2d4]">
                <CollectionTowerBoard game={game} maxCount={maxCount} />
              </span>
              <span
                className={`relative flex justify-center border-t py-2 ${isSelected ? "border-frame-mat bg-frame-mat" : "border-[#11181d] bg-frame-rail"}`}
              >
                <span
                  className={`block size-11 sm:size-12 ${isSelected ? "" : "opacity-60 group-hover:opacity-100"}`}
                >
                  <GamePictogramPlate svg={info.pictogramSvg} />
                </span>
                {/* 折り返した最後の段が余っても、棚の面を端まで続ける。 */}
                {index === items.length - 1 && (
                  <span className="absolute -top-px bottom-0 left-full hidden w-screen bg-frame-rail sm:block" />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
