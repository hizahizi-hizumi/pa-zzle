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
  doRopesCross,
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

/** 最初に動かすロープと、その下になるロープ。 */
const [upperRopeId, lowerRopeId] = [2, 3];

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

/** ヒントのとおりに動かし続けた後。 */
function followHints(progress: Progress): Progress {
  let current = progress;
  for (let count = 0; count < 10 && current.phase === "playing"; count += 1) {
    const hint = findRopeUntangleTutorialHint(current.boardState)!;
    current = perform(current, drop(hint.fromHole, hint.toHole));
  }
  return current;
}

const playing = finishTutorialIntro(startTutorial(ropeUntangleTutorial));
const movedFirst = perform(playing, drop(2, 5));
const uncovering = perform(movedFirst, press(3));
const untangling = perform(uncovering, drop(8, 6));
const released = perform(untangling, drop(7, 2));
const clearingMoves = [drop(11, 7), drop(1, 11)];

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
      [STEP.uncover, 2],
      [STEP.untangle, 2],
      [STEP.released, 2],
    ]);
  });

  test("操作を教える手の行き先が、ゴールの盤面でもそのロープの端のある穴であること", () => {
    const goalRope = findRopeAtHole(ropeUntangleTutorial.goal().ropes, 5);

    const movedRope = findRopeAtHole(getRopes(untangling), 5);

    expect(goalRope?.holes).toEqual(expect.arrayContaining([5, 6]));
    expect(movedRope?.holes).toEqual(expect.arrayContaining([5, 6]));
  });

  describe("動かしたロープがいちばん上に乗るルール", () => {
    test("動かす前は、次に押すロープのほうが並びの上にあり、2本は重ならず、どちらも動かせること", () => {
      const ropes = getRopes(playing);

      const [upper, lower] = [upperRopeId, lowerRopeId].map(
        (ropeId) => ropes.find(({ id }) => id === ropeId)!,
      );

      expect(ropes.indexOf(lower!)).toBeGreaterThan(ropes.indexOf(upper!));
      expect(doRopesCross(lower!, upper!)).toBe(false);
      expect(
        [upperRopeId, lowerRopeId].map((id) => countCovering(playing, id)),
      ).toEqual([0, 0]);
    });

    test("動かすと、次に押すロープの上に乗り、そのロープだけが動かせなくしていること", () => {
      const block = findRopeEndBlock(
        ropeUntangleTutorialBoard,
        getRopes(movedFirst),
        3,
      );

      expect(block).toEqual({
        reason: "covered",
        coveringRopeIds: [upperRopeId],
      });
      expect(countCovering(movedFirst, upperRopeId)).toBe(0);
    });
  });

  test.each([
    ["どける手順", uncoverOutcomes],
    ["重ならない穴へ動かす手順", untangleOutcomes],
  ] as const)(
    "%sの、始めの盤には進む手と進まない手が2つずつあり、外れた手を打った後の盤にも1つずつはあること",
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
      countCovering(progress, lowerRopeId),
      isUntangled(progress, lowerRopeId),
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
    const pressed = perform(playing, press(2), press(5));

    expect(getRopes(pressed)).toEqual(getRopes(movedFirst));
    expect(pressed.stepIndex).toBe(STEP.pressCovered);
  });

  test.each([
    ["運ぶ手順で、別の穴へ運ぶ", playing, drop(2, 6)],
    ["運ぶ手順で、別の端を押す", playing, press(9)],
    ["運ぶ手順で、まだ教えていない、上に乗られた端を押す", playing, press(0)],
    ["押す手順で、上に何も乗っていない端を押す", movedFirst, press(9)],
  ] as const)(
    "印の所のほかの操作では、何も変えないこと: %s",
    (_, progress, action) => {
      const ignored = perform(progress, action);

      expect(ignored).toBe(progress);
    },
  );
});

describe("上に乗られた端を押す手順", () => {
  test.each([
    ["指している端", 3, STEP.uncover],
    ["同じロープの反対の端", 7, STEP.uncover],
    ["ほかのロープの端", 0, STEP.pressCovered],
  ] as const)(
    "%sを押すと、乗っているロープを赤くすること",
    (_, hole, expectedStepIndex) => {
      const pressed = perform(movedFirst, press(hole));

      expect(pressed.boardState.reaction).toMatchObject({
        type: "blocked",
        hole,
      });
      expect(pressed.violated).toBe(false);
      expect(pressed.stepIndex).toBe(expectedStepIndex);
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

  const askedRope = "先に印の付いたロープの端を動かします";
  const notEmptyHole = "空いた穴の上で離すと\nロープの端をその穴へ動かせます";
  const covered = "今押したロープの上には\nほかのロープが乗っています";

  const cases = [
    ["どける手順で、ほかのロープを運ぶ", uncovering, drop(11, 2), askedRope],
    [
      "どける手順で、ほかのロープを穴の無い所で離す",
      uncovering,
      drop(11, null),
      askedRope,
    ],
    [
      "どける手順で、ほかのロープをふさがった穴で離す",
      uncovering,
      drop(11, 0),
      askedRope,
    ],
    [
      "どける手順で、頼んだロープを穴の無い所で離す",
      uncovering,
      drop(8, null),
      notEmptyHole,
    ],
    ["どける手順で、上に乗られた端を押す", uncovering, press(0), covered],
    ["動かす手順で、ほかのロープを押す", untangling, press(9), askedRope],
    [
      "動かす手順で、ほかのロープを穴の無い所で離す",
      untangling,
      drop(11, null),
      askedRope,
    ],
    ["手を離した後に、上に乗られた端を押す", released, press(1), covered],
    ["手を離した後に、ふさがった穴へ運ぶ", released, drop(11, 0), notEmptyHole],
    [
      "手を離した後に、穴の無い所で離す",
      released,
      drop(11, null),
      notEmptyHole,
    ],
    [
      "手を離した後に、端を選ばずに空いた穴を押す",
      released,
      press(7),
      "先にロープの端を押して選びます",
    ],
  ] as const;

  test.each(cases)(
    "盤を変えずに、わけを一言で返すこと: %s",
    (_, progress, action, expectedHeadline) => {
      const next = perform(progress, action);

      const headline = describeState(next);

      expect(headline).toBe(expectedHeadline);
      expect(next.stepIndex).toBe(progress.stepIndex);
      expect(getRopes(next)).toBe(getRopes(progress));
    },
  );

  test.each([
    [
      "どける手順で、まだ上に乗る穴へ運ぶ",
      uncovering,
      drop(5, 6),
      "このロープはまだ\nさっき押したロープの上に乗っています",
    ],
    [
      "動かす手順で、ほかのロープと重なる穴へ運ぶ",
      untangling,
      drop(3, 2),
      "動かしたロープが\nほかのロープの上に乗りました",
    ],
  ] as const)(
    "本番で動く手は盤に残し、わけを一言で返すこと: %s",
    (_, progress, action, expectedHeadline) => {
      const next = perform(progress, action);

      const headline = describeState(next);

      expect(headline).toBe(expectedHeadline);
      expect(next.stepIndex).toBe(progress.stepIndex);
      expect(getRopes(next)).not.toBe(getRopes(progress));
    },
  );

  test("次に正しく動かすと、一言を元へ戻して先へ進むこと", () => {
    const next = perform(uncovering, press(0), drop(8, 6));

    expect(next.violated).toBe(false);
    expect(next.stepIndex).toBe(STEP.untangle);
  });
});

describe("listRopeUntangleTutorialCandidateHoles", () => {
  test.each([
    ["どける手順の始めは、自分で見つけさせる", uncovering, []],
    ["どける手順で外れた手を打った後", perform(uncovering, press(0)), [5, 8]],
    ["動かす手順", untangling, [3, 7]],
    ["動かす手順で端を選んだ後", perform(untangling, press(3)), []],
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
    const selected = perform(released, press(11));
    const deselected = perform(selected, { type: "release" });

    expect(selected.boardState.selectedHole).toBe(11);
    expect(deselected.boardState.selectedHole).toBeNull();
    expect(getRopes(deselected)).toBe(getRopes(released));
  });

  test("手順のどの手を選んで来た盤からも、ヒントのとおりに動かせば解けること", () => {
    const phases = untangleOutcomes.finished.map(
      (progress) => followHints(progress).phase,
    );

    expect(new Set(phases)).toEqual(new Set(["solved"]));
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
      return followHints(progress).phase;
    });

    expect(new Set(phases)).toEqual(new Set(["solved"]));
  });
});
