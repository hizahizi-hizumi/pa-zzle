import { useId } from "react";
import { WavePattern } from "@/games/bridges/ui/WavePattern";

/** 周期が格子状に見えないよう、互いに割り切れない寸法の区画を重ねる。印の数を絞って海の面を静かに保つ。 */
const waveTiles = [
  {
    width: 397,
    height: 271,
    marks: [
      { x: 22, y: 31, large: true },
      { x: 268, y: 19, large: false },
      { x: 330, y: 152, large: false },
      { x: 141, y: 214, large: true },
    ],
  },
  {
    width: 541,
    height: 353,
    marks: [
      { x: 103, y: 128, large: false },
      { x: 389, y: 61, large: true },
      { x: 462, y: 287, large: false },
    ],
  },
] as const;

type SeaWavesProps = {
  unit: number;
};

export function SeaWaves({ unit }: SeaWavesProps) {
  const id = useId();
  return (
    <>
      <defs>
        {waveTiles.map((tile, index) => (
          <WavePattern
            key={`${tile.width}x${tile.height}`}
            id={`${id}-${index}`}
            tile={tile}
            unit={unit}
          />
        ))}
      </defs>
      {waveTiles.map((tile, index) => (
        <rect
          key={`${tile.width}x${tile.height}`}
          width="100%"
          height="100%"
          fill={`url(#${id}-${index})`}
        />
      ))}
    </>
  );
}
