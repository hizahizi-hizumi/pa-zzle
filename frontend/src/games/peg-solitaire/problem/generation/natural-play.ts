import {
  hasOnePeg,
  listNextPositions,
  type PegPosition,
} from "@/games/peg-solitaire/problem/generation/peg-position";
import { readingStyles } from "@/games/peg-solitaire/problem/generation/reading-styles";
import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

/**
 * 先を読まずに、いちばん自然な手で跳び、どのペグも跳べなくなるたびに1手ずつ戻す人が、1つにするまでに取り消す手の数。
 * 行き詰まると分かった並びは覚えていて、別の順でも二度と入らない。
 */
export function countNaturalPlayRetractions(
  start: PegPosition,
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
      .filter((after) => !deadEnds.has(after))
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
