import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import type { BottleRect } from "@/games/water-sort/ui/board/pour/pour-path";
import {
  getSurfaceY,
  getTubeGeometryOf,
  type TubeGeometry,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

const STREAM_THROW_RATIO = 0.03;

/** viewport の px。 */
export type LiquidBox = {
  left: number;
  width: number;
  bottom: number;
  slotHeight: number;
  geometry: TubeGeometry;
  /** 試験管の寸法の 1 が、画面の何 px か。 */
  unitPx: number;
};

export function getLiquidBox(rect: BottleRect): LiquidBox {
  const geometry = getTubeGeometryOf(rect);
  const { inner, height, slotHeight } = geometry;
  const unitPx = rect.height / height;
  return {
    left: rect.left + inner.left * unitPx,
    width: (inner.right - inner.left) * unitPx,
    bottom: rect.top + rect.height,
    slotHeight: slotHeight * unitPx,
    geometry,
    unitPx,
  };
}

/** 底から液面までの px。 */
export function getSurfaceHeight(
  { geometry, unitPx }: LiquidBox,
  filledSlots: number,
): number {
  return (geometry.height - getSurfaceY(geometry, filledSlots)) * unitPx;
}

export function getStreamX(animation: PourAnimation): number {
  const { path, destination } = animation;
  return (
    path.lip.x + path.direction * destination.rect.width * STREAM_THROW_RATIO
  );
}
