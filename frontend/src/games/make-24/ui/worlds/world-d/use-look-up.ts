import { type RefObject, useLayoutEffect } from "react";

import { LOOK_UP } from "@/games/make-24/ui/worlds/world-d/scene";

/** 打ち上げを見上げて、手前の景色を下げる。クリアの始まりに1回だけ流し、画面の大きさが変わっても流れ直さない。 */
export function useLookUp(
  ref: RefObject<HTMLElement | null>,
  clearing: boolean,
  reducedMotion: boolean,
  ready = true,
): void {
  useLayoutEffect(() => {
    if (!clearing || !ready) {
      return;
    }
    const animation = ref.current?.animate(
      [{ transform: "translateY(0)" }, { transform: `translateY(${LOOK_UP})` }],
      {
        delay: reducedMotion ? 0 : 280,
        duration: reducedMotion ? 0 : 700,
        easing: "cubic-bezier(0.4, 0, 0.2, 1)",
        fill: "both",
      },
    );
    return () => animation?.cancel();
  }, [ref, clearing, reducedMotion, ready]);
}
