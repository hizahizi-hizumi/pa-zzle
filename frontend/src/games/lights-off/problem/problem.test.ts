import {
  assertLightsOffProblem,
  isCurrentLightsOffProblemIdentity,
  isLightsOffRecordedProblemIdentity,
  LIGHTS_OFF_GENERATOR_VERSION,
} from "@/games/lights-off/problem/problem";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";

describe("assertLightsOffProblem", () => {
  const { board, flags } = parseLightsOffGrid(["#--", "-.-", "---"]);

  test("明かりの付いた盤を受け入れること", () => {
    const act = () => assertLightsOffProblem({ board, initialLights: flags });

    expect(act).not.toThrow();
  });

  const invalidLights = [
    ["1つも点いていない", flags.map(() => false)],
    ["穴が点いている", flags.map((_, cellIndex) => cellIndex === 4)],
    ["盤のマスの数と合わない", [true]],
  ] as const;

  test.each(invalidLights)("%s明かりを拒否すること", (_, initialLights) => {
    const act = () => assertLightsOffProblem({ board, initialLights });

    expect(act).toThrow(RangeError);
  });
});

describe("LightsOffProblemIdentity", () => {
  const identity = {
    generatorVersion: LIGHTS_OFF_GENERATOR_VERSION,
    seed: "----#-/--.#--/--##-#/-#----/-.----/------",
    conditions: { size: 6, holeCount: 2, pressCount: 6 },
  };

  test("今の版の identity を認めること", () => {
    const current = isCurrentLightsOffProblemIdentity(identity);

    expect(current).toBe(true);
  });

  const invalidIdentities = [
    ["版が違う", { ...identity, generatorVersion: "0" }],
    ["seed が空", { ...identity, seed: "" }],
    [
      "遊べない大きさ",
      { ...identity, conditions: { ...identity.conditions, size: 8 } },
    ],
    [
      "穴の数が無い",
      { ...identity, conditions: { ...identity.conditions, holeCount: null } },
    ],
    [
      "押すマスが0",
      { ...identity, conditions: { ...identity.conditions, pressCount: 0 } },
    ],
  ] as const;

  test.each(invalidIdentities)(
    "%s identity を、今の版と認めないこと",
    (_, value) => {
      const current = isCurrentLightsOffProblemIdentity(value);

      expect(current).toBe(false);
    },
  );

  test("前の版の identity を、記録の identity として認めること", () => {
    const recorded = isLightsOffRecordedProblemIdentity({
      generatorVersion: "0",
      seed: "older",
      conditions: {},
    });

    expect(recorded).toBe(true);
  });
});
