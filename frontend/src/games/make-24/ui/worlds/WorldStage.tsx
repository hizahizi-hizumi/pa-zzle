import {
  type ComponentProps,
  Suspense,
  useEffect,
  useEffectEvent,
} from "react";

import type { Make24Play } from "@/games/make-24/ui/Make24Play";
import { useMake24SoundEffects } from "@/games/make-24/ui/use-make-24-sound-effects";
import { lazyWorldScreens } from "@/games/make-24/ui/worlds/lazy-world-screens";
import { WorldErrorBoundary } from "@/games/make-24/ui/worlds/WorldErrorBoundary";
import { WorldFrame } from "@/games/make-24/ui/worlds/WorldFrame";
import type { Make24WorldId } from "@/games/make-24/ui/worlds/world-ids";

type WorldStageProps = {
  worldId: Make24WorldId;
  play: ComponentProps<typeof Make24Play>;
};

/** 世界が完了を知らせなくても、結果へ進めなくならないようにする待ち時間。 */
const CLEAR_TIME_LIMIT_MS = 6_000;

const plainGround = { color: "#e7e5e1", tone: "light" } as const;

export function WorldStage({ worldId, play }: WorldStageProps) {
  const { operation, progress } = play;
  useMake24SoundEffects(operation, progress);
  const finishClear = useEffectEvent(play.onClearAnimationComplete);
  useEffect(() => {
    if (progress !== "clearing") {
      return;
    }
    const timer = window.setTimeout(() => finishClear(), CLEAR_TIME_LIMIT_MS);
    return () => window.clearTimeout(timer);
  }, [progress]);

  const Screen = lazyWorldScreens[worldId];
  return (
    <WorldErrorBoundary
      key={worldId}
      fallback={
        <WorldFrame ground={plainGround} play={play}>
          <p className="text-heading">この世界は準備中</p>
        </WorldFrame>
      }
    >
      <Suspense
        fallback={
          <WorldFrame ground={plainGround} play={play}>
            {null}
          </WorldFrame>
        }
      >
        <Screen play={play} />
      </Suspense>
    </WorldErrorBoundary>
  );
}
