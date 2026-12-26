import {
  ArrowLeft,
  ChevronRight,
  createLucideIcon,
  Music,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { type ReactNode, useState, useSyncExternalStore } from "react";

import { AboutApp } from "@/components/AboutApp";
import { playSoundEffectsVolumePreview } from "@/components/app-decision-sound";
import { ThirdPartyLicenses } from "@/components/ThirdPartyLicenses";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  randomProblemSettings,
  randomProblemStatuses,
} from "@/features/random-play/random-problem-settings";
import { useRecordOwnerId } from "@/features/records/hooks/use-record-owner-id";
import { useGameCatalog } from "@/features/settings/GameCatalogContext";
import { gameSelectionOrderSetting } from "@/features/settings/game-selection-order-setting";
import { GameSelectionOrderPanel } from "@/features/settings/SettingsDialog/GameSelectionOrderPanel";
import { RandomProblemSettingsPanel } from "@/features/settings/SettingsDialog/RandomProblemSettingsPanel";
import { RecordSyncProblemNotice } from "@/features/settings/SettingsDialog/RecordSyncProblemNotice";
import { VolumeSettingRow } from "@/features/settings/SettingsDialog/VolumeSettingRow";
import { backgroundMusicVolumeSetting } from "@/lib/audio/background-music-setting";
import { soundEffectsVolumeSetting } from "@/lib/audio/sound-effects-setting";
import { cn } from "@/lib/utils";

const MusicOff = createLucideIcon("music-off", [
  ["path", { d: "M9 18V5l12-2v13", key: "music-stem" }],
  ["circle", { cx: "6", cy: "18", r: "3", key: "music-left-head" }],
  ["circle", { cx: "18", cy: "16", r: "3", key: "music-right-head" }],
  ["path", { d: "m2 2 20 20", key: "off-slash" }],
]);

type SettingsPanel =
  | "settings"
  | "order"
  | "random"
  | "sound"
  | "about"
  | "licenses";

type SettingsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger?: ReactNode;
  initialGameId?: string;
};

const panelTitles: Record<SettingsPanel, string> = {
  settings: "設定",
  order: "パズルの並び順",
  random: "ランダム出題",
  sound: "サウンド",
  about: "このアプリについて",
  licenses: "第三者の著作権表示",
};

export function SettingsDialog({
  open,
  onOpenChange,
  trigger,
  initialGameId,
}: SettingsDialogProps) {
  const [panel, setPanel] = useState<SettingsPanel>("settings");
  const parentPanel = panel === "licenses" ? "about" : "settings";
  const recordOwnerId = useRecordOwnerId();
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
  const settingEntries = [
    {
      id: "order",
      summary: `${isDefaultOrder ? "初期順" : "並び替え済み"}${hiddenCount > 0 ? ` · 非表示 ${hiddenCount}件` : ""}`,
    },
    {
      id: "random",
      summary: `出題対象 ${randomSettings.global.length}/${randomProblemStatuses.length}${overriddenGames > 0 ? ` · 個別設定 ${overriddenGames}件` : ""}`,
    },
    {
      id: "sound",
      summary: `効果音 ${soundEffectsVolume === 0 ? "オフ" : soundEffectsVolume} · BGM ${backgroundMusicVolume === 0 ? "オフ" : backgroundMusicVolume}`,
    },
    { id: "about", summary: null },
  ] as const;

  function commitSoundEffectsVolume(volume: number) {
    soundEffectsVolumeSetting.commitVolume(volume);
    playSoundEffectsVolumePreview();
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setPanel("settings");
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent showCloseButton={false} presentation="settings">
        <DialogHeader className="shrink-0">
          {/* 項目を行き来しても見出しの位置が動かないよう、戻るが無い間もその場所を空けて、中央に置く。 */}
          <div className="grid grid-cols-[--spacing(9)_1fr_--spacing(9)] items-center gap-4">
            {panel !== "settings" && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                touchTarget="expanded"
                aria-label={`${panelTitles[parentPanel]}に戻る`}
                onClick={() => setPanel(parentPanel)}
              >
                <ArrowLeft />
              </Button>
            )}
            <DialogTitle className="col-start-2 text-center">
              {panelTitles[panel]}
            </DialogTitle>
            <DialogClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                touchTarget="expanded"
                aria-label="閉じる"
              >
                <X />
              </Button>
            </DialogClose>
          </div>
          <DialogDescription className="sr-only">
            パズルの並び順、ランダム出題、サウンドの設定と、このアプリの情報です。
          </DialogDescription>
        </DialogHeader>
        <div
          // 前のパネルのスクロール位置を引き継がない。
          key={panel}
          // 読み込みの前後でダイアログの大きさが変わらないよう、著作権表示は初めから上限の高さで開く。
          className={cn(
            "min-h-0",
            // 並び順は、一覧だけを送らせて下の操作を見せ続ける。
            panel === "order" ? "flex flex-col" : "overflow-y-auto",
            panel === "licenses" && "h-dvh",
          )}
        >
          {panel === "settings" && (
            <nav aria-label="設定項目" className="divide-y divide-border">
              {settingEntries.map(({ id, summary }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPanel(id)}
                  className="flex min-h-18 w-full items-center gap-3 rounded-sm px-2 py-3 text-left transition-colors hover:bg-accent/50 hover:text-accent-foreground outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="grid min-w-0 flex-1 gap-1">
                    <span className="text-body font-medium">
                      {panelTitles[id]}
                    </span>
                    {summary !== null && (
                      <span className="text-supporting text-muted-foreground">
                        {summary}
                      </span>
                    )}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </nav>
          )}
          {panel === "settings" && <RecordSyncProblemNotice />}
          {panel === "order" && <GameSelectionOrderPanel />}
          {panel === "random" && (
            <RandomProblemSettingsPanel initialGameId={initialGameId} />
          )}
          {panel === "sound" && (
            <div className="grid gap-4 py-1">
              <VolumeSettingRow
                label="効果音"
                volume={soundEffectsVolume}
                icon={Volume2}
                mutedIcon={VolumeX}
                onChange={soundEffectsVolumeSetting.setVolume}
                onCommit={commitSoundEffectsVolume}
                onToggleMuted={soundEffectsVolumeSetting.toggleMuted}
              />
              <VolumeSettingRow
                label="BGM"
                volume={backgroundMusicVolume}
                icon={Music}
                mutedIcon={MusicOff}
                onChange={backgroundMusicVolumeSetting.setVolume}
                onCommit={backgroundMusicVolumeSetting.commitVolume}
                onToggleMuted={backgroundMusicVolumeSetting.toggleMuted}
              />
            </div>
          )}
          {panel === "about" && (
            <AboutApp
              recordOwnerId={recordOwnerId}
              onOpenLicenses={() => setPanel("licenses")}
            />
          )}
          {panel === "licenses" && <ThirdPartyLicenses />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
