import type { ReflectionTracedEntry } from "@/games/reflection/ui/board/board-geometry";
import {
  CLEAR_LASER_GLOW_WIDTH,
  getLaserLinePoints,
} from "@/games/reflection/ui/board/laser-line";
import { reflectionLightClassNames } from "@/games/reflection/ui/reflection-tone";

type ReflectionLaserGlowProps = ReflectionTracedEntry & { size: number };

/** 光の帯。ほかの光路の芯を隠さないよう、芯とは別の層に描く。 */
export function ReflectionLaserGlow({
  size,
  entry,
  trace,
}: ReflectionLaserGlowProps) {
  return (
    <polyline
      data-laser-line=""
      points={getLaserLinePoints(size, entry, trace, false)}
      pathLength={1}
      fill="none"
      strokeWidth={CLEAR_LASER_GLOW_WIDTH}
      strokeLinejoin="round"
      className={reflectionLightClassNames.clearGlow}
    />
  );
}
