import { Undo2 } from "lucide-react";

import { PlayToolButton } from "@/components/PlayToolButton";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

type DeadlockNoticeProps = {
  canUndo: boolean;
  /** ボタンの左右の端をそろえる盤の幅。 */
  boardWidthPx?: number;
  onUndo: () => void;
  onRestart: () => void;
};

export const DEADLOCK_NOTICE_LABEL = "手詰まり";

const RestartIcon = playMenuOperationItems.restart.icon;

export function DeadlockNotice({
  canUndo,
  boardWidthPx,
  onUndo,
  onRestart,
}: DeadlockNoticeProps) {
  return (
    <div
      role="status"
      // 細い盤では、ボタンの字が1行に入る幅まで広げる。
      className="mx-auto w-full min-w-72 text-center"
      style={{ maxWidth: boardWidthPx }}
    >
      <p className="text-play-context text-play-given">
        {DEADLOCK_NOTICE_LABEL}
      </p>
      {/* 押すと指を離した時点で知らせが消えるので、続けて届く click が当たらないよう、代わりに中央へ現れる待ったのボタンの幅を空ける。 */}
      <div className="mt-1 grid grid-cols-2 gap-13">
        <PlayToolButton onClick={onUndo} disabled={!canUndo}>
          <Undo2 className="size-5" strokeWidth={1.5} />
          {PLAY_OPERATION_LABELS.undo}
        </PlayToolButton>
        <PlayToolButton onClick={onRestart}>
          <RestartIcon className="size-5" strokeWidth={1.5} />
          {PLAY_OPERATION_LABELS.restart}
        </PlayToolButton>
      </div>
    </div>
  );
}
