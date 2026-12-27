import { hashProblemSeed, type ProblemSeed } from "@/games/problem-seed";

export function selectProblemPoolEntry<Entry>(
  entries: readonly Entry[],
  seed: ProblemSeed,
  poolDescription: string,
): Entry {
  const entry = entries[hashProblemSeed(seed) % entries.length];
  if (entry === undefined) {
    throw new Error(`No ${poolDescription} problem is available`);
  }
  return entry;
}
