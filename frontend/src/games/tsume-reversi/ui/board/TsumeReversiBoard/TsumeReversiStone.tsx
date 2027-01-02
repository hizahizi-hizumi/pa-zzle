import { playPartStyles } from "@/components/play-part-styles";
import type { TsumeReversiSide } from "@/games/tsume-reversi/puzzle/board";
import { cn } from "@/lib/utils";

type TsumeReversiStoneProps = {
  side: TsumeReversiSide;
  /** 最後に置かれた石か。 */
  last: boolean;
};

// リバーシの石は黒と白に決まっていて、問題も「全部黒にする」と言うので、`play-own` の色相ではなく黒で塗る。
const blackFaceClassName = "bg-[#1b2026]";

export function TsumeReversiStone({ side, last }: TsumeReversiStoneProps) {
  return (
    <span
      aria-hidden="true"
      data-stone=""
      className={cn(
        "pointer-events-none absolute inset-[10%] flex items-center justify-center rounded-full",
        side === "black" ? blackFaceClassName : playPartStyles.touch,
      )}
    >
      {last && (
        <span
          className={cn(
            "size-[18%] rounded-full",
            side === "black" ? playPartStyles.touch : blackFaceClassName,
          )}
        />
      )}
    </span>
  );
}
