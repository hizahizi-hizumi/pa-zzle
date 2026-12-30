import { Settings } from "lucide-react";
import { type ComponentProps, useSyncExternalStore } from "react";
import { Link } from "react-router";
import { openedFromScreenState } from "@/app/navigation/previous-screen";
import { createSettingsLocation } from "@/app/navigation/settings-navigation";
import { UnseenDot } from "@/components/UnseenDot";
import { Button } from "@/components/ui/button";
import { homeScreenGuide } from "@/features/settings/home-screen-guide";

type SettingsLinkProps = {
  gameId?: string;
  touchTarget?: ComponentProps<typeof Button>["touchTarget"];
};

export function SettingsLink({
  gameId,
  touchTarget = "expanded",
}: SettingsLinkProps) {
  const isHomeScreenGuideUnseen = useSyncExternalStore(
    homeScreenGuide.subscribe,
    homeScreenGuide.isUnseen,
  );

  return (
    <Button asChild variant="bare" size="icon" touchTarget={touchTarget}>
      <Link
        to={createSettingsLocation(gameId ?? null)}
        state={openedFromScreenState}
        aria-label="設定"
        title="設定"
      >
        <Settings className="size-4.5" aria-hidden="true" />
        {isHomeScreenGuideUnseen && (
          <span className="absolute top-1.5 right-1.5">
            <UnseenDot />
          </span>
        )}
      </Link>
    </Button>
  );
}
