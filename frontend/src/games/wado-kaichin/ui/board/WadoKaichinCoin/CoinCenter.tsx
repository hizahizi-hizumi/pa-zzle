import { type ReactNode, useLayoutEffect, useRef } from "react";
import {
  playLargeDigitClassNames,
  playPartStyles,
} from "@/components/play-part-styles";
import { coinGeometry } from "@/games/wado-kaichin/ui/board/coin-geometry";
import { playKanjiDrop } from "@/games/wado-kaichin/ui/board/coin-motion";
import { cn } from "@/lib/utils";

type CoinCenterProps = {
  kanji: string | null;
  /** 4つとも熟語になったか。 */
  solved: boolean;
  /** 硬貨を小さく置くか。穴が小さいと、大きい面に合わせた影では底までぼやける。 */
  small: boolean;
  /** 札に重ねる印。 */
  overlay?: ReactNode;
};

const { holeHalfSize, centerKanjiSize, radius } = coinGeometry;
const holeStyle = { inset: `${50 - (50 * holeHalfSize) / radius}%` };

/** 硬貨の穴。入れた漢字は、穴をちょうどふさぐ札として見せる。 */
export function CoinCenter({ kanji, solved, small, overlay }: CoinCenterProps) {
  const tileRef = useRef<HTMLDivElement>(null);
  const shownKanjiRef = useRef(kanji);

  useLayoutEffect(() => {
    // 開き直したときに入っていた漢字は、落とさずにそのまま見せる。
    if (shownKanjiRef.current === kanji) {
      return;
    }
    shownKanjiRef.current = kanji;
    return playKanjiDrop(tileRef.current);
  }, [kanji]);

  return (
    <div
      className={cn(
        "absolute",
        solved
          ? "bg-play-own"
          : small
            ? playPartStyles.slot
            : playPartStyles.hollow,
      )}
      style={holeStyle}
    >
      {kanji === null ? null : (
        <div
          ref={tileRef}
          className={cn(
            "size-full",
            solved ? "bg-play-own" : playPartStyles.touch,
          )}
        >
          <svg
            aria-hidden="true"
            viewBox={`${-holeHalfSize} ${-holeHalfSize} ${2 * holeHalfSize} ${2 * holeHalfSize}`}
            className="size-full"
            textAnchor="middle"
            dominantBaseline="central"
          >
            <text
              fontSize={centerKanjiSize}
              className={cn(
                solved ? playPartStyles.onFilledFace : playPartStyles.own,
                playLargeDigitClassNames.own,
              )}
            >
              {kanji}
            </text>
          </svg>
        </div>
      )}
      {overlay}
    </div>
  );
}
