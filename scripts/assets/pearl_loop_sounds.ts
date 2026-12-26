/**
 * 真珠つなぎの効果音（frontend/src/games/pearl-loop/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、明るい空に散らばる真珠の星。どの音も、薄いガラスの小さな鈴のような、濁りの無い短い響きにする。
 * 糸を引く音は、鈴に指先で触れたほどのごく短い1音、糸が真珠を通り抜ける音は、それを1段高く、少し長く響かせた音にする。
 * × は低くこもった短い音、空白に戻す音は高さが下がりながら消える音にする。
 * クリアは、真珠が順にまたたくのに合わせて上っていく旋律の1音（1本を高さを変えて鳴らす）と、最後の和音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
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

/** 減衰する正弦波。`attackMs` で立ち上がり、`decayMs` で 1/e まで減る。 */
type Layer = {
  frequencyHz: number;
  /** 渡すと、鳴っている間に高さがここへ動く。 */
  glideToHz?: number;
  atMs: number;
  attackMs: number;
  decayMs: number;
  gain: number;
};

/** `loudnessDbfs` は 50ms 窓の最大 RMS で、同じ役割の既存の音の範囲から選ぶ。 */
type Recipe = {
  name: string;
  durationMs: number;
  loudnessDbfs: number;
  layers: readonly Layer[];
};

/** ガラスの鈴。倍音は薄く、もとの高さより先に消える。 */
function createGlassBell(
  atMs: number,
  frequencyHz: number,
  decayMs: number,
): Layer[] {
  return [
    { ratio: 1, decay: 1, gain: 1 },
    { ratio: 2, decay: 0.45, gain: 0.16 },
    { ratio: 4, decay: 0.15, gain: 0.05 },
  ].map(({ ratio, decay, gain }) => ({
    frequencyHz: frequencyHz * ratio,
    atMs,
    attackMs: 2,
    decayMs: decayMs * decay,
    gain,
  }));
}

/** 結果の報酬の音と同じハ長調。 */
const pitches = { g4: 392, g5: 783.99, c6: 1046.5, e6: 1318.51, g6: 1567.98 };

const recipes: readonly Recipe[] = [
  {
    name: "line-drawn",
    durationMs: 70,
    loudnessDbfs: -40,
    layers: createGlassBell(0, pitches.g5, 16),
  },
  {
    name: "pearl-passed",
    durationMs: 160,
    loudnessDbfs: -37,
    layers: createGlassBell(0, pitches.c6, 38),
  },
  {
    name: "cross-marked",
    durationMs: 60,
    loudnessDbfs: -40,
    layers: createGlassBell(0, pitches.g4, 12),
  },
  {
    name: "emptied",
    durationMs: 90,
    loudnessDbfs: -41,
    layers: [
      {
        frequencyHz: pitches.g5,
        glideToHz: pitches.g4,
        atMs: 0,
        attackMs: 12,
        decayMs: 20,
        gain: 1,
      },
    ],
  },
  {
    name: "clear-step",
    durationMs: 420,
    loudnessDbfs: -35.5,
    layers: createGlassBell(0, pitches.g5, 90),
  },
  {
    name: "clear-chord",
    durationMs: 800,
    loudnessDbfs: -29,
    layers: [pitches.c6, pitches.e6, pitches.g6].flatMap((frequencyHz, index) =>
      createGlassBell(index * 24, frequencyHz, 220 - index * 20),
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
        function connectLayer(
          context: OfflineAudioContext,
          { frequencyHz, glideToHz, atMs, attackMs, decayMs, gain }: Layer,
        ) {
          const startSec = atMs / 1000;
          const peakSec = startSec + attackMs / 1000;
          const envelope = context.createGain();
          envelope.gain.setValueAtTime(0, 0);
          envelope.gain.setValueAtTime(0, startSec);
          envelope.gain.linearRampToValueAtTime(gain, peakSec);
          envelope.gain.setTargetAtTime(0, peakSec, decayMs / 1000);
          const tone = new OscillatorNode(context, { frequency: frequencyHz });
          if (glideToHz !== undefined) {
            tone.frequency.setValueAtTime(frequencyHz, startSec);
            tone.frequency.exponentialRampToValueAtTime(
              glideToHz,
              context.length / sampleRate,
            );
          }
          tone.start(startSec);
          tone.connect(envelope).connect(context.destination);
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
