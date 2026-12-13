import { type ReactNode, useEffect, useState } from "react";

import { prefersReducedMotion } from "@/lib/motion";

type ParkingJamTutorialGoalSceneProps = {
  durationMs: number;
  playing: boolean;
  onSceneEnd: () => void;
  children: (departing: boolean) => ReactNode;
};

export function ParkingJamTutorialGoalScene({
  durationMs,
  playing,
  onSceneEnd,
  children,
}: ParkingJamTutorialGoalSceneProps) {
  const [departed, setDeparted] = useState(prefersReducedMotion);
  const [shown, setShown] = useState(playing);
  if (playing && !shown) {
    setShown(true);
  }
  const departing = !departed && !(shown && !playing);

  useEffect(() => {
    if (departed) {
      return;
    }
    const timer = window.setTimeout(() => setDeparted(true), durationMs);
    return () => window.clearTimeout(timer);
  }, [departed, durationMs]);

  useEffect(() => {
    if (playing && departed) {
      onSceneEnd();
    }
  }, [playing, departed, onSceneEnd]);

  return children(departing);
}
