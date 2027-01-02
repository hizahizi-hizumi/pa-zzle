import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
} from "react";
import {
  playLargeDigitClassNames,
  playPartStyles,
} from "@/components/play-part-styles";
import {
  isWadoKaichinSolved,
  type WadoKaichinPlace,
  type WadoKaichinSurroundings,
  wadoKaichinPlaces,
} from "@/games/wado-kaichin/puzzle/rules";
import { describeWadoKaichinCoin } from "@/games/wado-kaichin/ui/board/coin-description";
import {
  coinGeometry,
  getCoinBand,
  getCoinKanjiPoint,
} from "@/games/wado-kaichin/ui/board/coin-geometry";
import { playSolvedCoin } from "@/games/wado-kaichin/ui/board/coin-motion";
import { CoinArrow } from "@/games/wado-kaichin/ui/board/WadoKaichinCoin/CoinArrow";
import { CoinCenter } from "@/games/wado-kaichin/ui/board/WadoKaichinCoin/CoinCenter";
import { cn } from "@/lib/utils";

type WadoKaichinCoinProps = {
  surroundings: WadoKaichinSurroundings;
  center: string | null;
  matchedPlaces: readonly WadoKaichinPlace[];
  /** 図の中に小さく置くか。 */
  small?: boolean;
  /** 真ん中の漢字に重ねる印。 */
  centerOverlay?: ReactNode;
  /** 完成を見せる動きを始めるか。 */
  clearing?: boolean;
  onClearAnimationComplete?: () => void;
};

const { radius, kanjiSize } = coinGeometry;

/** 幅と高さは、置いた所いっぱいになる。 */
export function WadoKaichinCoin({
  surroundings,
  center,
  matchedPlaces,
  small = false,
  centerOverlay,
  clearing = false,
  onClearAnimationComplete,
}: WadoKaichinCoinProps) {
  const coinRef = useRef<HTMLDivElement>(null);
  const coinEdgeId = useId();
  const solved = isWadoKaichinSolved(matchedPlaces);
  const completeClearAnimation = useEffectEvent(() =>
    onClearAnimationComplete?.(),
  );

  useEffect(() => {
    if (clearing) {
      return playSolvedCoin(coinRef.current, () => completeClearAnimation());
    }
  }, [clearing]);

  return (
    <div
      ref={coinRef}
      role="img"
      aria-label={describeWadoKaichinCoin(surroundings, center, matchedPlaces)}
      className="relative aspect-square size-full touch-none select-none rounded-full bg-play-fixed"
    >
      <svg
        aria-hidden="true"
        viewBox={`${-radius} ${-radius} ${2 * radius} ${2 * radius}`}
        className="absolute inset-0 size-full"
        textAnchor="middle"
        dominantBaseline="central"
      >
        <clipPath id={coinEdgeId}>
          <circle r={radius} />
        </clipPath>
        {solved ? (
          <g clipPath={`url(#${coinEdgeId})`} className="fill-play-own">
            {wadoKaichinPlaces.map((place) => (
              <rect
                key={place}
                data-band={place}
                {...getCoinBand(place)}
                className="origin-top-left [transform-box:fill-box]"
              />
            ))}
          </g>
        ) : null}
        {wadoKaichinPlaces.map((place) => (
          <g key={place}>
            <text
              {...getCoinKanjiPoint(place)}
              fontSize={kanjiSize}
              className={cn(
                playPartStyles.onFilledFace,
                playLargeDigitClassNames.given,
              )}
            >
              {surroundings[place]}
            </text>
            <CoinArrow place={place} matched={matchedPlaces.includes(place)} />
          </g>
        ))}
      </svg>
      <CoinCenter
        kanji={center}
        solved={solved}
        small={small}
        overlay={centerOverlay}
      />
    </div>
  );
}
