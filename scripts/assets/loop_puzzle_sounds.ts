/**
 * ループパズルの効果音（frontend/src/games/loop-puzzle/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、木の板と、乾いた物の擦れ。線を引く音は木を打つ短い音、× は2度続く短い擦れ、空白に戻す音は
 * 1度のやわらかい擦れにする。クリアは、輪の中へ塗りが広がる間に高さを変えて鳴らす木の板の1音と、その後の木の板の和音。
 *
 * 録音は使わず、叩いた木の振動の模型（減衰する倍音の和）と、種を固定した雑音を重ねて描く。ffmpeg（6.1）が要る。
 *
 *     bun scripts/assets/loop_puzzle_sounds.ts
 */

import path from "node:path";
import { parseArgs } from "node:util";
import { writeFlac } from "./sound_synthesis/flac";
import { gameSoundDirectory } from "./sound_synthesis/game_sound_directory";
import {
  measureSlidingRms50,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";
import { SAMPLE_RATE } from "./sound_synthesis/sample_rate";

/** 叩いた物の部分音。`ratio` は基本の高さに対する倍率、`decayRatio` は基本の減衰に対する倍率。 */
type Overtone = { ratio: number; level: number; decayRatio: number };

/** 両端の自由な木の板。高い部分音ほど早く消え、乾いて聞こえる。 */
const woodPartials: readonly Overtone[] = [
  { ratio: 1, level: 1, decayRatio: 1 },
  { ratio: 2.76, level: 0.45, decayRatio: 0.45 },
  { ratio: 5.4, level: 0.18, decayRatio: 0.22 },
];

/**
 * 音に重ねる層。`gain` は、層ごとに RMS を 1 にそろえてから掛ける。
 * - `strike`: 木の板を叩く。`frequencyHz` で鳴り、`decayMs` で 1/e まで減る。
 * - `rub`: `lowHz`〜`highHz` の擦れる雑音。`attackMs` で立ち上がり、`decayMs` で 1/e まで減る。
 */
type Layer = {
  atMs: number;
  durationMs: number;
  gain: number;
} & (
  | {
      kind: "strike";
      frequencyHz: number;
      decayMs: number;
    }
  | {
      kind: "rub";
      seed: number;
      lowHz: number;
      highHz: number;
      attackMs: number;
      decayMs: number;
    }
);

const chordFrequencies = [523.25, 659.26, 783.99] as const;

const recipes: readonly Recipe<Layer>[] = [
  {
    name: "line-drawn",
    durationMs: 90,
    loudnessDbfs: -37,
    layers: [
      {
        kind: "strike",
        atMs: 0,
        durationMs: 90,
        gain: 1,
        frequencyHz: 415,
        decayMs: 15,
      },
      // 打った手応えになる低い音。
      {
        kind: "strike",
        atMs: 2,
        durationMs: 88,
        gain: 0.7,
        frequencyHz: 165,
        decayMs: 20,
      },
      {
        kind: "rub",
        atMs: 0,
        durationMs: 10,
        seed: 2,
        gain: 0.25,
        lowHz: 900,
        highHz: 3200,
        attackMs: 0.5,
        decayMs: 2.5,
      },
    ],
  },
  {
    name: "cross-marked",
    durationMs: 90,
    loudnessDbfs: -44,
    layers: [3, 4].map(
      (seed, step): Layer => ({
        kind: "rub",
        atMs: step * 40,
        durationMs: 50,
        seed,
        gain: 1 - step * 0.2,
        lowHz: 1500,
        highHz: 5200,
        attackMs: 5,
        decayMs: 11,
      }),
    ),
  },
  {
    name: "emptied",
    durationMs: 80,
    loudnessDbfs: -43,
    layers: [
      {
        kind: "rub",
        atMs: 0,
        durationMs: 80,
        seed: 5,
        gain: 1,
        lowHz: 500,
        highHz: 2200,
        attackMs: 14,
        decayMs: 18,
      },
    ],
  },
  {
    name: "clear-step",
    durationMs: 260,
    loudnessDbfs: -35,
    layers: [
      {
        kind: "strike",
        atMs: 0,
        durationMs: 260,
        gain: 1,
        frequencyHz: 523.25,
        decayMs: 62,
      },
    ],
  },
  {
    name: "clear-chord",
    durationMs: 900,
    loudnessDbfs: -29,
    layers: [
      ...chordFrequencies.map(
        (frequencyHz, index): Layer => ({
          kind: "strike",
          atMs: index * 16,
          durationMs: 900 - index * 16,
          gain: 1,
          frequencyHz,
          decayMs: 210,
        }),
      ),
    ],
  },
];

/** 種から同じ列を返す乱数（mulberry32）。書き出すたびに同じ音にする。 */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}

function toSampleCount(durationMs: number): number {
  return Math.round((durationMs / 1000) * SAMPLE_RATE);
}

/** 叩いた瞬間のぷつっという切れ目を無くす立ち上がり。 */
const STRIKE_ATTACK_MS = 0.6;

function renderStrike({
  frequencyHz,
  decayMs,
  durationMs,
}: Extract<Layer, { kind: "strike" }>): Float64Array {
  return Float64Array.from(
    { length: toSampleCount(durationMs) },
    (_, index) => {
      const seconds = index / SAMPLE_RATE;
      const ms = seconds * 1000;
      const vibration = woodPartials.reduce(
        (sum, { ratio, level, decayRatio }) =>
          sum +
          level *
            Math.sin(2 * Math.PI * frequencyHz * ratio * seconds) *
            Math.exp(-ms / (decayMs * decayRatio)),
        0,
      );
      return vibration * Math.min(1, ms / STRIKE_ATTACK_MS);
    },
  );
}

/** 1次の低域通過を2回と、高域通過を掛けた雑音。 */
function renderRub({
  lowHz,
  highHz,
  attackMs,
  decayMs,
  durationMs,
  seed,
}: Extract<Layer, { kind: "rub" }>): Float64Array {
  const random = createRandom(seed);
  const keepHigh = Math.exp((-2 * Math.PI * highHz) / SAMPLE_RATE);
  const keepLow = Math.exp((-2 * Math.PI * lowHz) / SAMPLE_RATE);
  let smooth = 0;
  let smoother = 0;
  let drift = 0;
  return Float64Array.from(
    { length: toSampleCount(durationMs) },
    (_, index) => {
      const ms = (index / SAMPLE_RATE) * 1000;
      smooth = (1 - keepHigh) * (random() * 2 - 1) + keepHigh * smooth;
      smoother = (1 - keepHigh) * smooth + keepHigh * smoother;
      drift = (1 - keepLow) * smoother + keepLow * drift;
      return (
        (smoother - drift) *
        Math.min(1, ms / attackMs) *
        Math.exp(-ms / decayMs)
      );
    },
  );
}

function renderRecipe({ durationMs, layers }: Recipe<Layer>): Float32Array {
  const output = new Float32Array(toSampleCount(durationMs));
  for (const layer of layers) {
    const samples =
      layer.kind === "strike" ? renderStrike(layer) : renderRub(layer);
    const power =
      samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length;
    const scale = layer.gain / Math.sqrt(power);
    const offset = toSampleCount(layer.atMs);
    samples.forEach((sample, index) => {
      if (offset + index < output.length) {
        output[offset + index] = (output[offset + index] ?? 0) + sample * scale;
      }
    });
  }
  return output;
}

/** 終わりの1割（長くて 40ms）を 0 へ下ろす。切れ目でぷつっと鳴らないようにする。 */
function fadeOutTail(samples: Float32Array): Float32Array {
  const fadeLength = Math.min(samples.length / 10, toSampleCount(40));
  return samples.map((sample, index) => {
    const remaining = samples.length - 1 - index;
    return remaining < fadeLength ? (sample * remaining) / fadeLength : sample;
  });
}

function normalize(samples: Float32Array, loudnessDbfs: number): Float32Array {
  const scale = 10 ** ((loudnessDbfs - measureSlidingRms50(samples)) / 20);
  return samples.map((sample) => sample * scale);
}

function main(): void {
  const { values } = parseArgs({
    options: {
      output: { type: "string", default: gameSoundDirectory("loop-puzzle") },
    },
  });
  for (const recipe of recipes) {
    const samples = normalize(
      fadeOutTail(renderRecipe(recipe)),
      recipe.loudnessDbfs,
    );
    const bytes = writeFlac(
      path.join(values.output, `${recipe.name}.flac`),
      samples,
      ["-compression_level", "12", "-map_metadata", "-1", "-bitexact"],
    );
    console.log(
      `${recipe.name}.flac ${bytes}B ${measureSlidingRms50(samples).toFixed(1)}dBFS`,
    );
  }
}

main();
