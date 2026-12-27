import { useNavigate } from "react-router";
import { useSettingsOpenerGame } from "@/app/game-integration/settings-opener-game";
import { openSettingsPanel } from "@/app/navigation/settings-navigation";
import { ReturnableScreen } from "@/app/shell/ReturnableScreen";
import { RecordSyncProblemNotice } from "@/features/settings/RecordSyncProblemNotice";
import { SettingsMenu } from "@/features/settings/SettingsMenu";

export function SettingsView() {
  const navigate = useNavigate();
  const game = useSettingsOpenerGame();

  return (
    <ReturnableScreen title="設定" directOpenBackTo={game?.homePath ?? "/"}>
      <SettingsMenu
        placement="wall"
        onOpenPanel={(panel) =>
          openSettingsPanel(navigate, panel, game?.id ?? null)
        }
      />
      <RecordSyncProblemNotice />
    </ReturnableScreen>
  );
}
