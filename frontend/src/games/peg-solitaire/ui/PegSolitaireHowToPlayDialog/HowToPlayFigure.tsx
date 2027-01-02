import type { CSSProperties, ReactNode } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayTraceHint } from "@/components/HowToPlayTraceHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { PegSolitaireOperation } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import type { PegSolitaireBoard as PegSolitaireBoardShape } from "@/games/peg-solitaire/puzzle/board";
import type { PegSolitaireAction } from "@/games/peg-solitaire/puzzle/board-operation";
import { PegSolitaireBoard } from "@/games/peg-solitaire/ui/board/PegSolitaireBoard";
import type { PegSolitaireFigure } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/figure-boards";
import { pegSolitaireGroundDesign } from "@/games/peg-solitaire/ui/peg-solitaire-ground-design";
import { cn } from "@/lib/utils";

type HowToPlayFigureSize = "example" | "goal";

type HowToPlayFigureProps = {
  figure: PegSolitaireFigure;
  size: HowToPlayFigureSize;
  hintAction?: PegSolitaireAction | null;
  operation?: PegSolitaireOperation | null;
  /** 渡さなければ、操作できない図として描く。 */
  onOperate?: (action: PegSolitaireAction) => void;
};

const GOAL_GROUND_PADDING_PX = 12;

const figureClassNames = {
  example:
    "[--peg-solitaire-figure-interval:48px] lg:[--peg-solitaire-figure-interval:64px]",
  // 広い画面では、ペグを例のペグと同じ物に見える大きさまでにとどめる。
  goal: "box-content lg:[--peg-solitaire-goal-interval-max:72px]",
} as const satisfies Record<HowToPlayFigureSize, string>;

function getFigureStyle(
  size: HowToPlayFigureSize,
  { rowCount, columnCount }: PegSolitaireBoardShape,
): CSSProperties {
  return {
    aspectRatio: `${columnCount} / ${rowCount}`,
    ...(size === "goal"
      ? {
          width: `min(min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${GOAL_GROUND_PADDING_PX * 2}px, ${columnCount} * var(--peg-solitaire-goal-interval-max, 100cqw))`,
          padding: GOAL_GROUND_PADDING_PX,
        }
      : {
          width: `calc(${columnCount} * var(--peg-solitaire-figure-interval))`,
        }),
  };
}

function ignoreOperation() {}

function createHint(
  action: PegSolitaireAction,
): readonly [holeIndex: number, hint: ReactNode] {
  return action.type === "press"
    ? [
        action.holeIndex,
        <HowToPlayPressHint
          key="hint"
          frame="inside"
          outline="round"
          pointer="inside-corner"
        />,
      ]
    : [
        action.from,
        // 引く例の盤は1行で、ペグを右へ引く。元の穴から跳び先の穴までの3つ分を囲む。
        <span
          key="hint"
          className="pointer-events-none absolute inset-y-0 left-0 w-[300%] [container-type:size]"
        >
          <HowToPlayTraceHint direction="right" />
        </span>,
      ];
}

export function HowToPlayFigure({
  figure: { board, state },
  size,
  hintAction = null,
  operation = null,
  onOperate,
}: HowToPlayFigureProps) {
  const scene = getPlaySceneAttributes(pegSolitaireGroundDesign);
  return (
    <div
      {...scene}
      className={cn("shrink-0", figureClassNames[size])}
      style={{ ...scene.style, ...getFigureStyle(size, board) }}
    >
      <PegSolitaireBoard
        board={board}
        pegs={state.pegs}
        selectedHoleIndex={state.selectedHoleIndex}
        operation={operation}
        interactionDisabled={onOperate === undefined}
        embedded
        holeOverlays={
          hintAction === null ? undefined : new Map([createHint(hintAction)])
        }
        onOperate={onOperate ?? ignoreOperation}
      />
    </div>
  );
}
