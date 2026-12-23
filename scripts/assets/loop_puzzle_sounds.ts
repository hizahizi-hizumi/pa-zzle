/**
 * ループパズルの効果音（frontend/src/games/loop-puzzle/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、牧場の杭と柵と草。柵を立てる音は木の杭を木づちで打つ短い音、× は草を2度踏む擦れ、空白に戻す音は
 * 踏んだ草を手で1度ならす音にする。クリアは、柵が順に跳ねる間に高さを変えて鳴らす木の板の1音と、羊の首の鈴を重ねた和音。
 *
 * 録音は使わず、叩いた木と鈴の振動の模型（減衰する倍音の和）と、種を固定した雑音を重ねて描く。ffmpeg（6.1）が要る。
 *
 *     bun scripts/assets/loop_puzzle_sounds.ts
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

const REPOSITORY = path.resolve(import.meta.dirname, "../..");
const SOUND_DIRECTORY = path.join(
  REPOSITORY,
  "frontend/src/games/loop-puzzle/assets/sounds",
);
const SAMPLE_RATE = 48_000;
/** 書き出す音のピークの上限。16bit にしたときに割れない余裕を残す。 */
const PEAK_LIMIT = 0.95;

/** 叩いた物の部分音。`ratio` は基本の高さに対する倍率、`decayRatio` は基本の減衰に対する倍率。 */
type Overtone = { ratio: number; level: number; decayRatio: number };

/** 両端の自由な木の板。高い部分音ほど早く消え、乾いて聞こえる。 */
const woodPartials: readonly Overtone[] = [
  { ratio: 1, level: 1, decayRatio: 1 },
  { ratio: 2.76, level: 0.45, decayRatio: 0.45 },
  { ratio: 5.4, level: 0.18, decayRatio: 0.22 },
];

/** 小さな鈴。わずかにずれた2本の低い部分音が、ゆっくりうなる。 */
const bellPartials: readonly Overtone[] = [
  { ratio: 1, level: 1, decayRatio: 1 },
  { ratio: 1.006, level: 0.6, decayRatio: 0.9 },
  { ratio: 2.4, level: 0.28, decayRatio: 0.5 },
  { ratio: 4.1, level: 0.1, decayRatio: 0.3 },
];

const partialsByMaterial = { wood: woodPartials, bell: bellPartials } as const;

/**
 * 音に重ねる層。`gain` は、層ごとに RMS を 1 にそろえてから掛ける。
 * - `strike`: `material` の物を叩く。`frequencyHz` で鳴り、`decayMs` で 1/e まで減る。
 * - `rub`: `lowHz`〜`highHz` の擦れる雑音。`attackMs` で立ち上がり、`decayMs` で 1/e まで減る。
 */
type Layer = {
  atMs: number;
  durationMs: number;
  gain: number;
} & (
  | {
      kind: "strike";
      material: keyof typeof partialsByMaterial;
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

/** 書き出す音。`loudnessDbfs` は 50ms 窓の最大 RMS で、役割と鳴る頻度が同じ既存の音の範囲にそろえる。 */
type Recipe = {
  name: string;
  durationMs: number;
  loudnessDbfs: number;
  layers: readonly Layer[];
};

const chordFrequencies = [523.25, 659.26, 783.99] as const;

const recipes: readonly Recipe[] = [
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
        material: "wood",
        frequencyHz: 415,
        decayMs: 15,
      },
      // 杭が土に入る低い手応え。
      {
        kind: "strike",
        atMs: 2,
        durationMs: 88,
        gain: 0.7,
        material: "wood",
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
        material: "wood",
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
          material: "wood",
          frequencyHz,
          decayMs: 210,
        }),
      ),
      // 羊が入ってくるのに合わせて、首の鈴が2度揺れる。
      ...[140, 300].map(
        (atMs, index): Layer => ({
          kind: "strike",
          atMs,
          durationMs: 900 - atMs,
          gain: 0.42 - index * 0.12,
          material: "bell",
          frequencyHz: index === 0 ? 1567.98 : 1318.51,
          decayMs: 170,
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
  material,
  frequencyHz,
  decayMs,
  durationMs,
}: Extract<Layer, { kind: "strike" }>): Float64Array {
  return Float64Array.from(
    { length: toSampleCount(durationMs) },
    (_, index) => {
      const seconds = index / SAMPLE_RATE;
      const ms = seconds * 1000;
      const vibration = partialsByMaterial[material].reduce(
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

function renderRecipe({ durationMs, layers }: Recipe): Float32Array {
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

/** 50ms の窓を1標本ずつ動かした RMS の最大値（dBFS）。50ms 以下の音は全体の RMS。 */
function measureLoudness(samples: Float32Array): number {
  const window = Math.min(samples.length, toSampleCount(50));
  let power = 0;
  let maxPower = 0;
  samples.forEach((sample, index) => {
    power += sample ** 2 - (samples[index - window] ?? 0) ** 2;
    if (index >= window - 1) {
      maxPower = Math.max(maxPower, power / window);
    }
  });
  return 10 * Math.log10(maxPower);
}

function normalize(samples: Float32Array, loudnessDbfs: number): Float32Array {
  const scale = 10 ** ((loudnessDbfs - measureLoudness(samples)) / 20);
  return samples.map((sample) => sample * scale);
}

/** FLAC のメタデータから PADDING のブロックを外す。ffmpeg の FLAC は 8KB の PADDING を書くため。 */
function withoutPadding(flac: Buffer): Buffer {
  let position = 4;
  const blocks: Buffer[] = [];
  while (true) {
    const header = flac[position] ?? 0;
    const length = flac.readUIntBE(position + 1, 3);
    if ((header & 0x7f) !== 1) {
      blocks.push(Buffer.from(flac.subarray(position, position + 4 + length)));
    }
    position += 4 + length;
    if (header & 0x80) {
      break;
    }
  }
  blocks.forEach((block, index) => {
    const lastFlag = index === blocks.length - 1 ? 0x80 : 0;
    block[0] = ((block[0] ?? 0) & 0x7f) | lastFlag;
  });
  return Buffer.concat([
    flac.subarray(0, 4),
    ...blocks,
    flac.subarray(position),
  ]);
}

/** 16bit の FLAC にする。STREAMINFO に長さと MD5 を書き戻せるよう、ffmpeg にはパイプではなくファイルへ書かせる。 */
function writeFlac(file: string, samples: Float32Array): void {
  const peak = samples.reduce(
    (max, sample) => Math.max(max, Math.abs(sample)),
    0,
  );
  if (peak >= PEAK_LIMIT) {
    throw new Error(`ピークが大きすぎる: ${path.basename(file)}`);
  }
  const work = mkdtempSync(path.join(tmpdir(), "loop-puzzle-sounds-"));
  try {
    const raw = path.join(work, "samples.f32");
    writeFileSync(raw, Buffer.from(samples.buffer));
    const result = spawnSync(
      "ffmpeg",
      [
        ["-nostdin", "-v", "error", "-y"],
        ["-f", "f32le", "-ar", String(SAMPLE_RATE), "-ac", "1", "-i", raw],
        ["-c:a", "flac", "-compression_level", "12", "-sample_fmt", "s16"],
        ["-map_metadata", "-1", "-bitexact", file],
      ].flat(),
      { stdio: "inherit" },
    );
    if (result.status !== 0) {
      throw new Error(`ffmpeg が失敗した: ${path.basename(file)}`);
    }
    writeFileSync(file, withoutPadding(readFileSync(file)));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

function main(): void {
  const { values } = parseArgs({
    options: {
      output: { type: "string", default: SOUND_DIRECTORY },
    },
  });
  for (const recipe of recipes) {
    const samples = normalize(
      fadeOutTail(renderRecipe(recipe)),
      recipe.loudnessDbfs,
    );
    const file = path.join(values.output, `${recipe.name}.flac`);
    writeFlac(file, samples);
    console.log(
      `${recipe.name}.flac ${readFileSync(file).byteLength}B ${measureLoudness(samples).toFixed(1)}dBFS`,
    );
  }
}

main();
