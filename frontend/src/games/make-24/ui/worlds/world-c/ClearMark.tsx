import { type RefObject, useLayoutEffect, useRef } from "react";

import { TARGET_Y } from "@/games/make-24/ui/worlds/world-c/board-layout";
import { ChalkStroke } from "@/games/make-24/ui/worlds/world-c/ChalkStroke";
import { ChalkText } from "@/games/make-24/ui/worlds/world-c/ChalkValue";
import {
  animateIn,
  drawStroke,
} from "@/games/make-24/ui/worlds/world-c/chalk-motion";
import { routeGoal } from "@/games/make-24/ui/worlds/world-c/goal-route";
import {
  getSurroundingPoints,
  toSmoothPath,
} from "@/games/make-24/ui/worlds/world-c/hand-strokes";
import type { CalculationTree } from "@/games/make-24/ui/worlds/world-c/tree-types";

/** 仕上げの音に合わせる時刻（ミリ秒）。3つの計算が1段ずつ灯り、最後に囲む。 */
const GOAL_LINE_AT = 330;
const FIRST_STEP_AT = 690;
const STEP_INTERVAL = 100;
const LOOP_AT = 960;

const surroundingLoop = toSmoothPath(getSurroundingPoints());
/** 式を書く高さ。上の「＝24」の下端と、下の囲みの間。 */
const ANSWER_Y = TARGET_Y + 14.4;

type ClearMarkProps = {
  cell: number;
  expressionText: string;
  tree: CalculationTree;
  reducedMotion: boolean;
  /** 使った数の跡を描いている層。計算の順に明るくする。 */
  layerRef: RefObject<SVGSVGElement | null>;
};

/** 24の見せ場。線が上の24へつながり、育てた木が根元まで黄色く灯り、全体を勢いよく囲む。 */
export function ClearMark({
  cell,
  expressionText,
  tree,
  reducedMotion,
  layerRef,
}: ClearMarkProps) {
  const rootRef = useRef<SVGGElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const layer = layerRef.current;
    if (!root || !layer || reducedMotion) {
      return;
    }
    const animations: Animation[] = [];
    for (const part of root.querySelectorAll<SVGGElement>("[data-part]")) {
      const { part: name = "", step = "0" } = part.dataset;
      const stepAt = FIRST_STEP_AT + Number(step) * STEP_INTERVAL;
      if (name === "goal") {
        animations.push(
          ...drawStroke(part, { delay: GOAL_LINE_AT, duration: 340 }),
        );
      } else if (name === "lit") {
        animations.push(...drawStroke(part, { delay: stepAt, duration: 150 }));
      } else if (name === "surround") {
        animations.push(
          ...drawStroke(part, {
            delay: LOOP_AT,
            duration: 620,
            easing: "cubic-bezier(0.3, 0.1, 0.25, 1)",
          }),
        );
      } else if (name === "answer") {
        animations.push(
          animateIn(
            part,
            [
              { opacity: 0, transform: "scale(0.86)" },
              { opacity: 1, transform: "scale(1)" },
            ],
            { delay: LOOP_AT - 60, duration: 180 },
          ),
        );
      }
    }
    for (const used of layer.querySelectorAll<SVGGElement>(
      "[data-used-step]",
    )) {
      animations.push(
        animateIn(used, [{ opacity: 0.45 }, { opacity: 1 }], {
          delay: FIRST_STEP_AT + Number(used.dataset.usedStep) * STEP_INTERVAL,
          duration: 120,
        }),
      );
    }
    const target = layer.querySelector("[data-part=target]");
    if (target) {
      animations.push(
        animateIn(
          target,
          [{ scale: "1" }, { scale: "1.16", offset: 0.35 }, { scale: "1" }],
          { delay: LOOP_AT, duration: 320 },
        ),
      );
    }
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [reducedMotion, layerRef]);

  return (
    <g ref={rootRef}>
      <ChalkStroke
        part="goal"
        path={toSmoothPath(routeGoal(cell, tree))}
        color="yellow"
        width={1.25}
      />
      {tree.lines.map(({ key, path, step }) => (
        <g key={key} data-part="lit" data-step={step}>
          <ChalkStroke path={path} color="yellow" width={1.15} />
        </g>
      ))}
      <g data-part="answer" style={{ transformOrigin: `50px ${ANSWER_Y}px` }}>
        <ChalkText
          text={expressionText}
          x={50}
          y={ANSWER_Y}
          height={4.8}
          maxWidth={52}
          color="white"
          weight={0.13}
        />
      </g>
      <ChalkStroke
        part="surround"
        path={surroundingLoop}
        color="yellow"
        width={1.5}
      />
    </g>
  );
}
