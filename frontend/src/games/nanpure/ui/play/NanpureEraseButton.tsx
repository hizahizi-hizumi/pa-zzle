import { Eraser } from "lucide-react";
import type { ReactNode } from "react";

import { PlayRoundButton } from "@/components/PlayRoundButton";
import { ERASE_INPUT_LABEL } from "@/games/play-vocabulary";

type NanpureEraseButtonProps = {
  disabled: boolean;
  overlay?: ReactNode;
  onErase: () => void;
};

export function NanpureEraseButton({
  disabled,
  overlay,
  onErase,
}: NanpureEraseButtonProps) {
  return (
    <PlayRoundButton
      icon={Eraser}
      accessibleName={ERASE_INPUT_LABEL}
      disabled={disabled}
      overlay={overlay}
      onClick={onErase}
    />
  );
}
