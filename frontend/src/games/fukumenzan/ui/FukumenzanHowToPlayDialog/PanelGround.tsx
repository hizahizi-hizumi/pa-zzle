import { useRef } from "react";

import { useHowToPlayExamplePanelElement } from "@/components/HowToPlayExamplePanel";
import { FukumenzanGround } from "@/games/fukumenzan/ui/FukumenzanGround";
import { useEquationGrid } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/use-equation-grid";

export function PanelGround() {
  const groundRef = useRef<HTMLDivElement>(null);
  const panelRef = useHowToPlayExamplePanelElement();
  const grid = useEquationGrid(groundRef, panelRef);

  return (
    <div ref={groundRef} className="size-full">
      <FukumenzanGround grid={grid} />
    </div>
  );
}
