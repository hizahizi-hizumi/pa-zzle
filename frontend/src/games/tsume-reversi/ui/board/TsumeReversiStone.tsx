import { playPartStyles } from "@/components/play-part-styles";
import {
  getOpponentTsumeReversiSide,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import { stoneFaceClassNames } from "@/games/tsume-reversi/ui/board/stone-face";
import { cn } from "@/lib/utils";

type TsumeReversiStoneProps = {
  side: TsumeReversiSide;
  /** 白が最後に打った石の印を付けるか。 */
  marked?: boolean;
  /** 白が残って終わったときに、残った白だと知らせるか。 */
  remaining?: boolean;
};

const faceClassName = "absolute inset-0 rounded-full";

/** 置き場所の大きさいっぱいに描く。 */
export function TsumeReversiStone({
  side,
  marked = false,
  remaining = false,
}: TsumeReversiStoneProps) {
  return (
    <>
      <span
        data-stone={side}
        className={cn(faceClassName, stoneFaceClassNames[side])}
      >
        <span
          data-stone-back=""
          className={cn(
            faceClassName,
            "opacity-0",
            stoneFaceClassNames[getOpponentTsumeReversiSide(side)],
          )}
        />
        {marked && (
          <span
            data-last-stone=""
            className={cn(
              "absolute inset-[41%] rounded-full",
              stoneFaceClassNames.black,
            )}
          />
        )}
      </span>
      {remaining && (
        <span
          data-remaining-stone=""
          className={cn(
            "absolute -inset-(--border-width-play-wrong) rounded-full border-(length:--border-width-play-wrong)",
            playPartStyles.wrongOutline,
          )}
        />
      )}
    </>
  );
}
