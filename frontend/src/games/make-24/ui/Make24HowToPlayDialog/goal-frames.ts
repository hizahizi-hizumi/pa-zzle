import {
  createMake24CombinationOperation,
  type Make24Operation,
  type Make24Press,
  type Make24Selection,
  pressMake24Card,
  pressMake24Operator,
  selectCombinedMake24Card,
} from "@/games/make-24/play/press";
import type { Make24Cards } from "@/games/make-24/puzzle/cards";
import {
  combineMake24Cards,
  type Make24Combination,
} from "@/games/make-24/puzzle/transitions";
import {
  goalMoves,
  goalStartCards,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";

export type Make24GoalFrame = {
  cards: Make24Cards;
  selection: Make24Selection | null;
  operation: Make24Operation | null;
};

function press(frame: Make24GoalFrame, pressed: Make24Press): Make24GoalFrame {
  if (pressed.type === "select") {
    return { ...frame, selection: pressed.selection };
  }
  if (pressed.type === "refuse") {
    return frame;
  }
  const { combination } = pressed;
  const result = combineMake24Cards(frame.cards, combination);
  return result.status === "combined"
    ? {
        cards: result.cards,
        selection: selectCombinedMake24Card(
          result.cards,
          combination.secondIndex,
        ),
        operation: createMake24CombinationOperation(
          (frame.operation?.id ?? 0) + 1,
          frame.cards,
          combination,
          result.status,
        ),
      }
    : frame;
}

/** 1手を打つときに順に押した後の姿。前の手でできた数を続けて使うときは、選ばれているので押さない。 */
function listMoveFrames(
  start: Make24GoalFrame,
  { firstIndex, operator, secondIndex }: Make24Combination,
): Make24GoalFrame[] {
  const first =
    start.selection?.cardIndex === firstIndex
      ? start
      : press(start, pressMake24Card(start.cards, start.selection, firstIndex));
  const withOperator = press(
    first,
    pressMake24Operator(first.cards, first.selection, operator),
  );
  const combined = press(
    withOperator,
    pressMake24Card(withOperator.cards, withOperator.selection, secondIndex),
  );
  return [...(first === start ? [] : [first]), withOperator, combined];
}

function listGoalFrames(): Make24GoalFrame[] {
  let last: Make24GoalFrame = {
    cards: goalStartCards,
    selection: null,
    operation: null,
  };
  const frames = [last];
  for (const move of goalMoves) {
    const moveFrames = listMoveFrames(last, move);
    frames.push(...moveFrames);
    last = moveFrames.at(-1) ?? last;
  }
  return frames;
}

/** 始まりの4つの数から、1回押すごとの姿。 */
export const goalFrames: readonly Make24GoalFrame[] = listGoalFrames();
