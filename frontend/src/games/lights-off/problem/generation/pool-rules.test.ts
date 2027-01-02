import {
  arrangeLightsOffPool,
  createLightsOffPoolCandidate,
  pickLightsOffPoolCandidates,
} from "@/games/lights-off/problem/generation/pool-rules";

function createCandidates(encodedSolutions: readonly string[]) {
  return encodedSolutions.map(createLightsOffPoolCandidate);
}

const threePresses = createCandidates([
  "#-#--/-----/--#--/-----/-----",
  // 1問目の押すマスの1つが、隣へずれただけの問題。
  "#--#-/-----/--#--/-----/-----",
  "-----/-###-/-----/-----/-----",
]);
const fourPresses = createCandidates([
  "#---#/-----/-----/-----/#---#",
  "-----/-#-#-/-----/-#-#-/-----",
]);

describe("pickLightsOffPoolCandidates", () => {
  test("組から1問ずつ順に採り、近い問題を飛ばし、尽きた組の分をほかの組で埋めること", () => {
    const picked = pickLightsOffPoolCandidates(
      [threePresses, fourPresses.slice(0, 1)],
      10,
    );

    expect(picked).toEqual([threePresses[0], fourPresses[0], threePresses[2]]);
  });

  test("押すマスが同じでも、盤の形が違う問題は両方採ること", () => {
    const candidates = createCandidates([
      "#-#--/-----/--#--/-----/-----",
      "#-#--/-.---/--#--/-----/-----",
    ]);

    const picked = pickLightsOffPoolCandidates([candidates], 10);

    expect(picked).toEqual(candidates);
  });

  test("上限の数で止めること", () => {
    const picked = pickLightsOffPoolCandidates([threePresses, fourPresses], 3);

    expect(picked).toHaveLength(3);
  });
});

describe("arrangeLightsOffPool", () => {
  test("同じ組の問題を、できるだけ続けないこと", () => {
    const arranged = arrangeLightsOffPool([
      threePresses[0]!,
      threePresses[2]!,
      ...fourPresses,
    ]);

    expect(arranged.map(({ groupKey }) => groupKey)).toEqual([
      "5-3",
      "5-4",
      "5-3",
      "5-4",
    ]);
  });
});
