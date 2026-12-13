import { type ReactNode, useEffect, useRef, useState } from "react";

import type { TutorialIntroScene } from "@/components/TutorialOverlay";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type TutorialCrossFadeIntroSceneProps = {
  scene: TutorialIntroScene | null;
  playing: boolean;
  onSceneEnd: () => void;
  children: (showsGoal: boolean) => ReactNode;
};

const CROSS_FADE_MS = 500;

const fadeOutKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];
const fadeInKeyframes: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

function canAnimate(): boolean {
  return (
    typeof HTMLElement.prototype.animate === "function" &&
    !prefersReducedMotion()
  );
}

export function TutorialCrossFadeIntroScene({
  scene,
  playing,
  onSceneEnd,
  children,
}: TutorialCrossFadeIntroSceneProps) {
  const startRef = useRef<HTMLDivElement>(null);
  const goalRef = useRef<HTMLDivElement>(null);
  const [crossFadeEnded, setCrossFadeEnded] = useState(false);
  const crossFading =
    scene === "start" && playing && !crossFadeEnded && canAnimate();

  useEffect(() => {
    if (!playing) {
      return;
    }
    if (scene === "goal") {
      onSceneEnd();
      return;
    }
    const start = startRef.current;
    const goal = goalRef.current;
    if (scene !== "start" || !start || !goal || !canAnimate()) {
      onSceneEnd();
      return;
    }

    let active = true;
    const timing = {
      duration: CROSS_FADE_MS,
      easing: MOTION_EASING.enter,
      fill: "both",
    } as const;
    const fadeIn = start.animate(fadeInKeyframes, timing);
    const fadeOut = goal.animate(fadeOutKeyframes, timing);
    fadeIn.finished.then(
      function finishScene() {
        if (active) {
          setCrossFadeEnded(true);
          onSceneEnd();
        }
      },
      function ignoreCancelled() {},
    );
    return () => {
      active = false;
      fadeIn.cancel();
      fadeOut.cancel();
      setCrossFadeEnded(false);
    };
  }, [scene, playing, onSceneEnd]);

  return (
    <div className={`relative size-full ${crossFading ? "isolate" : ""}`}>
      <div ref={startRef} className="size-full">
        {children(scene === "goal")}
      </div>
      {crossFading && (
        <div
          ref={goalRef}
          aria-hidden="true"
          inert
          className="absolute inset-0 mix-blend-plus-lighter"
        >
          {children(true)}
        </div>
      )}
    </div>
  );
}
