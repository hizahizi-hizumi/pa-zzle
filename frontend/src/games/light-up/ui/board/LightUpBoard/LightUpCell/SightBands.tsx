import {
  type CellSightBands,
  type SightAxis,
  type SightBand,
  sightAxes,
} from "@/games/light-up/ui/board/camera-sight";
import { cn } from "@/lib/utils";

const sightBandClassNames = {
  horizontal: {
    base: "inset-y-[18%]",
    start: { through: "left-0", camera: "left-1/2" },
    end: { through: "right-0", camera: "right-1/2" },
  },
  vertical: {
    base: "inset-x-[18%]",
    start: { through: "top-0", camera: "top-1/2" },
    end: { through: "bottom-0", camera: "bottom-1/2" },
  },
} as const satisfies Record<
  SightAxis,
  {
    base: string;
    start: Record<SightBand["start"], string>;
    end: Record<SightBand["end"], string>;
  }
>;

type SightBandsProps = {
  sights: CellSightBands;
  /** 帯のうち、直前の1手で現れた・消えた向きに付ける、動かすための属性。 */
  getMotionAttributes?: (axis: SightAxis) => object;
};

/** カメラの視界が通る帯。 */
export function SightBands({ sights, getMotionAttributes }: SightBandsProps) {
  return sightAxes.map(function renderSight(axis) {
    const band = sights[axis];
    const classNames = sightBandClassNames[axis];
    return (
      band && (
        <span
          key={axis}
          data-sight={axis}
          {...getMotionAttributes?.(axis)}
          className={cn(
            "absolute bg-(--blueprint-sight)",
            classNames.base,
            classNames.start[band.start],
            classNames.end[band.end],
          )}
        />
      )
    );
  });
}
