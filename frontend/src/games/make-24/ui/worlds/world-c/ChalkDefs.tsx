import { getGrainTile } from "@/games/make-24/ui/worlds/world-c/chalk-texture";
import {
  type ChalkColor,
  chalkColors,
} from "@/games/make-24/ui/worlds/world-c/palette";

/** 1枚の粒の絵が覆う長さ（盤面の幅の100分の1）。 */
const TILE_SIZE = 34;

const coverages = { core: 0.92, dust: 0.4 } as const;

export function getChalkPaint(
  color: ChalkColor,
  grain: keyof typeof coverages,
): string {
  return `url(#blackboard-${color}-${grain})`;
}

export function ChalkDefs() {
  return (
    <svg aria-hidden="true" className="absolute size-0">
      <defs>
        {(Object.keys(chalkColors) as ChalkColor[]).flatMap((color) =>
          (["core", "dust"] as const).map((grain) => (
            <pattern
              key={`${color}-${grain}`}
              id={`blackboard-${color}-${grain}`}
              patternUnits="userSpaceOnUse"
              width={TILE_SIZE}
              height={TILE_SIZE}
            >
              <image
                href={getGrainTile(color, coverages[grain])}
                width={TILE_SIZE}
                height={TILE_SIZE}
                preserveAspectRatio="none"
              />
            </pattern>
          )),
        )}
      </defs>
    </svg>
  );
}
