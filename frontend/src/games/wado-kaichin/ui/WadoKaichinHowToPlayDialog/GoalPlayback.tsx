import { useEffect, useEffectEvent, useState } from "react";
import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import { goalFigure } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/example-definitions";
import { FigureCoin } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/FigureCoin";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 1_200;
/** 太くなった矢印をたどって、できた熟語を読む間。 */
const GOAL_READ_MS = 1_500;

const { surroundings, centers } = goalFigure;
const lastFrameIndex = centers.length - 1;

/** 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
const goalBoardWidth = `min(100cqw, 24rem, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px))`;

type GoalScene = {
  /** 見せ直すたびに硬貨を描き直し、前の演出を残さないための番号。 */
  playId: number;
  frameIndex: number;
  /** クリア演出まで見せ終えたか。 */
  settled: boolean;
};

/** 真ん中の空いた硬貨に、一部だけ熟語になる漢字を入れ替え、4つとも熟語になってクリアするまでを見せる。 */
export function GoalPlayback() {
  const [{ playId, frameIndex, settled }, setScene] = useState<GoalScene>({
    playId: 0,
    frameIndex: 0,
    settled: false,
  });
  const reached = frameIndex === lastFrameIndex;

  function settle(): void {
    setScene((scene) => ({
      playId: scene.playId + 1,
      frameIndex: lastFrameIndex,
      settled: true,
    }));
  }

  const showNext = useEffectEvent(() => {
    if (prefersReducedMotion()) {
      settle();
      return;
    }
    setScene((scene) => ({ ...scene, frameIndex: scene.frameIndex + 1 }));
  });

  useEffect(() => {
    if (reached) {
      return;
    }
    const timer = window.setTimeout(
      () => showNext(),
      frameIndex === 0 ? GOAL_START_HOLD_MS : GOAL_READ_MS,
    );
    return () => window.clearTimeout(timer);
  }, [frameIndex, reached]);

  return (
    <HowToPlayGoalFrame
      board={
        <div className="aspect-square p-4" style={{ width: goalBoardWidth }}>
          <FigureCoin
            key={playId}
            surroundings={surroundings}
            center={centers[frameIndex] ?? null}
            size="goal"
            clearing={reached && !settled}
            onClearAnimationComplete={() =>
              setScene((scene) => ({ ...scene, settled: true }))
            }
          />
        </div>
      }
      skippable={!settled}
      skipLabel="4つとも熟語になった姿まで飛ばす"
      onSkip={settle}
      replayable={settled}
      onReplay={() =>
        setScene((scene) => ({
          playId: scene.playId + 1,
          frameIndex: 0,
          settled: false,
        }))
      }
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_READ_MS };
