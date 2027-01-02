import {
  hasOnePeg,
  hasPeg,
  listNextPositions,
  listPegHoles,
  type PegPosition,
} from "@/games/peg-solitaire/problem/generation/peg-position";
import {
  MAXIMUM_READING_DEPTH,
  type PositionReader,
} from "@/games/peg-solitaire/problem/generation/position-reader";
import {
  holeDistances,
  sumPegDistances,
} from "@/games/peg-solitaire/problem/generation/reading-styles";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";

const { holes, rowCount, columnCount } = pegSolitaireCrossBoard;

/** ペグを助ける道を、この回数の跳びまで探す。見つからないペグは、助けられないとみなす。 */
const MAXIMUM_RESCUE_JUMP_COUNT = 8;

const centerDistances = holes.map(
  ({ row, column }) =>
    Math.abs(row - (rowCount - 1) / 2) +
    Math.abs(column - (columnCount - 1) / 2),
);

/** ペグが跳ぶか跳び越されるまでの、最も少ない跳びの回数。助けられなければ無限大。 */
type MeasureRescue = (position: PegPosition, pegHole: number) => number;

function createRescueMeasure(): MeasureRescue {
  const rescues = new Map<number, number>();

  function search(position: PegPosition, pegHole: number): number {
    const seen = new Set([position]);
    let frontier = [position];
    for (
      let jumpCount = 1;
      jumpCount <= MAXIMUM_RESCUE_JUMP_COUNT && frontier.length > 0;
      jumpCount += 1
    ) {
      const followings = new Set(frontier.flatMap(listNextPositions));
      if (followings.values().some((after) => !hasPeg(after, pegHole))) {
        return jumpCount;
      }
      frontier = [...followings.difference(seen)];
      for (const following of frontier) {
        seen.add(following);
      }
    }
    return Number.POSITIVE_INFINITY;
  }

  return (position, pegHole) => {
    const key = position * holes.length + pegHole;
    const jumpCount = rescues.get(key) ?? search(position, pegHole);
    rescues.set(key, jumpCount);
    return jumpCount;
  };
}

type RescuePlan = {
  /** 助けにくいと見る度合い。最も大きいペグを助ける。 */
  measureHardship: (
    position: PegPosition,
    pegHole: number,
    measureRescue: MeasureRescue,
  ) => number;
  /** 助ける道の長さが同じ手どうしの、選びたくなる順。小さいほど先。 */
  rankAfter: (after: PegPosition) => number;
  /** 助け終わるまで、狙うペグを変えないか。 */
  keepsTarget: boolean;
};

/**
 * 助けにくいペグを1つ決め、最も少ない跳びで助けに行く人の、狙うペグの決め方。
 * - `slowest`: 助けるのに最も手数のかかるペグ。
 * - `outermost`: 盤の真ん中から最も遠いペグ。
 * - `isolated`: 最も近いペグまでが、最も遠いペグ。
 */
const rescuePlans = {
  slowest: {
    measureHardship: (position, pegHole, measureRescue) =>
      measureRescue(position, pegHole),
    rankAfter: (after) => -listNextPositions(after).length,
    keepsTarget: true,
  },
  outermost: {
    measureHardship: (_, pegHole) => centerDistances[pegHole]!,
    rankAfter: sumPegDistances,
    keepsTarget: false,
  },
  isolated: {
    measureHardship: (position, pegHole) =>
      Math.min(
        ...listPegHoles(position)
          .filter((other) => other !== pegHole)
          .map((other) => holeDistances[pegHole]![other]!),
      ),
    rankAfter: sumPegDistances,
    keepsTarget: false,
  },
} as const satisfies Record<string, RescuePlan>;

export type RescuePlanId = keyof typeof rescuePlans;

export const rescuePlanIds = Object.keys(rescuePlans) as RescuePlanId[];

/** 跳んだ後の並びと、次の手でも狙い続けるペグ。 */
type RescueStep = { after: PegPosition; target: number | null };

/** 離れたペグを助けに行くことだけを考えて跳ぶ人。1問ごとに作る。 */
export function createRescuePlayer(reader: PositionReader) {
  const measureRescue = createRescueMeasure();

  function listTargets(
    position: PegPosition,
    { measureHardship }: RescuePlan,
  ): number[] {
    const pegs = listPegHoles(position).map((pegHole) => ({
      pegHole,
      hardship: measureHardship(position, pegHole, measureRescue),
    }));
    const hardest = Math.max(...pegs.map(({ hardship }) => hardship));
    return pegs
      .filter(({ hardship }) => hardship === hardest)
      .map(({ pegHole }) => pegHole);
  }

  function listSteps(
    position: PegPosition,
    target: number | null,
    plan: RescuePlan,
    depth: number,
  ): RescueStep[] {
    const targets = target === null ? listTargets(position, plan) : [target];
    const options = reader.listUnrefuted(position, depth).flatMap((after) => {
      const rank = plan.rankAfter(after);
      return targets.map((pegHole) => {
        const isRescued = !hasPeg(after, pegHole);
        return {
          after,
          target: plan.keepsTarget && !isRescued ? pegHole : null,
          remaining: isRescued ? 0 : measureRescue(after, pegHole),
          rank,
        };
      });
    });
    const shortest = Math.min(...options.map(({ remaining }) => remaining));
    const nearest = options.filter(({ remaining }) => remaining === shortest);
    const first = Math.min(...nearest.map(({ rank }) => rank));
    return [
      ...new Map(
        nearest
          .filter(({ rank }) => rank === first)
          .map((option) => [toStepKey(option), option]),
      ).values(),
    ];
  }

  /** `depth` 手先まで読んで負けが見える手を捨てながら助けに行く人が、取り消さずに1つにできる割合。同点の手は、どれも同じ確率で選ぶ。 */
  function measureClearRatio(
    start: PegPosition,
    planId: RescuePlanId,
    depth: number,
  ): number {
    const plan = rescuePlans[planId];
    const ratios = new Map<number, number>();
    function measure(step: RescueStep): number {
      const { after: position, target } = step;
      if (hasOnePeg(position)) {
        return 1;
      }
      const key = toStepKey(step);
      const known = ratios.get(key);
      if (known !== undefined) {
        return known;
      }
      const steps = listSteps(position, target, plan, depth);
      const ratio =
        steps
          .filter(({ after }) => reader.isClearable(after))
          .reduce((sum, following) => sum + measure(following), 0) /
        steps.length;
      ratios.set(key, ratio);
      return ratio;
    }
    return measure({ after: start, target: null });
  }

  /** 必ず1つにできる、`maximumDepth` までで最も浅い読みの深さ。そこまで読んでも足りなければ null。 */
  function measureReadingDepth(
    position: PegPosition,
    planId: RescuePlanId,
    maximumDepth = MAXIMUM_READING_DEPTH,
  ): number | null {
    for (let depth = 0; depth <= maximumDepth; depth += 1) {
      if (isCertain(measureClearRatio(position, planId, depth))) {
        return depth;
      }
    }
    return null;
  }

  return { measureClearRatio, measureReadingDepth };
}

function toStepKey({ after, target }: RescueStep): number {
  return after * (holes.length + 1) + (target ?? holes.length);
}

/** 割合は割り算を重ねて求めるので、丸めの差を除いて1と比べる。 */
function isCertain(ratio: number): boolean {
  return ratio > 1 - 1e-9;
}
