import { Undo2 } from "lucide-react";

import { PlayRoundButton } from "@/components/PlayRoundButton";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

type UndoButtonProps = {
  /** 行き詰まって、戻すほかに進めない間、ボタンの右に名前を添える。 */
  nameShown?: boolean;
  disabled: boolean;
  onUndo: () => void;
};

export function UndoButton({
  nameShown = false,
  disabled,
  onUndo,
}: UndoButtonProps) {
  return (
    <PlayRoundButton
      icon={Undo2}
      accessibleName={PLAY_OPERATION_LABELS.undo}
      disabled={disabled}
      overlay={
        nameShown && (
          <span className="absolute left-full whitespace-nowrap pl-3 text-play-context text-play-given">
            {PLAY_OPERATION_LABELS.undo}
          </span>
        )
      }
      onClick={onUndo}
    />
  );
}
