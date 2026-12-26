import {
  type SeaWave,
  WAVE_STROKE_WIDTH,
} from "@/games/bridges/ui/board/sea-waves";
import { bridgesToneClassNames } from "@/games/bridges/ui/bridges-tone";

type SeaWavesProps = { waves: readonly SeaWave[] };

export function SeaWaves({ waves }: SeaWavesProps) {
  return (
    <path
      d={waves
        .map(
          ({ x, y, length }) =>
            `M${x} ${y}q${length / 4} ${-length / 4} ${length / 2} 0t${length / 2} 0`,
        )
        .join("")}
      strokeWidth={WAVE_STROKE_WIDTH}
      strokeLinecap="round"
      className={bridgesToneClassNames.seaWave}
    />
  );
}
