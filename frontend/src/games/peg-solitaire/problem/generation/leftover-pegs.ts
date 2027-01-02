import {
  hasPeg,
  listNextPositions,
  listPegHoles,
  type PegPosition,
} from "@/games/peg-solitaire/problem/generation/peg-position";

/**
 * どう跳んでも、そのうちの1つ以上が、一度も跳ばず跳び越されもせずに残るペグの組。1つにできない並びから、最も小さい組の大きさを
 * 返す。`maximumSize` 個までの組が無ければ null。
 * 小さい組があれば、「この2つのどちらかが必ず残る」のように、間違いの理由を後から短く言える。
 */
export function measureLeftoverGroupSize(
  position: PegPosition,
  maximumSize: number,
): number | null {
  const pegHoles = listPegHoles(position);
  const leftovers = listLeftovers(position, pegHoles);

  /** `chosen` の組に、`from` 番目から後のペグを `count` 個まで足して、どの終わり方でも1つは残る組を作れるか。 */
  function canCover(chosen: number, from: number, count: number): boolean {
    if (leftovers.every((leftover) => (leftover & chosen) !== 0)) {
      return true;
    }
    return (
      count > 0 &&
      pegHoles
        .keys()
        .drop(from)
        .some((index) => canCover(chosen | (1 << index), index + 1, count - 1))
    );
  }

  for (let size = 1; size <= maximumSize; size += 1) {
    if (canCover(0, 0, size)) {
      return size;
    }
  }
  return null;
}

/** どのペグも跳べなくなったときに、始めから触れられていないペグの組を、終わり方ごとに集める。ペグの組は、`pegHoles` の順のビットで表す。 */
function listLeftovers(
  start: PegPosition,
  pegHoles: readonly number[],
): number[] {
  const allPegs = 2 ** pegHoles.length;
  const leftovers = new Set<number>();
  const visited = new Set<number>();
  const waiting = [{ position: start, untouched: allPegs - 1 }];
  for (let state = waiting.pop(); state; state = waiting.pop()) {
    const { position, untouched } = state;
    const key = position * allPegs + untouched;
    if (visited.has(key)) {
      continue;
    }
    visited.add(key);
    const followings = listNextPositions(position);
    if (followings.length === 0) {
      leftovers.add(untouched);
    }
    for (const after of followings) {
      waiting.push({
        position: after,
        untouched: pegHoles.reduce(
          (mask, pegHole, index) =>
            hasPeg(after, pegHole) ? mask : mask & ~(1 << index),
          untouched,
        ),
      });
    }
  }
  return [...leftovers];
}
