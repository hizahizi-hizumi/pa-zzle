import { ScrollText, Settings, SquarePlus } from "lucide-react";
import { Link } from "react-router";
import { HomeScreenGuideUnseenDot } from "@/app/navigation/HomeScreenGuideUnseenDot";
import { openedFromScreenState } from "@/app/navigation/previous-screen";
import { createSettingsLocation } from "@/app/navigation/settings-navigation";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { homeScreenGuide } from "@/features/settings/home-screen-guide";

type AppMenuItemsProps = {
  gameId?: string;
};

export function AppMenuItems({ gameId }: AppMenuItemsProps) {
  return (
    <>
      <DropdownMenuItem asChild>
        <Link
          to={createSettingsLocation(gameId ?? null)}
          state={openedFromScreenState}
        >
          <Settings aria-hidden="true" />
          設定
        </Link>
      </DropdownMenuItem>
      {homeScreenGuide.getPlatform() !== null && (
        <DropdownMenuItem asChild>
          <Link to="/home-screen" state={openedFromScreenState}>
            <SquarePlus aria-hidden="true" />
            ホーム画面に追加
            <span className="ms-auto ps-4">
              <HomeScreenGuideUnseenDot />
            </span>
          </Link>
        </DropdownMenuItem>
      )}
      <DropdownMenuItem asChild>
        <Link to="/about" state={openedFromScreenState}>
          <ScrollText aria-hidden="true" />
          このアプリについて
        </Link>
      </DropdownMenuItem>
    </>
  );
}
