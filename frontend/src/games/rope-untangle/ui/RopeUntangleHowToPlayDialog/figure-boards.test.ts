import {
  pressPlayHole,
  type RopeUntangleBoardPlayState,
} from "@/games/rope-untangle/play/board-play-state";
import {
  findRopeEndBlock,
  isRopeUntangleCleared,
  listUntangledRopeIds,
} from "@/games/rope-untangle/puzzle/rules";
import { createRopeUntangleSession } from "@/games/rope-untangle/session/session";
import {
  carryOperationExample,
  coverRuleExample,
  goalFigure,
  goalMoves,
  moveRopeUntangleFigure,
  pinRuleExample,
  pressOperationExample,
  type RopeUntangleHowToPlayExample,
  remainingRuleExample,
  solvedRuleExample,
  topRuleExample,
  untangledRuleExample,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";

function describePress({
  notice,
  selectedHole,
}: RopeUntangleBoardPlayState): string {
  if (notice === null) {
    return selectedHole === null ? "none" : "selected";
  }
  return notice.type === "blocked" ? notice.block.reason : notice.type;
}

/** 手がかりの穴を順に押したときの、押すたびに起きることと、終わりの盤。 */
function followHint({
  figure: { board, ropes },
  hint,
}: RopeUntangleHowToPlayExample) {
  const start: RopeUntangleBoardPlayState = {
    session: createRopeUntangleSession({ board, initialRopes: ropes }, 0),
    progress: "playing",
    selectedHole: null,
    notice: null,
  };
  const holes = hint.gesture === "press" ? hint.holes : hint.move;
  const plays: RopeUntangleBoardPlayState[] = [];
  for (const [id, hole] of holes.entries()) {
    plays.push(pressPlayHole(plays.at(-1) ?? start, hole, 0, id));
  }
  const endRopes = plays.at(-1)!.session.puzzleState;
  return {
    events: plays.map(describePress),
    cleared: isRopeUntangleCleared(endRopes),
    untangledCounts: [ropes, endRopes].map(
      (shown) => listUntangledRopeIds(shown).length,
    ),
    /** 左右に渡したロープの端を、始めと終わりに動かせるか。 */
    movable: [ropes, endRopes].map(
      (shown) => findRopeEndBlock(board, shown, 7) === null,
    ),
  };
}

const oneMove = ["selected", "moved"];

test.each([
  ["上のロープをどける例", coverRuleExample, ["covered", ...oneMove], [0, 1]],
  ["上に乗る例", topRuleExample, oneMove, [0, 0]],
  ["完成の例", solvedRuleExample, oneMove, [1, 3]],
  ["色が変わる例", untangledRuleExample, oneMove, [1, 2]],
  ["ほどけたロープを動かす例", remainingRuleExample, oneMove, [1, 1]],
  ["留めてある端の例", pinRuleExample, ["pinned", ...oneMove], [0, 1]],
  ["運ぶ操作の例", carryOperationExample, oneMove, [0, 0]],
  ["押して動かす操作の例", pressOperationExample, oneMove, [0, 1]],
] as const)(
  "%sが、手がかりのとおりに操作すると、教えることが順に起きること",
  (_, example, expectedEvents, expectedCounts) => {
    const { events, untangledCounts } = followHint(example);

    expect(events).toEqual(expectedEvents);
    expect(untangledCounts).toEqual(expectedCounts);
  },
);

test("手がかりのとおりに操作して完成するのは、完成の例だけであること", () => {
  const cleared = [
    coverRuleExample,
    topRuleExample,
    solvedRuleExample,
    untangledRuleExample,
    remainingRuleExample,
    pinRuleExample,
    carryOperationExample,
    pressOperationExample,
  ].filter((example) => followHint(example).cleared);

  expect(cleared).toEqual([solvedRuleExample]);
});

test("左右に渡したロープが、上のロープをどけると動かせるようになり、上に乗られると動かせなくなること", () => {
  const [uncovered, covered] = [coverRuleExample, topRuleExample].map(
    (example) => followHint(example).movable,
  );

  expect(uncovered).toEqual([false, true]);
  expect(covered).toEqual([true, false]);
});

test("ゴールの図が、重なりのある盤から始まり、最後の手で初めて全部ほどけること", () => {
  const figures = [goalFigure];
  for (const move of goalMoves) {
    figures.push(moveRopeUntangleFigure(figures.at(-1)!, move));
  }

  const clearedStates = figures.map(({ ropes }) =>
    isRopeUntangleCleared(ropes),
  );

  expect(clearedStates).toEqual([...goalMoves.map(() => false), true]);
});
