import type { ReactNode } from "react";

import { HowToPlayExampleResetButton } from "@/components/HowToPlayExampleResetButton";
import { PlayGroundOverlay } from "@/components/PlayGroundOverlay";

type HowToPlayGoalFrameProps = {
  board: ReactNode;
  skippable: boolean;
  skipLabel: string;
  onSkip: () => void;
  replayable: boolean;
  onReplay: () => void;
};

// 盤面との gap-2（8px）と icon-touch（36px）の合計。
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
      <div className="relative isolate bg-play-ground">
        <PlayGroundOverlay />
        {board}
        {skippable ? (
          // 盤面部品自身が要素を動かす場合もあるため、演出を飛ばす操作は別の面で受ける。
          <button
            type="button"
            aria-hidden="true"
            aria-label={skipLabel}
            tabIndex={-1}
            onClick={onSkip}
            className="absolute inset-0 z-50 cursor-pointer transition-colors duration-(--duration-fast) active:bg-foreground/5"
          />
        ) : null}
      </div>
      {}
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
