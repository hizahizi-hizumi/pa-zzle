import { useCallback, useEffect, useState } from "react";
import { useClearHold } from "@/components/clear-hold";
import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import type { GameProgress } from "@/games/play";
import { getPlacedTangramPolygon } from "@/games/tangram/puzzle/board";
import {
  countTangramTurns,
  flipTangramOrientation,
  getTangramPolygonCenter,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";
import type { TangramAction } from "@/games/tangram/puzzle/transitions";
import { tangramClearHold } from "@/games/tangram/ui/board/clear/clear-timing";
import { solvedViewByProgress } from "@/games/tangram/ui/board/clear/solved-view";
import { TangramBoard } from "@/games/tangram/ui/board/TangramBoard";
import {
  actOnTangramExample,
  createTangramExampleBoard,
  type TangramExampleBoard,
} from "@/games/tangram/ui/TangramHowToPlayDialog/example-board";
import { goalFigure } from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";
import {
  getTangramFigureBoxAttributes,
  getTangramGoalLegStyle,
  tangramGoalGroundAttributes,
} from "@/games/tangram/ui/TangramHowToPlayDialog/figure-size";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 900;
/** 変えた向きを見せてから次へ進む間。 */
const GOAL_TURN_INTERVAL_MS = 380;
const GOAL_PLACE_INTERVAL_MS = 620;

const { board, state, solution, handPieces } = goalFigure;

/** ピースごとに、答えの向きまで裏返すか回すかしてから運ぶ。 */
const goalActions: readonly TangramAction[] = tangramPieces.flatMap(
  (kind, pieceIndex) => {
    const solved = solution[pieceIndex]!;
    const flips = state[pieceIndex]!.flipped !== solved.flipped;
    const { turn } = flips
      ? flipTangramOrientation(kind, state[pieceIndex]!)
      : state[pieceIndex]!;
    const turnCount = countTangramTurns(kind);
    return [
      ...(flips ? [{ type: "flip", pieceIndex } as const] : []),
      ...Array.from(
        { length: (solved.turn - turn + turnCount) % turnCount },
        () => ({ type: "tap", pieceIndex }) as const,
      ),
      {
        type: "drop",
        pieceIndex,
        center: getTangramPolygonCenter(
          getPlacedTangramPolygon(solution, pieceIndex)!,
        ),
      } as const,
    ];
  },
);

function listGoalScenes(): TangramExampleBoard[] {
  let scene = createTangramExampleBoard({ state });
  return [
    scene,
    ...goalActions.map((action) => {
      scene = actOnTangramExample(scene, goalFigure, action);
      return scene;
    }),
  ];
}

const goalScenes = listGoalScenes();
const lastSceneIndex = goalScenes.length - 1;

/** その場面を見せ始めてから、次の手を打つまで。 */
function getSceneDurationMs(sceneIndex: number): number {
  if (sceneIndex === 0) {
    return GOAL_START_HOLD_MS;
  }
  return goalActions[sceneIndex - 1]!.type === "drop"
    ? GOAL_PLACE_INTERVAL_MS
    : GOAL_TURN_INTERVAL_MS;
}

const goalBoxAttributes = getTangramFigureBoxAttributes({ board, handPieces });
const goalLegStyle = getTangramGoalLegStyle(
  { board, handPieces },
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
);

function ignoreBoardOperation() {}

export function GoalPlayback() {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [progress, setProgress] = useState<GameProgress>("playing");
  // 飛ばしたときと見せ直すときに、途中の姿からの動きを流さないよう、盤面を作り直す。
  const [boardKey, setBoardKey] = useState(0);
  const settled = progress === "result";

  useEffect(() => {
    if (progress !== "playing") {
      return;
    }
    const reduced = prefersReducedMotion();
    const timer = window.setTimeout(() => {
      const nextIndex = reduced ? lastSceneIndex : sceneIndex + 1;
      setSceneIndex(nextIndex);
      if (nextIndex === lastSceneIndex) {
        setProgress("clearing");
      }
    }, getSceneDurationMs(sceneIndex));
    return () => window.clearTimeout(timer);
  }, [sceneIndex, progress]);

  const settle = useCallback(() => setProgress("result"), []);
  useClearHold(progress === "clearing", tangramClearHold, settle);

  function skipToGoal() {
    setSceneIndex(lastSceneIndex);
    setProgress("result");
    setBoardKey(boardKey + 1);
  }

  function replay() {
    setSceneIndex(0);
    setProgress("playing");
    setBoardKey(boardKey + 1);
  }

  const { puzzleState, operation } = goalScenes[sceneIndex]!;
  return (
    <div style={goalLegStyle}>
      <HowToPlayGoalFrame
        board={
          <div {...tangramGoalGroundAttributes}>
            <div
              role="img"
              aria-label="ゴールの盤面"
              inert
              className="isolate"
              {...goalBoxAttributes}
            >
              <TangramBoard
                key={boardKey}
                board={board}
                puzzleState={puzzleState}
                operation={operation}
                // 押せない図でも、裏返すボタンをプレイ中と同じ見た目にする。
                interactionDisabled={false}
                solvedView={solvedViewByProgress[progress]}
                handPieces={handPieces}
                embedded
                onTapPiece={ignoreBoardOperation}
                onFlipPiece={ignoreBoardOperation}
                onDropPiece={ignoreBoardOperation}
              />
            </div>
          </div>
        }
        skippable={!settled}
        skipLabel="埋め終わった姿まで飛ばす"
        onSkip={skipToGoal}
        replayable={settled}
        onReplay={replay}
      />
    </div>
  );
}

export const _private = { goalScenes, getSceneDurationMs };
