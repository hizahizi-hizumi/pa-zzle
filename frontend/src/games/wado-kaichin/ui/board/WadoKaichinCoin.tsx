import {
  type WadoKaichinPlace,
  type WadoKaichinSurroundings,
  wadoKaichinPlaces,
} from "@/games/wado-kaichin/puzzle/rules";
import { describeWadoKaichinCoin } from "@/games/wado-kaichin/ui/board/coin-description";
import {
  coinGeometry,
  getCoinKanjiPoint,
} from "@/games/wado-kaichin/ui/board/coin-geometry";
import { CoinArrow } from "@/games/wado-kaichin/ui/board/WadoKaichinCoin/CoinArrow";

type WadoKaichinCoinProps = {
  surroundings: WadoKaichinSurroundings;
  center: string | null;
  matchedPlaces: readonly WadoKaichinPlace[];
};

const { radius, holeHalfSize, kanjiSize, centerKanjiSize } = coinGeometry;
const holeInset = `${50 - (50 * holeHalfSize) / radius}%`;

/** 幅と高さは、置いた所いっぱいになる。 */
export function WadoKaichinCoin({
  surroundings,
  center,
  matchedPlaces,
}: WadoKaichinCoinProps) {
  return (
    <div
      role="img"
      aria-label={describeWadoKaichinCoin(surroundings, center, matchedPlaces)}
      className="relative aspect-square size-full rounded-full bg-play-fixed"
    >
      <div
        className="absolute bg-play-recess shadow-recess-deep"
        style={{ inset: holeInset }}
      />
      <svg
        aria-hidden="true"
        viewBox={`${-radius} ${-radius} ${2 * radius} ${2 * radius}`}
        className="absolute inset-0 size-full font-sans"
        textAnchor="middle"
        dominantBaseline="central"
      >
        {wadoKaichinPlaces.map((place) => (
          <g key={place}>
            <text
              {...getCoinKanjiPoint(place)}
              fontSize={kanjiSize}
              className="fill-play-touch font-medium"
            >
              {surroundings[place]}
            </text>
            <CoinArrow place={place} matched={matchedPlaces.includes(place)} />
          </g>
        ))}
        {center === null ? null : (
          <text
            x={0}
            y={0}
            fontSize={centerKanjiSize}
            className="fill-play-own font-medium"
          >
            {center}
          </text>
        )}
      </svg>
    </div>
  );
}
