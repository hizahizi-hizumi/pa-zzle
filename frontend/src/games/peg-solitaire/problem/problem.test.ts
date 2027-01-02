import {
  assertPegSolitaireProblem,
  isCurrentPegSolitaireProblemIdentity,
  isPegSolitaireRecordedProblemIdentity,
  PEG_SOLITAIRE_GENERATOR_VERSION,
} from "@/games/peg-solitaire/problem/problem";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";

describe("assertPegSolitaireProblem", () => {
  const { board, pegs } = parsePegSolitaireGrid(["##.."]);

  test("跳べるペグのある盤を受け入れること", () => {
    const act = () => assertPegSolitaireProblem({ board, initialPegs: pegs });

    expect(act).not.toThrow();
  });

  const invalidPegs = [
    ["ペグが1つも無い", [false, false, false, false]],
    ["始めからペグが1つの", [true, false, false, false]],
    ["始めからどのペグも跳べない", [true, false, false, true]],
    ["穴の数と合わない", [true, true]],
  ] as const;

  test.each(invalidPegs)("%s盤を拒否すること", (_, initialPegs) => {
    const act = () => assertPegSolitaireProblem({ board, initialPegs });

    expect(act).toThrow(RangeError);
  });
});

describe("PegSolitaireProblemIdentity", () => {
  const identity = {
    generatorVersion: PEG_SOLITAIRE_GENERATOR_VERSION,
    seed: "  ...  /  ...  /..##.../....#../....##./  .##  /  ...  ",
    conditions: { pegCount: 7 },
  };

  test("今の版の identity を認めること", () => {
    const current = isCurrentPegSolitaireProblemIdentity(identity);

    expect(current).toBe(true);
  });

  const invalidIdentities = [
    ["版が違う", { ...identity, generatorVersion: "0" }],
    ["seed が空", { ...identity, seed: "" }],
    ["ペグが0", { ...identity, conditions: { pegCount: 0 } }],
  ] as const;

  test.each(invalidIdentities)(
    "%s identity を、今の版と認めないこと",
    (_, value) => {
      const current = isCurrentPegSolitaireProblemIdentity(value);

      expect(current).toBe(false);
    },
  );

  test("前の版の identity を、記録の identity として認めること", () => {
    const recorded = isPegSolitaireRecordedProblemIdentity({
      generatorVersion: "0",
      seed: "older",
      conditions: {},
    });

    expect(recorded).toBe(true);
  });
});
