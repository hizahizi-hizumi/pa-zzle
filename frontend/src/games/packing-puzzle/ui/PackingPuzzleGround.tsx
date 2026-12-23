import { Suspense } from "react";

import { packingPuzzleColorStyle } from "@/games/packing-puzzle/ui/packing-puzzle-colors";
import { usePrototypeWorld } from "@/games/packing-puzzle/ui/world-prototype/world-store";

/** 卓に敷いた布。盤面のマス目と取り違えないよう、縦の縞だけにする。 */
export function PackingPuzzleGround() {
  const world = usePrototypeWorld();
  if (world !== null) {
    return (
      <Suspense fallback={null}>
        <world.Ground />
      </Suspense>
    );
  }
  return (
    <div
      className="size-full bg-(--packing-cloth) [background-image:repeating-linear-gradient(90deg,var(--packing-cloth-stripe)_0_4px,transparent_4px_10px,var(--packing-cloth-stripe)_10px_12px,transparent_12px_56px)]"
      style={packingPuzzleColorStyle}
    />
  );
}
