import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  findBridgesExampleHint,
  getBridgesExampleIslandStatuses,
  listBridgesExampleCandidates,
} from "@/games/bridges/ui/BridgesHowToPlayDialog/example-board";
import type { BridgesHowToPlayExample } from "@/games/bridges/ui/BridgesHowToPlayDialog/figure-boards";
import { ConnectionCaption } from "@/games/bridges/ui/BridgesHowToPlayDialog/TouchableExample/ConnectionCaption";
import { CountCaption } from "@/games/bridges/ui/BridgesHowToPlayDialog/TouchableExample/CountCaption";
import { CrossingCaption } from "@/games/bridges/ui/BridgesHowToPlayDialog/TouchableExample/CrossingCaption";
import { ExampleBoard } from "@/games/bridges/ui/BridgesHowToPlayDialog/TouchableExample/ExampleBoard";
import { useTouchableExample } from "@/games/bridges/ui/BridgesHowToPlayDialog/use-touchable-example";

export type BridgesTouchableExampleCaption =
  | "count"
  | "connection"
  | "crossing";

type TouchableExampleProps = {
  example: BridgesHowToPlayExample;
  caption?: BridgesTouchableExampleCaption;
};

export function TouchableExample({ example, caption }: TouchableExampleProps) {
  const touchable = useTouchableExample(example);
  const { example: board } = touchable;
  const candidates =
    caption === "crossing" ? listBridgesExampleCandidates(board) : [];

  function renderCaption() {
    switch (caption) {
      case undefined:
        return undefined;
      case "count":
        return <CountCaption example={board} />;
      case "connection":
        return <ConnectionCaption example={board} />;
      case "crossing":
        return <CrossingCaption example={board} candidates={candidates} />;
    }
  }

  return (
    <HowToPlayExample
      figure={
        <ExampleBoard
          board={board.definition.board}
          bridges={board.bridges}
          islandStatuses={getBridgesExampleIslandStatuses(board)}
          edgeNotice={board.edgeNotice}
          clearing={touchable.clearing}
          solved={touchable.solved}
          hint={findBridgesExampleHint(board)}
          selectedIsland={board.selectedIsland}
          candidates={candidates.filter(
            ({ edge }) => edge !== touchable.blockedReactionEdge,
          )}
          onCycleEdge={touchable.cycleEdge}
          onSelectIsland={touchable.selectIsland}
          onShowCandidates={touchable.showCandidates}
          onMissPress={touchable.missPress}
          onClearAnimationComplete={touchable.completeClearAnimation}
        />
      }
      caption={renderCaption()}
    />
  );
}
