import { HowToPlayAlternationExample } from "@/components/HowToPlayAlternationExample";
import { pressButtonLeads } from "@/components/how-to-play-press-button";
import type { LoopPuzzleEdgeState } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  alternationExample,
  createAlternationFrame,
  type LoopPuzzleAlternationFigure,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayBoard";
import { HowToPlayEdgeFrame } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayEdgeFrame";
import { useTouchableExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/use-touchable-example";

type TouchableAlternationExampleProps = {
  alternation: LoopPuzzleAlternationFigure;
};

function getStateName(state: LoopPuzzleEdgeState): string {
  switch (state) {
    case "line":
      return "線";
    case "cross":
      return "×";
    case null:
      return "空白";
  }
}

export function TouchableAlternationExample({
  alternation,
}: TouchableAlternationExampleProps) {
  const { button, states } = alternation;
  const touchable = useTouchableExample(alternationExample);
  const hintEdge = alternationExample.hintEdges[0] ?? 0;
  const shownEdge = touchable.pressedEdge ?? hintEdge;
  const shownState = touchable.session.puzzleState[shownEdge] ?? null;
  const names = states.map(getStateName);

  return (
    <HowToPlayAlternationExample
      renderFrame={(index, current) => (
        <HowToPlayEdgeFrame
          figure={createAlternationFrame(states[index])}
          label={names[index] ?? ""}
          current={current}
        />
      )}
      // もう一方のボタンで押した姿は図に無いので、そのときはどの姿も示さない。
      currentFrame={states.indexOf(shownState)}
      label={`${pressButtonLeads[button]}${names.join("と")}が入れ替わる。今は${getStateName(shownState)}`}
      example={
        <HowToPlayBoard
          touchable={touchable}
          // 押すたびに次の姿へ進む手が続くので、手がかりは置いたままにする。
          hintEdge={hintEdge}
          hintButton={button}
        />
      }
    />
  );
}
