import { HowToPlayCycleExample } from "@/components/HowToPlayCycleExample";
import type { LoopPuzzleEdgeState } from "@/games/loop-puzzle/puzzle/edge-state";
import type { LoopPuzzleCycleDirection } from "@/games/loop-puzzle/puzzle/transitions";
import {
  createCycleFrame,
  cycleExample,
  type LoopPuzzleCycleFigure,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayBoard";
import { HowToPlayEdgeFrame } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayEdgeFrame";
import { useTouchableExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/use-touchable-example";

type TouchableCycleExampleProps = {
  cycle: LoopPuzzleCycleFigure;
};

function getStateName(state: LoopPuzzleEdgeState | undefined): string {
  switch (state) {
    case "line":
      return "柵";
    case "cross":
      return "×";
    case null:
    case undefined:
      return "空白";
  }
}

const directionLeads = {
  forward: "押すたびに",
  backward: "右クリックでは",
} as const satisfies Record<LoopPuzzleCycleDirection, string>;

export function TouchableCycleExample({ cycle }: TouchableCycleExampleProps) {
  const { direction, states } = cycle;
  const touchable = useTouchableExample(cycleExample);
  const hintEdge = cycleExample.hintEdges[0] ?? 0;
  const shownEdge = touchable.pressedEdge ?? hintEdge;
  const currentFrame = states.indexOf(
    touchable.session.puzzleState[shownEdge] ?? null,
  );
  const names = states.map(getStateName);

  return (
    <HowToPlayCycleExample
      frameCount={states.length}
      renderFrame={(index, current) => (
        <HowToPlayEdgeFrame
          figure={createCycleFrame(states[index] ?? null)}
          label={names[index] ?? ""}
          current={current}
        />
      )}
      currentFrame={currentFrame}
      arrowDirection="right"
      returns
      label={`${directionLeads[direction]}${names.join("、")}の順に変わる。今は${names[currentFrame]}`}
      example={
        <HowToPlayBoard
          touchable={touchable}
          // 押すたびに次の姿へ進む手が続くので、手がかりは置いたままにする。
          hintEdge={hintEdge}
          hintDirection={direction}
        />
      }
    />
  );
}
