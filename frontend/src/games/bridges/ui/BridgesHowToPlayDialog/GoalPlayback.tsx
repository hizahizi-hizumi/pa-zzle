import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { getBridgesNetwork } from "@/games/bridges/puzzle/board";
import { listBridgesIslandStatuses } from "@/games/bridges/puzzle/rules";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { goalFigure } from "@/games/bridges/ui/BridgesHowToPlayDialog/figure-boards";
import {
  BRIDGES_GOAL_CELL_MAX_PX,
  BRIDGES_GOAL_VIEW_WIDTH,
} from "@/games/bridges/ui/BridgesHowToPlayDialog/figure-size";
import { COMPACT_CELL_PX } from "@/games/bridges/ui/board/BridgesBoard";
import {
  BridgesFigure,
  type BridgesFigureChange,
} from "@/games/bridges/ui/board/BridgesFigure";
import { createBoardView } from "@/games/bridges/ui/board/board-geometry";
import { playBridgeMotion } from "@/games/bridges/ui/board/play-bridge-motion";
import { playClearWipe } from "@/games/bridges/ui/board/play-clear-wipe";
import { bridgesGroundDesign } from "@/games/bridges/ui/bridges-ground-design";
import { prefersReducedMotion } from "@/lib/motion";

/** 島の数字と並びを読む間を取る。 */
const GOAL_START_HOLD_MS = 800;

/** 板を1枚ずつ架ける間。板が渡り切ってから次の板を架ける長さにし、架けていく速さに見せる。 */
const GOAL_PLANK_INTERVAL_MS = 230;

const playScene = getPlaySceneAttributes(bridgesGroundDesign);
const { board, steps } = goalFigure;
const view = createBoardView(board);
const { edges } = getBridgesNetwork(board);

const planks = steps.flatMap(({ edge, count }) =>
  Array.from({ length: count }, (_, index) => ({
    edge,
    count: (index + 1) as BridgeCount,
  })),
);

function getBridgesAfter(plankCount: number): BridgeCount[] {
  const bridges = edges.map((): BridgeCount => 0);
  for (const { edge, count } of planks.slice(0, plankCount)) {
    bridges[edge] = count;
  }
  return bridges;
}

/** `plankCount` 枚目を架けた1手。 */
function getChange(plankCount: number): BridgesFigureChange {
  const { edge } = planks[plankCount - 1]!;
  const previousBridges = getBridgesAfter(plankCount - 1);
  return {
    id: plankCount,
    edge,
    previousCount: previousBridges[edge]!,
    previousIslandStatuses: listBridgesIslandStatuses(board, {
      bridges: previousBridges,
    }),
    preview: null,
  };
}

/** 盤面の下の操作要素が圧迫されないようにする。 */
const goalSideStyle = {
  "--bridges-goal-side": `min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px), ${BRIDGES_GOAL_CELL_MAX_PX * BRIDGES_GOAL_VIEW_WIDTH}px)`,
} as CSSProperties;

export function GoalPlayback() {
  const [plankCount, setPlankCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [settled, setSettled] = useState(false);
  const [side, setSide] = useState<number | null>(null);
  const figureRef = useRef<SVGSVGElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const bridges = getBridgesAfter(plankCount);
  const filled = plankCount === planks.length;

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

  // 見せ直すとsettledが戻るため、そこでタイマーを張り直す。
  useEffect(() => {
    if (settled) {
      return;
    }
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(
        window.setTimeout(() => {
          setPlankCount(planks.length);
          setSettled(true);
        }, GOAL_START_HOLD_MS),
      );
    } else {
      for (let next = 1; next <= planks.length; next += 1) {
        timers.push(
          window.setTimeout(
            () => setPlankCount(next),
            GOAL_START_HOLD_MS + (next - 1) * GOAL_PLANK_INTERVAL_MS,
          ),
        );
      }
      timers.push(
        window.setTimeout(
          () => setCelebrating(true),
          GOAL_START_HOLD_MS + planks.length * GOAL_PLANK_INTERVAL_MS,
        ),
      );
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [settled]);

  useLayoutEffect(() => {
    if (plankCount === 0 || settled) {
      return;
    }
    const { edge } = planks[plankCount - 1]!;
    const animations = playBridgeMotion(
      figureRef.current,
      view,
      edge,
      edges[edge]!.from,
    );
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [plankCount, settled]);

  const finishCelebration = useCallback(() => {
    setCelebrating(false);
    setSettled(true);
  }, []);

  useLayoutEffect(() => {
    if (!celebrating) {
      return;
    }
    return playClearWipe(figureRef.current, view, finishCelebration);
  }, [celebrating, finishCelebration]);

  function skipToGoal() {
    setPlankCount(planks.length);
    setCelebrating(false);
    setSettled(true);
  }

  function replay() {
    setPlankCount(0);
    setCelebrating(false);
    setSettled(false);
  }

  return (
    <div style={goalSideStyle}>
      <HowToPlayGoalFrame
        board={
          <div
            {...playScene}
            ref={boxRef}
            role="img"
            aria-label="ゴールの盤面"
            className="relative overflow-hidden"
            style={{
              ...playScene.style,
              width: "var(--bridges-goal-side)",
              height: "var(--bridges-goal-side)",
            }}
          >
            <BridgesFigure
              ref={figureRef}
              board={board}
              view={view}
              bridges={bridges}
              islandStatuses={listBridgesIslandStatuses(board, { bridges })}
              change={
                plankCount === 0 || settled ? null : getChange(plankCount)
              }
              lit={filled && (celebrating || settled)}
              compact={side !== null && side / view.width < COMPACT_CELL_PX}
            />
          </div>
        }
        skippable={!settled}
        skipLabel="架け終えた姿まで飛ばす"
        onSkip={skipToGoal}
        replayable={settled}
        onReplay={replay}
      />
    </div>
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  GOAL_PLANK_INTERVAL_MS,
  planks,
};
