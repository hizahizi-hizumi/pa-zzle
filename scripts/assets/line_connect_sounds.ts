/**
 * 線つなぎパズルの効果音（frontend/src/games/line-connect/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、布に縫い付けたボタンどうしをつなぐ刺繍の糸。進む・戻す・切る音は、糸が布を通る擦れだけで作り、音程を持たせない。
 * 音程を持つのは、糸を留めて張る音（つながる）と、張った糸をはじく音（クリア）だけにし、つながったことを聞き分けられるようにする。
 * 通れない音は、針が布の下のボタンに当たるこもった音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/line_connect_sounds.ts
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
  "frontend/src/games/line-connect/assets/sounds",
);
const SAMPLE_RATE = 48_000;
/** 書き出す音のピークの上限。16bit にしたときに割れない余裕を残す。 */
const PEAK_LIMIT = 0.95;

type Filter = {
  type: "lowpass" | "highpass" | "bandpass";
  frequencyHz: number;
  /** 鳴っている間に、この高さまで動かす。糸が布を抜ける向きを出す。 */
  endFrequencyHz?: number;
  q?: number;
};

/**
 * 音に重ねる層。どちらも `atMs` から鳴らし、`attackMs` で立ち上げ、`decayMs` で 1/e まで減らす。
 * - `noise`: 種 `seed` の白色雑音。
 * - `tone`: 正弦波。
 */
type Layer = {
  atMs: number;
  attackMs?: number;
  decayMs: number;
  gain: number;
} & (
  | { kind: "noise"; seed: number; filters: readonly Filter[] }
  | { kind: "tone"; frequencyHz: number }
);

/** 書き出す音。`loudnessDbfs` は 50ms 窓の最大 RMS で、音の役割ごとの既存の音の範囲にそろえる。 */
type Recipe = {
  name: string;
  durationMs: number;
  loudnessDbfs: number;
  layers: readonly Layer[];
};

/** 張った糸をはじいた響き。高い倍音ほど小さく、早く消える。 */
function createPluck(
  frequencyHz: number,
  { atMs, gain, decayMs }: { atMs: number; gain: number; decayMs: number },
): Layer[] {
  return [1, 2, 3, 4].map((harmonic) => ({
    kind: "tone",
    frequencyHz: frequencyHz * harmonic,
    atMs,
    attackMs: 3,
    decayMs: decayMs / harmonic,
    gain: gain / harmonic ** 1.6,
  }));
}

/** 糸が布の目を通る擦れ。 */
function createRustle(
  seed: number,
  atMs: number,
  decayMs: number,
  fromHz: number,
  toHz: number,
): Layer {
  return {
    kind: "noise",
    seed,
    atMs,
    attackMs: 9,
    decayMs,
    gain: 0.6,
    filters: [
      { type: "highpass", frequencyHz: 500 },
      { type: "bandpass", frequencyHz: fromHz, endFrequencyHz: toHz, q: 0.8 },
    ],
  };
}

const finishFrequencies = [220, 440, 554.37, 659.25, 880] as const;

const recipes: readonly Recipe[] = [
  {
    name: "thread-drawn",
    durationMs: 55,
    loudnessDbfs: -43,
    layers: [createRustle(11, 0, 11, 1800, 3400)],
  },
  {
    name: "thread-pulled",
    durationMs: 65,
    loudnessDbfs: -45,
    layers: [createRustle(21, 0, 13, 1700, 800)],
  },
  {
    name: "thread-cut",
    durationMs: 125,
    loudnessDbfs: -40,
    layers: [
      createRustle(31, 0, 7, 2800, 2200),
      createRustle(32, 30, 8, 2200, 1600),
      createRustle(33, 62, 11, 1600, 900),
    ],
  },
  {
    name: "blocked",
    durationMs: 95,
    loudnessDbfs: -38,
    layers: [
      {
        kind: "tone",
        frequencyHz: 174.61,
        atMs: 0,
        attackMs: 2,
        decayMs: 20,
        gain: 0.5,
      },
      {
        kind: "tone",
        frequencyHz: 311.13,
        atMs: 0,
        attackMs: 2,
        decayMs: 9,
        gain: 0.2,
      },
      {
        kind: "noise",
        seed: 41,
        atMs: 0,
        decayMs: 5,
        gain: 0.35,
        filters: [{ type: "lowpass", frequencyHz: 900 }],
      },
    ],
  },
  {
    name: "thread-tied",
    durationMs: 280,
    loudnessDbfs: -35,
    layers: [
      createRustle(51, 0, 6, 2400, 3200),
      ...createPluck(659.25, { atMs: 14, gain: 0.9, decayMs: 62 }),
    ],
  },
  {
    name: "clear-pluck",
    durationMs: 300,
    loudnessDbfs: -35,
    layers: createPluck(440, { atMs: 0, gain: 0.6, decayMs: 75 }),
  },
  {
    name: "clear-finish",
    durationMs: 900,
    loudnessDbfs: -28,
    layers: finishFrequencies.flatMap((frequencyHz, index) =>
      createPluck(frequencyHz, {
        atMs: index * 16,
        gain: 0.3,
        decayMs: 280 - index * 25,
      }),
    ),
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
            const attack = (layer.attackMs ?? 1) / 1000;
            envelope.gain.setValueAtTime(0, 0);
            envelope.gain.setValueAtTime(0, at);
            envelope.gain.linearRampToValueAtTime(layer.gain, at + attack);
            envelope.gain.setTargetAtTime(0, at + attack, layer.decayMs / 1000);
            if (layer.kind === "tone") {
              const oscillator = context.createOscillator();
              oscillator.frequency.value = layer.frequencyHz;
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
              if (filter.endFrequencyHz !== undefined) {
                biquad.frequency.setValueAtTime(filter.frequencyHz, at);
                biquad.frequency.exponentialRampToValueAtTime(
                  filter.endFrequencyHz,
                  at + attack + layer.decayMs / 500,
                );
              }
              if (filter.q !== undefined) {
                biquad.Q.value = filter.q;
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
  const work = mkdtempSync(path.join(tmpdir(), "line-connect-sounds-"));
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
