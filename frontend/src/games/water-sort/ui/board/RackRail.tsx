import {
  TUBE_HEIGHT,
  TUBE_RIM_HEIGHT,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import { labSceneColorClassName } from "@/games/water-sort/ui/lab-scene-colors";
import { cn } from "@/lib/utils";

type RackRailProps = {
  layer: "back" | "front";
};

const RAIL_HEIGHT = 12;
/** 口の縁の下の線を、手前の横木で隠さない。 */
const FRONT_RAIL_INSET = 0.65;

/**
 * 試験管の口の縁が掛かる、試験管立ての横木。置いた箱の高さを試験管の長さとみなす。
 * 手前の横木は試験管の幅だけに描き、試験管を囲む枠を隠さない。
 */
export function RackRail({ layer }: RackRailProps) {
  const inset = layer === "front" ? FRONT_RAIL_INSET : 0;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-x-0 bg-(--lab-wood)",
        layer === "back" && "rounded-md",
        labSceneColorClassName,
      )}
      style={{
        top: `${((TUBE_RIM_HEIGHT + inset) / TUBE_HEIGHT) * 100}%`,
        height: `${((RAIL_HEIGHT - inset) / TUBE_HEIGHT) * 100}%`,
      }}
    />
  );
}
