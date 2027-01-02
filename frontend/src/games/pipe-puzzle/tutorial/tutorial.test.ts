import {
  findPipePuzzleNeighborCell,
  type PipePuzzleBoardState,
} from "@/games/pipe-puzzle/puzzle/board";
import {
  countPipeTurns,
  getOppositePipeDirection,
  listPipeOpenings,
  pipeDirections,
} from "@/games/pipe-puzzle/puzzle/pipe";
import {
  isPipePuzzleSolved,
  listPipePuzzleWaterSteps,
} from "@/games/pipe-puzzle/puzzle/rules";
import {
  _private,
  findPipePuzzleTutorialHint,
  type PipePuzzleTutorialRuleId,
  pipePuzzleTutorial,
  pipePuzzleTutorialBoard,
} from "@/games/pipe-puzzle/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

const { readingOrder } = _private;
const { steps } = pipePuzzleTutorial;
const { pipes } = pipePuzzleTutorialBoard;
const goalTurns = pipePuzzleTutorial.goal().turns;

type Progress = TutorialProgress<
  PipePuzzleTutorialRuleId,
  PipePuzzleBoardState
>;

function pressCells(progress: Progress, cellIndices: readonly number[]) {
  return cellIndices.reduce(
    (current, cellIndex) =>
      performTutorialAction(pipePuzzleTutorial, current, { cellIndex }),
    progress,
  );
}

function countNeededPresses({ boardState }: Progress, cellIndex: number) {
  const period = countPipeTurns(pipes[cellIndex]!);
  return (
    (goalTurns[cellIndex]! - boardState.turns[cellIndex]! + period) % period
  );
}

function finishStep(progress: Progress): Progress {
  const { cellIndex } = steps[progress.stepIndex]!;
  return pressCells(
    progress,
    Array<number>(countNeededPresses(progress, cellIndex)).fill(cellIndex),
  );
}

const playing = finishTutorialIntro(startTutorial(pipePuzzleTutorial));
/** 番号は手順の番号。最後は、手を離した所。 */
const stepStarts = steps.reduce<readonly Progress[]>(
  (starts) => [...starts, finishStep(starts.at(-1)!)],
  [playing],
);
const released = stepStarts.at(-1)!;

function listWateredCells({ boardState }: Progress): number[] {
  return listPipePuzzleWaterSteps(
    pipePuzzleTutorialBoard,
    boardState.turns,
  ).flatMap((step, cellIndex) => (step === null ? [] : [cellIndex]));
}

function pointsOutside(cellIndex: number, turn: number): boolean {
  return listPipeOpenings(pipes[cellIndex]!, turn).some(
    (direction) =>
      findPipePuzzleNeighborCell(
        pipePuzzleTutorialBoard,
        cellIndex,
        direction,
      ) === null,
  );
}

/** 盤面の外と、答えの向きになっている `knownCells` の口とに合う向き。 */
function listFittingTurns(
  cellIndex: number,
  knownCells: readonly number[],
): number[] {
  const kind = pipes[cellIndex]!;
  return Array.from({ length: countPipeTurns(kind) }, (_, turn) => turn).filter(
    (turn) =>
      !pointsOutside(cellIndex, turn) &&
      pipeDirections.every((direction) => {
        const neighbor = findPipePuzzleNeighborCell(
          pipePuzzleTutorialBoard,
          cellIndex,
          direction,
        );
        return (
          neighbor === null ||
          !knownCells.includes(neighbor) ||
          listPipeOpenings(kind, turn).includes(direction) ===
            listPipeOpenings(pipes[neighbor]!, goalTurns[neighbor]!).includes(
              getOppositePipeDirection(direction),
            )
        );
      }),
  );
}

describe("pipePuzzleTutorial", () => {
  test("始めと終わりの盤面が、同じパイプの、解けていない盤と解けた盤であること", () => {
    const [startSolved, goalSolved] = [
      pipePuzzleTutorial.start(),
      pipePuzzleTutorial.goal(),
    ].map(({ turns }) => isPipePuzzleSolved(pipePuzzleTutorialBoard, turns));

    expect(startSolved).toBe(false);
    expect(goalSolved).toBe(true);
  });

  test("最初の手順では、1回押すと回り、水の届くパイプが増えること", () => {
    const pressed = pressCells(playing, [steps[0]!.cellIndex]);

    expect(pressed.stepIndex).toBe(1);
    expect(listWateredCells(pressed).length).toBeGreaterThan(
      listWateredCells(playing).length,
    );
  });

  test("指しているパイプのほかは、押しても回らないこと", () => {
    const pressed = pressCells(playing, [steps[1]!.cellIndex]);

    expect(pressed).toBe(playing);
  });

  const ruleSteps = [
    ["口が向き合うと水が流れる手順", 1, [1]],
    ["盤面の外へ向けない手順", 2, []],
    ["口の無い側へ向けない手順", 3, [steps[0]!.cellIndex, 1]],
  ] as const;

  test.each(ruleSteps)(
    "%sの向きが、伝えた決まりと、その時に見えている隣の口から1つに決まること",
    (_, stepIndex, knownCells) => {
      const { cellIndex } = steps[stepIndex]!;

      const fitting = listFittingTurns(cellIndex, knownCells);

      expect(fitting).toEqual([goalTurns[cellIndex]]);
    },
  );

  test.each(ruleSteps)(
    "%sでは、1回押しただけでは終わらず、まだ合っていない所を言うこと",
    (_, stepIndex) => {
      const stepStart = stepStarts[stepIndex]!;
      const { cellIndex, midwayMessage } = steps[stepIndex]!;

      const pressed = pressCells(stepStart, [cellIndex]);
      const message = getTutorialMessage(pipePuzzleTutorial, pressed, {
        entry: "home",
        violationSettled: true,
      });

      expect(pressed.stepIndex).toBe(stepIndex);
      expect(midwayMessage).not.toBeNull();
      expect(message).toBe(midwayMessage);
    },
  );

  test("盤面の外へ向けない手順が、水の届いたパイプが外を向いた盤面から始まること", () => {
    const { cellIndex } = steps[2]!;
    const stepStart = stepStarts[2]!;

    const watered = listWateredCells(stepStart).includes(cellIndex);
    const outside = pointsOutside(
      cellIndex,
      stepStart.boardState.turns[cellIndex]!,
    );

    expect(watered).toBe(true);
    expect(outside).toBe(true);
  });

  test("手順を全部終えると、ルールを全部渡して手を離すこと", () => {
    const { stepIndex, earnedRuleIds, phase } = released;

    expect(stepIndex).toBe(steps.length);
    expect(earnedRuleIds).toEqual(pipePuzzleTutorial.rules.map(({ id }) => id));
    expect(phase).toBe("playing");
  });

  test("盤面の端と、先に決まった隣の口だけで、全部の向きが順に決まること", () => {
    const fittingTurns = readingOrder.map((cellIndex, order) =>
      listFittingTurns(cellIndex, readingOrder.slice(0, order)),
    );

    expect([...readingOrder].sort((left, right) => left - right)).toEqual(
      pipes.map((_, cellIndex) => cellIndex),
    );
    expect(fittingTurns).toEqual(
      readingOrder.map((cellIndex) => [goalTurns[cellIndex]]),
    );
  });

  test("手を離した後にも、端だけで決まるパイプと、隣の口を見て決まるパイプの両方が残ること", () => {
    const remaining = pipes.flatMap((_, cellIndex) =>
      countNeededPresses(released, cellIndex) > 0 ? [cellIndex] : [],
    );
    const settledByEdge = remaining.filter(
      (cellIndex) => listFittingTurns(cellIndex, []).length === 1,
    );

    expect(settledByEdge.length).toBeGreaterThan(0);
    expect(settledByEdge.length).toBeLessThan(remaining.length);
  });
});

describe("findPipePuzzleTutorialHint", () => {
  test("決めたパイプを回してしまった盤面からも、ヒントのとおりに回し続ければ解けること", () => {
    let progress = pressCells(released, [steps[0]!.cellIndex]);
    for (let count = 0; count < 30 && progress.phase === "playing"; count++) {
      const hint = findPipePuzzleTutorialHint(progress.boardState);
      progress = pressCells(progress, hint === null ? [] : [hint.cellIndex]);
    }

    expect(progress.phase).toBe("solved");
  });

  test("外を向いたパイプと、隣と口の合わないパイプとで、言うことを変えること", () => {
    const outside = findPipePuzzleTutorialHint(released.boardState);
    const mismatched = findPipePuzzleTutorialHint({
      ...pipePuzzleTutorial.goal(),
      turns: goalTurns.map((turn, cellIndex) =>
        cellIndex === steps[3]!.cellIndex ? (turn + 1) % 4 : turn,
      ),
    });

    expect(outside?.message.headline).toBe(
      "このパイプは口が盤面の外を向いています",
    );
    expect(mismatched?.message.headline).toBe(
      "このパイプは隣のパイプと口が合っていません",
    );
  });

  test("解けた盤面では、ヒントを返さないこと", () => {
    const hint = findPipePuzzleTutorialHint(pipePuzzleTutorial.goal());

    expect(hint).toBeNull();
  });
});
