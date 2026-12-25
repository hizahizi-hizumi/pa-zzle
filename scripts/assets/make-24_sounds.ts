/**
 * メイク24の効果音（frontend/src/games/make-24/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、白い地に置いた字。金属や木を思わせる響きは使わず、輪郭の丸い澄んだ音を主にして作る。
 * 式に入れられない音は、字が左右に振れるのに合わせた、低くやわらかい2音にする。
 * クリアは、「= 24」が大きくなるのに合わせて高さが上がる音と、大きくなり切った所で開く和音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/make-24_sounds.ts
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
  "frontend/src/games/make-24/assets/sounds",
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
 *   `glide` を渡すと、高さが `toFrequencyHz` へ、残りの差を `timeConstantMs` ごとに 1/e にしながら近づく。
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
      glide?: { toFrequencyHz: number; timeConstantMs: number };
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

/** 丸い音の倍音。整数倍だけを薄く重ね、上の倍音ほど先に消して濁らせない。 */
const roundPartials = [
  { ratio: 1, gain: 1, decayRatio: 1 },
  { ratio: 2, gain: 0.18, decayRatio: 0.5 },
  { ratio: 3, gain: 0.05, decayRatio: 0.25 },
] as const;

type RoundTone = Omit<Extract<Layer, { kind: "tone" }>, "kind">;

function createRoundTone({
  frequencyHz,
  glide,
  decayMs,
  gain,
  ...timing
}: RoundTone): Layer[] {
  return roundPartials.map((partial) => ({
    ...timing,
    kind: "tone",
    frequencyHz: frequencyHz * partial.ratio,
    glide: glide && {
      ...glide,
      toFrequencyHz: glide.toFrequencyHz * partial.ratio,
    },
    decayMs: decayMs * partial.decayRatio,
    gain: gain * partial.gain,
  }));
}

/** 結果の報酬の音と同じハ長調。 */
const pitches = {
  a4: 440,
  c5: 523.25,
  g5: 783.99,
  c6: 1046.5,
  e6: 1318.51,
} as const;

const recipes: readonly Recipe[] = [
  {
    name: "repelled",
    durationMs: 180,
    loudnessDbfs: -39,
    layers: [
      {
        kind: "noise",
        seed: 21,
        atMs: 0,
        decayMs: 4,
        gain: 0.2,
        filters: [{ type: "lowpass", frequencyHz: 1200 }],
      },
      ...createRoundTone({
        frequencyHz: pitches.c5,
        atMs: 0,
        attackMs: 3,
        decayMs: 16,
        gain: 0.45,
      }),
      // 式が反対側へ振れ切る時に鳴らす。
      ...createRoundTone({
        frequencyHz: pitches.a4,
        atMs: 100,
        attackMs: 3,
        decayMs: 16,
        gain: 0.3,
      }),
    ],
  },
  {
    name: "cleared-rise",
    durationMs: 300,
    loudnessDbfs: -35,
    layers: createRoundTone({
      frequencyHz: pitches.c5,
      // 「= 24」の拡大（450ms の ease-celebrate）と同じ速さで上がり切る。
      glide: { toFrequencyHz: pitches.g5, timeConstantMs: 76 },
      atMs: 0,
      attackMs: 40,
      decayMs: 80,
      gain: 0.4,
    }),
  },
  {
    name: "cleared-chord",
    durationMs: 800,
    loudnessDbfs: -29,
    layers: [pitches.c5, pitches.g5, pitches.c6, pitches.e6].flatMap(
      (frequencyHz, index) =>
        createRoundTone({
          frequencyHz,
          atMs: index * 14,
          attackMs: 8,
          decayMs: 230 - index * 25,
          gain: 0.25 - index * 0.035,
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
            if (layer.kind === "tone") {
              const oscillator = context.createOscillator();
              oscillator.frequency.value = layer.frequencyHz;
              if (layer.glide) {
                oscillator.frequency.setTargetAtTime(
                  layer.glide.toFrequencyHz,
                  at,
                  layer.glide.timeConstantMs / 1000,
                );
              }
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

/** 50ms の窓を1標本ずつ動かした RMS の最大（dBFS）。50ms 以下の音は全体の RMS にする。 */
function measureLoudness(samples: Float32Array): number {
  const window = Math.min(samples.length, Math.round(0.05 * SAMPLE_RATE));
  let power = 0;
  let maxPower = 0;
  for (const [index, sample] of samples.entries()) {
    power += sample ** 2 - (samples[index - window] ?? 0) ** 2;
    if (index >= window - 1) {
      maxPower = Math.max(maxPower, power / window);
    }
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
  const work = mkdtempSync(path.join(tmpdir(), "make-24-sounds-"));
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
