import { cn } from "@/lib/utils";

type LoopPuzzleLoopNoticeProps = {
  shown: boolean;
};

const message = "線が1つの輪になっていません";

/** 数字が全部合ってもクリアにならない理由は、盤面の知らせからは気づけないので、文で知らせる。 */
export function LoopPuzzleLoopNotice({ shown }: LoopPuzzleLoopNoticeProps) {
  return (
    <>
      <p
        aria-hidden="true"
        data-shown={shown || undefined}
        className={cn(
          "text-center text-play-context opacity-0 transition-opacity duration-0",
          // 盤面の知らせ（`STATE_MARK_DELAY_MS`）と同じだけ待つ。
          "data-shown:opacity-100 data-shown:delay-[240ms]",
        )}
      >
        {message}
      </p>
      <p role="status" className="sr-only">
        {shown ? message : null}
      </p>
    </>
  );
}
