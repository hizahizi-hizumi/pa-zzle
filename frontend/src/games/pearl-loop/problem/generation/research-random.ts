import type { GenerationRandom } from "@/games/pearl-loop/problem/generation/loop-shape";

const STATE_LENGTH = 624;
const SHIFT_LENGTH = 397;

function createSeededState(seed: number): Uint32Array {
  const state = new Uint32Array(STATE_LENGTH);
  state[0] = 19_650_218;
  for (let index = 1; index < STATE_LENGTH; index += 1) {
    const previous = state[index - 1]!;
    state[index] =
      Math.imul(1_812_433_253, previous ^ (previous >>> 30)) + index;
  }
  let index = 1;
  function advance(): void {
    index += 1;
    if (index >= STATE_LENGTH) {
      state[0] = state[STATE_LENGTH - 1]!;
      index = 1;
    }
  }
  for (let count = 0; count < STATE_LENGTH; count += 1) {
    const previous = state[index - 1]!;
    state[index] =
      (state[index]! ^ Math.imul(previous ^ (previous >>> 30), 1_664_525)) +
      seed;
    advance();
  }
  for (let count = 1; count < STATE_LENGTH; count += 1) {
    const previous = state[index - 1]!;
    state[index] =
      (state[index]! ^ Math.imul(previous ^ (previous >>> 30), 1_566_083_941)) -
      index;
    advance();
  }
  state[0] = 0x80000000;
  return state;
}

/**
 * 調査コード（Python の `random.Random(seed)`）と同じ乱数列。`seed` は 32 ビットに収まる整数。
 * 移植した生成が、調査と同じ候補を作ることを確かめるためだけに使う。
 */
export function createResearchRandom(seed: number): GenerationRandom {
  const state = createSeededState(seed);
  let position = STATE_LENGTH;

  function regenerate(): void {
    for (let index = 0; index < STATE_LENGTH; index += 1) {
      const mixed =
        (state[index]! & 0x80000000) |
        (state[(index + 1) % STATE_LENGTH]! & 0x7fffffff);
      state[index] =
        state[(index + SHIFT_LENGTH) % STATE_LENGTH]! ^
        (mixed >>> 1) ^
        ((mixed & 1) === 0 ? 0 : 0x9908b0df);
    }
    position = 0;
  }

  function nextWord(): number {
    if (position === STATE_LENGTH) {
      regenerate();
    }
    let value = state[position]!;
    position += 1;
    value ^= value >>> 11;
    value ^= (value << 7) & 0x9d2c5680;
    value ^= (value << 15) & 0xefc60000;
    value ^= value >>> 18;
    return value >>> 0;
  }

  return {
    next() {
      const high = nextWord() >>> 5;
      const low = nextWord() >>> 6;
      return (high * 2 ** 26 + low) / 2 ** 53;
    },
    pickIndex(count) {
      const bitCount = 32 - Math.clz32(count);
      let value: number;
      do {
        value = nextWord() >>> (32 - bitCount);
      } while (value >= count);
      return value;
    },
  };
}
