import { bridgesToneClassNames } from "@/games/bridges/ui/bridges-tone";
import { SeaWaves } from "@/games/bridges/ui/SeaWaves";
import { SeaWideWaves } from "@/games/bridges/ui/SeaWideWaves";
import { cn } from "@/lib/utils";

const WIDE_WAVES_CLASS_NAME =
  "absolute inset-0 hidden size-full lg:block [mask-image:linear-gradient(to_right,black_0,black_calc(50%-50vh),transparent_calc(50%-40vh),transparent_calc(50%+40vh),black_calc(50%+50vh))]";

const TALL_WAVES_CLASS_NAME =
  "absolute inset-0 size-full lg:hidden landscape:hidden [mask-image:linear-gradient(to_bottom,transparent_0,transparent_6rem,black_9rem,black_calc(50%-50vw-1.5rem),transparent_calc(50%-50vw+1rem),transparent_calc(50%+50vw-1rem),black_calc(50%+50vw+1.5rem))]";

export function BridgesGround() {
  return (
    <div className={cn("relative size-full", bridgesToneClassNames.sea)}>
      <svg className="absolute inset-0 size-full" aria-hidden="true">
        <SeaWaves unit={1} />
      </svg>
      <svg className={WIDE_WAVES_CLASS_NAME} aria-hidden="true">
        <SeaWideWaves />
      </svg>
      <svg className={TALL_WAVES_CLASS_NAME} aria-hidden="true">
        <SeaWideWaves />
      </svg>
    </div>
  );
}
