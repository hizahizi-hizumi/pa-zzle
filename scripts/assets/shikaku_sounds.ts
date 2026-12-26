/**
 * 四角に切れの効果音（frontend/src/games/shikaku/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、鉛筆と定規と、木の物。なぞる音は鉛筆の先が方眼の線を越える小さな当たり、四角を引く音は定規に沿った
 * 鉛筆の「シャッ」と止める当たり、数字とマスの数が合った四角の音は木の物を置く「コトッ」、消す音は消しゴムを2回こする低い擦れにする。
 * クリアは、四角を段ごとに照らすときの、スイッチを入れる当たりと響き（1本を高さを変えて鳴らす）と、木の戸が閉まるような当たりに重ねた和音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/shikaku_sounds.ts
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
  "frontend/src/games/shikaku/assets/sounds",
);
const SAMPLE_RATE = 48_000;
/** 書き出す音のピークの上限。16bit にしたときに割れない余裕を残す。 */
const PEAK_LIMIT = 0.95;

type Filter = {
  type: "lowpass" | "highpass" | "bandpass";
  frequencyHz: number;
  q?: number;
};

/**
 * 音に重ねる層。
 * - `noise`: 種 `seed` の白色雑音を `atMs` から鳴らし、`decayMs` で 1/e まで減らす。
 * - `tone`: `atMs` から鳴らし、`decayMs` で 1/e まで減る正弦波。`attackMs` で立ち上がりをやわらげる。
 */
type Layer =
  | {
      kind: "noise";
      seed: number;
      atMs: number;
      decayMs: number;
      gain: number;
      filters: readonly Filter[];
    }
  | {
      kind: "tone";
      frequencyHz: number;
      atMs: number;
      attackMs?: number;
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

const recipes: readonly Recipe[] = [
  {
    name: "traced",
    durationMs: 30,
    loudnessDbfs: -46,
    layers: [
      {
        kind: "noise",
        seed: 1,
        atMs: 0,
        decayMs: 3,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 3400, q: 1.1 }],
      },
      {
        kind: "tone",
        frequencyHz: 620,
        atMs: 0,
        decayMs: 4,
        gain: 0.12,
      },
    ],
  },
  {
    name: "walled",
    durationMs: 110,
    loudnessDbfs: -38,
    layers: [
      {
        kind: "noise",
        seed: 2,
        atMs: 0,
        decayMs: 16,
        gain: 0.35,
        filters: [{ type: "bandpass", frequencyHz: 4200, q: 0.9 }],
      },
      {
        kind: "noise",
        seed: 3,
        atMs: 14,
        decayMs: 16,
        gain: 0.4,
        filters: [{ type: "bandpass", frequencyHz: 5600, q: 1.1 }],
      },
      {
        kind: "noise",
        seed: 4,
        atMs: 46,
        decayMs: 2,
        gain: 0.9,
        filters: [{ type: "bandpass", frequencyHz: 2300, q: 0.8 }],
      },
      {
        kind: "tone",
        frequencyHz: 540,
        atMs: 46,
        decayMs: 8,
        gain: 0.22,
      },
    ],
  },
  {
    name: "furnished",
    durationMs: 120,
    loudnessDbfs: -36,
    layers: [
      {
        kind: "noise",
        seed: 5,
        atMs: 0,
        decayMs: 2.5,
        gain: 0.6,
        filters: [{ type: "lowpass", frequencyHz: 1600, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 196,
        atMs: 0,
        attackMs: 1.5,
        decayMs: 20,
        gain: 0.42,
      },
      {
        kind: "tone",
        frequencyHz: 431,
        atMs: 0,
        decayMs: 11,
        gain: 0.24,
      },
      {
        kind: "tone",
        frequencyHz: 880,
        atMs: 1,
        decayMs: 6,
        gain: 0.08,
      },
    ],
  },
  {
    name: "erased",
    durationMs: 110,
    loudnessDbfs: -41,
    layers: [
      {
        kind: "noise",
        seed: 6,
        atMs: 0,
        decayMs: 11,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 1100, q: 0.7 }],
      },
      {
        kind: "noise",
        seed: 7,
        atMs: 48,
        decayMs: 12,
        gain: 0.45,
        filters: [{ type: "bandpass", frequencyHz: 850, q: 0.7 }],
      },
    ],
  },
  {
    name: "lit",
    durationMs: 220,
    loudnessDbfs: -36,
    layers: [
      {
        kind: "noise",
        seed: 8,
        atMs: 0,
        decayMs: 1.5,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 2600, q: 0.9 }],
      },
      {
        kind: "tone",
        frequencyHz: 784,
        atMs: 6,
        attackMs: 6,
        decayMs: 55,
        gain: 0.3,
      },
      {
        kind: "tone",
        frequencyHz: 1176,
        atMs: 6,
        attackMs: 6,
        decayMs: 38,
        gain: 0.12,
      },
      {
        kind: "tone",
        frequencyHz: 1568,
        atMs: 6,
        attackMs: 6,
        decayMs: 24,
        gain: 0.06,
      },
    ],
  },
  {
    name: "housed",
    durationMs: 760,
    loudnessDbfs: -28,
    layers: [
      {
        kind: "noise",
        seed: 9,
        atMs: 0,
        decayMs: 7,
        gain: 0.5,
        filters: [{ type: "lowpass", frequencyHz: 700, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 98,
        atMs: 0,
        attackMs: 2,
        decayMs: 34,
        gain: 0.4,
      },
      {
        kind: "tone",
        frequencyHz: 196,
        atMs: 0,
        attackMs: 2,
        decayMs: 20,
        gain: 0.16,
      },
      {
        kind: "tone",
        frequencyHz: 261.63,
        atMs: 0,
        attackMs: 10,
        decayMs: 215,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 392,
        atMs: 16,
        attackMs: 10,
        decayMs: 195,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 523.25,
        atMs: 32,
        attackMs: 10,
        decayMs: 175,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 659.25,
        atMs: 48,
        attackMs: 10,
        decayMs: 155,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 784,
        atMs: 64,
        attackMs: 10,
        decayMs: 130,
        gain: 0.2,
      },
    ],
  },
];

function loadPlaywright(): typeof import("playwright") {
  const { loadPlaywright: load } = createRequire(import.meta.url)(
    "../playwright-load.cjs",
  );
  return load();
}

/** Chromium の OfflineAudioContext で、レシピごとの音を描く。返すのは 48kHz・モノラルの f32 の標本。 */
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
        const result: Record<string, string> = {};
        for (const recipe of recipes) {
          const length = Math.round((recipe.durationMs / 1000) * sampleRate);
          const context = new OfflineAudioContext(1, length, sampleRate);
          for (const layer of recipe.layers) {
            const envelope = context.createGain();
            envelope.connect(context.destination);
            const at = layer.atMs / 1000;
            if (layer.kind === "tone") {
              const oscillator = context.createOscillator();
              oscillator.frequency.value = layer.frequencyHz;
              const attack = (layer.attackMs ?? 1) / 1000;
              envelope.gain.setValueAtTime(0, 0);
              envelope.gain.setValueAtTime(0, at);
              envelope.gain.linearRampToValueAtTime(layer.gain, at + attack);
              envelope.gain.setTargetAtTime(
                0,
                at + attack,
                layer.decayMs / 1000,
              );
              oscillator.connect(envelope);
              oscillator.start(at);
              continue;
            }
            const random = createRandom(layer.seed);
            const noise = context.createBuffer(1, length, sampleRate);
            const samples = noise.getChannelData(0);
            for (let index = 0; index < samples.length; index += 1) {
              samples[index] = random() * 2 - 1;
            }
            const source = context.createBufferSource();
            source.buffer = noise;
            let output: AudioNode = source;
            for (const filter of layer.filters) {
              const biquad = context.createBiquadFilter();
              biquad.type = filter.type;
              biquad.frequency.value = filter.frequencyHz;
              if (filter.q !== undefined) {
                biquad.Q.value = filter.q;
              }
              output.connect(biquad);
              output = biquad;
            }
            output.connect(envelope);
            envelope.gain.setValueAtTime(0, 0);
            envelope.gain.setValueAtTime(layer.gain, at);
            envelope.gain.setTargetAtTime(0, at, layer.decayMs / 1000);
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

/** 終わりを 5ms で 0 へ下ろす。切れ目でぷつっと鳴らないようにする。 */
function fadeOutTail(samples: Float32Array): Float32Array {
  const fadeLength = Math.round(0.005 * SAMPLE_RATE);
  return samples.map((sample, index) => {
    const remaining = samples.length - index;
    return remaining < fadeLength ? (sample * remaining) / fadeLength : sample;
  });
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

/** 大きさを 50ms 窓の最大 RMS で `loudnessDbfs` にそろえる。 */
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
  for (const block of blocks) {
    block[0] = (block[0] ?? 0) & 0x7f;
  }
  const last = blocks.at(-1);
  if (last) {
    last[0] = (last[0] ?? 0) | 0x80;
  }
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
  const work = mkdtempSync(path.join(tmpdir(), "shikaku-sounds-"));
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
    const samples = normalize(
      fadeOutTail(rendered[recipe.name] ?? new Float32Array()),
      recipe.loudnessDbfs,
    );
    const file = path.join(values.output, `${recipe.name}.flac`);
    writeFlac(file, samples);
    console.log(
      `${recipe.name}.flac ${readFileSync(file).byteLength}B ${measureLoudness(samples).toFixed(1)}dBFS`,
    );
  }
}

await main();
