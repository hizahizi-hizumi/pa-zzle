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
const [upperRopeId, lowerRopeId] = [3, 4];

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

const CLEARING_DEPTH = 5;

/** `canMove` のロープだけを、どれとも重ならない穴へ動かす手を重ねて、全部ほどけるか。手順4で使わせた読みに当たる。 */
function canClearByUntangling(
  ropes: RopeUntangleRopes,
  canMove: (ropeId: number) => boolean,
  depth = CLEARING_DEPTH,
): boolean {
  if (isRopeUntangleCleared(ropes)) {
    return true;
  }
  const untangledIds = listUntangledRopeIds(ropes);
  return (
    depth > 0 &&
    ropes
      .filter(({ id }) => canMove(id) && !untangledIds.includes(id))
      .some(({ id, holes }) =>
        holes.some((fromHole) =>
          listEmptyHoles(ropeUntangleTutorialBoard, ropes).some((toHole) => {
            const moved = moveRopeEnd(
              ropeUntangleTutorialBoard,
              ropes,
              fromHole,
              toHole,
            );
            return (
              moved !== null &&
              listUntangledRopeIds(moved).includes(id) &&
              canClearByUntangling(moved, canMove, depth - 1)
            );
          }),
        ),
      )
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
const movedFirst = perform(playing, drop(0, 4));
const uncovering = perform(movedFirst, press(11));
const untangling = perform(uncovering, drop(2, 5));
const released = perform(untangling, drop(11, 2));
const clearingMoves = [drop(9, 0), drop(7, 9)];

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
      [STEP.move, 1],
      [STEP.pressCovered, 2],
      [STEP.uncover, 2],
      [STEP.untangle, 2],
      [STEP.released, 2],
    ]);
  });

  test("操作を教える手の行き先が、ゴールの盤面でもそのロープの端のある穴であること", () => {
    const goalRope = findRopeAtHole(ropeUntangleTutorial.goal().ropes, 4);

    const movedRope = findRopeAtHole(getRopes(untangling), 4);

    expect(goalRope?.holes).toEqual(expect.arrayContaining([4, 5]));
    expect(movedRope?.holes).toEqual(expect.arrayContaining([4, 5]));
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
        11,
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

  describe("手順のどの手を選んで来た、手を離した後の盤", () => {
    const releasedRopes = untangleOutcomes.finished.map(getRopes);

    test("重ならない穴へ動かす手だけで、全部ほどけること", () => {
      const unreadable = releasedRopes.filter(
        (ropes) => !canClearByUntangling(ropes, () => true),
      );

      expect(releasedRopes.length).toBeGreaterThan(1);
      expect(unreadable).toEqual([]);
    });

    test("始めから動かせるロープだけではほどけず、じゃまなロープを先にどける読みが要ること", () => {
      const withoutCover = releasedRopes.filter((ropes) => {
        const freeIds = ropes
          .filter((rope) => listCoveringRopeIds(ropes, rope).length === 0)
          .map(({ id }) => id);
        return canClearByUntangling(ropes, (id) => freeIds.includes(id));
      });

      expect(withoutCover).toEqual([]);
    });
  });

  test("端を押してから穴を押しても、運んだときと同じ盤になること", () => {
    const pressed = perform(playing, press(0), press(4));

    expect(getRopes(pressed)).toEqual(getRopes(movedFirst));
    expect(pressed.stepIndex).toBe(STEP.pressCovered);
  });

  test.each([
    ["別の端を押す", playing, press(3)],
    ["別の端を運ぶ", playing, drop(3, 4)],
    ["まだ教えていない、上に乗られた端を押す", playing, press(1)],
  ] as const)(
    "端を運ぶ手順では、印の所のほかの操作で、何も変えないこと: %s",
    (_, progress, action) => {
      const ignored = perform(progress, action);

      expect(ignored).toBe(progress);
    },
  );
});

describe("下になったロープの端を押す手順", () => {
  test("動かしたロープの下になったロープが、押すロープの1本だけであること", () => {
    const ropes = getRopes(movedFirst);

    const coveredIds = ropes
      .filter((rope) => listCoveringRopeIds(ropes, rope).includes(upperRopeId))
      .map(({ id }) => id);

    expect(coveredIds).toEqual([lowerRopeId]);
  });

  test.each([
    ["下になったロープの端", 11, STEP.uncover, false],
    ["下になったロープの反対の端", 3, STEP.uncover, false],
    ["ほかの、上に乗られたロープの端", 1, STEP.pressCovered, true],
  ] as const)(
    "%sを押すと、乗っているロープを赤くすること",
    (_, hole, expectedStepIndex, expectedViolated) => {
      const pressed = perform(movedFirst, press(hole));

      expect(pressed.boardState.reaction).toMatchObject({
        type: "blocked",
        hole,
      });
      expect(pressed.violated).toBe(expectedViolated);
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

  const askedRope = "印の付いたロープの端を先に動かします";
  const notEmptyHole = "ロープの端を押したまま動かして\n空いた穴の上で離します";
  const covered = "今押したロープの上に\n赤くなったロープが乗っています";

  const askedPress =
    "動かしたロープの下になった\n印の付いたロープの端を押します";
  const uncovered = "このロープの上には\n何も乗っていません";

  const cases = [
    [
      "運ぶ手順で、印の無い穴へ運ぶ",
      playing,
      drop(0, 5),
      "ここでは印の付いた穴へ動かします",
    ],
    [
      "押す手順で、上に何も乗っていない端を押す",
      movedFirst,
      press(2),
      uncovered,
    ],
    [
      "押す手順で、上に何も乗っていない端を運ぶ",
      movedFirst,
      drop(2, 5),
      uncovered,
    ],
    ["押す手順で、ほかの上に乗られた端を押す", movedFirst, press(7), covered],
    ["押す手順で、空いた穴を押す", movedFirst, press(0), askedPress],
    ["どける手順で、ほかの上に乗られた端を押す", uncovering, press(1), covered],
    [
      "どける手順で、頼んだロープを穴の無い所で離す",
      uncovering,
      drop(2, null),
      notEmptyHole,
    ],
    ["動かす手順で、ほかのロープを運ぶ", untangling, drop(4, 2), askedRope],
    [
      "動かす手順で、ほかのロープを穴の無い所で離す",
      untangling,
      drop(4, null),
      askedRope,
    ],
    [
      "動かす手順で、ほかのロープをふさがった穴で離す",
      untangling,
      drop(4, 8),
      askedRope,
    ],
    ["手を離した後に、上に乗られた端を押す", released, press(7), covered],
    ["手を離した後に、ふさがった穴へ運ぶ", released, drop(9, 2), notEmptyHole],
    ["手を離した後に、穴の無い所で離す", released, drop(9, null), notEmptyHole],
    [
      "手を離した後に、端を選ばずに空いた穴を押す",
      released,
      press(0),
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
      drop(4, 5),
      "このロープはまだ\n下のロープの上に乗っています",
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
    const next = perform(uncovering, press(1), drop(2, 5));

    expect(next.violated).toBe(false);
    expect(next.stepIndex).toBe(STEP.untangle);
  });
});

describe("どける手順で端を選び、選ぶのをやめた後", () => {
  test("外れた手を打っていなければ、赤くした知らせを残し、一言の指すロープが分かること", () => {
    const deselected = perform(uncovering, press(2), press(2));

    expect(deselected.boardState.reaction).toBe(uncovering.boardState.reaction);
    expect(deselected.violated).toBe(false);
  });

  test("外れた手を打った後なら、印を付けたロープを指す一言と印を残すこと", () => {
    const deselected = perform(uncovering, press(1), press(2), press(2));

    const holes = listRopeUntangleTutorialCandidateHoles(
      getTutorialSituation(ropeUntangleTutorial, deselected),
      deselected.boardState,
    );

    expect(holes).toHaveLength(2);
    expect(deselected.violated).toBe(true);
    expect(deselected.boardState.reaction).toBeNull();
  });
});

describe("listRopeUntangleTutorialCandidateHoles", () => {
  test.each([
    ["押す手順の始めは、自分で見つけさせる", movedFirst, []],
    ["押す手順で外れた手を打った後", perform(movedFirst, press(1)), [3, 11]],
    ["どける手順の始めは、自分で見つけさせる", uncovering, []],
    ["どける手順で外れた手を打った後", perform(uncovering, press(1)), [4, 2]],
    ["動かす手順", untangling, [3, 11]],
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
  /** 指すとおりに、多くて `pressLimit` 回押した後の手順。 */
  function followStuckHoles(progress: Progress, pressLimit: number): number {
    let current = progress;
    for (
      let count = 0;
      count < pressLimit && current.stepIndex === progress.stepIndex;
      count += 1
    ) {
      const hole = findRopeUntangleTutorialStuckHole(
        getTutorialSituation(ropeUntangleTutorial, current),
        current.boardState,
      );
      current = perform(current, press(hole!));
    }
    return current.stepIndex;
  }

  test("手を選ばせる手順のどの盤からも、指すとおりに押せば次の手順へ進むこと", () => {
    const advanced = [
      movedFirst,
      ...uncoverOutcomes.staying,
      ...untangleOutcomes.staying,
    ].map((progress) => followStuckHoles(progress, 2) - progress.stepIndex);

    expect(new Set(advanced)).toEqual(new Set([1]));
  });

  test("動かすロープのどちらの端を選んでいても、指すとおりに押せば次の手順へ進むこと", () => {
    const selected = [
      ...uncoverOutcomes.staying.map(
        (progress) => [progress, upperRopeId] as const,
      ),
      ...untangleOutcomes.staying.map(
        (progress) => [progress, lowerRopeId] as const,
      ),
    ].flatMap(([progress, ropeId]) =>
      getRopes(progress)
        .find(({ id }) => id === ropeId)!
        .holes.map((hole) => perform(progress, press(hole))),
    );

    const advanced = selected.map(
      (progress) => followStuckHoles(progress, 3) - progress.stepIndex,
    );

    expect(new Set(advanced)).toEqual(new Set([1]));
  });
});

describe("手を離した後", () => {
  test("端を選び、選びを外せること", () => {
    const selected = perform(released, press(9));
    const deselected = perform(selected, { type: "release" });

    expect(selected.boardState.selectedHole).toBe(9);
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
