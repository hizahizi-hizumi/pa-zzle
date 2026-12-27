import { DragDropProvider, DragOverlay } from "@dnd-kit/react";
import { isSortable } from "@dnd-kit/react/sortable";
import { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { useGameCatalog } from "@/features/settings/GameCatalogContext";
import { GameTile } from "@/features/settings/GameSelectionOrderPanel/GameTile";
import { GameTileSection } from "@/features/settings/GameSelectionOrderPanel/GameTileSection";
import { GameVisibilityButton } from "@/features/settings/GameSelectionOrderPanel/GameVisibilityButton";
import { SortableGameTile } from "@/features/settings/GameSelectionOrderPanel/SortableGameTile";
import { gameSelectionOrderSetting } from "@/features/settings/game-selection-order-setting";
import type { SettingsPlacement } from "@/features/settings/settings-panel";
import {
  MOTION_DURATION_MS,
  MOTION_EASING,
  prefersReducedMotion,
} from "@/lib/motion";

type GameSelectionOrderPanelProps = {
  placement: SettingsPlacement;
};

export function GameSelectionOrderPanel({
  placement,
}: GameSelectionOrderPanelProps) {
  const gameCatalog = useGameCatalog();
  const defaultGameIds = gameCatalog.map(({ id }) => id);
  const preferredOrder = useSyncExternalStore(
    gameSelectionOrderSetting.subscribe,
    gameSelectionOrderSetting.getSnapshot,
    gameSelectionOrderSetting.getSnapshot,
  );
  const hiddenIds = useSyncExternalStore(
    gameSelectionOrderSetting.subscribe,
    gameSelectionOrderSetting.getHiddenSnapshot,
    gameSelectionOrderSetting.getHiddenSnapshot,
  );
  const orderedIds = gameSelectionOrderSetting.sortGameIds(
    defaultGameIds,
    preferredOrder,
  );
  const visibleIds = gameSelectionOrderSetting.visibleGameIds(
    orderedIds,
    hiddenIds,
  );
  const orderedGames = orderedIds.flatMap(
    (id) => gameCatalog.find((game) => game.id === id) ?? [],
  );
  const visibleGames = orderedGames.filter(({ id }) => visibleIds.includes(id));
  const hiddenGames = orderedGames.filter(({ id }) => !visibleIds.includes(id));
  const isDefault = orderedIds.every(
    (id, index) => id === defaultGameIds[index],
  );
  const [announcement, setAnnouncement] = useState("");

  function moveGame(id: string, destination: number): void {
    gameSelectionOrderSetting.setOrder(
      gameSelectionOrderSetting.moveVisibleGame(
        orderedIds,
        visibleIds,
        id,
        destination,
      ),
    );
    const game = gameCatalog.find((item) => item.id === id);
    setAnnouncement(
      `${game?.name ?? "パズル"}を${destination + 1}番目に移動しました`,
    );
  }

  return (
    <div
      // 続けて押すと、押した場所からボタンや行が無くなることがある。パネルの中なら、その2回目でも iOS が拡大しないようにする。
      className="grid touch-manipulation gap-6"
    >
      <DragDropProvider
        onDragEnd={(event) => {
          if (event.canceled) return;
          const { source } = event.operation;
          if (isSortable(source) && source.index !== source.initialIndex) {
            moveGame(String(source.id), source.index);
          }
        }}
      >
        <GameTileSection
          placement={placement}
          title="表示"
          listLabel="表示するパズル"
          count={visibleGames.length}
          action={
            <Button
              type="button"
              variant="ghost"
              size="compact"
              disabled={isDefault}
              onClick={gameSelectionOrderSetting.restoreDefault}
            >
              初期順に戻す
            </Button>
          }
        >
          {visibleGames.map((game, index) => (
            <SortableGameTile
              key={game.id}
              game={game}
              index={index}
              canHide={visibleGames.length > 1}
              onHide={() =>
                gameSelectionOrderSetting.setGameHidden(
                  game.id,
                  true,
                  orderedIds,
                )
              }
            />
          ))}
        </GameTileSection>
        {createPortal(
          <DragOverlay
            className="game-selection-drag-overlay"
            dropAnimation={
              prefersReducedMotion()
                ? null
                : {
                    duration: MOTION_DURATION_MS.normal,
                    easing: MOTION_EASING.standard,
                  }
            }
          >
            {(source) => {
              const game = gameCatalog.find((item) => item.id === source.id);
              return game ? (
                <div className="-mx-2 -mt-1 rounded-lg bg-popover px-2 pt-1 shadow-raised">
                  <GameTile game={game} />
                </div>
              ) : null;
            }}
          </DragOverlay>,
          document.body,
        )}
      </DragDropProvider>
      {hiddenGames.length > 0 && (
        <GameTileSection
          placement={placement}
          title="非表示"
          listLabel="非表示のパズル"
          count={hiddenGames.length}
        >
          {hiddenGames.map((game) => (
            <div key={game.id} role="listitem" className="relative">
              <GameTile game={game} />
              <GameVisibilityButton
                game={game}
                isHidden
                onToggle={() =>
                  gameSelectionOrderSetting.setGameHidden(
                    game.id,
                    false,
                    orderedIds,
                  )
                }
              />
            </div>
          ))}
        </GameTileSection>
      )}
      <span id="game-order-help" className="sr-only">
        ドラッグして移動します。キーボードではSpaceまたはEnterでつかみ、矢印キーで移動できます。
      </span>
      <span role="status" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}
