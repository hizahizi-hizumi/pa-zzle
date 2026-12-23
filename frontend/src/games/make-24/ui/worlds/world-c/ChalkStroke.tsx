import { getChalkPaint } from "@/games/make-24/ui/worlds/world-c/ChalkDefs";
import type { ChalkColor } from "@/games/make-24/ui/worlds/world-c/palette";

type ChalkStrokeProps = {
  path: string;
  color: ChalkColor;
  width: number;
  dashed?: boolean;
  opacity?: number;
  /** 動きを付けるときの目印。 */
  part?: string;
  transform?: string;
};

/** チョークの1本。まばらな粉の太い線に、詰まった線を重ねて、縁をかすれさせる。 */
export function ChalkStroke({
  path,
  color,
  width,
  dashed = false,
  opacity,
  part,
  transform,
}: ChalkStrokeProps) {
  const shared = {
    d: path,
    pathLength: 1,
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    strokeDasharray: dashed ? "0.022 0.03" : undefined,
  } as const;
  return (
    <g data-part={part} opacity={opacity} transform={transform}>
      <path
        {...shared}
        stroke={getChalkPaint(color, "dust")}
        strokeWidth={width * 1.5}
      />
      <path
        {...shared}
        stroke={getChalkPaint(color, "core")}
        strokeWidth={width}
      />
    </g>
  );
}
