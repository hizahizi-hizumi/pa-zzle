import { useRef } from "react";

import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import { getSourcePose } from "@/games/water-sort/ui/board/pour/pour-path";
import { getTiltedMarks } from "@/games/water-sort/ui/board/pour/tilted-liquid";
import { useAnimationFrame } from "@/games/water-sort/ui/board/pour/use-animation-frame";
import {
  getReagentMarkTransform,
  ReagentMark,
} from "@/games/water-sort/ui/board/test-tube/ReagentMark";
import { getTubeGeometryOf } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

type TiltedMarksProps = {
  animation: PourAnimation;
  getElapsedMs: () => number;
};

/** 三角と逆三角のように、回すと別の試薬に見える印があるので、試験管を傾けても印は画面に対して回さない。 */
export function TiltedMarks({ animation, getElapsedMs }: TiltedMarksProps) {
  const { path } = animation;
  const contents = animation.source.before;
  const geometry = getTubeGeometryOf(path.source);
  const markRefs = useRef<Array<SVGGElement | null>>([]);

  useAnimationFrame(function drawTiltedMarks() {
    const { amount, tiltDeg } = getSourcePose(path, getElapsedMs());
    getTiltedMarks(geometry, contents.length, amount, tiltDeg).forEach(
      (mark, slot) => {
        markRefs.current[slot]?.setAttribute(
          "transform",
          mark
            ? getReagentMarkTransform(geometry, {
                ...mark,
                rotationDeg: -tiltDeg,
              })
            : "scale(0)",
        );
      },
    );
  });

  return contents.map((colorIndex, slot) => (
    <ReagentMark
      // biome-ignore lint/suspicious/noArrayIndexKey: 段は位置で決まる
      key={slot}
      ref={(element) => {
        markRefs.current[slot] = element;
      }}
      colorIndex={colorIndex}
    />
  ));
}
