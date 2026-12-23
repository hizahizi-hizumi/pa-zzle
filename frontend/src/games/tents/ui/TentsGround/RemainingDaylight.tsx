import { useLayoutEffect, useRef } from "react";

import { DUSK_DURATION_MS } from "@/games/tents/ui/board/clear/clear-timing";

type RemainingDaylightProps = {
  onSunset: () => void;
};

/** 上から降りる暮れの縁より下に、まだ残っている昼の野原。 */
export function RemainingDaylight({ onSunset }: RemainingDaylightProps) {
  const daylightRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const animation = daylightRef.current?.animate?.(
      [{ clipPath: "inset(0)" }, { clipPath: "inset(100% 0 0 0)" }],
      { duration: DUSK_DURATION_MS, easing: "linear", fill: "forwards" },
    );
    if (!animation) {
      onSunset();
      return;
    }
    animation.onfinish = onSunset;
    return () => animation.cancel();
  }, [onSunset]);

  return <div ref={daylightRef} className="size-full bg-(--camp-meadow)" />;
}
