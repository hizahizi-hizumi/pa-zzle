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
import { animateLineConnectNotice } from "@/games/line-connect/ui/board/animate-notice";
import { playLineConnectClear } from "@/games/line-connect/ui/board/clear/play-line-clear";
import { getLineConnectClothMargin } from "@/games/line-connect/ui/board/figure-geometry";
import { LineConnectFigure } from "@/games/line-connect/ui/board/LineConnectFigure";
import { goalFigure } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import { getLineConnectFigureStyle } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-size";
import { listLineConnectGoalFrames } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/goal-frames";
import { lineConnectGroundDesign } from "@/games/line-connect/ui/line-connect-ground-design";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 700;
const GOAL_EXTEND_INTERVAL_MS = 65;
/** 1本つながったことを見てから、次の線へ目を移せる間。 */
const GOAL_CONNECTED_HOLD_MS = 420;

type GoalPhase = "drawing" | "celebrating" | "settled";

const { board, routes } = goalFigure;
const frames = listLineConnectGoalFrames(board, routes);
const lastStep = frames.length - 1;

const scene = getPlaySceneAttributes(lineConnectGroundDesign);

/** 布の縁の外に見せる、布を置く台の幅。 */
const GROUND_PADDING_PX = 8;

// 布は盤面の外へはみ出すので、その分も台の余白に取る。
const clothMargin = getLineConnectClothMargin(board);
const goalFrameStyle = {
  ...scene.style,
  padding: `calc(var(--line-connect-figure-cell) * ${clothMargin} + ${GROUND_PADDING_PX}px)`,
  "--line-connect-figure-cell": `min(calc((min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${GROUND_PADDING_PX * 2}px) / ${board.width + clothMargin * 2}), 56px)`,
} as CSSProperties;

function getHoldMs(step: number): number {
  if (step === 0) {
    return GOAL_START_HOLD_MS;
  }
  return frames[step]!.notice === null
    ? GOAL_EXTEND_INTERVAL_MS
    : GOAL_CONNECTED_HOLD_MS;
}

/** 線を1本ずつ引いて全部のマスを埋め、本番と同じクリア演出で終える。 */
export function GoalPlayback() {
  const figureRef = useRef<SVGSVGElement>(null);
  const [phase, setPhase] = useState<GoalPhase>("drawing");
  const [step, setStep] = useState(0);
  const { lines, heldHead, notice } = frames[step]!;

  useEffect(() => {
    if (phase !== "drawing") {
      return;
    }
    const timer = window.setTimeout(() => {
      if (prefersReducedMotion()) {
        setStep(lastStep);
        setPhase("settled");
      } else if (step < lastStep) {
        setStep(step + 1);
      } else {
        setPhase("celebrating");
      }
    }, getHoldMs(step));
    return () => window.clearTimeout(timer);
  }, [phase, step]);

  useLayoutEffect(() => {
    if (phase === "drawing" && notice !== null) {
      animateLineConnectNotice(figureRef.current, notice);
    }
  }, [phase, notice]);

  const settle = useCallback(() => {
    setStep(lastStep);
    setPhase("settled");
  }, []);

  // 仕上がった姿を1コマ先に見せないよう、描かれる前に動かし始める。
  useLayoutEffect(() => {
    if (phase !== "celebrating") {
      return;
    }
    return playLineConnectClear(figureRef.current, settle).cancel;
  }, [phase, settle]);

  function replay() {
    setStep(0);
    setPhase("drawing");
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div
          {...scene}
          role="img"
          aria-label="ゴールの盤面"
          className="rounded-lg bg-play-ground"
          style={goalFrameStyle}
        >
          <div className="relative" style={getLineConnectFigureStyle(board)}>
            <LineConnectFigure
              ref={figureRef}
              board={board}
              lines={lines}
              heldHead={heldHead}
              solved={phase !== "drawing"}
            />
          </div>
        </div>
      }
      skippable={phase !== "settled"}
      skipLabel="つなぎ終えた姿まで飛ばす"
      onSkip={settle}
      replayable={phase === "settled"}
      onReplay={replay}
    />
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  GOAL_EXTEND_INTERVAL_MS,
  GOAL_CONNECTED_HOLD_MS,
};
