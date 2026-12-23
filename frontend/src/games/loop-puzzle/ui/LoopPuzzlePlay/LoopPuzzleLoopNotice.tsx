import { useEffect, useState } from "react";

import { STATE_MARK_DELAY_MS } from "@/games/loop-puzzle/ui/board/state-mark-timing";

type LoopPuzzleLoopNoticeProps = {
  onlyLoopUnfinished: boolean;
};

/** 数字が全部合ってもクリアにならない理由は、盤面の知らせからは気づけないので、文で知らせる。 */
export function LoopPuzzleLoopNotice({
  onlyLoopUnfinished,
}: LoopPuzzleLoopNoticeProps) {
  const [settled, setSettled] = useState(false);

  // 見える文と読み上げの文を同じ要素で出すので、CSS で遅らせず、盤面が落ち着いてから文そのものを入れる。
  useEffect(() => {
    if (!onlyLoopUnfinished) {
      return;
    }
    const timer = window.setTimeout(
      () => setSettled(true),
      STATE_MARK_DELAY_MS,
    );
    return () => {
      window.clearTimeout(timer);
      setSettled(false);
    };
  }, [onlyLoopUnfinished]);

  return (
    <p role="status" className="text-center text-play-context">
      {onlyLoopUnfinished && settled ? "線が1つの輪になっていません" : null}
    </p>
  );
}
