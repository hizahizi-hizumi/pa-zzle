import { useEffect, useState } from "react";
import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import { wadoKaichinGuideExamples } from "@/games/wado-kaichin/tutorial/guide-examples";
import { FigureCoin } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/FigureCoin";

const GOAL_FRAME_MS = 1_200;
const goalCenters = [null, "大", "生"] as const;
const lastFrameIndex = goalCenters.length - 1;

/** 穴の空いた硬貨から、一部だけ熟語になる字、4つとも熟語になる字の順に見せる。 */
export function GoalPlayback() {
  const [frameIndex, setFrameIndex] = useState(0);
  const settled = frameIndex === lastFrameIndex;

  useEffect(() => {
    if (settled) {
      return;
    }
    const timer = window.setTimeout(
      () => setFrameIndex(frameIndex + 1),
      GOAL_FRAME_MS,
    );
    return () => window.clearTimeout(timer);
  }, [frameIndex, settled]);

  return (
    <HowToPlayGoalFrame
      board={
        <div className="p-4">
          <FigureCoin
            surroundings={wadoKaichinGuideExamples.practice}
            center={goalCenters[frameIndex] ?? null}
          />
        </div>
      }
      skippable={!settled}
      skipLabel="4つとも熟語になった姿まで飛ばす"
      onSkip={() => setFrameIndex(lastFrameIndex)}
      replayable={settled}
      onReplay={() => setFrameIndex(0)}
    />
  );
}

export const _private = { GOAL_FRAME_MS };
