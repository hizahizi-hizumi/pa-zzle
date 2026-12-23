import { useSyncExternalStore } from "react";

export const GRAIN_TILE_PX = 220;

let tile: string | null = null;

/** 鋳物砂の粒。明るい粒と暗い粒を散らした、継ぎ目の無い小さな絵を一度だけ作る。 */
function readTile(): string {
  if (tile !== null) {
    return tile;
  }
  const size = GRAIN_TILE_PX * 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) {
    return "";
  }
  let seed = 24;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let index = 0; index < 15000; index += 1) {
    const light = random() < 0.42;
    const grain = random() < 0.9 ? 1.4 : 2.4;
    context.fillStyle = light
      ? `rgb(255 226 206 / ${0.03 + random() * 0.13})`
      : `rgb(0 0 0 / ${0.08 + random() * 0.24})`;
    context.fillRect(random() * size, random() * size, grain, grain);
  }
  tile = canvas.toDataURL();
  return tile;
}

function subscribeNothing() {
  return () => {};
}

export function useSandGrain(): string {
  return useSyncExternalStore(subscribeNothing, readTile, () => "");
}
