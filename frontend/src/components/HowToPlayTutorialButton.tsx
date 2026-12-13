import { Pointer } from "lucide-react";

import { Button } from "@/components/ui/button";

type HowToPlayTutorialButtonProps = {
  onOpenTutorial: () => void;
};

export function HowToPlayTutorialButton({
  onOpenTutorial,
}: HowToPlayTutorialButtonProps) {
  return (
    <div className="grid">
      <Button
        type="button"
        variant="outline"
        size="touch"
        onClick={onOpenTutorial}
      >
        <Pointer aria-hidden="true" />
        チュートリアルで遊んで覚える
      </Button>
    </div>
  );
}
