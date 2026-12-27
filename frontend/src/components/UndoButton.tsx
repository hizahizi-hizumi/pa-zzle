import { Undo2 } from "lucide-react";

import { PlayRoundButton } from "@/components/PlayRoundButton";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

type UndoButtonProps = {
  disabled: boolean;
  onUndo: () => void;
};

export function UndoButton({ disabled, onUndo }: UndoButtonProps) {
  return (
    <PlayRoundButton
      icon={Undo2}
      accessibleName={PLAY_OPERATION_LABELS.undo}
      disabled={disabled}
      onClick={onUndo}
    />
  );
}
