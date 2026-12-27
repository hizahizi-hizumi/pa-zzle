import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { withChromiumPage } from "../chromium_page";
import { writeFlac } from "./flac";
import { gameSoundDirectory } from "./game_sound_directory";
import { SAMPLE_RATE } from "./sample_rate";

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

export type SoundLayer = PartialsLayer | NoiseLayer;

/** `floorDb` はピークからここまで下がったところで切る深さ。音量の比較は docs/開発/素材再生成.md を参照。 */
export type SoundDefinition = {
  name: string;
  lengthMs: number;
  layers: readonly SoundLayer[];
  rms50Db: number;
  floorDb: number;
  fadeMs: number;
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

export function samples(ms: number): number {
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

/**
 * FLAC のブロックの長さの候補。短い音は打撃と余韻で波形が大きく変わるので、ブロックが短いほど小さくなる音と、
 * 長いほど小さくなる音がある。どの長さでも中身の標本は同じで、ファイルの大きさだけが変わる。
 */
const FLAC_FRAME_SIZES = [1152, 2304, 4608];

function writeSmallestFlac(file: string, signal: Float64Array): number {
  const samples = Float32Array.from(signal);
  const smallest = FLAC_FRAME_SIZES.map((frameSize) => {
    writeFlac(file, samples, [
      "-compression_level",
      "12",
      "-frame_size",
      String(frameSize),
    ]);
    return readFileSync(file);
  }).reduce((best, encoded) => (encoded.length < best.length ? encoded : best));
  writeFileSync(file, smallest);
  return smallest.length;
}

type Measurement = {
  title: string;
  measure: (signal: Float64Array) => number;
};

const commonMeasurements: readonly Measurement[] = [
  {
    title: "ピーク(dBFS)",
    measure: (signal) => 20 * Math.log10(peakOf(signal)),
  },
  { title: "RMS50(dBFS)", measure: rms50Db },
];

/** 書き出した音の長さ・大きさ・バイト数を表で出す。`extraMeasurements` は表に足す測り方。 */
export async function exportStruckSounds(
  game: string,
  definitions: readonly SoundDefinition[],
  extraMeasurements: readonly Measurement[] = [],
): Promise<void> {
  const { values } = parseArgs({
    options: { output: { type: "string", default: gameSoundDirectory(game) } },
  });
  mkdirSync(values.output, { recursive: true });
  const measurements = [...commonMeasurements, ...extraMeasurements];
  await withChromiumPage(async (page) => {
    const titles = [
      "音",
      "長さ(s)",
      ...measurements.map(({ title }) => title),
      "バイト",
    ];
    console.log(`| ${titles.join(" | ")} |`);
    console.log(`|${"---|".repeat(titles.length)}`);
    for (const definition of definitions) {
      const rendered = await page.evaluate(renderInPage, {
        definition,
        sampleRate: SAMPLE_RATE,
      });
      const sound = finishSound(Float64Array.from(rendered), definition);
      const bytes = writeSmallestFlac(
        path.join(values.output, `${definition.name}.flac`),
        sound,
      );
      const cells = [
        definition.name,
        (sound.length / SAMPLE_RATE).toFixed(3),
        ...measurements.map(({ measure }) => measure(sound).toFixed(1)),
        bytes,
      ];
      console.log(`| ${cells.join(" | ")} |`);
    }
  });
}
