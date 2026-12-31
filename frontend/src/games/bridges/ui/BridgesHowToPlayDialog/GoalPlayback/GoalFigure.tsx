import { useLayoutEffect, useRef, useState } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { listBridgesIslandStatuses } from "@/games/bridges/puzzle/rules";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { goalFigure } from "@/games/bridges/ui/BridgesHowToPlayDialog/figure-boards";
import {
  BRIDGES_GOAL_CELL_MAX_PX,
  BRIDGES_GOAL_VIEW_WIDTH,
} from "@/games/bridges/ui/BridgesHowToPlayDialog/figure-size";
import { COMPACT_CELL_PX } from "@/games/bridges/ui/board/BridgesBoard";
import { BridgesFigure } from "@/games/bridges/ui/board/BridgesFigure";
import { createBoardView } from "@/games/bridges/ui/board/board-geometry";
import { bridgesGroundDesign } from "@/games/bridges/ui/bridges-ground-design";

type GoalFigureProps = {
  bridges: readonly BridgeCount[];
  lit: boolean;
};

const playScene = getPlaySceneAttributes(bridgesGroundDesign);
const { board } = goalFigure;
const view = createBoardView(board);

/** 盤面の下の操作要素が圧迫されないようにする。 */
const goalSide = `min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px), ${BRIDGES_GOAL_CELL_MAX_PX * BRIDGES_GOAL_VIEW_WIDTH}px)`;

export function GoalFigure({ bridges, lit }: GoalFigureProps) {
  const [side, setSide] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = boxRef.current;
    if (!element || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setSide(entry.contentRect.width);
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      {...playScene}
      ref={boxRef}
      role="img"
      aria-label="ゴールの盤面"
      className="relative overflow-hidden"
      style={{ ...playScene.style, width: goalSide, height: goalSide }}
    >
      <BridgesFigure
        board={board}
        view={view}
        bridges={bridges}
        islandStatuses={listBridgesIslandStatuses(board, { bridges })}
        lit={lit}
        compact={side !== null && side / view.width < COMPACT_CELL_PX}
      />
    </div>
  );
}
