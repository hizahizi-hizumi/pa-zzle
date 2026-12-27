import { useRef } from "react";

import { getStreamWidthPx } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/animation-view";
import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import { getSourcePose } from "@/games/water-sort/ui/board/pour/pour-path";
import {
  getTiltedLiquid,
  getTiltedLiquidRuns,
} from "@/games/water-sort/ui/board/pour/tilted-liquid";
import { useAnimationFrame } from "@/games/water-sort/ui/board/pour/use-animation-frame";
import { getReagentColor } from "@/games/water-sort/ui/board/test-tube/reagent";
import {
  getTubeGeometryOf,
  type TubeGeometry,
  type TubePoint,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

/** 色の境目で、縁のぼけどうしの間から後ろのガラスが透けないよう、下の層を上の層の裏へ重ねる深さ。 */
const LAYER_OVERLAP = 1;

type TiltedLiquidProps = {
  animation: PourAnimation;
  getElapsedMs: () => number;
};

function toClipPath(
  { width, height }: TubeGeometry,
  points: readonly TubePoint[],
): string {
  if (points.length < 3) {
    return "polygon(0 0, 0 0, 0 0)";
  }
  const values = points.map(
    ([x, y]) =>
      `${((x / width) * 100).toFixed(3)}% ${((y / height) * 100).toFixed(3)}%`,
  );
  return `polygon(${values.join(", ")})`;
}

export function TiltedLiquid({ animation, getElapsedMs }: TiltedLiquidProps) {
  const { path, timing } = animation;
  const geometry = getTubeGeometryOf(path.source);
  const runs = getTiltedLiquidRuns(animation.source.before);
  const layerRefs = useRef<Array<HTMLSpanElement | null>>([]);

  useAnimationFrame(function drawTiltedLiquid() {
    const elapsedMs = getElapsedMs();
    const pose = getSourcePose(path, elapsedMs);
    // 薄い液面の層でも、口を離れる流れとつながるようにする。
    const outflowDepth =
      elapsedMs >= timing.touchMs && elapsedMs < timing.flowEndMs
        ? (getStreamWidthPx(animation, elapsedMs) * geometry.width) /
          path.source.width
        : 0;
    getTiltedLiquid(
      geometry,
      runs,
      pose.amount,
      pose.tiltDeg,
      outflowDepth,
      LAYER_OVERLAP,
    ).forEach((layer, index) => {
      const element = layerRefs.current[index];
      if (element) {
        element.style.clipPath = toClipPath(geometry, layer.points);
      }
    });
  });

  return (
    // 傾けると液が首まで寄るので、立てた液を収める箱の切り抜きから出す。
    // 注ぎ元は transform で動かすので、fixed の基準は試験管の箱になる。
    <span aria-hidden="true" className="fixed inset-0">
      {runs.map((run, index) => (
        <span
          key={`${run.fromSlot}-${run.colorIndex}`}
          ref={(element) => {
            layerRefs.current[index] = element;
          }}
          className="absolute inset-0"
          style={{
            clipPath: toClipPath(geometry, []),
            backgroundColor: getReagentColor(run.colorIndex),
          }}
        />
      ))}
    </span>
  );
}
