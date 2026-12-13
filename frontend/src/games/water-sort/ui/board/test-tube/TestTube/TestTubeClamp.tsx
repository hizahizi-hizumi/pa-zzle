import type { Ref } from "react";
import type { ClampSide } from "@/games/water-sort/ui/board/test-tube/clamp-side";
import {
  CLAMP_HANDLE_TIP_POINTS,
  CLAMP_JAW,
  TUBE_OUTER,
  TUBE_VIEW_BOX,
  TUBE_VIEW_WIDTH,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import { cn } from "@/lib/utils";

const [[tipBottomX, tipBottomY], [tipTopX, tipTopY]] = CLAMP_HANDLE_TIP_POINTS;
const jawHeight = CLAMP_JAW.bottom - CLAMP_JAW.top;
const CLAMP_ARM_PATH = `M${TUBE_OUTER.right - 1} ${CLAMP_JAW.top + 0.4} L${TUBE_VIEW_WIDTH + 2} ${CLAMP_JAW.bottom - 0.4} L${tipBottomX} ${tipBottomY} L${tipTopX} ${tipTopY} Z`;
const SPRING_CENTER = { x: 42, y: 4.9 } as const;

type TestTubeClampProps = {
  side: ClampSide;
  appears?: boolean;
  /** 柄を試験管の後ろを回して反対の側へ振る動きを、呼び出し側が動かすときの要素。 */
  swingRef?: Ref<SVGGElement>;
};

export function TestTubeClamp({
  side,
  appears = true,
  swingRef,
}: TestTubeClampProps) {
  return (
    <svg
      data-test-tube-clamp=""
      viewBox={TUBE_VIEW_BOX}
      preserveAspectRatio="none"
      className={cn(
        "absolute inset-0 size-full overflow-visible",
        appears &&
          "animate-in fade-in zoom-in-110 duration-(--duration-normal) ease-enter motion-reduce:animate-none",
      )}
      aria-hidden="true"
    >
      <g ref={swingRef}>
        <g
          transform={
            side === "left"
              ? `translate(${TUBE_VIEW_WIDTH} 0) scale(-1 1)`
              : undefined
          }
        >
          <path
            d={CLAMP_ARM_PATH}
            className="fill-[#b9874d] dark:fill-[#6e5235]"
          />
          { }
          <g
            transform={`rotate(-28 ${SPRING_CENTER.x} ${SPRING_CENTER.y})`}
            className="fill-[#8e999d] dark:fill-[#6c777c]"
          >
            {[-1.3, 0, 1.3].map((dx) => (
              <rect
                key={dx}
                x={SPRING_CENTER.x + dx - 0.4}
                y={SPRING_CENTER.y - 3}
                width="0.8"
                height="6"
                rx="0.4"
              />
            ))}
          </g>
          <rect
            x="-1.4"
            y={CLAMP_JAW.top}
            width={TUBE_VIEW_WIDTH + 2.8}
            height={jawHeight}
            rx="1.4"
            className="fill-[#d9aa6b] dark:fill-[#94704a]"
          />
        </g>
      </g>
    </svg>
  );
}
