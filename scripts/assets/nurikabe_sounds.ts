/** ぬりかべの土塀と庭の効果音を合成する。 再生成手順: docs/開発/素材再生成.md */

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
/** 16bit にしたときの飽和を避ける。 */
const PEAK_LIMIT = 0.95;
/** 波形が途中で切れて鳴る音を避けるため、最後を 0 へ下げる。 */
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

/** `decayMs` は音量が 1/e まで減る長さ。 */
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

/** `loudnessDbfs` は 50ms 窓の最大 RMS。音量の比較は docs/開発/素材再生成.md を参照。 */
type Recipe = {
  name: string;
  durationMs: number;
  loudnessDbfs: number;
  layers: readonly Layer[];
};

/** こてで壁土を伸ばす、湿って滑らかな短い「すっ」。 */
function createSeaPaintedLayers(seed: number, centerHz: number): Layer[] {
  return [
    {
      kind: "noise",
      seed,
      atMs: 0,
      attackMs: 16,
      decayMs: 22,
      gain: 0.7,
      filters: [
        { type: "bandpass", frequencyHz: centerHz, q: 0.7 },
        { type: "lowpass", frequencyHz: 3600 },
      ],
    },
    {
      // こてが壁土を押す、低い手応え。
      kind: "noise",
      seed: seed + 1,
      atMs: 0,
      attackMs: 5,
      decayMs: 16,
      gain: 0.6,
      filters: [{ type: "bandpass", frequencyHz: 340, q: 0.9 }],
    },
  ];
}

const recipes: readonly Recipe[] = [
  // 1問で60回を超えて鳴り、なぞると続けて鳴るので、2つのテイクを交互に鳴らす。
  {
    name: "sea-painted-1",
    durationMs: 90,
    loudnessDbfs: -42,
    layers: createSeaPaintedLayers(11, 1500),
  },
  {
    name: "sea-painted-2",
    durationMs: 90,
    loudnessDbfs: -42,
    layers: createSeaPaintedLayers(23, 1800),
  },
  {
    // 庭の砂から芽が顔を出す、小さく丸い「ぽ」。
    name: "island-marked",
    durationMs: 60,
    loudnessDbfs: -43,
    layers: [
      {
        kind: "tone",
        frequencyHz: 560,
        endFrequencyHz: 860,
        glideMs: 14,
        atMs: 0,
        attackMs: 2,
        decayMs: 11,
        gain: 0.5,
      },
      {
        kind: "noise",
        seed: 37,
        atMs: 0,
        attackMs: 1,
        decayMs: 5,
        gain: 0.2,
        filters: [{ type: "bandpass", frequencyHz: 1900, q: 1 }],
      },
    ],
  },
  {
    // 壁土を落として砂をならす、こもった短いこすれ。
    name: "emptied",
    durationMs: 80,
    loudnessDbfs: -43,
    layers: [
      {
        kind: "noise",
        seed: 53,
        atMs: 0,
        attackMs: 14,
        decayMs: 18,
        gain: 0.7,
        filters: [
          { type: "bandpass", frequencyHz: 1300, q: 0.6 },
          { type: "lowpass", frequencyHz: 2200 },
        ],
      },
    ],
  },
  {
    // 据えた石にこての柄が当たる、鈍く短い「こつ」。責めないよう、低く丸くする。
    name: "clue-rejected",
    durationMs: 120,
    loudnessDbfs: -41,
    layers: [
      {
        kind: "noise",
        seed: 71,
        atMs: 0,
        attackMs: 0.5,
        decayMs: 4,
        gain: 0.3,
        filters: [
          { type: "bandpass", frequencyHz: 1700, q: 1.2 },
          { type: "lowpass", frequencyHz: 3000 },
        ],
      },
      {
        kind: "tone",
        frequencyHz: 312,
        atMs: 0,
        attackMs: 1,
        decayMs: 24,
        gain: 0.55,
      },
      {
        kind: "tone",
        frequencyHz: 742,
        atMs: 0,
        attackMs: 1,
        decayMs: 10,
        gain: 0.25,
      },
    ],
  },
  {
    // 庭の石を軽く打つ、澄んだ「きん」。段ごとに高さを上げて鳴らすので、基の高さは低めに置く。
    name: "cleared-step",
    durationMs: 300,
    loudnessDbfs: -36,
    layers: [
      {
        kind: "tone",
        frequencyHz: 392,
        atMs: 0,
        attackMs: 2,
        decayMs: 85,
        gain: 0.6,
      },
      {
        kind: "tone",
        frequencyHz: 1080,
        atMs: 0,
        attackMs: 1.5,
        decayMs: 38,
        gain: 0.16,
      },
      {
        kind: "noise",
        seed: 89,
        atMs: 0,
        attackMs: 1,
        decayMs: 5,
        gain: 0.1,
        filters: [{ type: "bandpass", frequencyHz: 2400, q: 1 }],
      },
    ],
  },
  {
    // 竹を打つ「こん」に、花の咲いた庭の静かな響き（ハ長調の三和音）を重ねる。
    name: "cleared-finish",
    durationMs: 1000,
    loudnessDbfs: -28,
    layers: [
      {
        kind: "noise",
        seed: 97,
        atMs: 0,
        attackMs: 1,
        decayMs: 8,
        gain: 0.35,
        filters: [
          { type: "bandpass", frequencyHz: 900, q: 1 },
          { type: "lowpass", frequencyHz: 2600 },
        ],
      },
      {
        kind: "tone",
        frequencyHz: 420,
        endFrequencyHz: 392,
        glideMs: 20,
        atMs: 0,
        attackMs: 1.5,
        decayMs: 48,
        gain: 0.6,
      },
      {
        kind: "tone",
        frequencyHz: 905,
        atMs: 0,
        attackMs: 1,
        decayMs: 16,
        gain: 0.22,
      },
      {
        kind: "tone",
        frequencyHz: 523.25,
        atMs: 60,
        attackMs: 14,
        decayMs: 270,
        gain: 0.28,
      },
      {
        kind: "tone",
        frequencyHz: 659.25,
        atMs: 95,
        attackMs: 14,
        decayMs: 250,
        gain: 0.22,
      },
      {
        kind: "tone",
        frequencyHz: 783.99,
        atMs: 130,
        attackMs: 14,
        decayMs: 230,
        gain: 0.18,
      },
      {
        kind: "tone",
        frequencyHz: 1046.5,
        atMs: 165,
        attackMs: 14,
        decayMs: 190,
        gain: 0.09,
      },
    ],
  },
];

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
        // 種を固定した mulberry32。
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

function measureMaximumWindowRmsDbfs(samples: Float32Array): number {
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

function normalizeAndFadeTail(
  samples: Float32Array,
  loudnessDbfs: number,
): Float32Array {
  const scale =
    10 ** ((loudnessDbfs - measureMaximumWindowRmsDbfs(samples)) / 20);
  const fadeLength = Math.round((TAIL_FADE_MS / 1000) * SAMPLE_RATE);
  return samples.map((sample, index) => {
    const remaining = samples.length - 1 - index;
    const fade = remaining < fadeLength ? remaining / fadeLength : 1;
    return sample * scale * fade;
  });
}

/** ffmpeg が追加する不要な8KBの容量を省く。 */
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

/** STREAMINFOに長さとMD5を書き戻せるよう、ffmpegの出力先はファイルにする。 */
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
    const shaped = normalizeAndFadeTail(samples, recipe.loudnessDbfs);
    const file = path.join(values.output, `${recipe.name}.flac`);
    writeFlac(file, shaped);
    console.log(
      `${recipe.name}.flac ${readFileSync(file).byteLength}B ${measureMaximumWindowRmsDbfs(shaped).toFixed(1)}dBFS`,
    );
  }
}

await main();
