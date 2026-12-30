import { useEffect, useState } from "react";

import { STATE_MARK_DELAY_MS } from "@/games/loop-puzzle/ui/board/state-mark-timing";

type LoopPuzzleLoopNoticeProps = {
  splitIntoLoops: boolean;
};

/** 数字が全部合ってもクリアにならない理由は、盤面の知らせからは気づけないので、文で知らせる。 */
export function LoopPuzzleLoopNotice({
  splitIntoLoops,
}: LoopPuzzleLoopNoticeProps) {
  const [settled, setSettled] = useState(false);

  // 見える文と読み上げの文を同じ要素で出すので、CSS で遅らせず、盤面が落ち着いてから文そのものを変える。
  // 線を押し間違えてすぐに消すと、その間だけ条件から外れるので、文を消すときも同じだけ待つ。
  useEffect(() => {
    const timer = window.setTimeout(
      () => setSettled(splitIntoLoops),
      STATE_MARK_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [splitIntoLoops]);

  return (
    <p role="status" className="text-center text-play-context">
      {settled ? "線が1つの輪になっていません" : null}
    </p>
  );
}
