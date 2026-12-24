import type { CSSProperties } from "react";

import type { World } from "@/games/slide-puzzle/ui/prototype/world";

type TrayWorld = Exclude<World, "current">;

type TrayColors = { floor: string; frame: string; shade: string };

const trayColors: Record<TrayWorld, TrayColors> = {
  toy: { floor: "#1f3a52", frame: "#2f567c", shade: "rgb(120 80 0 / .3)" },
  line: { floor: "#b3a48f", frame: "#fbf9f3", shade: "rgb(90 70 40 / .25)" },
  sky: { floor: "#4b647f", frame: "#ffffff", shade: "rgb(90 80 60 / .25)" },
  hai: { floor: "#4a3529", frame: "#6d4e3b", shade: "rgb(30 50 35 / .35)" },
  urushi: { floor: "#96301f", frame: "#211c1a", shade: "rgb(60 40 20 / .4)" },
};

/** 枠は盤面の大きさを変えないよう、外側へ影で描く。 */
export function getTrayStyle(world: TrayWorld): CSSProperties {
  const { floor, frame, shade } = trayColors[world];
  return {
    background: floor,
    borderRadius: "6px",
    boxShadow: `0 0 0 8px ${frame}, 0 6px 14px 7px ${shade}, inset 0 3px 5px rgb(0 0 0 / .3)`,
  };
}
