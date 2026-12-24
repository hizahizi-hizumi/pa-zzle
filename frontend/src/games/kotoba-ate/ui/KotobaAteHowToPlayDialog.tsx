import type { HowToPlayDialogControl } from "@/components/HowToPlayDialog";
import { KotobaAteTrialNotice } from "@/games/kotoba-ate/ui/KotobaAteTrialNotice";

export function KotobaAteHowToPlayDialog({
  open,
  onClose,
}: HowToPlayDialogControl) {
  return <KotobaAteTrialNotice open={open} title="遊び方" onClose={onClose} />;
}
