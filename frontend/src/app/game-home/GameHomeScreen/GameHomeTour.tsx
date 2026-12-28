import { type RefObject, useSyncExternalStore } from "react";
import { AppTourCallout } from "@/components/AppTourCallout";
import { appTour } from "@/features/app-tour/app-tour";

type GameHomeTourProps = {
  /** 前回からの変化を見せている間は、案内を重ねない。 */
  isPaused: boolean;
  /** 選んでいる問題を解いていなければ null。 */
  findSolvedSquare: (() => HTMLElement | null) | null;
  menuButtonRef: RefObject<HTMLElement | null>;
};

export function GameHomeTour({
  isPaused,
  findSolvedSquare,
  menuButtonRef,
}: GameHomeTourProps) {
  const stage = useSyncExternalStore(appTour.subscribe, appTour.getStage);
  if (isPaused) return null;

  if (stage === "how-to-play") {
    return (
      <AppTourCallout
        key="how-to-play"
        message="ルールと操作は、このメニューの「遊び方」にあります"
        // ボタンの幅は、見えない絞り込みの数の印を含む。
        findTarget={() => menuButtonRef.current?.querySelector("svg") ?? null}
        onClose={appTour.finishHowToPlay}
      />
    );
  }

  if (stage === "piece" && findSolvedSquare !== null) {
    return (
      <AppTourCallout
        key="piece"
        message="解いた問題には色が付きます。ほかのピースを押すと、別の問題を選べます"
        findTarget={findSolvedSquare}
        onClose={appTour.close}
      />
    );
  }
  return null;
}
