import type { ReactNode } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { getPlaySceneAttributes } from "@/components/play-scene";

type HowToPlayInputToggleExampleProps = {
  groundDesign: PlayGroundDesign;
  board: ReactNode;
  togglePressHintShown: boolean;
  renderToggle: (pressHint: ReactNode) => ReactNode;
};

export function HowToPlayInputToggleExample({
  groundDesign,
  board,
  togglePressHintShown,
  renderToggle,
}: HowToPlayInputToggleExampleProps) {
  return (
    <HowToPlayExample
      figure={
        <div
          {...getPlaySceneAttributes(groundDesign)}
          className="flex flex-col items-center gap-6"
        >
          {board}
          <div className="flex">
            {renderToggle(
              togglePressHintShown ? (
                <HowToPlayPressHint
                  frame="edge"
                  outline="round"
                  pointer="outside-corner"
                />
              ) : null,
            )}
          </div>
        </div>
      }
    />
  );
}
