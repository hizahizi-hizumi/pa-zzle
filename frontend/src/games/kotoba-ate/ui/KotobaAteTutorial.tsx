import { KotobaAteTrialNotice } from "@/games/kotoba-ate/ui/KotobaAteTrialNotice";

type KotobaAteTutorialProps = { open: boolean; onClose: () => void };

export function KotobaAteTutorial({ open, onClose }: KotobaAteTutorialProps) {
  return (
    <KotobaAteTrialNotice
      open={open}
      title="チュートリアル"
      onClose={onClose}
    />
  );
}
