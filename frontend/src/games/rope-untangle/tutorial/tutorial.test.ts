import {
  createProblemSeededRandom,
  pickProblemValue,
} from "@/games/problem-seed";
import {
  findRopeAtHole,
  listEmptyHoles,
  listRopeUntangleHoles,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import {
  findRopeEndBlock,
  isRopeUntangleCleared,
  listCoveringRopeIds,
  listUntangledRopeIds,
} from "@/games/rope-untangle/puzzle/rules";
import { moveRopeEnd } from "@/games/rope-untangle/puzzle/transitions";
import {
  findRopeUntangleTutorialHint,
  findRopeUntangleTutorialStuckHole,
  listRopeUntangleTutorialCandidateHoles,
  type RopeUntangleTutorialAction,
  type RopeUntangleTutorialBoardState,
  type RopeUntangleTutorialRuleId,
  ropeUntangleTutorial,
  ropeUntangleTutorialBoard,
} from "@/games/rope-untangle/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  RopeUntangleTutorialRuleId,
  RopeUntangleTutorialBoardState
>;

/** 手を引く手順の並び。 */
const STEP = { move: 0, pressCovered: 1, uncover: 2, untangle: 3, released: 4 };

const [movedRopeId, askedRopeId, upperRopeId] = [4, 2, 3];

function perform(
  progress: Progress,
  ...actions: readonly RopeUntangleTutorialAction[]
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(ropeUntangleTutorial, current, action),
    progress,
  );
}

function press(hole: number): RopeUntangleTutorialAction {
  return { type: "press", hole };
}

function drop(
  fromHole: number,
  toHole: number | null,
): RopeUntangleTutorialAction {
  return { type: "drop", fromHole, toHole };
}

function getRopes({ boardState }: Progress): RopeUntangleRopes {
  return boardState.ropes;
}

function createRopesKey(ropes: RopeUntangleRopes): string {
  return JSON.stringify(ropes.map(({ id, holes }) => [id, ...holes]));
}

function countCovering(progress: Progress, ropeId: number): number {
  const ropes = getRopes(progress);
  return listCoveringRopeIds(ropes, ropes.find(({ id }) => id === ropeId)!)
    .length;
}

function isUntangled(progress: Progress, ropeId: number): boolean {
  return listUntangledRopeIds(getRopes(progress)).includes(ropeId);
}

/** 盤が変わる手を1つ打った後の、すべての進み具合。 */
function listNextProgresses(progress: Progress): Progress[] {
  const ropes = getRopes(progress);
  return listRopeUntangleHoles(ropeUntangleTutorialBoard)
    .filter((hole) => findRopeAtHole(ropes, hole) !== null)
    .flatMap((fromHole) =>
      listEmptyHoles(ropeUntangleTutorialBoard, ropes).map((toHole) =>
        perform(progress, drop(fromHole, toHole)),
      ),
    )
    .filter((next) => getRopes(next) !== ropes);
}

/** その手順で着くすべての盤と、そこから次の手順へ進んだすべての盤。 */
function exploreStep(entries: readonly Progress[]) {
  const stepIndex = entries[0]!.stepIndex;
  const seen = new Set(entries.map((entry) => createRopesKey(getRopes(entry))));
  const staying = [...entries];
  const finished = new Map<string, Progress>();
  for (const progress of staying) {
    for (const next of listNextProgresses(progress)) {
      const key = createRopesKey(getRopes(next));
      if (next.stepIndex > stepIndex) {
        finished.set(key, next);
      } else if (!seen.has(key)) {
        seen.add(key);
        staying.push(next);
      }
    }
  }
  return { staying, finished: [...finished.values()] };
}

/** 重なりを、上に何も乗っていないロープを1回ずつ動かすだけで無くせるか。 */
function canClearByTopRopesOnly(ropes: RopeUntangleRopes): boolean {
  if (isRopeUntangleCleared(ropes)) {
    return true;
  }
  const freeHoles = ropes
    .filter((rope) => listCoveringRopeIds(ropes, rope).length === 0)
    .flatMap(({ holes }) => holes);
  return freeHoles.some((fromHole) =>
    listEmptyHoles(ropeUntangleTutorialBoard, ropes).some((toHole) =>
      isRopeUntangleCleared(
        moveRopeEnd(ropeUntangleTutorialBoard, ropes, fromHole, toHole)!,
      ),
    ),
  );
}

const playing = finishTutorialIntro(startTutorial(ropeUntangleTutorial));
const movedFirst = perform(playing, drop(3, 5));
const uncovering = perform(movedFirst, press(4));
const untangling = perform(uncovering, drop(1, 7));
const released = perform(untangling, drop(0, 3));
const clearingMoves = [drop(7, 0), drop(9, 1)];

const uncoverOutcomes = exploreStep([uncovering]);
const untangleOutcomes = exploreStep(uncoverOutcomes.finished);

describe("盤面", () => {
  test("始めの盤で、どのロープもほかのロープと重なっていること", () => {
    const untangledRopeIds = listUntangledRopeIds(getRopes(playing));

    expect(untangledRopeIds).toEqual([]);
  });

  test("ゴールの盤面が、どのロープも重ならず、手順のとおりに解いた盤と同じであること", () => {
    const goalRopes = ropeUntangleTutorial.goal().ropes;
    const solved = perform(released, ...clearingMoves);

    const listHoles = (ropes: RopeUntangleRopes) =>
      ropes.map(({ holes }) => holes.toSorted((a, b) => a - b).join("-"));

    expect(solved.phase).toBe("solved");
    expect(listHoles(goalRopes).toSorted()).toEqual(
      listHoles(getRopes(solved)).toSorted(),
    );
  });
});

describe("手を引く手順", () => {
  test("手順のとおりに進むと、ルールを順に伝えて手を離すこと", () => {
    const stages = [playing, movedFirst, uncovering, untangling, released].map(
      ({ stepIndex, earnedRuleIds }) => [stepIndex, earnedRuleIds.length],
    );

    expect(stages).toEqual([
      [STEP.move, 0],
      [STEP.pressCovered, 1],
      [STEP.uncover, 1],
      [STEP.untangle, 2],
      [STEP.released, 2],
    ]);
  });

  test("操作を教える手で、そのロープがほどけること", () => {
    const untangled = [playing, movedFirst].map((progress) =>
      isUntangled(progress, movedRopeId),
    );

    expect(untangled).toEqual([false, true]);
  });

  test("赤くするロープは、次の手順でどけるロープだけで、その上には何も乗っていないこと", () => {
    const block = findRopeEndBlock(
      ropeUntangleTutorialBoard,
      getRopes(movedFirst),
      4,
    );

    expect(block).toEqual({
      reason: "covered",
      coveringRopeIds: [upperRopeId],
    });
    expect(countCovering(movedFirst, upperRopeId)).toBe(0);
  });

  test.each([
    ["どける手順", uncoverOutcomes],
    ["重ならない穴へ動かす手順", untangleOutcomes],
  ] as const)(
    "%sの、どの盤にも、進む手と進まない手が2つずつはあること",
    (_, { staying }) => {
      const counts = staying.map((progress) => {
        const nexts = listNextProgresses(progress);
        const advancing = nexts.filter(
          ({ stepIndex }) => stepIndex > progress.stepIndex,
        ).length;
        return { advancing, others: nexts.length - advancing };
      });

      expect(
        Math.min(...counts.map(({ advancing }) => advancing)),
      ).toBeGreaterThanOrEqual(1);
      expect(counts[0]).toEqual({ advancing: 2, others: 2 });
      expect(
        Math.min(...counts.map(({ others }) => others)),
      ).toBeGreaterThanOrEqual(1);
    },
  );

  test("どうどけても、頼んだロープの上は空き、まだほかのロープの上に乗っていること", () => {
    const states = uncoverOutcomes.finished.map((progress) => [
      countCovering(progress, askedRopeId),
      isUntangled(progress, askedRopeId),
    ]);

    expect(states).toEqual(states.map(() => [0, false]));
  });

  test("どう動かしても、手を離した後に、じゃまなロープを先にどける手が残ること", () => {
    const withoutCover = untangleOutcomes.finished.filter((progress) =>
      canClearByTopRopesOnly(getRopes(progress)),
    );

    expect(untangleOutcomes.finished.length).toBeGreaterThan(1);
    expect(withoutCover).toEqual([]);
  });

  test("端を押してから穴を押しても、運んだときと同じ盤になること", () => {
    const pressed = perform(playing, press(3), press(5));

    expect(getRopes(pressed)).toEqual(getRopes(movedFirst));
    expect(pressed.stepIndex).toBe(STEP.pressCovered);
  });

  test.each([
    ["運ぶ手順で、別の穴へ運ぶ", playing, drop(3, 7)],
    ["運ぶ手順で、別の端を押す", playing, press(1)],
    ["運ぶ手順で、まだ教えていない、上に乗られた端を押す", playing, press(4)],
    ["押す手順で、別の端を押す", movedFirst, press(1)],
  ] as const)(
    "印の所のほかの操作では、何も変えないこと: %s",
    (_, progress, action) => {
      const ignored = perform(progress, action);

      expect(ignored).toBe(progress);
    },
  );
});

describe("進まなかった手", () => {
  function describeState(progress: Progress): string {
    return getTutorialMessage(ropeUntangleTutorial, progress, {
      entry: "home",
      violationSettled: true,
    }).headline;
  }

  const cases = [
    ["どける手順で、ほかのロープを運ぶ", uncovering, drop(5, 3), false],
    ["どける手順で、上に乗られた端を押す", uncovering, press(2), false],
    ["どける手順で、まだ上に乗る穴へ運ぶ", uncovering, drop(1, 3), true],
    ["動かす手順で、ほかのロープを押す", untangling, press(5), false],
    [
      "動かす手順で、ほかのロープと重なる穴へ運ぶ",
      untangling,
      drop(0, 1),
      true,
    ],
    ["手を離した後に、上に乗られた端を押す", released, press(2), false],
    ["手を離した後に、ふさがった穴へ運ぶ", released, drop(7, 2), false],
    ["手を離した後に、穴の無い所で離す", released, drop(7, null), false],
    ["手を離した後に、端を選ばずに空いた穴を押す", released, press(0), false],
  ] as const;

  test.each(cases)(
    "わけを一言で返し、本番で動く手だけを盤に残すこと: %s",
    (_, progress, action, expectedMoved) => {
      const next = perform(progress, action);

      expect(next.violated).toBe(true);
      expect(next.stepIndex).toBe(progress.stepIndex);
      expect(describeState(next)).not.toBe(describeState(progress));
      expect(getRopes(next) !== getRopes(progress)).toBe(expectedMoved);
    },
  );

  test("次に正しく動かすと、一言を元へ戻して先へ進むこと", () => {
    const next = perform(uncovering, press(2), drop(1, 7));

    expect(next.violated).toBe(false);
    expect(next.stepIndex).toBe(STEP.untangle);
  });
});

describe("listRopeUntangleTutorialCandidateHoles", () => {
  test.each([
    ["どける手順の始めは、自分で見つけさせる", uncovering, []],
    ["どける手順で外れた手を打った後", perform(uncovering, press(2)), [1, 11]],
    ["動かす手順", untangling, [0, 4]],
    ["動かす手順で端を選んだ後", perform(untangling, press(0)), []],
    ["手を離した後", released, []],
  ] as const)("動かすロープの両端を返すこと: %s", (_, progress, expected) => {
    const holes = listRopeUntangleTutorialCandidateHoles(
      getTutorialSituation(ropeUntangleTutorial, progress),
      progress.boardState,
    );

    expect(holes).toEqual(expected);
  });
});

describe("findRopeUntangleTutorialStuckHole", () => {
  test("手を選ばせる手順のどの盤からも、指すとおりに押せば次の手順へ進むこと", () => {
    const advanced = [
      ...uncoverOutcomes.staying,
      ...untangleOutcomes.staying,
    ].map((progress) => {
      let current = progress;
      for (let count = 0; count < 2; count += 1) {
        const hole = findRopeUntangleTutorialStuckHole(
          getTutorialSituation(ropeUntangleTutorial, current),
          current.boardState,
        );
        current = perform(current, press(hole!));
      }
      return current.stepIndex - progress.stepIndex;
    });

    expect(new Set(advanced)).toEqual(new Set([1]));
  });
});

describe("手を離した後", () => {
  test("端を選び、選びを外せること", () => {
    const selected = perform(released, press(7));
    const deselected = perform(selected, { type: "release" });

    expect(selected.boardState.selectedHole).toBe(7);
    expect(deselected.boardState.selectedHole).toBeNull();
    expect(getRopes(deselected)).toBe(getRopes(released));
  });

  test("でたらめに動かした盤からも、ヒントのとおりに動かし続ければ解けること", () => {
    const random = createProblemSeededRandom("rope-untangle:tutorial");
    const holes = listRopeUntangleHoles(ropeUntangleTutorialBoard);
    const phases = Array.from({ length: 10 }, () => {
      let progress = released;
      for (let count = 0; count < 30; count += 1) {
        const strayed = perform(
          progress,
          drop(
            pickProblemValue(holes, random),
            pickProblemValue(holes, random),
          ),
        );
        progress = strayed.phase === "playing" ? strayed : progress;
      }
      for (let count = 0; count < 30 && progress.phase === "playing"; ) {
        const hint = findRopeUntangleTutorialHint(progress.boardState)!;
        progress = perform(progress, drop(hint.fromHole, hint.toHole));
        count += 1;
      }
      return progress.phase;
    });

    expect(new Set(phases)).toEqual(new Set(["solved"]));
  });
});
