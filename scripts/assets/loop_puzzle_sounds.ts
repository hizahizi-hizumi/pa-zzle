/**
 * ループパズルの効果音（frontend/src/games/loop-puzzle/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、板に並ぶピンとひも。線を引く音は張ったひもを弾いて指で止めた短い音、× はチョークで板に2画で書く擦れ、
 * 空白に戻す音は板を布で拭う音にする。クリアは、光がひもを伝う間に高さを変えて鳴らすひもの1音と、布が張られたことを
 * 返すひもの和音。
 *
 * 録音は使わず、弾いた弦の模型（Karplus-Strong）と、種を固定した雑音を重ねて描く。ffmpeg（6.1）が要る。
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

/**
 * 音に重ねる層。`gain` は、層ごとに RMS を 1 にそろえてから掛ける。
 * - `pluck`: `frequencyHz` に張ったひもを弾く。`damping` が大きいほど高い倍音が早く消え、`decayMs` で 1/e まで減る。
 * - `rub`: `lowHz`〜`highHz` の擦れる雑音。`attackMs` で立ち上がり、`decayMs` で 1/e まで減る。
 */
type Layer = {
  atMs: number;
  durationMs: number;
  seed: number;
  gain: number;
} & (
  | { kind: "pluck"; frequencyHz: number; damping: number; decayMs: number }
  | {
      kind: "rub";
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

const chordFrequencies = [523.25, 659.26, 783.99, 1046.5] as const;

const recipes: readonly Recipe[] = [
  {
    name: "line-drawn",
    durationMs: 80,
    loudnessDbfs: -38,
    layers: [
      {
        kind: "pluck",
        atMs: 0,
        durationMs: 80,
        seed: 1,
        gain: 1,
        frequencyHz: 392,
        damping: 0.5,
        decayMs: 22,
      },
      {
        kind: "rub",
        atMs: 0,
        durationMs: 12,
        seed: 2,
        gain: 0.2,
        lowHz: 700,
        highHz: 2400,
        attackMs: 0.5,
        decayMs: 3,
      },
    ],
  },
  {
    name: "cross-marked",
    durationMs: 50,
    loudnessDbfs: -43,
    layers: [3, 4].map(
      (seed, stroke): Layer => ({
        kind: "rub",
        atMs: stroke * 24,
        durationMs: 25,
        seed,
        gain: 1 - stroke * 0.1,
        lowHz: 1200,
        highHz: 3600,
        attackMs: 0.5,
        decayMs: 5,
      }),
    ),
  },
  {
    name: "emptied",
    durationMs: 60,
    loudnessDbfs: -42,
    layers: [
      {
        kind: "rub",
        atMs: 0,
        durationMs: 60,
        seed: 5,
        gain: 1,
        lowHz: 300,
        highHz: 1000,
        attackMs: 8,
        decayMs: 14,
      },
    ],
  },
  {
    name: "clear-step",
    durationMs: 260,
    loudnessDbfs: -36,
    layers: [
      {
        kind: "pluck",
        atMs: 0,
        durationMs: 260,
        seed: 6,
        gain: 1,
        frequencyHz: 523.25,
        damping: 0.3,
        decayMs: 80,
      },
    ],
  },
  {
    name: "clear-chord",
    durationMs: 650,
    loudnessDbfs: -29,
    layers: chordFrequencies.map(
      (frequencyHz, index): Layer => ({
        kind: "pluck",
        atMs: index * 18,
        durationMs: 650 - index * 18,
        seed: 30 + index,
        gain: 1,
        frequencyHz,
        damping: 0.25,
        decayMs: 220,
      }),
    ),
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

/** 爪ではなく指の腹で弾いた丸さにするため、弾く前のひもの形をならす回数。 */
const PLUCK_SMOOTHING_COUNT = 24;

function renderPluck({
  frequencyHz,
  damping,
  decayMs,
  durationMs,
  seed,
}: Extract<Layer, { kind: "pluck" }>): Float64Array {
  const random = createRandom(seed);
  // ならしと減衰で半標本ずつ遅れる分を長さから除き、残りの端数は隣の標本との間で読む。
  const period = SAMPLE_RATE / frequencyHz - damping;
  const length = Math.floor(period);
  const fraction = period - length;
  let string = Float64Array.from(
    { length: length + 1 },
    () => random() * 2 - 1,
  );
  for (let count = 0; count < PLUCK_SMOOTHING_COUNT; count += 1) {
    string = string.map(
      (value, index) => (value + (string.at(index - 1) ?? 0)) / 2,
    );
  }
  const mean = string.reduce((sum, value) => sum + value, 0) / string.length;
  const output = new Float64Array(toSampleCount(durationMs));
  const history = new Float64Array(output.length);

  function read(index: number): number {
    return index < 0
      ? (string[index + string.length] ?? 0) - mean
      : (history[index] ?? 0);
  }

  for (let index = 0; index < output.length; index += 1) {
    const current =
      read(index - length) * (1 - fraction) +
      read(index - length - 1) * fraction;
    const previous =
      index < length + 2
        ? current
        : read(index - length - 1) * (1 - fraction) +
          read(index - length - 2) * fraction;
    history[index] = (1 - damping) * current + damping * previous;
    const ms = (index / SAMPLE_RATE) * 1000;
    output[index] = (history[index] ?? 0) * Math.exp(-ms / decayMs);
  }
  return output;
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
      layer.kind === "pluck" ? renderPluck(layer) : renderRub(layer);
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
