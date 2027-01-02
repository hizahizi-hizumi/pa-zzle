import { interpretHolePress } from "@/games/rope-untangle/puzzle/hole-press";
import { isRopeUntangleCleared } from "@/games/rope-untangle/puzzle/rules";
import {
  coverRuleExample,
  goalFigure,
  goalMoves,
  moveOperationExample,
  moveRopeUntangleFigure,
  pinRuleExample,
  type RopeUntangleHowToPlayExample,
  solvedRuleExample,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";

/** 手がかりの穴を順に押したときの、押すたびの受け取り方と、終わりの図。 */
function followHints({ figure, hintHoles }: RopeUntangleHowToPlayExample) {
  let current = figure;
  let selectedHole: number | null = null;
  const pressTypes: string[] = [];
  for (const hole of hintHoles) {
    const press = interpretHolePress(
      current.board,
      current.ropes,
      selectedHole,
      hole,
    );
    pressTypes.push(press.type === "blocked" ? press.block.reason : press.type);
    if (press.type === "move-requested") {
      current = moveRopeUntangleFigure(current, [press.fromHole, hole]);
      selectedHole = null;
    } else if (press.type === "selected") {
      selectedHole = hole;
    }
  }
  return { pressTypes, cleared: isRopeUntangleCleared(current.ropes) };
}

test.each([
  [
    "上に乗っているロープをどける例",
    coverRuleExample,
    ["covered", "selected", "move-requested", "selected", "move-requested"],
  ],
  ["完成のルールの例", solvedRuleExample, ["selected", "move-requested"]],
  [
    "留めてある端の例",
    pinRuleExample,
    ["pinned", "selected", "move-requested"],
  ],
  ["動かし方の例", moveOperationExample, ["selected", "move-requested"]],
] as const)(
  "%sが、手がかりのとおりに押すと、教えることが順に起きてほどけること",
  (_, example, expected) => {
    const { pressTypes, cleared } = followHints(example);

    expect(pressTypes).toEqual(expected);
    expect(cleared).toBe(true);
  },
);

test("ゴールの図が、重なりのある盤から始まり、最後の手で初めて全部ほどけること", () => {
  let figure = goalFigure;
  const clearedStates = [isRopeUntangleCleared(figure.ropes)];
  for (const move of goalMoves) {
    figure = moveRopeUntangleFigure(figure, move);
    clearedStates.push(isRopeUntangleCleared(figure.ropes));
  }

  expect(clearedStates).toEqual([...goalMoves.map(() => false), true]);
});
