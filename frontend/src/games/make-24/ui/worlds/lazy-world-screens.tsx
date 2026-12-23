import { type ComponentProps, type ComponentType, lazy } from "react";

import type { Make24Play } from "@/games/make-24/ui/Make24Play";
import { WorldScreen } from "@/games/make-24/ui/worlds/WorldScreen";
import type { Make24World } from "@/games/make-24/ui/worlds/world-contract";
import type { Make24WorldId } from "@/games/make-24/ui/worlds/world-ids";

type LazyWorldScreenProps = { play: ComponentProps<typeof Make24Play> };

function lazyWorld(
  load: () => Promise<{ world: Make24World }>,
): ComponentType<LazyWorldScreenProps> {
  return lazy(async () => {
    const { world } = await load();
    return {
      default({ play }: LazyWorldScreenProps) {
        return <WorldScreen world={world} play={play} />;
      },
    };
  });
}

export const lazyWorldScreens = {
  a: lazyWorld(() => import("@/games/make-24/ui/worlds/world-a")),
  b: lazyWorld(() => import("@/games/make-24/ui/worlds/world-b")),
  c: lazyWorld(() => import("@/games/make-24/ui/worlds/world-c")),
  d: lazyWorld(() => import("@/games/make-24/ui/worlds/world-d")),
  e: lazyWorld(() => import("@/games/make-24/ui/worlds/world-e")),
  f: lazyWorld(() => import("@/games/make-24/ui/worlds/world-f")),
} as const satisfies Record<Make24WorldId, ComponentType<LazyWorldScreenProps>>;
