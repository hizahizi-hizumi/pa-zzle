import { ArrowLeft, X } from "lucide-react";
import { useState } from "react";

import { AboutApp } from "@/components/AboutApp";
import { ThirdPartyLicenses } from "@/components/ThirdPartyLicenses";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRecordOwnerId } from "@/features/records/hooks/use-record-owner-id";
import { GameSelectionOrderPanel } from "@/features/settings/GameSelectionOrderPanel";
import { HomeScreenGuidePanel } from "@/features/settings/HomeScreenGuidePanel";
import { homeScreenGuide } from "@/features/settings/home-screen-guide";
import { RandomProblemSettingsPanel } from "@/features/settings/RandomProblemSettingsPanel";
import { RecordSyncProblemNotice } from "@/features/settings/RecordSyncProblemNotice";
import { SettingsMenu } from "@/features/settings/SettingsMenu";
import { SoundSettingsPanel } from "@/features/settings/SoundSettingsPanel";
import {
  type SettingsPanel,
  settingsPanelTitles,
} from "@/features/settings/settings-panel";
import { cn } from "@/lib/utils";

type SettingsDialogPanel = "settings" | SettingsPanel | "licenses";

type SettingsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialGameId?: string;
};

const panelTitles: Record<SettingsDialogPanel, string> = {
  settings: "設定",
  ...settingsPanelTitles,
  licenses: "第三者の著作権表示",
};

export function SettingsDialog({
  open,
  onOpenChange,
  initialGameId,
}: SettingsDialogProps) {
  const [panel, setPanel] = useState<SettingsDialogPanel>("settings");
  const parentPanel = panel === "licenses" ? "about" : "settings";
  const recordOwnerId = useRecordOwnerId();
  const homeScreenGuidePlatform = homeScreenGuide.getPlatform();

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setPanel("settings");
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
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
            アプリの設定と、このアプリの情報です。
          </DialogDescription>
        </DialogHeader>
        <div
          // 前のパネルのスクロール位置を引き継がない。
          key={panel}
          // 読み込みの前後でダイアログの大きさが変わらないよう、著作権表示は初めから上限の高さで開く。
          className={cn(
            "min-h-0 overflow-y-auto",
            panel === "licenses" && "h-dvh",
          )}
        >
          {panel === "settings" && (
            <>
              <SettingsMenu placement="dialog" onOpenPanel={setPanel} />
              <RecordSyncProblemNotice />
            </>
          )}
          {panel === "order" && <GameSelectionOrderPanel placement="dialog" />}
          {panel === "random" && (
            <RandomProblemSettingsPanel
              placement="dialog"
              initialGameId={initialGameId}
            />
          )}
          {panel === "sound" && <SoundSettingsPanel />}
          {panel === "home-screen" && homeScreenGuidePlatform !== null && (
            <HomeScreenGuidePanel platform={homeScreenGuidePlatform} />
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
