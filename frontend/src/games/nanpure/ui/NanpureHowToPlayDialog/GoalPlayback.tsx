import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { RuleClearWipe } from "@/components/RuleClearWipe";
import type { NanpureBoard as NanpureBoardState } from "@/games/nanpure/puzzle/board";
import { NanpureBoard } from "@/games/nanpure/ui/board/NanpureBoard";
import { createNanpureExampleSession } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import { goalBoard } from "@/games/nanpure/ui/NanpureHowToPlayDialog/figure-boards";
import { nanpureGroundDesign } from "@/games/nanpure/ui/nanpure-ground-design";
import { prefersReducedMotion } from "@/lib/motion";

/** 最初からある数字の並びを読み取るための間を置く。 */
const GOAL_START_HOLD_MS = 700;

/** 本番の入力が続いて見える間合いにする。 */
const GOAL_ENTER_INTERVAL_MS = 45;

/** 最後に入れた数字を読み取ってから演出を見せる。 */
const GOAL_CLEAR_DELAY_MS = 180;

const noIndices: readonly number[] = [];

/** 高さ方向のコンテナがない場合、cqh は小さいビューポートの高さを基準にする。 */
const goalSizeClassName =
  "w-[calc(min(100cqw,var(--how-to-play-goal-board-max,100cqw),calc(100cqh-var(--nanpure-goal-reserved-block)-var(--how-to-play-goal-below,0px)))-1rem)]";

export function GoalPlayback() {
  const { clues, solution } = useMemo(
    () => createNanpureExampleSession(goalBoard).problem,
    [],
  );
  const enteredCellIndices = useMemo(
    () =>
      clues.flatMap((cell, cellIndex) => (cell === null ? [cellIndex] : [])),
    [clues],
  );
  const emptyNotes = useMemo(() => clues.map(() => []), [clues]);
  const [playCount, setPlayCount] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [settled, setSettled] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled) {
      return;
    }
    const total = enteredCellIndices.length;
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(
        window.setTimeout(() => {
          setRevealedCount(total);
          setSettled(true);
        }, GOAL_START_HOLD_MS),
      );
    } else {
      for (let count = 1; count <= total; count += 1) {
        timers.push(
          window.setTimeout(
            () => setRevealedCount(count),
            GOAL_START_HOLD_MS + count * GOAL_ENTER_INTERVAL_MS,
          ),
        );
      }
      timers.push(
        window.setTimeout(
          () => setCelebrating(true),
          GOAL_START_HOLD_MS +
            total * GOAL_ENTER_INTERVAL_MS +
            GOAL_CLEAR_DELAY_MS,
        ),
      );
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [playCount, enteredCellIndices, settled]);

  const finishCelebration = useCallback(() => {
    setCelebrating(false);
    setSettled(true);
  }, []);
  const filled = revealedCount === enteredCellIndices.length;
  const revealed = new Set(enteredCellIndices.slice(0, revealedCount));
  const board: NanpureBoardState = clues.map((cell, cellIndex) =>
    cell !== null || revealed.has(cellIndex)
      ? (solution[cellIndex] ?? null)
      : null,
  );

  function skipToGoal() {
    setRevealedCount(enteredCellIndices.length);
    setCelebrating(false);
    setSettled(true);
  }

  function replay() {
    setRevealedCount(0);
    setCelebrating(false);
    setSettled(false);
    setPlayCount((count) => count + 1);
  }

  return (
    <div
      style={
        {
          "--nanpure-goal-reserved-block": `${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px`,
        } as CSSProperties
      }
    >
      <HowToPlayGoalFrame
        board={
          <div role="img" aria-label="ゴールの盤面">
            {/* 盤面は本番の部品で描くが押せないので、マスのボタンを読み上げとフォーカスから外し、1枚の絵として名前で伝える。 */}
            <div
              {...getPlaySceneAttributes(nanpureGroundDesign)}
              aria-hidden="true"
              inert
              className="p-2"
            >
              <RuleClearWipe
                active={celebrating}
                cleared={settled}
                onComplete={finishCelebration}
              >
                {() => (
                  <NanpureBoard
                    board={board}
                    clues={clues}
                    notes={emptyNotes}
                    selectedCellIndex={null}
                    conflictCellIndices={noIndices}
                    mistakeCellIndices={noIndices}
                    sizeClassName={goalSizeClassName}
                    onSelectCell={ignoreSelection}
                  />
                )}
              </RuleClearWipe>
            </div>
          </div>
        }
        skippable={!settled}
        skipLabel="埋め終えた姿まで飛ばす"
        onSkip={skipToGoal}
        replayable={filled}
        onReplay={replay}
      />
    </div>
  );
}

function ignoreSelection() {}

export const _private = {
  GOAL_START_HOLD_MS,
  GOAL_ENTER_INTERVAL_MS,
  GOAL_CLEAR_DELAY_MS,
};
