import type { PipePuzzleBoardState } from "@/games/pipe-puzzle/puzzle/board";
import {
  isPipePuzzleSolved,
  listPipePuzzleWaterSteps,
} from "@/games/pipe-puzzle/puzzle/rules";
import {
  findPipePuzzleTutorialHint,
  type PipePuzzleTutorialRuleId,
  pipePuzzleTutorial,
  pipePuzzleTutorialBoard,
} from "@/games/pipe-puzzle/tutorial/tutorial";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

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

function countWateredPipes({ boardState }: Progress): number {
  return listPipePuzzleWaterSteps(
    pipePuzzleTutorialBoard,
    boardState.turns,
  ).filter((step) => step !== null).length;
}

const stepCells = pipePuzzleTutorial.steps.map(({ cellIndex }) => cellIndex);
const playing = finishTutorialIntro(startTutorial(pipePuzzleTutorial));
const released = pressCells(playing, stepCells);

describe("pipePuzzleTutorial", () => {
  test("始めと終わりの盤面が、同じパイプの、解けていない盤と解けた盤であること", () => {
    const [startSolved, goalSolved] = [
      pipePuzzleTutorial.start(),
      pipePuzzleTutorial.goal(),
    ].map(({ turns }) => isPipePuzzleSolved(pipePuzzleTutorialBoard, turns));

    expect(startSolved).toBe(false);
    expect(goalSolved).toBe(true);
  });

  test("最初の手で、水の届くパイプが増えること", () => {
    const before = countWateredPipes(playing);
    const after = countWateredPipes(pressCells(playing, stepCells.slice(0, 1)));

    expect(after).toBeGreaterThan(before);
  });

  test("指しているパイプのほかは、押しても回らないこと", () => {
    const pressed = pressCells(playing, [stepCells[1]!]);

    expect(pressed).toBe(playing);
  });

  test("指したパイプを1回ずつ回すと、ルールを全部渡して手を離すこと", () => {
    const { stepIndex, earnedRuleIds, phase } = released;

    expect(stepIndex).toBe(pipePuzzleTutorial.steps.length);
    expect(earnedRuleIds).toEqual(pipePuzzleTutorial.rules.map(({ id }) => id));
    expect(phase).toBe("playing");
  });
});

describe("findPipePuzzleTutorialHint", () => {
  test("決めたパイプを回してしまった盤面からも、ヒントのとおりに回し続ければ解けること", () => {
    let progress = pressCells(released, [stepCells[0]!]);
    for (let count = 0; count < 20 && progress.phase === "playing"; count++) {
      const hint = findPipePuzzleTutorialHint(progress.boardState);
      progress = pressCells(progress, hint === null ? [] : [hint.cellIndex]);
    }

    expect(progress.phase).toBe("solved");
  });

  test("解けた盤面では、ヒントを返さないこと", () => {
    const hint = findPipePuzzleTutorialHint(pipePuzzleTutorial.goal());

    expect(hint).toBeNull();
  });
});
