import type {
  ReflectionEntry,
  ReflectionLaserTrace,
} from "@/games/reflection/puzzle/laser";
import {
  getLaserLinePoints,
  LASER_ARROW_LENGTH,
} from "@/games/reflection/ui/board/laser-line";
import { reflectionLightClassNames } from "@/games/reflection/ui/reflection-tone";

type ReflectionLaserGlowProps = {
  size: number;
  entry: ReflectionEntry;
  trace: ReflectionLaserTrace;
  endMarksShown: boolean;
};

const GLOW_WIDTH = 0.24;
/** 全光路を重ねて見せるときは、帯で盤面が埋まらない細さにする。 */
const BARE_GLOW_WIDTH = 0.16;

/** 光の帯。ほかの光路の芯を隠さないよう、芯とは別の層に描く。 */
export function ReflectionLaserGlow({
  size,
  entry,
  trace,
  endMarksShown,
}: ReflectionLaserGlowProps) {
  return (
    <polyline
      data-laser-line=""
      points={getLaserLinePoints(
        size,
        entry,
        trace,
        endMarksShown ? LASER_ARROW_LENGTH : null,
      )}
      pathLength={1}
      fill="none"
      className={reflectionLightClassNames.glow}
      strokeWidth={endMarksShown ? GLOW_WIDTH : BARE_GLOW_WIDTH}
      strokeLinejoin="round"
    />
  );
}
