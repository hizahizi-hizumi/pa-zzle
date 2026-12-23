import { type RefObject, useLayoutEffect, useRef } from "react";
import type { FencePost } from "@/games/loop-puzzle/ui/board/fence-geometry";
import { FENCE_FOOT } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleFigure/FenceSectionFigure";
import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type FencePostFigureProps = {
  post: FencePost;
  boardOpenedRef: RefObject<boolean>;
  loopOrder: number | undefined;
};

const POST_HALF_WIDTH = 0.06;
const POST_TOP = -0.13;
const POST_CAP_HEIGHT = 0.03;
const FENCED_POST_HALF_WIDTH = 0.09;
const FENCED_POST_TOP = -0.24;

const POST_DRIVE_MS = 160;
const postDriveKeyframes: Keyframe[] = [
  { transform: "translateY(-0.12px)" },
  { transform: "translateY(0.025px)", offset: 0.7 },
  { transform: "translateY(0)" },
];

/** 草に打った杭。柵が付くと、柵と同じ白い柱になり、1本の線として目で追える。 */
export function FencePostFigure({
  post: { dot, point, fenced },
  boardOpenedRef,
  loopOrder,
}: FencePostFigureProps) {
  const pillarRef = useRef<SVGGElement>(null);

  useLayoutEffect(() => {
    if (!fenced || !boardOpenedRef.current || prefersReducedMotion()) {
      return;
    }
    const animation = pillarRef.current?.animate?.(postDriveKeyframes, {
      duration: POST_DRIVE_MS,
      easing: MOTION_EASING.enter,
    });
    return () => animation?.cancel();
  }, [fenced, boardOpenedRef]);

  return (
    <g data-post={dot} transform={`translate(${point.x} ${point.y})`}>
      {/* 動きの transform が、置く位置の transform を上書きしないよう分ける。 */}
      <g {...{ [loopClearParts.loopOrder]: loopOrder }}>
        <g ref={pillarRef}>
          {fenced ? (
            <path
              d={`M${-FENCED_POST_HALF_WIDTH} ${FENCE_FOOT}V${FENCED_POST_TOP + 0.05}L0 ${FENCED_POST_TOP}L${FENCED_POST_HALF_WIDTH} ${FENCED_POST_TOP + 0.05}V${FENCE_FOOT}Z`}
              strokeWidth={0.022}
              strokeLinejoin="round"
              className="fill-(--pasture-fence) stroke-(--pasture-fence-shade)"
            />
          ) : (
            <>
              <ellipse
                cx={0.035}
                cy={0.085}
                rx={0.1}
                ry={0.04}
                className="fill-(--pasture-shade)"
              />
              <path
                d={`M${-POST_HALF_WIDTH} ${POST_TOP}V.07A${POST_HALF_WIDTH} ${POST_CAP_HEIGHT} 0 0 0 ${POST_HALF_WIDTH} .07V${POST_TOP}Z`}
                className="fill-(--pasture-post)"
              />
              <ellipse
                cy={POST_TOP}
                rx={POST_HALF_WIDTH}
                ry={POST_CAP_HEIGHT}
                className="fill-(--pasture-post-top)"
              />
            </>
          )}
        </g>
      </g>
    </g>
  );
}
