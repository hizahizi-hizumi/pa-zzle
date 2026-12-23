// ことば当ての効果音（frontend/src/games/kotoba-ate/assets/sounds/*.flac）を書き出す。
//
// 素材は、フェルトで包んだ木を軽くたたいたような、立ち上がりの丸い短い響き。文字の確かさを、同じ響きの芯の太さで表す。
// 芯（基音）と倍音をそろえると場所も合う文字、倍音だけを残すと場所の違う文字、響きを抜いた息だけにすると入っていない文字になる。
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
    | {
        kind: "noise";
        filter: "lowpass" | "bandpass";
        frequency: number;
        q: number;
        seed: number;
      }
    | {
        kind: "tone";
        frequency: number;
        /** 基音から順に並べた、倍音ごとの強さ。 */
        partials: readonly number[];
      }
  );

type SoundDefinition = {
  name: string;
  lengthMs: number;
  rms50Db: number;
  layers: readonly SoundLayer[];
};

const G3 = 196;
const C4 = 261.63;
const G4 = 392;
const C5 = 523.25;
const E5 = 659.26;

type Touch = {
  startMs?: number;
  gain?: number;
  feltFrequency: number;
  woodFrequency: number;
  seed: number;
};

/** フェルト越しに木へ触れた、高さをほとんど感じない当たり。 */
function touch({
  startMs = 0,
  gain = 1,
  feltFrequency,
  woodFrequency,
  seed,
}: Touch): SoundLayer[] {
  return [
    {
      kind: "noise",
      filter: "lowpass",
      frequency: feltFrequency,
      q: 0.7,
      gain,
      attackMs: 4,
      decayMs: 52,
      startMs,
      seed,
    },
    {
      kind: "tone",
      frequency: woodFrequency,
      partials: [1],
      gain: gain * 0.1,
      attackMs: 4,
      decayMs: 60,
      startMs,
    },
  ];
}

type Ring = {
  partials: readonly number[];
  gain: number;
  attackMs: number;
  decayMs: number;
};

function ring(
  frequency: number,
  { partials, gain, attackMs, decayMs }: Ring,
): SoundLayer {
  return {
    kind: "tone",
    frequency,
    partials,
    gain,
    attackMs,
    decayMs,
    startMs: 0,
  };
}

/** 文字の確かさを表す音の高さ。どの文字でも変えない。 */
const REPLY_PITCH = C5;

const definitions: readonly SoundDefinition[] = [
  {
    name: "kana-typed-1",
    lengthMs: 60,
    rms50Db: -40,
    layers: touch({ feltFrequency: 640, woodFrequency: 330, seed: 11 }),
  },
  {
    name: "kana-typed-2",
    lengthMs: 60,
    rms50Db: -40,
    layers: touch({ feltFrequency: 560, woodFrequency: 295, seed: 12 }),
  },
  {
    name: "kana-changed",
    lengthMs: 60,
    rms50Db: -39.5,
    layers: touch({ feltFrequency: 860, woodFrequency: 390, seed: 21 }),
  },
  {
    name: "rejected",
    lengthMs: 160,
    rms50Db: -38,
    layers: [
      ...touch({ feltFrequency: 460, woodFrequency: 235, seed: 31 }),
      ...touch({
        startMs: 85,
        gain: 0.75,
        feltFrequency: 400,
        woodFrequency: 205,
        seed: 32,
      }),
    ],
  },
  {
    name: "revealed-absent",
    lengthMs: 80,
    rms50Db: -43,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 850,
        q: 0.9,
        gain: 1,
        attackMs: 14,
        decayMs: 62,
        startMs: 0,
        seed: 41,
      },
    ],
  },
  {
    name: "revealed-elsewhere",
    lengthMs: 170,
    rms50Db: -38.5,
    layers: [
      ring(REPLY_PITCH, {
        partials: [0, 1, 0.4],
        gain: 0.4,
        attackMs: 6,
        decayMs: 160,
      }),
    ],
  },
  {
    name: "revealed-exact",
    lengthMs: 220,
    rms50Db: -35.5,
    layers: [
      ...touch({
        gain: 0.3,
        feltFrequency: 640,
        woodFrequency: 330,
        seed: 61,
      }),
      ring(REPLY_PITCH, {
        partials: [1, 0.28, 0.08],
        gain: 0.5,
        attackMs: 6,
        decayMs: 210,
      }),
    ],
  },
  {
    name: "exhausted",
    lengthMs: 600,
    rms50Db: -34,
    layers: [C4, G3].map((frequency) =>
      ring(frequency, {
        partials: [1, 0.55, 0.16],
        gain: 0.35,
        attackMs: 24,
        decayMs: 570,
      }),
    ),
  },
  {
    name: "cleared-chord",
    lengthMs: 900,
    rms50Db: -30,
    layers: [C4, G4, C5, E5].map((frequency) =>
      ring(frequency, {
        partials: [1, 0.22, 0.06],
        gain: 0.22,
        attackMs: 36,
        decayMs: 860,
      }),
    ),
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
      const { filter, frequency, q } = layer;
      source
        .connect(
          new BiquadFilterNode(context, { type: filter, frequency, Q: q }),
        )
        .connect(envelope);
      source.start(start);
      continue;
    }

    for (const [index, level] of layer.partials.entries()) {
      const oscillator = new OscillatorNode(context, {
        frequency: layer.frequency * (index + 1),
      });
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
