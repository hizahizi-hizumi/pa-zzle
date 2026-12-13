import type { ReactNode } from "react";

import { HowToPlayExampleResetButton } from "@/components/HowToPlayExampleResetButton";

type HowToPlayGoalFrameProps = {
  board: ReactNode;
  skippable: boolean;
  skipLabel: string;
  onSkip: () => void;
  replayable: boolean;
  onReplay: () => void;
};

export const HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX = 44;

export function HowToPlayGoalFrame({
  board,
  skippable,
  skipLabel,
  onSkip,
  replayable,
  onReplay,
}: HowToPlayGoalFrameProps) {
  return (
    <div className="flex w-fit flex-col items-end gap-2">
      <div className="relative">
        {board}
        {skippable ? (
          <button
            type="button"
            aria-hidden="true"
            aria-label={skipLabel}
            tabIndex={-1}
            onClick={onSkip}
            className="absolute inset-0 cursor-pointer rounded-sm transition-colors duration-(--duration-fast) active:bg-foreground/5"
          />
        ) : null}
      </div>
      { }
      <span className="flex">
        <HowToPlayExampleResetButton
          action="replay"
          changed={replayable}
          label="始まりの盤面から見せ直す"
          onPress={onReplay}
        />
      </span>
    </div>
  );
}
