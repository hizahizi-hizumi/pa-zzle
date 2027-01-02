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
    // 印と囲みを別の要素で重ねると、それぞれの位置が画素に丸められて、石の中心からずれたり石との間に隙間が出たりするので、1つの SVG に
    // 描く。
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
      {remaining && (
        <circle
          data-remaining-stone=""
          {...stoneCircle}
          className={playPartStyles.wrongOutline}
        />
      )}
    </svg>
  );
}
