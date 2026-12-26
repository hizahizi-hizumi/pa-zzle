import { type RefObject, useLayoutEffect, useRef } from "react";

import type {
  FenceBoard,
  FenceLayer,
  FenceSection,
} from "@/games/loop-puzzle/ui/board/fence-geometry";
import { FenceBoardShape } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleFigure/FenceBoardShape";
import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type FenceSectionFigureProps = {
  section: FenceSection;
  boards: readonly FenceBoard[];
  layer: FenceLayer;
  /** 盤面を開いたときからある柵は、立つ動きを見せない。 */
  boardOpenedRef: RefObject<boolean>;
  loopOrder: number | undefined;
};

const BOARD_RISE_MS = 170;
const BOARD_INTERVAL_MS = 24;
const boardRiseKeyframes: Keyframe[] = [
  { transform: "scaleY(0)" },
  { transform: "scaleY(1.18)", offset: 0.65 },
  { transform: "scaleY(1)" },
];

/** 杭と杭の間に立てた柵。柵の付いていた側から、板が1枚ずつ立つ。 */
export function FenceSectionFigure({
  section: { edge, start, fromEnd },
  boards,
  layer,
  boardOpenedRef,
  loopOrder,
}: FenceSectionFigureProps) {
  const boardsRef = useRef<SVGGElement>(null);
  const risesFromEndRef = useRef(fromEnd);

  useLayoutEffect(() => {
    if (!boardOpenedRef.current || prefersReducedMotion()) {
      return;
    }
    const elements = [
      ...(boardsRef.current?.querySelectorAll("[data-fence-board]") ?? []),
    ];
    const orderedElements = risesFromEndRef.current
      ? elements.reverse()
      : elements;
    const animations = orderedElements.map((element, order) =>
      element.animate?.(boardRiseKeyframes, {
        duration: BOARD_RISE_MS,
        delay: order * BOARD_INTERVAL_MS,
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

  return (
    <g data-fence={edge} transform={`translate(${start.x} ${start.y})`}>
      {/* 動きの transform が、置く位置の transform を上書きしないよう分ける。 */}
      <g {...{ [loopClearParts.loopOrder]: loopOrder }}>
        {/* 板の足元を原点に置き、どの層も足元から同じように伸ばす。 */}
        <g ref={boardsRef}>
          {boards.map(({ foot, paths }, order) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 板の順番が識別になる。
            <g key={order} transform={`translate(${foot.x} ${foot.y})`}>
              <g data-fence-board>
                <FenceBoardShape path={paths[layer]} layer={layer} />
              </g>
            </g>
          ))}
        </g>
      </g>
    </g>
  );
}
