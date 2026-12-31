import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import { getBridgesNetwork } from "@/games/bridges/puzzle/board";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { goalFigure } from "@/games/bridges/ui/BridgesHowToPlayDialog/figure-boards";
import { GoalFigure } from "@/games/bridges/ui/BridgesHowToPlayDialog/GoalPlayback/GoalFigure";

const { board, steps } = goalFigure;
const startBridges = getBridgesNetwork(board).edges.map((): BridgeCount => 0);
const goalBridges = startBridges.map(
  (none, edge) => steps.find((step) => step.edge === edge)?.count ?? none,
);

export function GoalPlayback() {
  return (
    <HowToPlayGoalCrossFade
      start={<GoalFigure bridges={startBridges} lit={false} />}
      goal={<GoalFigure bridges={goalBridges} lit />}
      skipLabel="架け終えた姿まで飛ばす"
    />
  );
}
