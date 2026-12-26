import { Undo2 } from "lucide-react";

import { PlayToolButton } from "@/components/PlayToolButton";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

export const TRAPPED_NOTICE_LABEL = "もうゴールに止まれない";

const RestartIcon = playMenuOperationItems.restart.icon;

type IceFloorMazeTrappedNoticeProps = {
  canUndo: boolean;
  onUndo: () => void;
  onRestart: () => void;
};

export function IceFloorMazeTrappedNotice({
  canUndo,
  onUndo,
  onRestart,
}: IceFloorMazeTrappedNoticeProps) {
  return (
    <div role="status" className="mx-auto w-60 pt-4">
      <p className="text-center text-play-context">{TRAPPED_NOTICE_LABEL}</p>
      <div className="mt-2 grid grid-cols-2 gap-play-groups">
        <PlayToolButton onClick={onUndo} disabled={!canUndo}>
          <Undo2 className="size-4" />
          {PLAY_OPERATION_LABELS.undo}
        </PlayToolButton>
        <PlayToolButton onClick={onRestart}>
          <RestartIcon className="size-4" />
          {PLAY_OPERATION_LABELS.restart}
        </PlayToolButton>
      </div>
    </div>
  );
}
