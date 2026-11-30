import { useRef } from "react";

import { useHowToPlayExamplePanelElement } from "@/components/HowToPlayExamplePanel";
import { FukumenzanGround } from "@/games/fukumenzan/ui/FukumenzanGround";
import { useEquationGrid } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/use-equation-grid";

/**
 * 例と図を並べる面に敷く方眼の紙。面そのものを盤面の地にして、例の盤面を地の箱で囲まない。
 * 紙は面いっぱいに敷き、罫線を面の中の式のマスにそろえる。
 */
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
