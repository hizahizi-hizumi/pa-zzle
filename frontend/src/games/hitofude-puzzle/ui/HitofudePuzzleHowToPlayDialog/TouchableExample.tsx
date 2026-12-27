import { HowToPlayExample } from "@/components/HowToPlayExample";
import type { HitofudePuzzleExtensionRejection } from "@/games/hitofude-puzzle/puzzle/transitions";
import {
  findHitofudePuzzleExampleHintCell,
  getHitofudePuzzleExampleBoard,
  getHitofudePuzzleExamplePath,
  listHitofudePuzzleExampleCandidates,
  listHitofudePuzzleExampleRemainingCells,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/example-board";
import type { HitofudePuzzleHowToPlayExample } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/TouchableExample/HowToPlayBoard";
import { MoveCaption } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/TouchableExample/MoveCaption";
import { ShapeCaption } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/TouchableExample/ShapeCaption";
import { useTouchableExample } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/use-touchable-example";

export type TouchableExampleCaption =
  | { kind: "shape" }
  | { kind: "move"; rule: HitofudePuzzleExtensionRejection };

type TouchableExampleProps = {
  example: HitofudePuzzleHowToPlayExample;
  caption?: TouchableExampleCaption;
};

export function TouchableExample({ example, caption }: TouchableExampleProps) {
  const touchable = useTouchableExample(example);
  const { example: board } = touchable;
  const candidates =
    caption?.kind === "move"
      ? listHitofudePuzzleExampleCandidates(board, caption.rule)
      : undefined;
  const remainingShown =
    caption === undefined
      ? false
      : caption.kind === "shape"
        ? !touchable.solved
        : touchable.isDeadEnd;

  function renderCaption() {
    if (caption === undefined) {
      return undefined;
    }
    if (caption.kind === "shape") {
      return <ShapeCaption example={board} />;
    }
    return (
      <MoveCaption
        example={board}
        blockedMarkShown={touchable.blockedMarkCell !== null}
        candidates={candidates ?? []}
      />
    );
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayBoard
          board={getHitofudePuzzleExampleBoard(board)}
          path={getHitofudePuzzleExamplePath(board)}
          isDeadEnd={touchable.isDeadEnd}
          solved={touchable.solved}
          clearing={touchable.clearing}
          blockedMove={touchable.blockedMove}
          visibleColumns={example.visibleColumns}
          blockedMarkCell={touchable.blockedMarkCell}
          hintedCell={findHitofudePuzzleExampleHintCell(board)}
          candidates={candidates}
          remainingCells={
            remainingShown
              ? listHitofudePuzzleExampleRemainingCells(board)
              : undefined
          }
          onBeginStroke={touchable.beginStroke}
          onTraceStroke={touchable.traceStroke}
          onEndStroke={touchable.endStroke}
          onClearAnimationComplete={touchable.completeClearAnimation}
        />
      }
      caption={renderCaption()}
    />
  );
}
