import {
  cameraLensStateTimingClassName,
  cameraStateTimingClassName,
} from "@/games/light-up/ui/board/violation-mark-timing";
import { cn } from "@/lib/utils";

export function LightUpCamera() {
  return (
    <svg
      viewBox="-20 -20 40 40"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 m-auto size-(--light-up-camera-size)"
    >
      <path
        d="M-20-14.5H20v7H-20zM-16.5-5.5h33a16.5 18.5 0 0 1-33 0z"
        className={cn("fill-play-own", cameraStateTimingClassName)}
      />
      <circle
        cy={2.5}
        r={4.8}
        className={cn(
          "fill-(--blueprint-covered-floor)",
          cameraLensStateTimingClassName,
        )}
      />
    </svg>
  );
}
