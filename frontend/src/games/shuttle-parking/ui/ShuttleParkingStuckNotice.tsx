import { Rewind, Undo2 } from "lucide-react";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { Button } from "@/components/ui/button";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

/** 詰んだときの知らせの言葉。遊び方の見出しも、この言葉にそろえる。 */
export const STUCK_NOTICE_LABEL = "出せる車がありません";

/** 罠に入る前の盤面まで戻すボタンの名前。知らせを1行に収めるよう短くする。 */
export const REWIND_BEFORE_TRAP_LABEL = "罠の前へ";

/** 盤面を戻すボタンは、メニューの「盤面を戻す」と同じアイコンにする。 */
const RestartIcon = playMenuOperationItems.restart.icon;

type ShuttleParkingStuckNoticeProps = {
  canUndo: boolean;
  /** 罠に入る前の盤面が分かるか。分からなければボタンを出さない。 */
  canRewindBeforeTrap?: boolean;
  onUndo: () => void;
  onRewindBeforeTrap?: () => void;
  onRestart: () => void;
};

/**
 * 詰みの知らせ。原因を探すときに駐車場を見られるよう、言葉とボタンを1行に詰めて駐車場の下に出す。
 * 罠は出した時点で数えてあるので、罠に入る前の盤面まで一度に戻すボタンも置き、戻し先を探す手間だけを省く。
 * 1行の高さは、駐車場の下に取る知らせの置き場（`ShuttleParkingScene` の `LOT_NOTICE_HEIGHT`）に収める。
 * 待ったは待機枠の行の待ったと同じアイコンだけのボタンにする。遊び方では同じ姿を押しても何も起きない図で見せる。
 */
export function ShuttleParkingStuckNotice({
  canUndo,
  canRewindBeforeTrap = false,
  onUndo,
  onRewindBeforeTrap,
  onRestart,
}: ShuttleParkingStuckNoticeProps) {
  const showsRewind = canRewindBeforeTrap && onRewindBeforeTrap !== undefined;
  return (
    <div
      role="status"
      className="mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-1 rounded-lg bg-background px-2 py-0.5 shadow-raised"
    >
      <p className="text-play-context">{STUCK_NOTICE_LABEL}</p>
      <div className="flex gap-1">
        <Button
          type="button"
          variant="secondary"
          size="icon-sm"
          aria-label={PLAY_OPERATION_LABELS.undo}
          onClick={onUndo}
          disabled={!canUndo}
        >
          <Undo2 />
        </Button>
        {showsRewind ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onRewindBeforeTrap}
          >
            <Rewind />
            <span className="max-[24rem]:sr-only">
              {REWIND_BEFORE_TRAP_LABEL}
            </span>
          </Button>
        ) : null}
        <Button type="button" variant="secondary" size="sm" onClick={onRestart}>
          <RestartIcon />
          {/*
            1行に収まらないときは、メニューと同じアイコンだけを見せる（狭い画面と、罠の前へ戻すボタンを並べるとき）。
            遊び方の見本も同じ姿になる。
          */}
          <span className={showsRewind ? "sr-only" : "max-[24rem]:sr-only"}>
            {PLAY_OPERATION_LABELS.restart}
          </span>
        </Button>
      </div>
    </div>
  );
}
