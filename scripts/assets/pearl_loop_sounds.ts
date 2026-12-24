/**
 * 真珠つなぎの効果音（frontend/src/games/pearl-loop/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、布の上の真珠と、よりのある細い糸。糸を引く音は、よりの山が布をこすってすべる擦れに、
 * 糸が真珠を通り抜ける音は、同じ擦れに小さく硬い粒の触れ合いを重ねた音にする。× は張った布に針先を1度刺すこもった音、
 * 空白に戻す音は、糸が布から離れて抜けていく、引く音と逆にふくらむ擦れにする。
 * クリアは、首飾りの真珠が順に照るのを数える宝石箱のオルゴールの歯（1本を高さを変えて鳴らす）と、照り終えた和音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/pearl_loop_sounds.ts [--output <書き出し先>]
 */

import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

const SOUND_DIRECTORY = path.resolve(
  import.meta.dirname,
  "../../frontend/src/games/pearl-loop/assets/sounds",
);
const SAMPLE_RATE = 48_000;
/** 16bit にしたときに割れない余裕を残す。 */
const PEAK_LIMIT = 0.95;
/** 終わりの切れ目でぷつっと鳴らないように、0 へ下ろす長さ。 */
const TAIL_FADE_MS = 8;

/** 糸のよりの山が布に当たる細かい波。`depth` は、谷で弱まる割合。 */
type Twist = { frequencyHz: number; depth: number };

/** `attackMs` で立ち上がり、`decayMs` で 1/e まで減る。 */
type LayerTiming = { atMs: number; attackMs: number; decayMs: number };

/** 種 `seed` の白色雑音から、`lowHz` より下と `highHz` より上を弱めた擦れ。 */
type NoiseLayer = LayerTiming & {
  kind: "noise";
  seed: number;
  lowHz: number;
  highHz: number;
  gain: number;
  twist?: Twist;
};

/** 減衰する正弦波。 */
type ToneLayer = LayerTiming & {
  kind: "tone";
  frequencyHz: number;
  gain: number;
};

type Layer = NoiseLayer | ToneLayer;

/** `loudnessDbfs` は 50ms 窓の最大 RMS で、同じ役割の既存の音の範囲から選ぶ。 */
type Recipe = {
  name: string;
  durationMs: number;
  loudnessDbfs: number;
  layers: readonly Layer[];
};

function createThreadSlide(gain: number): NoiseLayer {
  return {
    kind: "noise",
    seed: 11,
    atMs: 0,
    attackMs: 14,
    decayMs: 13,
    lowHz: 700,
    highHz: 2200,
    gain,
    twist: { frequencyHz: 170, depth: 0.7 },
  };
}

/** 真珠どうしが軽く触れる、整数比でない高さの短い響き。 */
function createPearlTouch(atMs: number, gain: number): ToneLayer[] {
  return [
    { frequencyHz: 2350, decayMs: 9, gain },
    { frequencyHz: 3920, decayMs: 5, gain: gain * 0.45 },
    { frequencyHz: 6100, decayMs: 3, gain: gain * 0.15 },
  ].map((partial) => ({ kind: "tone", atMs, attackMs: 0.4, ...partial }));
}

/** オルゴールの歯。片側を留めた棒の2つ目の揺れは、1つ目の約6.27倍の高さになる。 */
function createMusicBoxTine(
  atMs: number,
  frequencyHz: number,
  decayMs: number,
): ToneLayer[] {
  return [
    { kind: "tone", frequencyHz, atMs, attackMs: 1.5, decayMs, gain: 0.2 },
    {
      kind: "tone",
      frequencyHz: frequencyHz * 6.27,
      atMs,
      attackMs: 1.5,
      decayMs: 14,
      gain: 0.024,
    },
  ];
}

/** 結果の報酬の音と同じハ長調。 */
const chordFrequencies = [1046.5, 1318.51, 1567.98, 2093] as const;

const recipes: readonly Recipe[] = [
  {
    name: "line-drawn",
    durationMs: 55,
    loudnessDbfs: -40,
    layers: [createThreadSlide(1)],
  },
  {
    name: "pearl-passed",
    durationMs: 70,
    loudnessDbfs: -38,
    layers: [createThreadSlide(0.4), ...createPearlTouch(10, 0.2)],
  },
  {
    name: "cross-marked",
    durationMs: 45,
    loudnessDbfs: -42,
    layers: [
      {
        kind: "noise",
        seed: 21,
        atMs: 0,
        attackMs: 0.5,
        decayMs: 4,
        lowHz: 700,
        highHz: 1800,
        gain: 1,
      },
      ...[
        { frequencyHz: 310, decayMs: 9, gain: 0.12 },
        { frequencyHz: 640, decayMs: 7, gain: 0.12 },
      ].map(
        (partial): Layer => ({
          kind: "tone",
          atMs: 1,
          attackMs: 1,
          ...partial,
        }),
      ),
    ],
  },
  {
    name: "emptied",
    durationMs: 70,
    loudnessDbfs: -42,
    layers: [
      {
        kind: "noise",
        seed: 31,
        atMs: 0,
        attackMs: 48,
        decayMs: 7,
        lowHz: 900,
        highHz: 2600,
        gain: 1,
      },
    ],
  },
  {
    name: "clear-step",
    durationMs: 260,
    loudnessDbfs: -36,
    layers: [
      ...createMusicBoxTine(0, chordFrequencies[0], 80),
      ...createPearlTouch(0, 0.08),
    ],
  },
  {
    name: "clear-chord",
    durationMs: 700,
    loudnessDbfs: -29,
    layers: chordFrequencies.flatMap((frequencyHz, index) =>
      createMusicBoxTine(index * 22, frequencyHz, 210 - index * 12),
    ),
  },
];

function loadPlaywright(): typeof import("playwright") {
  return createRequire(import.meta.url)(
    "../playwright-load.cjs",
  ).loadPlaywright();
}

/** レシピごとの音を、48kHz・モノラルの f32 の標本で返す。 */
async function renderRecipes(): Promise<Map<string, Float32Array>> {
  const browser = await loadPlaywright().chromium.launch();
  try {
    const page = await browser.newPage();
    const rendered = await page.evaluate(
      async ({ recipes, sampleRate }) => {
        /** 種から同じ列を返す乱数（mulberry32）。書き出すたびに同じ音にする。 */
        function createRandom(seed: number): () => number {
          let state = seed >>> 0;
          return () => {
            state = (state + 0x6d2b79f5) >>> 0;
            let value = Math.imul(state ^ (state >>> 15), state | 1);
            value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
            return ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000;
          };
        }

        function createFilter(
          context: OfflineAudioContext,
          type: BiquadFilterType,
          frequencyHz: number,
        ): BiquadFilterNode {
          return new BiquadFilterNode(context, {
            type,
            frequency: frequencyHz,
            Q: 0,
          });
        }

        function createNoise(
          context: OfflineAudioContext,
          { seed, lowHz, highHz, twist }: NoiseLayer,
        ): AudioNode {
          const random = createRandom(seed);
          const noise = context.createBuffer(1, context.length, sampleRate);
          noise.copyToChannel(
            Float32Array.from(
              { length: context.length },
              () => random() * 2 - 1,
            ),
            0,
          );
          const source = new AudioBufferSourceNode(context, { buffer: noise });
          source.start(0);
          const banded = source
            .connect(createFilter(context, "highpass", lowHz))
            .connect(createFilter(context, "lowpass", highHz));
          if (!twist) {
            return banded;
          }
          const ridges = context.createGain();
          ridges.gain.value = 1 - twist.depth / 2;
          const wave = new OscillatorNode(context, {
            frequency: twist.frequencyHz,
          });
          wave
            .connect(new GainNode(context, { gain: twist.depth / 2 }))
            .connect(ridges.gain);
          wave.start(0);
          return banded.connect(ridges);
        }

        function createTone(
          context: OfflineAudioContext,
          { frequencyHz, atMs }: ToneLayer,
        ): AudioNode {
          const tone = new OscillatorNode(context, { frequency: frequencyHz });
          tone.start(atMs / 1000);
          return tone;
        }

        function connectLayer(context: OfflineAudioContext, layer: Layer) {
          const startSec = layer.atMs / 1000;
          const peakSec = startSec + layer.attackMs / 1000;
          const envelope = context.createGain();
          envelope.gain.setValueAtTime(0, 0);
          envelope.gain.setValueAtTime(0, startSec);
          envelope.gain.linearRampToValueAtTime(layer.gain, peakSec);
          envelope.gain.setTargetAtTime(0, peakSec, layer.decayMs / 1000);
          const source =
            layer.kind === "noise"
              ? createNoise(context, layer)
              : createTone(context, layer);
          source.connect(envelope).connect(context.destination);
        }

        const sounds: { name: string; samples: number[] }[] = [];
        for (const { name, durationMs, layers } of recipes) {
          const context = new OfflineAudioContext(
            1,
            Math.round((durationMs / 1000) * sampleRate),
            sampleRate,
          );
          for (const layer of layers) {
            connectLayer(context, layer);
          }
          const buffer = await context.startRendering();
          sounds.push({ name, samples: [...buffer.getChannelData(0)] });
        }
        return sounds;
      },
      { recipes, sampleRate: SAMPLE_RATE },
    );
    return new Map(
      rendered.map(({ name, samples }) => [name, Float32Array.from(samples)]),
    );
  } finally {
    await browser.close();
  }
}

function fadeOutTail(samples: Float32Array): Float32Array {
  const fadeLength = Math.round((TAIL_FADE_MS / 1000) * SAMPLE_RATE);
  return samples.map(
    (sample, index) =>
      sample * Math.min(1, (samples.length - 1 - index) / fadeLength),
  );
}

/** 1標本ずつ動かした 50ms 窓の RMS の最大（dBFS）。50ms より短い音は全体の RMS。 */
function measureLoudness(samples: Float32Array): number {
  const window = Math.min(samples.length, Math.round(0.05 * SAMPLE_RATE));
  let power = 0;
  let maxPower = 0;
  samples.forEach(function slideWindow(sample, index) {
    power += sample ** 2 - (samples[index - window] ?? 0) ** 2;
    maxPower = Math.max(maxPower, power);
  });
  return 10 * Math.log10(maxPower / window);
}

function measurePeak(samples: Float32Array): number {
  return samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);
}

function normalize(samples: Float32Array, loudnessDbfs: number): Float32Array {
  const scale = 10 ** ((loudnessDbfs - measureLoudness(samples)) / 20);
  const normalized = samples.map((sample) => sample * scale);
  if (measurePeak(normalized) >= PEAK_LIMIT) {
    throw new Error(`ピークが大きすぎる: ${loudnessDbfs}dBFS`);
  }
  return normalized;
}

/** FLAC のメタデータから、ffmpeg が書く 8KB の PADDING を外す。 */
function withoutPadding(flac: Buffer): Buffer {
  const PADDING_TYPE = 1;
  const LAST_BLOCK_FLAG = 0x80;
  const kept: Buffer[] = [];
  let position = 4;
  let last = false;
  while (!last) {
    const header = flac.readUInt8(position);
    const end = position + 4 + flac.readUIntBE(position + 1, 3);
    const type = header & ~LAST_BLOCK_FLAG;
    last = (header & LAST_BLOCK_FLAG) !== 0;
    if (type !== PADDING_TYPE) {
      const block = Buffer.from(flac.subarray(position, end));
      block.writeUInt8(type, 0);
      kept.push(block);
    }
    position = end;
  }
  const lastKept = kept.at(-1);
  lastKept?.writeUInt8(lastKept.readUInt8(0) | LAST_BLOCK_FLAG, 0);
  return Buffer.concat([flac.subarray(0, 4), ...kept, flac.subarray(position)]);
}

/** 16bit の FLAC にする。STREAMINFO に長さと MD5 を書き戻せるよう、ffmpeg にはパイプではなくファイルへ書かせる。 */
function encodeFlac(samples: Float32Array): Buffer {
  const work = mkdtempSync(path.join(tmpdir(), "pearl-loop-sounds-"));
  try {
    const raw = path.join(work, "samples.f32");
    const encoded = path.join(work, "encoded.flac");
    writeFileSync(raw, Buffer.from(samples.buffer));
    const { status } = spawnSync(
      "ffmpeg",
      [
        ["-nostdin", "-v", "error"],
        ["-f", "f32le", "-ar", String(SAMPLE_RATE), "-ac", "1", "-i", raw],
        ["-c:a", "flac", "-compression_level", "12", "-sample_fmt", "s16"],
        ["-map_metadata", "-1", "-bitexact", encoded],
      ].flat(),
      { stdio: "inherit" },
    );
    if (status !== 0) {
      throw new Error("ffmpeg が失敗した");
    }
    return withoutPadding(readFileSync(encoded));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: { output: { type: "string", default: SOUND_DIRECTORY } },
  });
  mkdirSync(values.output, { recursive: true });
  const rendered = await renderRecipes();
  let totalBytes = 0;
  for (const { name, loudnessDbfs } of recipes) {
    const samples = rendered.get(name);
    if (!samples) {
      throw new Error(`音を描けていない: ${name}`);
    }
    const flac = encodeFlac(normalize(fadeOutTail(samples), loudnessDbfs));
    writeFileSync(path.join(values.output, `${name}.flac`), flac);
    totalBytes += flac.byteLength;
    console.log(`${name}.flac ${flac.byteLength}B`);
  }
  console.log(`合計 ${totalBytes}B`);
}

await main();
