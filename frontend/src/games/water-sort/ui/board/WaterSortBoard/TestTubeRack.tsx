import { type RefObject, useLayoutEffect, useRef, useState } from "react";

import { RackScene } from "@/games/water-sort/ui/board/WaterSortBoard/TestTubeRack/RackScene";
import {
  measureRackLayout,
  type RackLayout,
} from "@/games/water-sort/ui/board/WaterSortBoard/TestTubeRack/rack-layout";

type TestTubeRackProps = {
  bottleCount: number;
  /** 先頭 bottleCount 件が盤面の試験管に対応する。 */
  bottleRefs: RefObject<Array<HTMLElement | null>>;
};

export function TestTubeRack({ bottleCount, bottleRefs }: TestTubeRackProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<RackLayout | null>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || bottleCount === 0) {
      return;
    }
    function listBottles(): HTMLElement[] {
      return bottleRefs.current
        .slice(0, bottleCount)
        .filter((element) => element !== null);
    }
    function measure() {
      if (container) {
        setLayout(measureRackLayout(container, listBottles()));
      }
    }
    measure();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    for (const bottle of listBottles()) {
      observer.observe(bottle);
    }
    return () => observer.disconnect();
  }, [bottleRefs, bottleCount]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10"
    >
      {layout && <RackScene layout={layout} />}
    </div>
  );
}
