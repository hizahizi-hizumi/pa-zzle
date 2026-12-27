import { Settings } from "lucide-react";
import type { ComponentProps } from "react";
import { Link } from "react-router";
import { openedFromScreenState } from "@/app/navigation/previous-screen";
import { createSettingsLocation } from "@/app/navigation/settings-navigation";
import { Button } from "@/components/ui/button";

type SettingsLinkProps = {
  gameId?: string;
  touchTarget?: ComponentProps<typeof Button>["touchTarget"];
};

export function SettingsLink({
  gameId,
  touchTarget = "expanded",
}: SettingsLinkProps) {
  return (
    <Button asChild variant="bare" size="icon" touchTarget={touchTarget}>
      <Link
        to={createSettingsLocation(gameId ?? null)}
        state={openedFromScreenState}
        aria-label="設定"
        title="設定"
      >
        <Settings className="size-4.5" aria-hidden="true" />
      </Link>
    </Button>
  );
}
