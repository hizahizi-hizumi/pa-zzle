import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import type { LineConnectBlockedStep } from "@/games/line-connect/puzzle/drawing";
import { describeLineConnectCellPosition } from "@/games/line-connect/ui/board/cell-name";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

type LineConnectStatusAnnouncementProps = {
  board: LineConnectBoard;
  notice: LineConnectPlayNotice | null;
  leftoverCellCount: number;
  solved: boolean;
};

const blockedReasonTexts = {
  "outside-board": "盤面の外へは進めない",
  "not-adjacent": "隣のマスにだけ延ばせる",
  "other-terminal": "違う数字の丸の上は通れない",
  "own-line": "自分の線の上は通れない",
  "stitched-line": "ほかの線の上は通れない",
} as const satisfies Record<LineConnectBlockedStep["reason"], string>;

function describeNotice(
  board: LineConnectBoard,
  notice: LineConnectPlayNotice,
): string {
  switch (notice.change) {
    case "blocked":
      return blockedReasonTexts[notice.reason];
    case "undone":
      return `${PLAY_OPERATION_LABELS.undo}で1つ前に戻した`;
    case "connected":
      return `線${notice.line + 1}がつながった`;
    case "cut":
      return `線${notice.line + 1}がほかの線を切った。先端は${describeLineConnectCellPosition(board, notice.head)}`;
    case "basted":
    case "unbasted":
      return notice.head === null
        ? "下書きの線を消した"
        : `下書きの線の端は${describeLineConnectCellPosition(board, notice.head)}`;
    case "extended":
    case "shortened":
      return `線${notice.line + 1}の先端は${describeLineConnectCellPosition(board, notice.head)}`;
  }
}

export function LineConnectStatusAnnouncement({
  board,
  notice,
  leftoverCellCount,
  solved,
}: LineConnectStatusAnnouncementProps) {
  function describe(): string {
    if (solved) {
      return "完成。すべてのマスが埋まった";
    }
    if (notice === null) {
      return "";
    }
    const text = describeNotice(board, notice);
    return leftoverCellCount > 0
      ? `${text}。空いたマスが${leftoverCellCount}残っている`
      : text;
  }

  return (
    <p role="status" className="sr-only">
      {/* 同じ文が続いても読み上げ直されるよう、操作ごとに文の要素を作り直す。 */}
      <span key={notice?.id}>{describe()}</span>
    </p>
  );
}
