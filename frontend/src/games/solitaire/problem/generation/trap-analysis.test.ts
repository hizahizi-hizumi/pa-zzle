import { analyzeNaturalPlay } from "@/games/solitaire/problem/generation/natural-graph";
import reference from "@/games/solitaire/problem/generation/research-reference.json";
import {
  analyzeNaturalTraps,
  measureTrapWork,
} from "@/games/solitaire/problem/generation/trap-analysis";

// 期待値は導入調査の調査コード solitaire_difficulty.py（版7）が書き出した値（research-reference.json の about）。

// 調査コードの全部の配り方との一致は analyzeSolitaireDifficulty のテストで確かめる。

// 調査コードの deal(seed) のうち、罠を調べた配り方から、確かな致命の手の有無のそれぞれで分析の軽いものを選ぶ。
// 網と罠の分析は重いので、1つの配り方につき1回だけ求める。
const sampledSeeds = new Set([2, 53, 103, 282, 307, 363]);
const trapCases = reference.cases.flatMap(({ seed, columns, stock, traps }) => {
  if (traps === null || !sampledSeeds.has(seed)) {
    return [];
  }
  const play = analyzeNaturalPlay({ columns, stock });
  return [{ seed, play, traps: analyzeNaturalTraps(play), expected: traps }];
});

describe("analyzeNaturalTraps", () => {
  // 罠が無い・G が組み分けで変わらない・G が組み分けで変わる配り方の代表。
  const representativeSeeds = new Set([282, 53, 363]);
  const cases = trapCases
    .filter(({ seed }) => representativeSeeds.has(seed))
    .map(
      ({ seed, play, traps, expected }) =>
        [seed, play, traps, expected] as const,
    );

  test.each(cases)(
    "調査コードの deal(%s) の、読むモデルの問い合わせの量と G の幅が調査コードと同じであること",
    (_, play, traps, expected) => {
      const measured = {
        safeTier: play.safeTier,
        oracle: traps.oracle,
        all: traps.all,
        safe: traps.safe,
      };

      expect(measured).toEqual(expected);
    },
  );
});

describe("measureTrapWork", () => {
  const analyzed = trapCases.map(({ seed, play, traps }) => ({
    seed,
    graph: play.graph,
    labels: traps.labels,
    fine: traps.all.fine,
  }));
  const withoutSureTrap = analyzed
    .filter(({ fine }) => fine.sure === 0)
    .map(({ seed, graph, labels }) => [seed, graph, labels] as const);
  const withSureTrap = analyzed
    .filter(({ fine }) => fine.sure > 0)
    .map(({ seed, graph, labels }) => [seed, graph, labels] as const);
  // 致命かもしれない手がどれも確かな致命の手なら、規則の1手の端の G の上限が確かな致命の手の G の最大になる。
  const onlySureTraps = analyzed
    .filter(({ fine }) => fine.sure > 0 && fine.sure === fine.possible)
    .map(
      ({ seed, graph, labels, fine }) =>
        [seed, graph, labels, fine.high] as const,
    );

  test.each(withoutSureTrap)(
    "確かな致命の手の無い deal(%s) には null を返すこと",
    (_, graph, labels) => {
      const work = measureTrapWork(graph, labels);

      expect(work).toBeNull();
    },
  );

  test.each(onlySureTraps)(
    "deal(%s) の G を、規則の1手で区切った確かな致命の手の G の最大にすること",
    (_, graph, labels, expected) => {
      const work = measureTrapWork(graph, labels);

      expect(work?.depth).toBe(expected);
    },
  );

  test.each(withSureTrap)(
    "deal(%s) の G を与える続け方で組札へ置いた札を、強制手・安全な組札送り・そのほかの手のどれかに数えること",
    (_, graph, labels) => {
      const {
        depth,
        moves,
        forcedPlacements,
        safePlacements,
        chosenPlacements,
      } = measureTrapWork(graph, labels)!;

      expect(
        chosenPlacements + Math.max(forcedPlacements, safePlacements),
      ).toBeLessThanOrEqual(depth);
      expect(depth).toBeLessThanOrEqual(
        chosenPlacements + forcedPlacements + safePlacements,
      );
      expect(moves).toBeGreaterThanOrEqual(Math.max(depth, 1));
    },
  );
});
