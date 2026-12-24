import type { CSSProperties } from "react";

import type { World } from "@/games/slide-puzzle/ui/prototype/world";

type GroundWorld = Exclude<World, "current">;

/** ブランドの帯と画面の下端はこの単色で塗られるので、模様は上下の端で消えるように重ねる。 */
const groundColors: Record<GroundWorld, string> = {
  toy: "#f3d378",
  lock: "#c6cfd4",
  picture: "#dfe8de",
  glass: "#e6e1ea",
  hai: "#d69d8b",
};

const patternStyles: Record<GroundWorld, CSSProperties> = {
  toy: {
    background: "radial-gradient(90% 60% at 50% 45%, #fae5a2, transparent)",
  },
  lock: {
    background: [
      "repeating-linear-gradient(90deg, rgb(255 255 255 / .16) 0 1px, transparent 1px 3px)",
      "linear-gradient(105deg, transparent 20%, rgb(255 255 255 / .4) 42%, transparent 60%, rgb(70 90 100 / .12))",
    ].join(","),
  },
  picture: {
    backgroundImage: [
      "linear-gradient(#f3f5ee 2px, transparent 2px)",
      "linear-gradient(90deg, #f3f5ee 2px, transparent 2px)",
      "linear-gradient(135deg, rgb(255 255 255 / .35), transparent 40%)",
    ].join(","),
    backgroundSize: "56px 56px",
    backgroundPosition: "center",
  },
  glass: {
    background: [
      "radial-gradient(34% 9% at 28% 89%, rgb(245 150 90 / .42), transparent)",
      "radial-gradient(34% 8% at 54% 91%, rgb(226 96 122 / .34), transparent)",
      "radial-gradient(34% 9% at 80% 88%, rgb(90 166 216 / .42), transparent)",
    ].join(","),
  },
  hai: {
    background: [
      "repeating-linear-gradient(45deg, rgb(90 30 20 / .05) 0 1px, transparent 1px 3px)",
      "repeating-linear-gradient(-45deg, rgb(255 255 255 / .08) 0 1px, transparent 1px 3px)",
      "radial-gradient(90% 60% at 50% 45%, #e2b0a0, transparent)",
    ].join(","),
  },
};

const edgeFade =
  "linear-gradient(transparent 28px, black 96px, black calc(100% - 72px), transparent calc(100% - 12px))";

const screwPlacements = [
  "top-24 left-2.5",
  "top-24 right-2.5",
  "bottom-14 left-2.5",
  "bottom-14 right-2.5",
];

export function WorldGround({ world }: { world: GroundWorld }) {
  return (
    <div
      className="relative size-full"
      style={{ backgroundColor: groundColors[world] }}
    >
      <div
        className="absolute inset-0"
        style={{
          ...patternStyles[world],
          maskImage: edgeFade,
          WebkitMaskImage: edgeFade,
        }}
      />
      {world === "lock"
        ? screwPlacements.map((placement) => (
            <span
              key={placement}
              className={`absolute size-3.5 rounded-full ${placement}`}
              style={{
                background:
                  "radial-gradient(circle at 35% 30%, #f3f6f7, #8b99a1)",
                boxShadow: "0 1px 1px rgb(40 50 55 / .4)",
              }}
            />
          ))
        : null}
    </div>
  );
}
