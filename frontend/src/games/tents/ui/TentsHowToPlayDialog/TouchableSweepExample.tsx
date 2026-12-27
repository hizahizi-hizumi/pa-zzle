import { HowToPlayExample } from "@/components/HowToPlayExample";
import { ExampleHint } from "@/games/tents/ui/TentsHowToPlayDialog/ExampleHint";
import {
  createTentsExampleState,
  findTentsExampleHint,
} from "@/games/tents/ui/TentsHowToPlayDialog/example-board";
import { sweepExample } from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/tents/ui/TentsHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/tents/ui/TentsHowToPlayDialog/use-touchable-example";

export function TouchableSweepExample() {
  const { state, operation, cycle, place, sweep, endSweep, cancelSweep } =
    useTouchableExample(() => createTentsExampleState(sweepExample));
  const hint = findTentsExampleHint(sweepExample, state);

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={state}
          size="example"
          sweepable
          operation={operation}
          overlay={
            hint === null ? null : <ExampleHint hint={hint} state={state} />
          }
          onCycleCell={cycle}
          onPlaceCell={place}
          onSweepGrass={sweep}
          onSweepEnd={endSweep}
          onSweepCancel={cancelSweep}
        />
      }
    />
  );
}
