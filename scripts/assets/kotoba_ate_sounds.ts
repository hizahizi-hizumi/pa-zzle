// ことば当ての効果音（frontend/src/games/kotoba-ate/assets/sounds/*.flac）を書き出す。
//
// 素材は駅の案内板の、ぱたぱたとめくれる文字板。板が落ちて当たる音は、樹脂の薄い板の乾いた当たり（帯を絞った雑音）に
// 板の胴の短い鳴りを添える。場所の違う文字と合った文字は、板の当たりに発車の合図のような柔らかい響きを重ねる。
// 録音は使わず、音の定義を Chromium の OfflineAudioContext で描き、50ms 窓の最大 RMS をそろえてから ffmpeg で
// FLAC にする。
//
//   bun scripts/assets/kotoba_ate_sounds.ts [--output <書き出し先>]
//
// playwright（scripts/playwright-load.cjs が探す所にあるもの）と ffmpeg が要る。
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { parseArgs } from "node:util";

const SAMPLE_RATE = 48_000;
const DEFAULT_OUTPUT = path.resolve(
  import.meta.dir,
  "../../frontend/src/games/kotoba-ate/assets/sounds",
);
/** 16 ビットの飽和を避ける。 */
const PEAK_LIMIT = 0.95;
const FADE_MS = 8;

type LayerEnvelope = {
  gain: number;
  attackMs: number;
  decayMs: number;
  startMs: number;
};

type SoundLayer = LayerEnvelope &
  (
    | { kind: "noise"; frequency: number; q: number; seed: number }
    | {
        kind: "tone";
        frequency: number;
        endFrequency?: number;
        overtones?: readonly number[];
      }
  );

type SoundDefinition = {
  name: string;
  lengthMs: number;
  rms50Db: number;
  layers: readonly SoundLayer[];
};

const C5 = 523.25;
const E5 = 659.26;
const G5 = 783.99;
const C6 = 1046.5;

type FlapHit = {
  startMs?: number;
  gain?: number;
  clackFrequency: number;
  bodyFrequency: number;
  seed: number;
};

function flapHit({
  startMs = 0,
  gain = 1,
  clackFrequency,
  bodyFrequency,
  seed,
}: FlapHit): SoundLayer[] {
  return [
    {
      kind: "noise",
      frequency: clackFrequency,
      q: 1.1,
      gain,
      attackMs: 0.5,
      decayMs: 16,
      startMs,
      seed,
    },
    {
      kind: "tone",
      frequency: bodyFrequency,
      endFrequency: bodyFrequency * 0.8,
      gain: gain * 0.35,
      attackMs: 0.8,
      decayMs: 30,
      startMs,
    },
  ];
}

type Chime = {
  startMs?: number;
  attackMs?: number;
  overtones?: readonly number[];
  gain: number;
  decayMs: number;
};

function chime(
  frequency: number,
  { startMs = 0, attackMs = 3, overtones = [0.12, 0.04], gain, decayMs }: Chime,
): SoundLayer {
  return {
    kind: "tone",
    frequency,
    overtones,
    gain,
    attackMs,
    decayMs,
    startMs,
  };
}

const definitions: readonly SoundDefinition[] = [
  {
    name: "kana-typed-1",
    lengthMs: 55,
    rms50Db: -40,
    layers: flapHit({ clackFrequency: 1150, bodyFrequency: 430, seed: 11 }),
  },
  {
    name: "kana-typed-2",
    lengthMs: 55,
    rms50Db: -40,
    layers: flapHit({ clackFrequency: 1020, bodyFrequency: 400, seed: 12 }),
  },
  {
    name: "kana-changed",
    lengthMs: 45,
    rms50Db: -42,
    layers: flapHit({ clackFrequency: 1500, bodyFrequency: 540, seed: 21 }),
  },
  {
    name: "rejected",
    lengthMs: 130,
    rms50Db: -39,
    layers: [
      ...flapHit({ clackFrequency: 480, bodyFrequency: 190, seed: 31 }),
      ...flapHit({
        startMs: 70,
        gain: 0.7,
        clackFrequency: 420,
        bodyFrequency: 165,
        seed: 32,
      }),
    ],
  },
  {
    name: "revealed-absent",
    lengthMs: 60,
    rms50Db: -41,
    layers: flapHit({ clackFrequency: 900, bodyFrequency: 340, seed: 41 }),
  },
  {
    name: "revealed-elsewhere",
    lengthMs: 90,
    rms50Db: -39,
    layers: [
      ...flapHit({
        gain: 0.55,
        clackFrequency: 900,
        bodyFrequency: 340,
        seed: 51,
      }),
      chime(G5, { gain: 0.42, decayMs: 80 }),
    ],
  },
  {
    name: "revealed-exact",
    lengthMs: 90,
    rms50Db: -37,
    layers: [
      ...flapHit({
        gain: 0.55,
        clackFrequency: 900,
        bodyFrequency: 340,
        seed: 61,
      }),
      chime(C6, { gain: 0.5, decayMs: 85 }),
    ],
  },
  {
    name: "exhausted",
    lengthMs: 260,
    rms50Db: -34,
    layers: [
      ...flapHit({
        gain: 0.35,
        clackFrequency: 520,
        bodyFrequency: 220,
        seed: 71,
      }),
      chime(C5 / 2, {
        startMs: 4,
        attackMs: 14,
        overtones: [0.2],
        gain: 0.5,
        decayMs: 240,
      }),
      chime(G5 / 2, {
        startMs: 12,
        attackMs: 14,
        overtones: [0.1],
        gain: 0.28,
        decayMs: 210,
      }),
    ],
  },
  {
    name: "cleared-step",
    lengthMs: 110,
    rms50Db: -35,
    layers: [
      ...flapHit({
        gain: 0.35,
        clackFrequency: 1100,
        bodyFrequency: 400,
        seed: 81,
      }),
      chime(C5, { gain: 0.5, decayMs: 105 }),
    ],
  },
  {
    name: "cleared-chord",
    lengthMs: 340,
    rms50Db: -29.5,
    layers: [
      ...flapHit({
        gain: 0.4,
        clackFrequency: 800,
        bodyFrequency: 300,
        seed: 91,
      }),
      ...[C5, E5, G5, C6].map((frequency, index) =>
        chime(frequency, { startMs: index * 11, gain: 0.3, decayMs: 320 }),
      ),
    ],
  },
];

type PlaywrightPage = {
  evaluate: <Result, Argument>(
    pageFunction: (argument: Argument) => Promise<Result>,
    argument: Argument,
  ) => Promise<Result>;
};

type PlaywrightBrowser = {
  newPage: () => Promise<PlaywrightPage>;
  close: () => Promise<void>;
};

const { loadPlaywright } = createRequire(import.meta.url)(
  "../playwright-load.cjs",
) as {
  loadPlaywright: () => {
    chromium: { launch: () => Promise<PlaywrightBrowser> };
  };
};

/** page.evaluate の別実行文脈で呼ぶため、外の名前を参照しない。 */
async function renderInPage({
  definition,
  sampleRate,
}: {
  definition: SoundDefinition;
  sampleRate: number;
}): Promise<number[]> {
  const length = Math.round((definition.lengthMs / 1000) * sampleRate);
  const context = new OfflineAudioContext(1, length, sampleRate);
  function createRandom(seed: number) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = Math.imul(state ^ (state >>> 15), 1 | state);
      value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  for (const layer of definition.layers) {
    const start = layer.startMs / 1000;
    const peakAt = start + layer.attackMs / 1000;
    const end = peakAt + layer.decayMs / 1000;
    const envelope = new GainNode(context, { gain: 0 });
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(layer.gain, peakAt);
    envelope.gain.exponentialRampToValueAtTime(layer.gain * 0.001, end);
    envelope.gain.setValueAtTime(0, end);
    envelope.connect(context.destination);

    if (layer.kind === "noise") {
      const random = createRandom(layer.seed);
      const buffer = new AudioBuffer({
        length,
        sampleRate,
        numberOfChannels: 1,
      });
      const channel = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) {
        channel[index] = random() * 2 - 1;
      }
      const source = new AudioBufferSourceNode(context, { buffer });
      const { frequency, q } = layer;
      source
        .connect(
          new BiquadFilterNode(context, { type: "bandpass", frequency, Q: q }),
        )
        .connect(envelope);
      source.start(start);
      continue;
    }

    for (const [index, level] of [1, ...(layer.overtones ?? [])].entries()) {
      const frequency = layer.frequency * (index + 1);
      const oscillator = new OscillatorNode(context, { frequency });
      if (layer.endFrequency !== undefined) {
        oscillator.frequency.setValueAtTime(frequency, start);
        oscillator.frequency.exponentialRampToValueAtTime(
          layer.endFrequency * (index + 1),
          end,
        );
      }
      oscillator
        .connect(new GainNode(context, { gain: level }))
        .connect(envelope);
      oscillator.start(start);
    }
  }
  const rendered = await context.startRendering();
  return Array.from(rendered.getChannelData(0));
}

function countSamples(ms: number): number {
  return Math.round((ms / 1000) * SAMPLE_RATE);
}

function measureMaxRms50(signal: Float32Array): number {
  const window = Math.min(countSamples(50), signal.length);
  let running = 0;
  let best = 0;
  for (const [index, value] of signal.entries()) {
    running += value ** 2;
    if (index >= window) {
      running -= signal[index - window]! ** 2;
    }
    if (index >= window - 1) {
      best = Math.max(best, running);
    }
  }
  return Math.sqrt(best / window);
}

function finish(
  samples: readonly number[],
  { name, rms50Db }: SoundDefinition,
): Float32Array {
  const signal = Float32Array.from(samples);
  const fade = countSamples(FADE_MS);
  for (let index = 0; index < fade; index += 1) {
    signal[signal.length - fade + index]! *= ((fade - index) / fade) ** 2;
  }
  const scale = 10 ** (rms50Db / 20) / measureMaxRms50(signal);
  const scaled = signal.map((value) => value * scale);
  if (scaled.some((value) => Math.abs(value) >= PEAK_LIMIT)) {
    throw new Error(`ピークが大きすぎる: ${name}`);
  }
  return scaled;
}

/** ffmpeg が付ける 8KB の空き（PADDING）を外す。 */
function withoutPadding(flac: Uint8Array): Uint8Array {
  const PADDING = 1;
  const LAST_BLOCK = 0x80;
  const blocks: Uint8Array[] = [];
  let position = 4;
  let last = false;
  while (!last) {
    const header = flac[position]!;
    const length =
      (flac[position + 1]! << 16) |
      (flac[position + 2]! << 8) |
      flac[position + 3]!;
    last = (header & LAST_BLOCK) !== 0;
    const type = header & ~LAST_BLOCK;
    if (type !== PADDING) {
      const block = flac.slice(position, position + 4 + length);
      block[0] = type;
      blocks.push(block);
    }
    position += 4 + length;
  }
  blocks.at(-1)![0]! |= LAST_BLOCK;
  return Buffer.concat([flac.slice(0, 4), ...blocks, flac.slice(position)]);
}

function writeFlac(file: string, signal: Float32Array): number {
  // STREAMINFO に長さと MD5 を書き戻せるよう、ffmpeg にはパイプではなくファイルへ書かせる。
  const result = Bun.spawnSync(
    [
      ...["ffmpeg", "-nostdin", "-v", "error", "-y"],
      ...["-f", "f32le", "-ar", String(SAMPLE_RATE), "-ac", "1", "-i", "-"],
      ...["-map_metadata", "-1", "-c:a", "flac", "-sample_fmt", "s16"],
      ...["-compression_level", "12", file],
    ],
    { stdin: new Uint8Array(signal.buffer) },
  );
  if (result.exitCode !== 0) {
    throw new Error(`ffmpeg が失敗した: ${result.stderr.toString()}`);
  }
  const flac = withoutPadding(readFileSync(file));
  writeFileSync(file, flac);
  return flac.length;
}

const { values } = parseArgs({
  options: { output: { type: "string", default: DEFAULT_OUTPUT } },
});
mkdirSync(values.output, { recursive: true });
const browser = await loadPlaywright().chromium.launch();
try {
  const page = await browser.newPage();
  let totalBytes = 0;
  for (const definition of definitions) {
    const samples = await page.evaluate(renderInPage, {
      definition,
      sampleRate: SAMPLE_RATE,
    });
    const bytes = writeFlac(
      path.join(values.output, `${definition.name}.flac`),
      finish(samples, definition),
    );
    totalBytes += bytes;
    console.log(`${definition.name}: ${bytes} バイト`);
  }
  console.log(`${definitions.length}本、${totalBytes} バイト`);
} finally {
  await browser.close();
}
