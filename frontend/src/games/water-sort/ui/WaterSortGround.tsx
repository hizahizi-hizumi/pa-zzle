import { labSceneColorClassName } from "@/games/water-sort/ui/lab-scene-colors";
import { cn } from "@/lib/utils";

type WaterSortGroundProps = {
  bottom?: "wall" | "cabinet";
};

export function WaterSortGround({ bottom = "wall" }: WaterSortGroundProps) {
  return (
    <div
      className={cn(
        "size-full bg-(--lab-wall)",
        bottom === "cabinet" && "[--browser-bottom-paint:var(--lab-cabinet)]",
        labSceneColorClassName,
      )}
    />
  );
}
