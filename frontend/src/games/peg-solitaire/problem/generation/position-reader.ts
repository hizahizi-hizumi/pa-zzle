import {
  hasOnePeg,
  isPegPositionSplit,
  listNextPositions,
  type PegPosition,
} from "@/games/peg-solitaire/problem/generation/peg-position";
import {
  type ReadingStyleId,
  readingStyles,
} from "@/games/peg-solitaire/problem/generation/reading-styles";

/** これより先まで読まないと解けない問題は、読みの深さを評価しない。最も上のレベルの上限より1手先まで見る。 */
export const MAXIMUM_READING_DEPTH = 10;

const CLEARABLE = -1;

/** 覚えた並びがこの数を超えたら、`forgetIfFull` で忘れる。 */
const MAXIMUM_REMEMBERED_POSITION_COUNT = 250_000;

/** 1問を、ある深さまで読んで解き終えるまでの読みの量。 */
export type ReadingBurden = {
  /** 新しい間違いの手を捨てるために1か所で思い描く、違う並びの数の最大。 */
  heaviestReadPositionCount: number;
  /** 読みの要る間違いの手が、新しく混ざる所の数。同点の選び方で変わるときは最少。 */
  trapCount: number;
  /** 1か所で思い描く並びの数の、始めから終わりまでの合計。同点の選び方で変わるときは最多。 */
  readPositionCount: number;
};

const noBurden: ReadingBurden = {
  heaviestReadPositionCount: 0,
  trapCount: 0,
  readPositionCount: 0,
};

type PositionReaderOptions = {
  /** かたまりどうしが届き合わないことには気づかず、どのペグも跳べなくなって初めて負けに気づく人として読む。 */
  noticesOnlyWhenStuck?: boolean;
};

/** 十字の盤の並びを読む人。一度調べた並びを覚える。 */
export type PositionReader = ReturnType<typeof createPositionReader>;

export function createPositionReader({
  noticesOnlyWhenStuck = false,
}: PositionReaderOptions = {}) {
  const lossDepths = new Map<PegPosition, number>();
  const refutations = new Map<PegPosition, ReadonlySet<PegPosition>>();
  const sureClears = new Map<string, Map<PegPosition, boolean>>();
  const clearRatios = new Map<string, Map<PegPosition, number>>();

  function memoOf<Key, Value>(
    memos: Map<Key, Map<PegPosition, Value>>,
    key: Key,
  ): Map<PegPosition, Value> {
    const memo = memos.get(key) ?? new Map<PegPosition, Value>();
    memos.set(key, memo);
    return memo;
  }

  function readLossDepth(position: PegPosition): number {
    const known = lossDepths.get(position);
    if (known !== undefined) {
      return known;
    }
    const lossDepth = measureLossDepth(position);
    lossDepths.set(position, lossDepth);
    return lossDepth;
  }

  function measureLossDepth(position: PegPosition): number {
    if (hasOnePeg(position)) {
      return CLEARABLE;
    }
    const next = listNextPositions(position);
    if (next.length === 0) {
      return 0;
    }
    let deepest = 0;
    for (const after of next) {
      const lossDepth = readLossDepth(after);
      if (lossDepth === CLEARABLE) {
        return CLEARABLE;
      }
      deepest = Math.max(deepest, lossDepth);
    }
    return !noticesOnlyWhenStuck && isPegPositionSplit(position)
      ? 0
      : deepest + 1;
  }

  function isClearable(position: PegPosition): boolean {
    return readLossDepth(position) === CLEARABLE;
  }

  /** 負けが見えるまでに、どう跳んでも続く跳びの、最も多い回数。1つにできる並びでは null。 */
  function getLossDepth(position: PegPosition): number | null {
    return isClearable(position) ? null : readLossDepth(position);
  }

  /** `depth` 手先まで読んでも、負けだと分からずに残る手。 */
  function listUnrefuted(position: PegPosition, depth: number): PegPosition[] {
    return listNextPositions(position).filter(
      (after) => isClearable(after) || readLossDepth(after) >= depth,
    );
  }

  /** `depth` 手先まで読む人が選びうる手。最も自然な手が同点なら全部。 */
  function listChoices(
    position: PegPosition,
    styleId: ReadingStyleId,
    depth: number,
  ): { choices: PegPosition[]; naturalness: number } {
    const style = readingStyles[styleId];
    const unrefuted = listUnrefuted(position, depth).map((after) => ({
      after,
      naturalness: style(position, after),
    }));
    const naturalness = Math.min(
      ...unrefuted.map((option) => option.naturalness),
    );
    return {
      choices: unrefuted
        .filter((option) => option.naturalness === naturalness)
        .map(({ after }) => after),
      naturalness,
    };
  }

  /** `depth` 手先まで読む人が、同点のどれを選んでも必ず1つにできるか。 */
  function alwaysClears(
    position: PegPosition,
    styleId: ReadingStyleId,
    depth: number,
  ): boolean {
    if (hasOnePeg(position)) {
      return true;
    }
    const memo = memoOf(sureClears, `${styleId}:${depth}`);
    const known = memo.get(position);
    if (known !== undefined) {
      return known;
    }
    const { choices } = listChoices(position, styleId, depth);
    const sure =
      choices.every(isClearable) &&
      choices.every((after) => alwaysClears(after, styleId, depth));
    memo.set(position, sure);
    return sure;
  }

  /** 必ず1つにできる、最も浅い読みの深さ。`MAXIMUM_READING_DEPTH` まで読んでも足りなければ null。 */
  function measureReadingDepth(
    position: PegPosition,
    styleId: ReadingStyleId,
  ): number | null {
    for (let depth = 0; depth <= MAXIMUM_READING_DEPTH; depth += 1) {
      if (alwaysClears(position, styleId, depth)) {
        return depth;
      }
    }
    return null;
  }

  /**
   * `depth` 手先まで読む人が、取り消さずに1つにできる割合。
   * `styleId` が null なら、残った手から同じ確率で選ぶ人とする。
   */
  function measureClearRatio(
    position: PegPosition,
    styleId: ReadingStyleId | null,
    depth: number,
  ): number {
    if (hasOnePeg(position)) {
      return 1;
    }
    const memo = memoOf(clearRatios, `${styleId}:${depth}`);
    const known = memo.get(position);
    if (known !== undefined) {
      return known;
    }
    const choices =
      styleId === null
        ? listUnrefuted(position, depth)
        : listChoices(position, styleId, depth).choices;
    const ratio =
      choices.length === 0
        ? 0
        : choices
            .filter(isClearable)
            .reduce(
              (sum, after) => sum + measureClearRatio(after, styleId, depth),
              0,
            ) / choices.length;
    memo.set(position, ratio);
    return ratio;
  }

  /** 1つにできない並びから、負けが見えるまでに出会う並びの全部。 */
  function listRefutation(position: PegPosition): ReadonlySet<PegPosition> {
    const known = refutations.get(position);
    if (known !== undefined) {
      return known;
    }
    const refutation = new Set([position]);
    if (readLossDepth(position) !== 0) {
      for (const after of listNextPositions(position)) {
        for (const seen of listRefutation(after)) {
          refutation.add(seen);
        }
      }
    }
    refutations.set(position, refutation);
    return refutation;
  }

  /**
   * 選ぶべき手より自然か同じくらい自然なのに、読むと負けだと分かる手。
   * 跳んだ直後に負けが見える手は、読みが要らないので数えない。
   */
  function listTraps(position: PegPosition, depth: number): PegPosition[] {
    const { naturalness } = listChoices(position, "natural", depth);
    return listNextPositions(position).filter((after) => {
      const lossDepth = readLossDepth(after);
      return (
        lossDepth > 0 &&
        lossDepth < depth &&
        readingStyles.natural(position, after) <= naturalness
      );
    });
  }

  function countReadPositions(traps: readonly PegPosition[]): number {
    return new Set(traps.flatMap((trap) => [...listRefutation(trap)])).size;
  }

  /**
   * 自然な手を選ぶ人が、`depth` 手先まで読んで1つにするまでの読みの量と、その途中で捨てる間違いの手を跳んだ後の並び。
   * 前の所で捨てた手と、跳ぶペグも跳ぶ先も同じ手は、もう間違いだと分かっているので、後の所では数えない。
   */
  function readThrough(
    start: PegPosition,
    depth: number,
  ): { burden: ReadingBurden; lostPositions: PegPosition[] } {
    const burdens = new Map<string, ReadingBurden>();
    const lostPositions = new Set<PegPosition>();
    // 1回の跳びによる並びの数の変わり方は、跳ぶペグと跳ぶ先ごとに違うので、手の見分けに使う。
    function measure(
      position: PegPosition,
      knownLosingJumps: ReadonlySet<number>,
    ): ReadingBurden {
      if (hasOnePeg(position)) {
        return noBurden;
      }
      const key = [position, ...knownLosingJumps].join();
      const known = burdens.get(key);
      if (known !== undefined) {
        return known;
      }
      const traps = listTraps(position, depth).filter(
        (after) => !knownLosingJumps.has(after - position),
      );
      for (const trap of traps) {
        lostPositions.add(trap);
      }
      const readPositionCount = countReadPositions(traps);
      const losingJumps = knownLosingJumps.union(
        new Set(traps.map((after) => after - position)),
      );
      const followings = listChoices(position, "natural", depth).choices.map(
        (after) => measure(after, losingJumps),
      );
      const burden = {
        heaviestReadPositionCount: Math.max(
          readPositionCount,
          ...followings.map((following) => following.heaviestReadPositionCount),
        ),
        trapCount:
          (traps.length > 0 ? 1 : 0) +
          Math.min(...followings.map(({ trapCount }) => trapCount)),
        readPositionCount:
          readPositionCount +
          Math.max(
            ...followings.map((following) => following.readPositionCount),
          ),
      };
      burdens.set(key, burden);
      return burden;
    }
    const burden = measure(start, new Set());
    return { burden, lostPositions: [...lostPositions] };
  }

  /** 覚えた並びが多くなりすぎていたら、全部忘れる。答えは変わらない。 */
  function forgetIfFull(): void {
    if (lossDepths.size <= MAXIMUM_REMEMBERED_POSITION_COUNT) {
      return;
    }
    for (const memo of [lossDepths, refutations, sureClears, clearRatios]) {
      memo.clear();
    }
  }

  return {
    isClearable,
    getLossDepth,
    listUnrefuted,
    listChoices,
    listTraps,
    countReadPositions,
    measureReadingDepth,
    measureClearRatio,
    readThrough,
    forgetIfFull,
  };
}
