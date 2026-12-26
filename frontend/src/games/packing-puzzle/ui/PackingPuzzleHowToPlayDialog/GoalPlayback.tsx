import { useCallback, useEffect, useState } from "react";

import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import {
  describePackingPuzzleOperation,
  type PackingPuzzleAction,
  type PackingPuzzleOperation,
} from "@/games/packing-puzzle/play/operation";
import {
  createInitialPackingPuzzleState,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import {
  dropPackingPuzzlePiece,
  tapPackingPuzzlePiece,
} from "@/games/packing-puzzle/puzzle/transitions";
import { listTrayOrder } from "@/games/packing-puzzle/ui/board/board-geometry";
import { useLidClosing } from "@/games/packing-puzzle/ui/board/clear/use-lid-closing";
import { PackingPuzzleBoard } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard";
import { goalFigure } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";
import {
  getPackingPuzzleFigureBoxAttributes,
  getPackingPuzzleGoalCellStyle,
  packingPuzzleGoalGroundAttributes,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-size";
import type { GameProgress } from "@/games/play";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 900;
/** 回した向きを見せてから次へ進む間。 */
const GOAL_TURN_INTERVAL_MS = 380;
const GOAL_PLACE_DURATION_MS = 360;
const GOAL_PLACE_INTERVAL_MS = 760;

const { board, solution } = goalFigure;

/** ピースごとに、答えの向きまで回してから運ぶ。 */
const goalActions: readonly PackingPuzzleAction[] = listTrayOrder(
  board.pieces,
).flatMap((pieceIndex) => {
  const { rotation, position } = solution[pieceIndex]!;
  return [
    ...Array.from(
      { length: rotation },
      (): PackingPuzzleAction => ({ type: "tap", pieceIndex }),
    ),
    { type: "drop", pieceIndex, position },
  ];
});

type GoalScene = {
  puzzleState: PackingPuzzleState;
  operation: PackingPuzzleOperation | null;
};

function performGoalAction(
  { puzzleState }: GoalScene,
  action: PackingPuzzleAction,
  id: number,
): GoalScene {
  const detail = describePackingPuzzleOperation(board, puzzleState, action);
  return {
    puzzleState:
      action.type === "tap"
        ? tapPackingPuzzlePiece(board, puzzleState, action.pieceIndex)
        : dropPackingPuzzlePiece(
            board,
            puzzleState,
            action.pieceIndex,
            action.position,
          ),
    operation: detail === null ? null : { ...detail, id },
  };
}

function listGoalScenes(): GoalScene[] {
  let scene: GoalScene = {
    puzzleState: createInitialPackingPuzzleState(board),
    operation: null,
  };
  return [
    scene,
    ...goalActions.map((action, index) => {
      scene = performGoalAction(scene, action, index + 1);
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
  return goalActions[sceneIndex - 1]!.type === "tap"
    ? GOAL_TURN_INTERVAL_MS
    : GOAL_PLACE_INTERVAL_MS;
}

const goalBoxAttributes = getPackingPuzzleFigureBoxAttributes(board);
const goalCellStyle = getPackingPuzzleGoalCellStyle(
  board,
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
      if (reduced) {
        setSceneIndex(lastSceneIndex);
        setProgress("clearing");
        return;
      }
      setSceneIndex(sceneIndex + 1);
      if (sceneIndex + 1 === lastSceneIndex) {
        setProgress("clearing");
      }
    }, getSceneDurationMs(sceneIndex));
    return () => window.clearTimeout(timer);
  }, [sceneIndex, progress]);

  const settle = useCallback(() => setProgress("result"), []);
  const lidClosing = useLidClosing(progress === "clearing", settle);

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
    <div style={goalCellStyle}>
      <HowToPlayGoalFrame
        board={
          <div {...packingPuzzleGoalGroundAttributes}>
            <div
              role="img"
              aria-label="ゴールの盤面"
              inert
              className="isolate"
              {...goalBoxAttributes}
            >
              <PackingPuzzleBoard
                key={boardKey}
                board={board}
                puzzleState={puzzleState}
                operation={operation}
                interactionDisabled
                // 蓋を閉めたままにすると詰め終わった姿が見えないので、閉まるのを見せ終えたら中身を見せる。
                lid={lidClosing ? "closing" : "open"}
                embedded
                placeDurationMs={GOAL_PLACE_DURATION_MS}
                onTapPiece={ignoreBoardOperation}
                onDropPiece={ignoreBoardOperation}
              />
            </div>
          </div>
        }
        skippable={!settled}
        skipLabel="詰め終わった姿まで飛ばす"
        onSkip={skipToGoal}
        replayable={settled}
        onReplay={replay}
      />
    </div>
  );
}

export const _private = { goalScenes, getSceneDurationMs };
