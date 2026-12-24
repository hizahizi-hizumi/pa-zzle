import {
  assertKotobaAteProblem,
  createKotobaAteProblemIdentity,
  isCurrentKotobaAteProblemIdentity,
  isKotobaAteRecordedProblemIdentity,
} from "@/games/kotoba-ate/problem/problem";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { createProblemId } from "@/games/problem-id";

const opener = "か".repeat(KOTOBA_ATE_WORD_LENGTH);
const answer = "き".repeat(KOTOBA_ATE_WORD_LENGTH);
const identity = createKotobaAteProblemIdentity({ opener, answer });

describe("assertKotobaAteProblem", () => {
  test.each([
    ["最初の1語と答えが同じ", { opener, answer: opener }],
    ["文字数が違う", { opener, answer: `${answer}き` }],
    [
      "入れられない文字がある",
      { opener: "カ".repeat(KOTOBA_ATE_WORD_LENGTH), answer },
    ],
  ])("%s 問題を拒むこと", (_, problem) => {
    const act = () => assertKotobaAteProblem(problem);

    expect(act).toThrow(RangeError);
  });
});

describe("createKotobaAteProblemIdentity", () => {
  test("最初の1語だけが違う問題に、別の問題 ID を付けること", () => {
    const other = createKotobaAteProblemIdentity({
      opener: "く".repeat(KOTOBA_ATE_WORD_LENGTH),
      answer,
    });

    expect(createProblemId(other)).not.toBe(createProblemId(identity));
  });
});

describe("isCurrentKotobaAteProblemIdentity", () => {
  test.each([
    ["作った識別情報", identity, true],
    ["別の版", { ...identity, generatorVersion: "0" }, false],
    ["答えの無い識別情報", { ...identity, seed: opener }, false],
    [
      "条件を持つ識別情報",
      { ...identity, conditions: { wordLength: 5 } },
      false,
    ],
    ["オブジェクトでない値", null, false],
  ])("%s を見分けること", (_, value, expected) => {
    const accepted = isCurrentKotobaAteProblemIdentity(value);

    expect(accepted).toBe(expected);
  });
});

describe("isKotobaAteRecordedProblemIdentity", () => {
  test.each([
    ["今の版", identity, true],
    [
      "別の版",
      { generatorVersion: "0", seed: "old", conditions: { rows: 6 } },
      true,
    ],
    ["形の合わない今の版", { ...identity, seed: "old" }, false],
  ])("%s の識別情報を見分けること", (_, value, expected) => {
    const accepted = isKotobaAteRecordedProblemIdentity(value);

    expect(accepted).toBe(expected);
  });
});
