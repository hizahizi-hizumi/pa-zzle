import { getFukumenzanEquationStructure } from "@/games/fukumenzan/puzzle/equation";
import {
  isFukumenzanSolved,
  listFukumenzanLeadingZeroLetters,
  listFukumenzanMiscalculatedColumns,
} from "@/games/fukumenzan/puzzle/rules";
import {
  type FukumenzanDigit,
  fukumenzanDigits,
} from "@/games/fukumenzan/puzzle/state";
import {
  _private,
  describeFukumenzanTutorialMistake,
  describeFukumenzanTutorialStep,
  FUKUMENZAN_TUTORIAL_LETTERS,
  FUKUMENZAN_TUTORIAL_PROBLEM,
  type FukumenzanTutorialAction,
  type FukumenzanTutorialBoardState,
  type FukumenzanTutorialRuleId,
  findFukumenzanTutorialHint,
  fukumenzanTutorial,
  getFukumenzanTutorialCueTarget,
  getFukumenzanTutorialProgressRatio,
} from "@/games/fukumenzan/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

const {
  solution,
  createKnowledge,
  findDecidedLetters,
  findCandidateReading,
  readLetterCandidates,
} = _private;
const { steps } = fukumenzanTutorial;

type Progress = TutorialProgress<
  FukumenzanTutorialRuleId,
  FukumenzanTutorialBoardState
>;

function letterOf(letterText: string): number {
  return FUKUMENZAN_TUTORIAL_LETTERS.indexOf(letterText);
}

function toMask(digits: readonly FukumenzanDigit[]): number {
  return digits.reduce<number>((mask, digit) => mask | (1 << digit), 0);
}

/** 手順どおりの手。候補を書く手順は、書かせる候補を順に書く。 */
function listStepActions(stepIndex: number): FukumenzanTutorialAction[] {
  const step = steps[stepIndex]!;
  return step.kind === "candidates"
    ? step.candidateDigits.map((digit) => ({
        type: "candidate",
        letter: step.letter,
        digit,
      }))
    : [{ type: "place", letter: step.letter, digit: solution[step.letter]! }];
}

function start(): Progress {
  return finishTutorialIntro(startTutorial(fukumenzanTutorial));
}

/** 最初から `count` 個の手順を、手順どおりに終えた進み。 */
function playSteps(count: number): Progress {
  let progress = start();
  for (let stepIndex = 0; stepIndex < count; stepIndex += 1) {
    for (const action of listStepActions(stepIndex)) {
      progress = performTutorialAction(fukumenzanTutorial, progress, action);
    }
  }
  return progress;
}

function perform(
  progress: Progress,
  action: FukumenzanTutorialAction,
): Progress {
  return performTutorialAction(fukumenzanTutorial, progress, action);
}

/** 先頭の0を許して、式に合う札の入れ方を全部数える。 */
function countSolutionsAllowingLeadingZero(): number {
  const { letters, columns } = getFukumenzanEquationStructure(
    FUKUMENZAN_TUTORIAL_PROBLEM,
  );
  const values: number[] = [];
  let count = 0;
  function fits(): boolean {
    let carry = 0;
    for (const { addendLetters, resultLetter } of columns) {
      const total = addendLetters.reduce(
        (sum, letter) => sum + values[letter]!,
        carry,
      );
      if (total % 10 !== values[resultLetter]) {
        return false;
      }
      carry = Math.floor(total / 10);
    }
    return carry === 0;
  }
  function assign(letter: number): void {
    if (letter === letters.length) {
      count += fits() ? 1 : 0;
      return;
    }
    for (const digit of fukumenzanDigits) {
      if (!values.slice(0, letter).includes(digit)) {
        values[letter] = digit;
        assign(letter + 1);
      }
    }
  }
  assign(0);
  return count;
}

describe("盤面", () => {
  test("ゴールの盤面が解けていること", () => {
    const { puzzleState } = fukumenzanTutorial.goal();

    const solved = isFukumenzanSolved(FUKUMENZAN_TUTORIAL_PROBLEM, puzzleState);

    expect(solved).toBe(true);
  });

  test("教えない先頭の0のルールを使わなくても、答えが1つに決まること", () => {
    const solutionCount = countSolutionsAllowingLeadingZero();

    expect(solutionCount).toBe(1);
  });
});

describe("手を引く間", () => {
  test("札の入れ方を教える手は、ゴールの盤面と同じ札を入れること", () => {
    const [operationStep] = steps;

    expect(operationStep!.cuedDigit).toBe(solution[operationStep!.letter]);
  });

  test("札の入れ方を教えた文字が、次の手順の決め手の桁に2つ並ぶこと", () => {
    const [operationStep, sumStep] = steps;
    const { columns } = getFukumenzanEquationStructure(
      FUKUMENZAN_TUTORIAL_PROBLEM,
    );

    const appearances = sumStep!.reasonPlaces
      .flatMap((place) => columns[place]!.addendLetters)
      .filter((letter) => letter === operationStep!.letter);

    expect(appearances).toHaveLength(2);
  });

  test.each(
    steps.flatMap((step, stepIndex) =>
      step.kind === "placement" && stepIndex < steps.length - 1
        ? [[step.letter, stepIndex] as const]
        : [],
    ),
  )(
    "文字 %i の札は、それまでに示したルールで1つの決め手の桁から決まること（手順 %i）",
    (letter, stepIndex) => {
      const progress = playSteps(stepIndex);
      const different = progress.earnedRuleIds.includes("different");
      const knowledge = createKnowledge(
        progress.boardState.puzzleState.placedDigits,
        { different },
      );

      const decided = findDecidedLetters(knowledge, { different }).find(
        (found) => found.letter === letter,
      );

      expect(decided?.digit).toBe(solution[letter]);
      expect(steps[stepIndex]!.reasonPlaces).toContain(decided?.place);
    },
  );

  test("違う文字には違う数字を示す手順の札は、そのルールを使わなければ決まらないこと", () => {
    const stepIndex = steps.findIndex(
      (step) => step.introducedRuleId === "different",
    );
    const { placedDigits } = playSteps(stepIndex).boardState.puzzleState;
    const knowledge = createKnowledge(placedDigits, { different: false });

    const decidedLetters = findDecidedLetters(knowledge, {
      different: false,
    }).map(({ letter }) => letter);

    expect(decidedLetters).not.toContain(steps[stepIndex]!.letter);
  });

  describe("候補を書く手順と、その候補から決める最後の手順", () => {
    const candidatesIndex = steps.findIndex(
      (step) => step.kind === "candidates",
    );
    const candidatesStep = steps[candidatesIndex]!;
    const readingStep = steps.at(-1)!;
    const { placedDigits } = playSteps(candidatesIndex).boardState.puzzleState;
    const knowledge = createKnowledge(placedDigits, { different: true });

    test("書かせる候補は、決め手の桁だけで読める入りうる数字であること", () => {
      const candidates = readLetterCandidates(
        knowledge,
        candidatesStep.letter,
        candidatesStep.reasonPlaces[0]!,
        { different: true },
      );

      expect(candidates).toEqual(candidatesStep.candidateDigits);
    });

    test("候補を覚えずに1つの桁を読むだけでは、その文字が決まらないこと", () => {
      const decidedLetters = findDecidedLetters(knowledge, {
        different: true,
      }).map(({ letter }) => letter);

      expect(decidedLetters).not.toContain(candidatesStep.letter);
    });

    test("最後の手順は、書いた候補を決め手の桁で読むと決まること", () => {
      const assumed = createKnowledge(
        placedDigits,
        { different: true },
        new Map([
          [candidatesStep.letter, toMask(candidatesStep.candidateDigits)],
        ]),
      );

      const decided = findDecidedLetters(assumed, { different: true }).find(
        ({ letter }) => letter === readingStep.letter,
      );

      expect(readingStep.letter).toBe(candidatesStep.letter);
      expect(decided?.digit).toBe(solution[readingStep.letter]);
      expect(readingStep.reasonPlaces).toContain(decided?.place);
    });
  });

  test("手順を終えるたびに、まだ示していないルールに反する知らせが出ないこと", () => {
    const states = steps.map(
      (_, stepIndex) => playSteps(stepIndex + 1).boardState.puzzleState,
    );

    const notices = states.flatMap((puzzleState) => [
      ...listFukumenzanLeadingZeroLetters(
        FUKUMENZAN_TUTORIAL_PROBLEM,
        puzzleState,
      ),
      ...listFukumenzanMiscalculatedColumns(
        FUKUMENZAN_TUTORIAL_PROBLEM,
        puzzleState,
      ),
    ]);

    expect(notices).toEqual([]);
  });

  test("示すルールのそれぞれを、どれかの手順が示すこと", () => {
    const introduced = steps.map((step) => step.introducedRuleId);

    const ruleIds = fukumenzanTutorial.rules.map(({ id }) => id);

    expect(introduced).toEqual(expect.arrayContaining(ruleIds));
  });

  test("ルールと読みの手順では、札に印を付けず、選べる札が2枚以上あること", () => {
    const choices = steps.slice(1).map((step, index) => {
      const { placedDigits } = playSteps(index + 1).boardState.puzzleState;
      return {
        cuedDigit: step.cuedDigit,
        choiceCount: fukumenzanDigits.filter(
          (digit) => !placedDigits.includes(digit),
        ).length,
      };
    });

    expect(choices.every(({ cuedDigit }) => cuedDigit === null)).toBe(true);
    expect(choices.every(({ choiceCount }) => choiceCount >= 2)).toBe(true);
  });

  test("候補を書く手順では、書かせる候補が2つ以上あること", () => {
    const candidatesStep = steps.find((step) => step.kind === "candidates")!;

    expect(candidatesStep.candidateDigits.length).toBeGreaterThanOrEqual(2);
  });
});

describe("手を離した後", () => {
  const afterSteps = playSteps(steps.length);

  /** 1つの桁で決まる文字を入れ、無ければ候補を書いて別の桁で決める読みを使って、残りを解き切る。 */
  function solveRest(): { solved: boolean; candidateReadingCount: number } {
    const placedDigits = [...afterSteps.boardState.puzzleState.placedDigits];
    let candidateReadingCount = 0;
    while (placedDigits.includes(null)) {
      const knowledge = createKnowledge(placedDigits, { different: true });
      const [decided] = findDecidedLetters(knowledge, { different: true });
      if (decided !== undefined) {
        placedDigits[decided.letter] = decided.digit;
        continue;
      }
      const reading = findCandidateReading(knowledge);
      if (reading === null) {
        return { solved: false, candidateReadingCount };
      }
      placedDigits[reading.letter] = reading.digit;
      candidateReadingCount += 1;
    }
    return {
      solved: placedDigits.every((digit, letter) => digit === solution[letter]),
      candidateReadingCount,
    };
  }

  test("示したルールと読みを当てはめるだけで、残りを解き切れること", () => {
    const { solved } = solveRest();

    expect(solved).toBe(true);
  });

  test("候補を書いて別の桁で決める読みが、もう一度要ること", () => {
    const { candidateReadingCount } = solveRest();

    expect(candidateReadingCount).toBeGreaterThanOrEqual(1);
  });

  test("ヒントは、1つの桁で決まる文字が無ければ、候補を書いて決める文字を示すこと", () => {
    const situation = getTutorialSituation(fukumenzanTutorial, afterSteps);

    const hint = findFukumenzanTutorialHint(situation, afterSteps.boardState);

    expect(hint).toEqual({
      kind: "candidates",
      letter: letterOf("A"),
      reasonPlaces: [1, 2],
      message: {
        headline: "Aに入るのは4か9です\n百の位を見てどちらかに決めます",
        detail: null,
      },
    });
  });

  test("ヒントは、答えと違う札の入った文字を先に示すこと", () => {
    const wrong = perform(afterSteps, {
      type: "place",
      letter: letterOf("A"),
      digit: 9,
    });
    const situation = getTutorialSituation(fukumenzanTutorial, wrong);

    const hint = findFukumenzanTutorialHint(situation, wrong.boardState);

    expect(hint?.kind).toBe("wrong-digit");
    expect(hint?.letter).toBe(letterOf("A"));
  });

  test("桁の足し算が合わなくなると、その桁と最後に札を入れた文字を言うこと", () => {
    const progress = [
      { letter: letterOf("A"), digit: 9 },
      { letter: letterOf("E"), digit: 7 },
    ].reduce(
      (current, { letter, digit }) =>
        perform(current, {
          type: "place",
          letter,
          digit: digit as FukumenzanDigit,
        }),
      afterSteps,
    );

    const message = getTutorialMessage(fukumenzanTutorial, progress, {
      entry: "home",
      violationSettled: true,
    });

    expect(progress.violated).toBe(true);
    expect(message).toEqual({
      headline: "百の位の足し算が合いません",
      detail: "Eに別の札を入れます",
    });
  });

  test("残りを入れ終えると解けること", () => {
    const solved = [letterOf("A"), letterOf("E")].reduce(
      (progress, letter) =>
        perform(progress, {
          type: "place",
          letter,
          digit: solution[letter]!,
        }),
      afterSteps,
    );

    expect(solved.phase).toBe("solved");
    expect(getFukumenzanTutorialProgressRatio(solved.boardState)).toBe(1);
  });
});

describe("手への応え", () => {
  test("札の入れ方を教える手順では、印の札でない札を入れても盤面を変えないこと", () => {
    const progress = start();

    const next = perform(progress, {
      type: "place",
      letter: steps[0]!.letter,
      digit: 5,
    });

    expect(next).toBe(progress);
  });

  test("手順の文字でない文字への手は、盤面を変えないこと", () => {
    const progress = playSteps(1);

    const next = perform(progress, {
      type: "place",
      letter: letterOf("A"),
      digit: 4,
    });

    expect(next).toBe(progress);
  });

  test("ほかの文字に入っている札を手順の文字へ運ぶ手は、盤面を変えないこと", () => {
    const progress = playSteps(2);

    const next = perform(progress, {
      type: "place",
      letter: steps[2]!.letter,
      digit: 1,
    });

    expect(next).toBe(progress);
  });

  test("桁の足し算が合わない札を入れると、違反としてその桁と直し方を言うこと", () => {
    const progress = perform(playSteps(1), {
      type: "place",
      letter: letterOf("U"),
      digit: 3,
    });

    const message = getTutorialMessage(fukumenzanTutorial, progress, {
      entry: "home",
      violationSettled: true,
    });

    expect(progress.violated).toBe(true);
    expect(message).toEqual({
      headline: "一の位の足し算が合いません",
      detail: "Uに別の札を入れます",
    });
  });

  test("まだ埋まらない桁で合わない札を入れると、合わない桁を言うこと", () => {
    const progress = perform(playSteps(2), {
      type: "place",
      letter: letterOf("M"),
      digit: 5,
    });
    const situation = getTutorialSituation(fukumenzanTutorial, progress);

    const message = describeFukumenzanTutorialMistake(
      situation,
      progress.boardState,
    );

    expect(progress.violated).toBe(false);
    expect(message).toEqual({
      headline: "Mが5だと\n千の位の足し算が合いません",
      detail: "Mに別の札を入れます",
    });
  });

  test("最後の手順で偶数でない候補を入れると、十の位が合わないと言うこと", () => {
    const progress = perform(playSteps(steps.length - 1), {
      type: "place",
      letter: letterOf("Y"),
      digit: 9,
    });
    const situation = getTutorialSituation(fukumenzanTutorial, progress);

    const message = describeFukumenzanTutorialMistake(
      situation,
      progress.boardState,
    );

    expect(message?.headline).toBe("Yが9だと\n十の位の足し算が合いません");
  });

  describe("候補を書く手順", () => {
    const stepIndex = steps.findIndex((step) => step.kind === "candidates");
    const letter = steps[stepIndex]!.letter;

    test("札を入れる手は、盤面を変えないこと", () => {
      const progress = playSteps(stepIndex);

      const next = perform(progress, { type: "place", letter, digit: 8 });

      expect(next).toBe(progress);
    });

    test("候補を1つ書くと、あといくつ書くかを言うこと", () => {
      const progress = perform(playSteps(stepIndex), {
        type: "candidate",
        letter,
        digit: 9,
      });
      const situation = getTutorialSituation(fukumenzanTutorial, progress);

      const message = describeFukumenzanTutorialStep(
        situation,
        progress.boardState,
        true,
      );

      expect(progress.stepIndex).toBe(stepIndex);
      expect(message?.detail).toBe("Yに入るかもしれない数字はあと1つです");
    });

    test("入らない数字を書くと、入らないことと消し方を言い、書かせる候補だけになるまで進まないこと", () => {
      const progress = [7, 8, 9].reduce(
        (current, digit) =>
          perform(current, {
            type: "candidate",
            letter,
            digit: digit as FukumenzanDigit,
          }),
        playSteps(stepIndex),
      );
      const situation = getTutorialSituation(fukumenzanTutorial, progress);

      const message = describeFukumenzanTutorialMistake(
        situation,
        progress.boardState,
      );

      expect(progress.stepIndex).toBe(stepIndex);
      expect(message).toEqual({
        headline: "7はYに入りません",
        detail: "7の札をもう一度押すと\n書いた7を消せます",
      });
    });

    test("書かせる候補だけを書くと、次の手順へ進むこと", () => {
      const progress = playSteps(stepIndex + 1);

      expect(progress.stepIndex).toBe(stepIndex + 1);
      expect(progress.boardState.lastMove?.fitsStep).toBe(true);
    });
  });
});

describe("getFukumenzanTutorialCueTarget", () => {
  test("札の入れ方を教える手順で印の文字を選ぶと、入れる札に印を付けること", () => {
    const situation = getTutorialSituation(fukumenzanTutorial, start());

    const target = getFukumenzanTutorialCueTarget(situation, {
      notesMode: false,
      selectedLetter: steps[0]!.letter,
    });

    expect(target).toEqual({ kind: "card", digit: 1 });
  });

  test("候補を書く手順でメモがオフなら、メモの切り替えに印を付けること", () => {
    const stepIndex = steps.findIndex((step) => step.kind === "candidates");
    const situation = getTutorialSituation(
      fukumenzanTutorial,
      playSteps(stepIndex),
    );

    const target = getFukumenzanTutorialCueTarget(situation, {
      notesMode: false,
      selectedLetter: null,
    });

    expect(target).toEqual({ kind: "notes" });
  });

  test("最後の手順でメモがオンのままなら、メモの切り替えに印を付け、オフにしてから入れると言うこと", () => {
    const progress = playSteps(steps.length - 1);
    const situation = getTutorialSituation(fukumenzanTutorial, progress);

    const target = getFukumenzanTutorialCueTarget(situation, {
      notesMode: true,
      selectedLetter: null,
    });
    const message = describeFukumenzanTutorialStep(
      situation,
      progress.boardState,
      true,
    );

    expect(target).toEqual({ kind: "notes" });
    expect(message?.detail).toBe("メモをオフにしてYに札を入れます");
  });
});
