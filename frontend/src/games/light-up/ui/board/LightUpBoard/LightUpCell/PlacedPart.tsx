import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import { LightUpCamera } from "@/games/light-up/ui/board/LightUpBoard/LightUpCell/LightUpCamera";
import { NoCameraMark } from "@/games/light-up/ui/board/LightUpBoard/LightUpCell/NoCameraMark";

type PlacedPartProps = {
  placement: LightUpPlacement;
  motionAttributes?: object;
};

/** マスに置いたカメラか、置かない印。 */
export function PlacedPart({ placement, motionAttributes }: PlacedPartProps) {
  return placement === null ? null : (
    <span
      aria-hidden="true"
      data-bulb={placement === "bulb" ? "" : undefined}
      {...motionAttributes}
      className="pointer-events-none absolute inset-0"
    >
      {placement === "bulb" ? <LightUpCamera /> : <NoCameraMark />}
    </span>
  );
}
