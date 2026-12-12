import {
  analyzeSolitaireNaturalPlay,
  analyzeSolitaireTraps,
} from "@/games/solitaire/problem/difficulty-analysis";
import reference from "@/games/solitaire/problem/generation/research-reference.json";
import { measureTrapWork } from "@/games/solitaire/problem/generation/trap-analysis";

describe("measureTrapWork", () => {
  // 調査コード solitaire_difficulty.py の deal(seed) のうち、罠を調べた配り方から、確かな致命の手の有無の
  // それぞれで分析の軽いものを選ぶ。
  const sampledSeeds = new Set([2, 53, 103, 282, 307, 363]);
  const analyzed = reference.cases.flatMap(
    ({ seed, columns, stock, traps }) => {
      if (traps === null || !sampledSeeds.has(seed)) {
        return [];
      }
      const natural = analyzeSolitaireNaturalPlay({ columns, stock });
      const { all, labels } = analyzeSolitaireTraps(natural);
      return [{ seed, graph: natural.graph, labels, fine: all.fine }];
    },
  );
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
