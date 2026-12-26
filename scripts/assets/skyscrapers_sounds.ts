// ビルディングパズルの効果音（frontend/src/games/skyscrapers/assets/sounds/*.flac）を書き出す。
//
// 素材は、積み重ねる木のブロックと、字を書く鉛筆。クリアは、ビルの壁が階ごとに明るくなるときの響きを、
// 同じ木の板を叩いた鳴りに薄い光の倍音を重ねて作る。録音は使わず、音の定義を Chromium の OfflineAudioContext で描き、
// 50ms 窓の最大 RMS をそろえてから ffmpeg で FLAC にする。
//
//   bun scripts/assets/skyscrapers_sounds.ts [--output <書き出し先>]
//
// playwright（scripts/playwright-load.cjs が探す所にあるもの）と ffmpeg（6.1）が要る。
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SAMPLE_RATE = 48_000;
const REPOSITORY = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const DEFAULT_OUTPUT = path.join(
  REPOSITORY,
  "frontend/src/games/skyscrapers/assets/sounds",
);
/** 16bitにしたときの飽和を避ける。 */
const PEAK_LIMIT = 0.95;

/** 中の詰まった木の塊を打ったときの部分音の比。棒より詰まっていて、音程がはっきり立たない。 */
const WOOD_BLOCK_RATIOS = [1, 1.62, 2.71];
/** 木琴の板の部分音の比。2つ目を2オクターブ上に合わせて削ってある。 */
const WOOD_BAR_RATIOS = [1, 4, 9.2];

type FilterKind = "lowpass" | "highpass" | "bandpass";

/** 減衰する正弦波を重ねた鳴り。`ratios`・`gainsDb`・`decaysMs` は部分音ごと。 */
type PartialsLayer = {
  kind: "partials";
  frequency: number;
  ratios: readonly number[];
  gainsDb: readonly number[];
  decaysMs: readonly number[];
  startMs: number;
};

/** フィルタを通した雑音の打撃。`attackMs` で立ち上がり、`decayMs` の時定数で消える。 */
type NoiseLayer = {
  kind: "noise";
  filter: FilterKind;
  frequency: number;
  q: number;
  gainDb: number;
  attackMs: number;
  decayMs: number;
  startMs: number;
  seed: number;
};

type SoundLayer = PartialsLayer | NoiseLayer;

/** `floorDb` はピークからここまで下がったところで切る深さ。音量の比較は docs/開発/素材再生成.md を参照。 */
type SoundDefinition = {
  name: string;
  lengthMs: number;
  layers: readonly SoundLayer[];
  rms50Db: number;
  floorDb: number;
  fadeMs: number;
};

type LightStrike = { gainDb: number; decayMs: number; seed: number };

/** 木の板の鳴りに、薄い倍音（3倍音とわずかにずれた対）を遅れて重ねる。 */
function lightStrike(
  frequency: number,
  startMs: number,
  { gainDb, decayMs, seed }: LightStrike,
): SoundLayer[] {
  return [
    {
      kind: "partials",
      frequency,
      ratios: WOOD_BAR_RATIOS,
      gainsDb: [gainDb, gainDb - 15, gainDb - 30],
      decaysMs: [decayMs, decayMs * 0.25, decayMs * 0.08],
      startMs,
    },
    {
      kind: "partials",
      frequency,
      ratios: [2.997, 3.006],
      gainsDb: [gainDb - 21, gainDb - 21],
      decaysMs: [decayMs * 1.1, decayMs * 1.1],
      startMs: startMs + 8,
    },
    {
      kind: "noise",
      filter: "bandpass",
      frequency: 1_900,
      q: 1,
      gainDb: gainDb - 18,
      attackMs: 0.4,
      decayMs: 2,
      startMs,
      seed,
    },
  ];
}

const C4 = 261.63;
const G4 = 392;
const C5 = 523.25;
const E5 = 659.26;
const G5 = 783.99;

/**
 * - `built`: 木のブロックを台に置く「とん」。角の当たり（中域の雑音）、塊の鳴り、台が受ける低い鳴り。
 * - `demolished`: つまみ上げる音。縁がこすれる柔らかい立ち上がりと塊の短い鳴りだけで、台の低い鳴りは無い。
 * - `memo-written`: 鉛筆の2画。`memo-erased`: 消しゴムの1こすり。
 * - `cleared-floor`: 1つの階の壁が明るくなるときの音。階の高さに応じて再生の速さを変えて鳴らす。
 * - `cleared-finish`: すべてのビルの屋上が明るくなるときの音。C の長三和音。
 */
const soundDefinitions: readonly SoundDefinition[] = [
  {
    name: "built",
    lengthMs: 110,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 1_700,
        q: 0.8,
        gainDb: 2,
        attackMs: 0.3,
        decayMs: 2.2,
        startMs: 0,
        seed: 11,
      },
      {
        kind: "partials",
        frequency: 530,
        ratios: WOOD_BLOCK_RATIOS,
        gainsDb: [0, -4, -10],
        decaysMs: [15, 10, 5],
        startMs: 0.4,
      },
      {
        kind: "partials",
        frequency: 210,
        ratios: [1],
        gainsDb: [-10],
        decaysMs: [14],
        startMs: 0.8,
      },
    ],
    rms50Db: -37,
    floorDb: -38,
    fadeMs: 14,
  },
  {
    name: "demolished",
    lengthMs: 80,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 1_300,
        q: 0.9,
        gainDb: 0,
        attackMs: 7,
        decayMs: 9,
        startMs: 0,
        seed: 21,
      },
      {
        kind: "partials",
        frequency: 640,
        ratios: WOOD_BLOCK_RATIOS,
        gainsDb: [-7, -13, -20],
        decaysMs: [12, 7, 4],
        startMs: 3,
      },
    ],
    rms50Db: -39.5,
    floorDb: -34,
    fadeMs: 12,
  },
  {
    name: "memo-written",
    lengthMs: 60,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 2_900,
        q: 1.4,
        gainDb: -2,
        attackMs: 3,
        decayMs: 4,
        startMs: 0,
        seed: 31,
      },
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 2_300,
        q: 1.4,
        gainDb: 0,
        attackMs: 4,
        decayMs: 6,
        startMs: 22,
        seed: 32,
      },
    ],
    rms50Db: -44,
    floorDb: -32,
    fadeMs: 10,
  },
  {
    name: "memo-erased",
    lengthMs: 55,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 1_500,
        q: 0.8,
        gainDb: 0,
        attackMs: 8,
        decayMs: 9,
        startMs: 0,
        seed: 41,
      },
    ],
    rms50Db: -44.5,
    floorDb: -32,
    fadeMs: 12,
  },
  {
    name: "cleared-floor",
    lengthMs: 260,
    layers: lightStrike(C5, 0, { gainDb: 0, decayMs: 62, seed: 51 }),
    rms50Db: -35.5,
    floorDb: -38,
    fadeMs: 45,
  },
  {
    name: "cleared-finish",
    lengthMs: 620,
    layers: [
      ...lightStrike(C4, 0, { gainDb: -3, decayMs: 165, seed: 61 }),
      ...lightStrike(G4, 10, { gainDb: -3, decayMs: 155, seed: 62 }),
      ...lightStrike(C5, 20, { gainDb: -1, decayMs: 150, seed: 63 }),
      ...lightStrike(E5, 30, { gainDb: -3, decayMs: 140, seed: 64 }),
      ...lightStrike(G5, 40, { gainDb: -4, decayMs: 130, seed: 65 }),
    ],
    rms50Db: -29,
    floorDb: -38,
    fadeMs: 110,
  },
];

const { loadPlaywright } = createRequire(import.meta.url)(
  "../playwright-load.cjs",
) as {
  loadPlaywright: () => {
    chromium: { launch: () => Promise<PlaywrightBrowser> };
  };
};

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

/** page.evaluate の別実行文脈で呼ぶため、外の変数を参照できない。 */
async function renderInPage({
  definition,
  sampleRate,
}: {
  definition: SoundDefinition;
  sampleRate: number;
}): Promise<number[]> {
  const length = Math.ceil((definition.lengthMs / 1000) * sampleRate);
  const context = new OfflineAudioContext(1, length, sampleRate);
  function toGain(db: number) {
    return 10 ** (db / 20);
  }
  function random(seed: number) {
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
    if (layer.kind === "partials") {
      layer.ratios.forEach((ratio, index) => {
        const oscillator = new OscillatorNode(context, {
          frequency: layer.frequency * ratio,
        });
        const envelope = new GainNode(context, { gain: 0 });
        const peak = toGain(layer.gainsDb[index] ?? -60);
        const decay = (layer.decaysMs[index] ?? 10) / 1000;
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(peak, start + 0.0005);
        envelope.gain.setTargetAtTime(0, start + 0.0005, decay);
        oscillator.connect(envelope).connect(context.destination);
        oscillator.start(start);
      });
      continue;
    }
    const next = random(layer.seed);
    const buffer = new AudioBuffer({ length, sampleRate, numberOfChannels: 1 });
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      channel[index] = next() * 2 - 1;
    }
    const source = new AudioBufferSourceNode(context, { buffer });
    const filter = new BiquadFilterNode(context, {
      type: layer.filter,
      frequency: layer.frequency,
      Q: layer.q,
    });
    const envelope = new GainNode(context, { gain: 0 });
    const attack = layer.attackMs / 1000;
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(toGain(layer.gainDb), start + attack);
    envelope.gain.setTargetAtTime(0, start + attack, layer.decayMs / 1000);
    source.connect(filter).connect(envelope).connect(context.destination);
    source.start(start);
  }
  const rendered = await context.startRendering();
  return Array.from(rendered.getChannelData(0));
}

function samples(ms: number): number {
  return Math.floor((ms / 1000) * SAMPLE_RATE);
}

/** 50ms 窓の最大 RMS（dBFS）。窓より短い音は全体の RMS。 */
function rms50Db(signal: Float64Array): number {
  const window = samples(50);
  let energy: number;
  if (signal.length <= window) {
    energy =
      signal.reduce((sum, value) => sum + value * value, 0) / signal.length;
  } else {
    let running = 0;
    for (let index = 0; index < window; index += 1) {
      running += signal[index]! ** 2;
    }
    let best = running;
    for (let index = window; index < signal.length; index += 1) {
      running += signal[index]! ** 2 - signal[index - window]! ** 2;
      best = Math.max(best, running);
    }
    energy = best / window;
  }
  return 10 * Math.log10(energy + 1e-15);
}

function peakOf(signal: Float64Array): number {
  return signal.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);
}

function scaleToRms50(signal: Float64Array, targetDb: number): Float64Array {
  const gain = 10 ** ((targetDb - rms50Db(signal)) / 20);
  return signal.map((value) => value * gain);
}

/**
 * 大きさをそろえ、鳴り始めの前の無音を詰め、ピークから `floorDb` 下がったところで切って `fadeMs` で閉じる。
 * 切った後にもう一度大きさをそろえる。
 */
function finishSound(
  rendered: Float64Array,
  definition: SoundDefinition,
): Float64Array {
  const magnitude = rendered.map(Math.abs);
  const loudest = peakOf(rendered);
  const onset = Math.max(
    0,
    magnitude.findIndex((value) => value > loudest * 10 ** (-50 / 20)) -
      samples(0.5),
  );
  const window = samples(2);
  const envelope = new Float64Array(rendered.length);
  let running = 0;
  for (let index = 0; index < rendered.length; index += 1) {
    running += rendered[index]! ** 2;
    if (index >= window) {
      running -= rendered[index - window]! ** 2;
    }
    envelope[index] = Math.sqrt(Math.max(running, 0) / window);
  }
  const envelopePeak = envelope.reduce(
    (best, value, index) => (value > envelope[best]! ? index : best),
    0,
  );
  const floor = envelope[envelopePeak]! * 10 ** (definition.floorDb / 20);
  const belowFloor = envelope.findIndex(
    (value, index) => index > envelopePeak && value < floor,
  );
  const fade = samples(definition.fadeMs);
  const end = Math.min(
    rendered.length,
    (belowFloor < 0 ? rendered.length : belowFloor) + fade,
  );
  const trimmed = rendered.slice(onset, end);
  const fadeLength = Math.min(fade, trimmed.length);
  for (let index = 0; index < fadeLength; index += 1) {
    const position = trimmed.length - fadeLength + index;
    trimmed[position]! *= Math.cos(((index / fadeLength) * Math.PI) / 2) ** 2;
  }
  return scaleToRms50(trimmed, definition.rms50Db);
}

/** ffmpeg が追加する不要な8KBの容量を省く。 */
function withoutPadding(flac: Uint8Array): Uint8Array {
  let position = 4;
  const blocks: Uint8Array[] = [];
  while (true) {
    const header = flac[position]!;
    const length =
      (flac[position + 1]! << 16) |
      (flac[position + 2]! << 8) |
      flac[position + 3]!;
    if ((header & 0x7f) !== 1) {
      blocks.push(flac.slice(position, position + 4 + length));
    }
    position += 4 + length;
    if (header & 0x80) {
      break;
    }
  }
  for (const block of blocks) {
    block[0]! &= 0x7f;
  }
  blocks.at(-1)![0]! |= 0x80;
  const audio = flac.slice(position);
  const output = new Uint8Array(
    4 + blocks.reduce((sum, block) => sum + block.length, 0) + audio.length,
  );
  output.set(flac.slice(0, 4), 0);
  let offset = 4;
  for (const block of blocks) {
    output.set(block, offset);
    offset += block.length;
  }
  output.set(audio, offset);
  return output;
}

/**
 * FLAC のブロックの長さの候補。短い音は打撃と余韻で波形が大きく変わるので、ブロックが短いほど小さくなる音と、
 * 長いほど小さくなる音がある。どの長さでも中身の標本は同じで、ファイルの大きさだけが変わる。
 */
const FLAC_FRAME_SIZES = [1152, 2304, 4608];

function encodeFlac(filePath: string, signal: Float64Array, frameSize: number) {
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
      "-",
      "-c:a",
      "flac",
      "-sample_fmt",
      "s16",
      "-compression_level",
      "12",
      "-frame_size",
      String(frameSize),
      filePath,
    ],
    { input: Buffer.from(Float32Array.from(signal).buffer) },
  );
  if (result.status !== 0) {
    throw new Error(`ffmpeg が失敗した: ${result.stderr.toString()}`);
  }
  return withoutPadding(readFileSync(filePath));
}

/** STREAMINFOに長さとMD5を書き戻せるよう、ffmpegの出力先はファイルにする。 */
function writeFlac(filePath: string, signal: Float64Array): void {
  if (peakOf(signal) >= PEAK_LIMIT) {
    throw new Error(`ピークが大きすぎる: ${path.basename(filePath)}`);
  }
  const smallest = FLAC_FRAME_SIZES.map((frameSize) =>
    encodeFlac(filePath, signal, frameSize),
  ).reduce((best, encoded) => (encoded.length < best.length ? encoded : best));
  writeFileSync(filePath, smallest);
}

function formatDb(value: number): string {
  return value.toFixed(1);
}

function readOutputDirectory(): string {
  const index = process.argv.indexOf("--output");
  return index < 0 ? DEFAULT_OUTPUT : path.resolve(process.argv[index + 1]!);
}

async function main(): Promise<void> {
  const output = readOutputDirectory();
  mkdirSync(output, { recursive: true });
  const browser = await loadPlaywright().chromium.launch();
  try {
    const page = await browser.newPage();
    console.log("| 音 | 長さ(s) | ピーク(dBFS) | RMS50(dBFS) | バイト |");
    console.log("|---|---|---|---|---|");
    for (const definition of soundDefinitions) {
      const rendered = await page.evaluate(renderInPage, {
        definition,
        sampleRate: SAMPLE_RATE,
      });
      const sound = finishSound(Float64Array.from(rendered), definition);
      const filePath = path.join(output, `${definition.name}.flac`);
      writeFlac(filePath, sound);
      console.log(
        `| ${definition.name} | ${(sound.length / SAMPLE_RATE).toFixed(3)} | ${formatDb(20 * Math.log10(peakOf(sound)))} | ${formatDb(rms50Db(sound))} | ${readFileSync(filePath).length} |`,
      );
    }
  } finally {
    await browser.close();
  }
}

await main();
