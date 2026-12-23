import { type RefObject, useLayoutEffect, useRef } from "react";
import type { FenceSection } from "@/games/loop-puzzle/ui/board/fence-geometry";
import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type FenceSectionFigureProps = {
  section: FenceSection;
  /** 盤面を開いたときからある柵は、立つ動きを見せない。 */
  boardOpenedRef: RefObject<boolean>;
  loopOrder: number | undefined;
};

const PICKET_COUNT = 4;
const PICKET_SPACING = 0.2;
/** 板の高さの中ほどを杭の点に合わせる、点から見た上端と下端。 */
const PICKET_TOP = -0.2;
const PICKET_SHOULDER = -0.15;
export const FENCE_FOOT = 0.12;
/** 縦の柵は板が重なって細く見えるので、板を広げて、横の柵と続けて目で追える太さにする。 */
const picketHalfWidths = { across: 0.062, down: 0.09 } as const;
const RAIL_WIDTH = 0.045;
const railOffsets = [-0.075, 0.045] as const;

const PICKET_RISE_MS = 170;
const PICKET_INTERVAL_MS = 24;
const picketRiseKeyframes: Keyframe[] = [
  { transform: "scaleY(0)" },
  { transform: "scaleY(1.18)", offset: 0.65 },
  { transform: "scaleY(1)" },
];

function createPicketPath(halfWidth: number): string {
  return `M${-halfWidth} ${FENCE_FOOT}V${PICKET_SHOULDER}L0 ${PICKET_TOP}L${halfWidth} ${PICKET_SHOULDER}V${FENCE_FOOT}Z`;
}

/** 杭と杭の間に立てた柵。柵の付いていた側から、板が1枚ずつ立つ。 */
export function FenceSectionFigure({
  section: { edge, direction, start, fromEnd },
  boardOpenedRef,
  loopOrder,
}: FenceSectionFigureProps) {
  const picketsRef = useRef<SVGGElement>(null);
  const risesFromEndRef = useRef(fromEnd);

  useLayoutEffect(() => {
    if (!boardOpenedRef.current || prefersReducedMotion()) {
      return;
    }
    const pickets = [...(picketsRef.current?.children ?? [])];
    const orderedPickets = risesFromEndRef.current
      ? pickets.reverse()
      : pickets;
    const animations = orderedPickets.map((picket, order) =>
      picket.animate?.(picketRiseKeyframes, {
        duration: PICKET_RISE_MS,
        delay: order * PICKET_INTERVAL_MS,
        easing: MOTION_EASING.enter,
        fill: "backwards",
      }),
    );
    return () => {
      for (const animation of animations) {
        animation?.cancel();
      }
    };
  }, [boardOpenedRef]);

  const picketPath = createPicketPath(picketHalfWidths[direction]);
  return (
    <g data-fence={edge} transform={`translate(${start.x} ${start.y})`}>
      {/* 動きの transform が、置く位置の transform を上書きしないよう分ける。 */}
      <g {...{ [loopClearParts.loopOrder]: loopOrder }}>
        {direction === "across" &&
          railOffsets.map((offset) => (
            <path
              key={offset}
              d={`M0 ${offset}H1`}
              strokeWidth={RAIL_WIDTH}
              className="stroke-(--pasture-fence-shade)"
            />
          ))}
        <g ref={picketsRef}>
          {Array.from({ length: PICKET_COUNT }, (_, order) => {
            const along = (order + 1) * PICKET_SPACING;
            return (
              <g
                // biome-ignore lint/suspicious/noArrayIndexKey: 板の順番が識別になる。
                key={order}
                className="origin-bottom [transform-box:fill-box]"
              >
                <path
                  d={picketPath}
                  transform={
                    direction === "across"
                      ? `translate(${along} 0)`
                      : `translate(0 ${along})`
                  }
                  strokeWidth={0.022}
                  strokeLinejoin="round"
                  className="fill-(--pasture-fence) stroke-(--pasture-fence-shade)"
                />
              </g>
            );
          })}
        </g>
      </g>
    </g>
  );
}
