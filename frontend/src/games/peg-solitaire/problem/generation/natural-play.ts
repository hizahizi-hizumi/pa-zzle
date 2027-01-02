import {
  hasOnePeg,
  listNextPositions,
  type PegPosition,
} from "@/games/peg-solitaire/problem/generation/peg-position";
import type { PositionReader } from "@/games/peg-solitaire/problem/generation/position-reader";
import { readingStyles } from "@/games/peg-solitaire/problem/generation/reading-styles";
import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

/**
 * `readingDepth` 手先まで読んで負けが見える手を捨て、残りからいちばん自然な手で跳び、残る手が無くなるたびに1手ずつ戻す人が、
 * 1つにするまでに取り消す手の数。だめだと分かった並びは覚えていて、別の順でも二度と入らない。
 */
export function countNaturalPlayRetractions(
  reader: PositionReader,
  start: PegPosition,
  readingDepth: number,
  random: ProblemRandom,
): number {
  const path = [start];
  const deadEnds = new Set<PegPosition>();
  let retractionCount = 0;
  for (;;) {
    const position = path.at(-1);
    if (position === undefined) {
      throw new RangeError("Peg Solitaire position cannot be cleared");
    }
    if (hasOnePeg(position)) {
      return retractionCount;
    }
    const options = listNextPositions(position)
      .filter(
        (after) =>
          !deadEnds.has(after) &&
          (reader.getLossDepth(after) ?? Number.POSITIVE_INFINITY) >=
            readingDepth,
      )
      .map((after) => ({
        after,
        naturalness: readingStyles.natural(position, after),
      }));
    if (options.length === 0) {
      deadEnds.add(position);
      path.pop();
      retractionCount += 1;
    } else {
      const best = Math.min(...options.map(({ naturalness }) => naturalness));
      const choices = options.filter(({ naturalness }) => naturalness === best);
      path.push(pickProblemValue(choices, random).after);
    }
  }
}
