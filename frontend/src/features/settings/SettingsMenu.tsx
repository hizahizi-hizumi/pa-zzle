import { ChevronRight } from "lucide-react";
import { useSyncExternalStore } from "react";
import { UnseenDot } from "@/components/UnseenDot";
import {
  randomProblemSettings,
  randomProblemStatuses,
} from "@/features/random-play/random-problem-settings";
import { useGameCatalog } from "@/features/settings/GameCatalogContext";
import { gameSelectionOrderSetting } from "@/features/settings/game-selection-order-setting";
import { homeScreenGuide } from "@/features/settings/home-screen-guide";
import { SettingsBoard } from "@/features/settings/SettingsBoard";
import {
  type SettingsPanel,
  type SettingsPlacement,
  settingsPanelTitles,
} from "@/features/settings/settings-panel";
import { backgroundMusicVolumeSetting } from "@/lib/audio/background-music-setting";
import { soundEffectsVolumeSetting } from "@/lib/audio/sound-effects-setting";

type SettingsMenuProps = {
  placement: SettingsPlacement;
  onOpenPanel: (panel: SettingsPanel) => void;
};

export function SettingsMenu({ placement, onOpenPanel }: SettingsMenuProps) {
  const gameCatalog = useGameCatalog();
  const soundEffectsVolume = useSyncExternalStore(
    soundEffectsVolumeSetting.subscribe,
    soundEffectsVolumeSetting.getVolume,
  );
  const backgroundMusicVolume = useSyncExternalStore(
    backgroundMusicVolumeSetting.subscribe,
    backgroundMusicVolumeSetting.getVolume,
  );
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
  const randomSettings = useSyncExternalStore(
    randomProblemSettings.subscribe,
    randomProblemSettings.getSnapshot,
    randomProblemSettings.getSnapshot,
  );
  const isHomeScreenGuideUnseen = useSyncExternalStore(
    homeScreenGuide.subscribe,
    homeScreenGuide.isUnseen,
  );
  const defaultGameIds = gameCatalog.map(({ id }) => id);
  const currentOrder = gameSelectionOrderSetting.sortGameIds(
    defaultGameIds,
    preferredOrder,
  );
  const hiddenCount =
    gameCatalog.length -
    gameSelectionOrderSetting.visibleGameIds(currentOrder, hiddenIds).length;
  const isDefaultOrder = currentOrder.every(
    (id, index) => id === defaultGameIds[index],
  );
  const overriddenGames = gameCatalog.filter(({ id }) =>
    Object.hasOwn(randomSettings.overrides, id),
  ).length;
  const entries = [
    {
      panel: "order",
      summary: `${isDefaultOrder ? "初期順" : "並び替え済み"}${hiddenCount > 0 ? ` · 非表示 ${hiddenCount}件` : ""}`,
    },
    {
      panel: "random",
      summary: `出題対象 ${randomSettings.global.length}/${randomProblemStatuses.length}${overriddenGames > 0 ? ` · 個別設定 ${overriddenGames}件` : ""}`,
    },
    {
      panel: "sound",
      summary: `効果音 ${soundEffectsVolume === 0 ? "オフ" : soundEffectsVolume} · BGM ${backgroundMusicVolume === 0 ? "オフ" : backgroundMusicVolume}`,
    },
    ...(homeScreenGuide.getPlatform() === null
      ? []
      : [{ panel: "home-screen", summary: null } as const]),
    { panel: "about", summary: null },
  ] as const;

  return (
    <SettingsBoard placement={placement}>
      <nav aria-label="設定項目" className="divide-y divide-border">
        {entries.map(({ panel, summary }) => (
          <button
            key={panel}
            type="button"
            onClick={() => onOpenPanel(panel)}
            className={`flex min-h-18 w-full items-center gap-3 ${placement === "wall" ? "px-4" : "rounded-sm px-2"} py-3 text-left transition-colors hover:bg-accent/50 hover:text-accent-foreground outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring`}
          >
            <span className="grid min-w-0 flex-1 gap-1">
              <span className="text-body font-medium">
                {settingsPanelTitles[panel]}
              </span>
              {summary !== null && (
                <span className="text-supporting text-muted-foreground">
                  {summary}
                </span>
              )}
            </span>
            {panel === "home-screen" &&
              placement === "wall" &&
              isHomeScreenGuideUnseen && <UnseenDot />}
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </button>
        ))}
      </nav>
    </SettingsBoard>
  );
}
