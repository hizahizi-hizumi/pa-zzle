import { playPartStyles } from "@/components/play-part-styles";
import {
  getOpponentTsumeReversiSide,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import {
  stoneCircle,
  stoneFaceClassNames,
  stoneViewBox,
} from "@/games/tsume-reversi/ui/board/stone-face";
import { cn } from "@/lib/utils";

type TsumeReversiStoneProps = {
  side: TsumeReversiSide;
  /** 白が最後に打った石の印を付けるか。 */
  marked?: boolean;
  /** 白が残って終わったときに、残った白だと知らせるか。 */
  remaining?: boolean;
};

/** 置き場所の大きさいっぱいに描く。 */
export function TsumeReversiStone({
  side,
  marked = false,
  remaining = false,
}: TsumeReversiStoneProps) {
  return (
    <>
      {/* 印を別の要素で重ねると、それぞれの位置が画素に丸められて石の中心からずれるので、1つの SVG に描く。 */}
      <svg
        data-stone={side}
        viewBox={stoneViewBox}
        aria-hidden="true"
        className="absolute inset-0 size-full overflow-visible"
      >
        <circle {...stoneCircle} className={stoneFaceClassNames[side]} />
        <circle
          data-stone-back=""
          {...stoneCircle}
          className={cn(
            "opacity-0",
            stoneFaceClassNames[getOpponentTsumeReversiSide(side)],
          )}
        />
        {marked && (
          <circle
            data-last-stone=""
            {...stoneCircle}
            r={9}
            className={stoneFaceClassNames.black}
          />
        )}
      </svg>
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
