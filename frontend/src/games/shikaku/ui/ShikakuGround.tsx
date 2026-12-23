import { floorPlanColorStyle } from "@/games/shikaku/ui/floor-plan-colors";

export function ShikakuGround() {
  return (
    <div
      className="size-full bg-(--floor-plan-ground)"
      style={floorPlanColorStyle}
    />
  );
}
