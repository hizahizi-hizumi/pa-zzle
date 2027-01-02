import { type ReactNode, useEffect, useRef } from "react";
import {
  drawClosingLine,
  getMotionOption,
  getSlantDelayMs,
  STILL_HOLD_MS,
} from "@/games/motion-option";
import {
  CLEAR_HOLD_MS,
  CLEAR_PART_MS,
  REDUCED_MOTION_CLEAR_HOLD_MS,
} from "@/games/play-motion";
import { playAnimations } from "@/lib/motion";

type ShikakuClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 数字を四角の色に染めて、切り分けた形だけを残す。 */
function animateClues(container: HTMLElement): Animation[] {
  return Array.from(container.querySelectorAll("[data-clear-delay]")).flatMap(
    (clues) =>
      clues.animate?.([{ opacity: 1 }, { opacity: 0 }], {
        delay: Number(clues.getAttribute("data-clear-delay")),
        duration: CLEAR_PART_MS,
        easing: "ease-in-out",
        fill: "both",
      }) ?? [],
  );
}

function animateOption(container: HTMLElement): Animation[] {
  const clues = Array.from(container.querySelectorAll("[data-clear-delay]"));
  switch (getMotionOption()) {
    case 1:
      return animateClues(container);
    case 2:
      return clues.map((element) =>
        element.animate([{ opacity: 1 }, { opacity: 0 }], {
          delay: getSlantDelayMs(element, container),
          duration: CLEAR_PART_MS,
          easing: "ease-in-out",
          fill: "both",
        }),
      );
    case 3: {
      const last = clues.at(-1)?.closest("[data-piece]");
      const box = container.getBoundingClientRect();
      const rect = last?.getBoundingClientRect() ?? box;
      return drawClosingLine(container, {
        x: (rect.left + rect.width / 2 - box.left) / box.width,
        y: (rect.top + rect.height / 2 - box.top) / box.height,
      });
    }
    case 4:
      return [];
    case 5: {
      const box = container.getBoundingClientRect();
      const faces = clues
        .flatMap((element) => element.previousElementSibling ?? [])
        .map((face) => {
          const rect = face.getBoundingClientRect();
          return {
            face,
            at:
              rect.left +
              rect.width / 2 -
              box.left +
              rect.top +
              rect.height / 2 -
              box.top,
          };
        })
        .sort((a, b) => a.at - b.at);
      return faces.map(({ face }, index) =>
        face.animate(
          [
            { fill: "var(--play-own-color)" },
            {
              fill: "color-mix(in oklab, var(--play-own-color) 70%, var(--play-touch))",
            },
            { fill: "var(--play-own-color)" },
          ],
          {
            delay: 320 + Math.floor((index * 5) / faces.length) * 150,
            duration: 260,
            easing: "ease-in-out",
          },
        ),
      );
    }
  }
}

/** 最後に引いた四角から順に数字を消し、切り分けた形だけを残して結果へ進める。 */
export function ShikakuClearAnimation({
  active,
  onComplete,
  children,
}: ShikakuClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    const container = containerRef.current;
    return playAnimations({
      animate() {
        return container ? animateOption(container) : [];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
      unanimatedHoldMs: STILL_HOLD_MS,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div ref={containerRef} className="relative size-full">
      {children}
    </div>
  );
}
