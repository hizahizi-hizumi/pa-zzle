/**
 * ぬりかべの効果音（frontend/src/games/nurikabe/assets/sounds/*.flac）を、墨と紙の音として合成して書き出す。
 *
 * ffmpeg（6.1）と、環境の全体インストールの playwright（Chromium）が要る。リポジトリのルートで次のように動かす。
 *
 *     bun scripts/assets/nurikabe_sounds.ts
 *
 * 音は Chromium の OfflineAudioContext で、正弦波と、種を固定した疑似乱数の雑音に、フィルターと音量の形を付けて描く。
 * 同じ定義からは同じ音になる。
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

const REPOSITORY = path.resolve(import.meta.dirname, "../..");
const SOUND_DIRECTORY = path.join(
  REPOSITORY,
  "frontend/src/games/nurikabe/assets/sounds",
);
const SAMPLE_RATE = 48_000;
/** 書き出す音のピークの上限。16bit にしたときに割れない余裕を残す。 */
const PEAK_LIMIT = 0.95;
/** 音の終わりで波形が途中で切れて鳴る音を消すため、最後をこの長さで 0 へ下げる。 */
const TAIL_FADE_MS = 4;

const { loadPlaywright } = createRequire(import.meta.url)(
  "../playwright-load.cjs",
) as { loadPlaywright: () => typeof import("playwright") };

type Filter = {
  type: "lowpass" | "highpass" | "bandpass" | "peaking";
  frequencyHz: number;
  q?: number;
  gainDb?: number;
};

/**
 * 音に重ねる層。どちらも `atMs` から `attackMs` で立ち上がり、`decayMs` で 1/e まで減る。
 * - `noise`: 筆・紙・硯の擦れ。`seed` で決まる白色雑音にフィルターを掛ける。
 * - `tone`: 紙と机・硯の胴の響きや、水の音の高さ。`glideMs` の間に `frequencyHz` から `endFrequencyHz` へ動く。
 */
type Layer =
  | {
      kind: "noise";
      seed: number;
      atMs: number;
      attackMs: number;
      decayMs: number;
      gain: number;
      filters: readonly Filter[];
    }
  | {
      kind: "tone";
      frequencyHz: number;
      endFrequencyHz?: number;
      glideMs?: number;
      atMs: number;
      attackMs: number;
      decayMs: number;
      gain: number;
    };

/** 書き出す音。`loudnessDbfs` は 50ms 窓の最大 RMS で、音の役割ごとの既存の音の範囲にそろえる。 */
type Recipe = {
  name: string;
  durationMs: number;
  loudnessDbfs: number;
  layers: readonly Layer[];
};

/** 筆に含ませた墨を紙に置く、柔らかく短い「とっ」。紙が机に当たる低い胴鳴りを下に敷く。 */
function createSeaPaintedLayers(
  seed: number,
  centerHz: number,
  bodyHz: number,
): Layer[] {
  return [
    {
      kind: "noise",
      seed,
      atMs: 0,
      attackMs: 2,
      decayMs: 11,
      gain: 0.6,
      filters: [
        { type: "bandpass", frequencyHz: centerHz, q: 0.9 },
        { type: "lowpass", frequencyHz: 3200 },
      ],
    },
    {
      kind: "tone",
      frequencyHz: bodyHz * 1.25,
      endFrequencyHz: bodyHz,
      glideMs: 12,
      atMs: 0,
      attackMs: 1.5,
      decayMs: 13,
      gain: 0.5,
    },
  ];
}

const recipes: readonly Recipe[] = [
  // 1問で60回を超えて鳴り、なぞると続けて鳴るので、2つのテイクを交互に鳴らす。
  {
    name: "sea-painted-1",
    durationMs: 60,
    loudnessDbfs: -41,
    layers: createSeaPaintedLayers(11, 820, 190),
  },
  {
    name: "sea-painted-2",
    durationMs: 60,
    loudnessDbfs: -41,
    layers: createSeaPaintedLayers(23, 940, 172),
  },
  {
    // 筆先で点を打つ、小さく高い「ちょん」。
    name: "island-marked",
    durationMs: 50,
    loudnessDbfs: -43,
    layers: [
      {
        kind: "noise",
        seed: 37,
        atMs: 0,
        attackMs: 1,
        decayMs: 6,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 2600, q: 1.4 }],
      },
      {
        kind: "tone",
        frequencyHz: 980,
        atMs: 0,
        attackMs: 1,
        decayMs: 9,
        gain: 0.35,
      },
    ],
  },
  {
    // 乾いた紙を指で払う、こもった短いこすれ。
    name: "emptied",
    durationMs: 60,
    loudnessDbfs: -42,
    layers: [
      {
        kind: "noise",
        seed: 53,
        atMs: 0,
        attackMs: 9,
        decayMs: 16,
        gain: 0.7,
        filters: [
          { type: "bandpass", frequencyHz: 1700, q: 0.6 },
          { type: "lowpass", frequencyHz: 2600 },
        ],
      },
    ],
  },
  {
    // 筆の軸が硯の縁に当たる、鈍く短い「こつ」。責めないよう、低く丸くする。
    name: "clue-rejected",
    durationMs: 120,
    loudnessDbfs: -41,
    layers: [
      {
        kind: "noise",
        seed: 71,
        atMs: 0,
        attackMs: 0.5,
        decayMs: 5,
        gain: 0.35,
        filters: [
          { type: "bandpass", frequencyHz: 1400, q: 1.2 },
          { type: "lowpass", frequencyHz: 3000 },
        ],
      },
      {
        kind: "tone",
        frequencyHz: 236,
        atMs: 0,
        attackMs: 1,
        decayMs: 32,
        gain: 0.55,
      },
      {
        kind: "tone",
        frequencyHz: 371,
        atMs: 0,
        attackMs: 1,
        decayMs: 18,
        gain: 0.25,
      },
    ],
  },
  {
    // 墨の海に水が満ちていく、水の滴の「ぽ」。段ごとに高さを上げて鳴らすので、基の高さは低めに置く。
    name: "cleared-step",
    durationMs: 260,
    loudnessDbfs: -35,
    layers: [
      {
        kind: "tone",
        frequencyHz: 420,
        endFrequencyHz: 700,
        glideMs: 28,
        atMs: 0,
        attackMs: 2,
        decayMs: 70,
        gain: 0.6,
      },
      {
        kind: "tone",
        frequencyHz: 1400,
        atMs: 6,
        attackMs: 2,
        decayMs: 30,
        gain: 0.12,
      },
      {
        kind: "noise",
        seed: 89,
        atMs: 0,
        attackMs: 1,
        decayMs: 6,
        gain: 0.12,
        filters: [{ type: "bandpass", frequencyHz: 2200, q: 1 }],
      },
    ],
  },
  {
    // 落款を紙に押す「とん」に、水が満ちた海の静かな響き（ハ長調の三和音）を重ねる。
    name: "cleared-finish",
    durationMs: 900,
    loudnessDbfs: -28,
    layers: [
      {
        kind: "noise",
        seed: 97,
        atMs: 0,
        attackMs: 2,
        decayMs: 18,
        gain: 0.5,
        filters: [
          { type: "bandpass", frequencyHz: 600, q: 0.8 },
          { type: "lowpass", frequencyHz: 2400 },
        ],
      },
      {
        kind: "tone",
        frequencyHz: 150,
        endFrequencyHz: 120,
        glideMs: 30,
        atMs: 0,
        attackMs: 2,
        decayMs: 40,
        gain: 0.6,
      },
      {
        kind: "tone",
        frequencyHz: 523.25,
        atMs: 40,
        attackMs: 12,
        decayMs: 260,
        gain: 0.3,
      },
      {
        kind: "tone",
        frequencyHz: 659.25,
        atMs: 70,
        attackMs: 12,
        decayMs: 240,
        gain: 0.24,
      },
      {
        kind: "tone",
        frequencyHz: 783.99,
        atMs: 100,
        attackMs: 12,
        decayMs: 220,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 1046.5,
        atMs: 130,
        attackMs: 12,
        decayMs: 180,
        gain: 0.1,
      },
    ],
  },
];

/** Chromium の OfflineAudioContext で、レシピごとの音を描く。 */
async function renderRecipes(): Promise<Record<string, Float32Array>> {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const rendered = await page.evaluate(
      async ({ recipes, sampleRate }) => {
        function toBase64(samples: Float32Array): string {
          const bytes = new Uint8Array(samples.buffer);
          let binary = "";
          for (const byte of bytes) {
            binary += String.fromCharCode(byte);
          }
          return btoa(binary);
        }
        // 種で決まる [-1, 1) の乱数列（mulberry32）。
        function createNoise(seed: number, length: number): Float32Array {
          let state = seed >>> 0;
          const samples = new Float32Array(length);
          for (let index = 0; index < length; index += 1) {
            state = (state + 0x6d2b79f5) >>> 0;
            let value = state;
            value = Math.imul(value ^ (value >>> 15), value | 1);
            value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
            samples[index] =
              (((value ^ (value >>> 14)) >>> 0) / 2 ** 32) * 2 - 1;
          }
          return samples;
        }
        const result: Record<string, string> = {};
        for (const recipe of recipes) {
          const length = Math.round((recipe.durationMs / 1000) * sampleRate);
          const context = new OfflineAudioContext(1, length, sampleRate);
          for (const layer of recipe.layers) {
            const envelope = context.createGain();
            envelope.connect(context.destination);
            const at = layer.atMs / 1000;
            const attack = layer.attackMs / 1000;
            envelope.gain.setValueAtTime(0, 0);
            envelope.gain.setValueAtTime(0, at);
            envelope.gain.linearRampToValueAtTime(layer.gain, at + attack);
            envelope.gain.setTargetAtTime(0, at + attack, layer.decayMs / 1000);
            if (layer.kind === "tone") {
              const oscillator = context.createOscillator();
              oscillator.frequency.setValueAtTime(layer.frequencyHz, at);
              if (layer.endFrequencyHz !== undefined) {
                oscillator.frequency.exponentialRampToValueAtTime(
                  layer.endFrequencyHz,
                  at + (layer.glideMs ?? 0) / 1000,
                );
              }
              oscillator.connect(envelope);
              oscillator.start(at);
              continue;
            }
            const buffer = context.createBuffer(1, length, sampleRate);
            buffer.copyToChannel(createNoise(layer.seed, length), 0);
            const source = context.createBufferSource();
            source.buffer = buffer;
            let output: AudioNode = source;
            for (const filter of layer.filters) {
              const biquad = context.createBiquadFilter();
              biquad.type = filter.type;
              biquad.frequency.value = filter.frequencyHz;
              if (filter.q !== undefined) {
                biquad.Q.value = filter.q;
              }
              if (filter.gainDb !== undefined) {
                biquad.gain.value = filter.gainDb;
              }
              output.connect(biquad);
              output = biquad;
            }
            output.connect(envelope);
            source.start(at);
          }
          const buffer = await context.startRendering();
          result[recipe.name] = toBase64(buffer.getChannelData(0).slice());
        }
        return result;
      },
      { recipes, sampleRate: SAMPLE_RATE },
    );
    return Object.fromEntries(
      Object.entries(rendered).map(([name, base64]) => {
        const bytes = Buffer.from(base64, "base64");
        return [
          name,
          new Float32Array(
            bytes.buffer.slice(
              bytes.byteOffset,
              bytes.byteOffset + bytes.byteLength,
            ),
          ),
        ];
      }),
    );
  } finally {
    await browser.close();
  }
}

/** 50ms 窓の最大 RMS（dBFS）。窓は 12.5ms ずつずらす。 */
function measureLoudness(samples: Float32Array): number {
  const window = Math.round(0.05 * SAMPLE_RATE);
  const step = Math.round(window / 4);
  let maxPower = 0;
  for (
    let start = 0;
    start < Math.max(1, samples.length - window);
    start += step
  ) {
    let power = 0;
    const end = Math.min(samples.length, start + window);
    for (let index = start; index < end; index += 1) {
      power += (samples[index] ?? 0) ** 2;
    }
    maxPower = Math.max(maxPower, power / window);
  }
  return 10 * Math.log10(maxPower + 1e-15);
}

/** 大きさを 50ms 窓の最大 RMS で `loudnessDbfs` にそろえ、最後を 0 へ下げる。 */
function shape(samples: Float32Array, loudnessDbfs: number): Float32Array {
  const scale = 10 ** ((loudnessDbfs - measureLoudness(samples)) / 20);
  const fadeLength = Math.round((TAIL_FADE_MS / 1000) * SAMPLE_RATE);
  return samples.map((sample, index) => {
    const remaining = samples.length - 1 - index;
    const fade = remaining < fadeLength ? remaining / fadeLength : 1;
    return sample * scale * fade;
  });
}

/** FLAC のメタデータから PADDING のブロックを外す。ffmpeg の FLAC は 8KB の PADDING を書くため。 */
function withoutPadding(flac: Buffer): Buffer {
  let position = 4;
  const blocks: Buffer[] = [];
  while (true) {
    const header = flac.readUInt8(position);
    const length = flac.readUIntBE(position + 1, 3);
    if ((header & 0x7f) !== 1) {
      blocks.push(Buffer.from(flac.subarray(position, position + 4 + length)));
    }
    position += 4 + length;
    if (header & 0x80) {
      break;
    }
  }
  for (const block of blocks) {
    block.writeUInt8(block.readUInt8(0) & 0x7f, 0);
  }
  const last = blocks.at(-1);
  if (last === undefined) {
    throw new Error("FLAC に STREAMINFO が無い");
  }
  last.writeUInt8(last.readUInt8(0) | 0x80, 0);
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
  const work = mkdtempSync(path.join(tmpdir(), "nurikabe-sounds-"));
  try {
    const raw = path.join(work, "samples.f32");
    writeFileSync(raw, Buffer.from(samples.buffer));
    const result = spawnSync(
      "ffmpeg",
      [
        "-nostdin",
        "-v",
        "error",
        "-y",
        "-f",
        "f32le",
        "-ar",
        String(SAMPLE_RATE),
        "-ac",
        "1",
        "-i",
        raw,
        "-c:a",
        "flac",
        "-sample_fmt",
        "s16",
        "-map_metadata",
        "-1",
        "-bitexact",
        file,
      ],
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

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      output: { type: "string", default: SOUND_DIRECTORY },
    },
  });
  const rendered = await renderRecipes();
  for (const recipe of recipes) {
    const samples = rendered[recipe.name];
    if (samples === undefined) {
      throw new Error(`描けなかった: ${recipe.name}`);
    }
    const shaped = shape(samples, recipe.loudnessDbfs);
    const file = path.join(values.output, `${recipe.name}.flac`);
    writeFlac(file, shaped);
    console.log(
      `${recipe.name}.flac ${readFileSync(file).byteLength}B ${measureLoudness(shaped).toFixed(1)}dBFS`,
    );
  }
}

await main();
