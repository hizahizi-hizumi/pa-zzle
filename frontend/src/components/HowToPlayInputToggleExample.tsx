import type { ComponentProps, ReactNode } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { cn } from "@/lib/utils";

type TogglePressHintPlacement = Pick<
  ComponentProps<typeof HowToPlayPressHint>,
  "frame" | "outline" | "pointer"
>;

type HowToPlayInputToggleExampleProps = {
  groundDesign: PlayGroundDesign;
  board: ReactNode;
  togglePressHintShown: boolean;
  /** 省くと、丸いボタン1つの切り替えに合わせた形になる。 */
  togglePressHintPlacement?: TogglePressHintPlacement;
  /** `wide` は、本番で盤面の幅いっぱいに並べる切り替えに使う。 */
  toggleWidth?: "fit" | "wide";
  renderToggle: (pressHint: ReactNode) => ReactNode;
};

const roundButtonPressHintPlacement = {
  frame: "edge",
  outline: "round",
  pointer: "outside-corner",
} as const satisfies TogglePressHintPlacement;

export function HowToPlayInputToggleExample({
  groundDesign,
  board,
  togglePressHintShown,
  togglePressHintPlacement = roundButtonPressHintPlacement,
  toggleWidth = "fit",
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
          <div
            className={cn(
              "flex",
              toggleWidth === "wide" && "w-[min(100cqw,20rem)]",
            )}
          >
            {renderToggle(
              togglePressHintShown ? (
                <HowToPlayPressHint {...togglePressHintPlacement} />
              ) : null,
            )}
          </div>
        </div>
      }
    />
  );
}
