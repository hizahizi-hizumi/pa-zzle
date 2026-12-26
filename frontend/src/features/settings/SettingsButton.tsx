import { Settings } from "lucide-react";
import { type ComponentProps, useState } from "react";

import { Button } from "@/components/ui/button";
import { SettingsDialog } from "@/features/settings/SettingsDialog";

type SettingsButtonProps = {
  initialGameId?: string;
  touchTarget?: ComponentProps<typeof Button>["touchTarget"];
};

export function SettingsButton({
  initialGameId,
  touchTarget = "expanded",
}: SettingsButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <SettingsDialog
      open={open}
      onOpenChange={setOpen}
      initialGameId={initialGameId}
      trigger={
        <Button
          type="button"
          variant="bare"
          size="icon"
          touchTarget={touchTarget}
          aria-label="設定"
          title="設定"
        >
          <Settings className="size-4.5" aria-hidden="true" />
        </Button>
      }
    />
  );
}
