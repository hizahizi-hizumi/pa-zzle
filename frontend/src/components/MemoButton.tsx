import { Pencil } from "lucide-react";
import type { ReactNode } from "react";

import { PlayRoundButton } from "@/components/PlayRoundButton";
import { MEMO_INPUT_LABEL } from "@/games/play-vocabulary";

type MemoButtonProps = {
  active: boolean;
  disabled?: boolean;
  overlay?: ReactNode;
  onToggle: () => void;
};

export function MemoButton({
  active,
  disabled,
  overlay,
  onToggle,
}: MemoButtonProps) {
  return (
    <PlayRoundButton
      icon={Pencil}
      accessibleName={MEMO_INPUT_LABEL}
      active={active}
      disabled={disabled}
      overlay={overlay}
      onClick={onToggle}
    />
  );
}
