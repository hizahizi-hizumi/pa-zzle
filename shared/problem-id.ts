export type ProblemId = string;

export type ProblemIdentity = Readonly<Record<string, unknown>>;

const lane1Seed = 0xdeadbeef;
const lane2Seed = 0x41c6ce57;
const base32DigitBits = 5;
const problemIdDigitsPerLane = 5;
const discardedLaneBits = 32 - base32DigitBits * problemIdDigitsPerLane;

function canonicalizeProblemIdentity(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalizeProblemIdentity).join(",")}]`;
  }
  if (typeof value === "object" && value !== null) {
    const members = Object.entries(value)
      .filter(([, member]) => member !== undefined)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
      .map(
        ([key, member]) =>
          `${JSON.stringify(key)}:${canonicalizeProblemIdentity(member)}`,
      );
    return `{${members.join(",")}}`;
  }
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    value === null
  ) {
    return JSON.stringify(value);
  }
  throw new TypeError(`Problem identity cannot contain ${typeof value}`);
}

/**
 * 文字列を2本の32bitレーンへ写す（cyrb53 と同じ混合）。
 * 問題 ID は記録や URL に残るので、アルゴリズムを変えない。
 */
function hashProblemIdentityText(text: string): readonly [number, number] {
  let lane1 = lane1Seed;
  let lane2 = lane2Seed;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    lane1 = Math.imul(lane1 ^ code, 2654435761);
    lane2 = Math.imul(lane2 ^ code, 1597334677);
  }
  lane1 = Math.imul(lane1 ^ (lane1 >>> 16), 2246822507);
  lane1 ^= Math.imul(lane2 ^ (lane2 >>> 13), 3266489909);
  lane2 = Math.imul(lane2 ^ (lane2 >>> 16), 2246822507);
  lane2 ^= Math.imul(lane1 ^ (lane1 >>> 13), 3266489909);
  return [lane2 >>> 0, lane1 >>> 0];
}

function formatLane(lane: number): string {
  return (lane >>> discardedLaneBits)
    .toString(32)
    .padStart(problemIdDigitsPerLane, "0");
}

const problemIdPattern = new RegExp(
  `^[0-9a-v]{${problemIdDigitsPerLane * 2}}$`,
);

export function isProblemId(value: string): value is ProblemId {
  return problemIdPattern.test(value);
}

export function createProblemId(identity: ProblemIdentity): ProblemId {
  const [high, low] = hashProblemIdentityText(
    canonicalizeProblemIdentity(identity),
  );
  return formatLane(high) + formatLane(low);
}

export const _private = {
  canonicalizeProblemIdentity,
};
