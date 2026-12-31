import { getMoveMs } from "@/games/play-motion";
import type { ReflectionLaserTrace } from "@/games/reflection/puzzle/laser";
import { getReflectionCellPx } from "@/games/reflection/ui/board/board-geometry";

/** 光が、進み具合 `startProgress` の所から光路の終わりまで届くまで。長く伸びるほど時間をかける。 */
export function getLightReachMs(
  size: number,
  { path }: ReflectionLaserTrace,
  startProgress: number,
): number {
  return getMoveMs(
    path.length * (1 - startProgress) * getReflectionCellPx(size),
  );
}

/**
 * 光の先が `from` から `to` まで進む間に現れる動き。
 * `offset` を光路の進み具合とみなすので、光の線と同じ長さ・同じ緩急を、動き全体に付ける。
 */
export function createLightArrivalKeyframes(
  from: number,
  to: number,
): Keyframe[] {
  return [
    { opacity: 0 },
    { opacity: 0, offset: Math.max(0, from) },
    { opacity: 1, offset: Math.min(1, to) },
    { opacity: 1 },
  ];
}

/** 光の先が、`progress` に中心があるマスを通り抜ける間に灯す。`halfCell` は、マスの半分を進む割合。 */
export function createCellLightKeyframes(
  halfCell: number,
  progress: number,
  startProgress: number,
): Keyframe[] {
  function toReached(position: number): number {
    return (position - startProgress) / (1 - startProgress);
  }
  return createLightArrivalKeyframes(
    toReached(progress - halfCell),
    toReached(progress + halfCell),
  );
}
