/** 覆面算の紙・札・筆記の効果音を合成する。 再生成手順: docs/開発/素材再生成.md */

import path from "node:path";
import { withChromiumPage } from "./chromium_page";
import { writeFlac } from "./sound_synthesis/flac";
import { gameSoundDirectory } from "./sound_synthesis/game_sound_directory";
import { SAMPLE_RATE } from "./sound_synthesis/sample_rate";

const finishes = {
  // ナンプレの数字・タクズのタイル・マインスイーパーの旗が -37 前後。
  placed: { seconds: 0.065, rms50Db: -37.0 },
  // ナンプレのメモ（-44.6）と数字（-37.0）の間にする。
  written: { seconds: 0.06, rms50Db: -42.0 },
  // 外す向き。ナンプレのメモを消す音（-43.9）にそろえる。
  erased: { seconds: 0.055, rms50Db: -43.5 },
  // 外す向き。タクズの空に戻す音（-38.6）・マインスイーパーの旗を外す音（-39.3）にそろえる。
  returned: { seconds: 0.07, rms50Db: -39.5 },
  // ナンプレ・タクズのクリアの段の音が -35 前後。
  "cleared-step-1": { seconds: 0.11, rms50Db: -35.2 },
  "cleared-step-2": { seconds: 0.11, rms50Db: -35.2 },
  "cleared-step-3": { seconds: 0.11, rms50Db: -35.2 },
  // ナンプレ・タクズ・マインスイーパーのクリアの和音が -29〜-30。
  "cleared-chord": { seconds: 0.34, rms50Db: -29.5 },
} as const;

/** page.evaluate の別実行文脈で呼ぶため、外の名前を参照しない。 */
async function renderInBrowser({
  specs,
  sampleRate,
}: {
  specs: readonly { name: string; seconds: number }[];
  sampleRate: number;
}): Promise<Record<string, number[]>> {
  function createRandom(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function noise(
    context: OfflineAudioContext,
    seconds: number,
    seed: number,
  ): AudioBufferSourceNode {
    const random = createRandom(seed);
    const buffer = context.createBuffer(
      1,
      Math.ceil(seconds * sampleRate),
      sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) {
      data[index] = random() * 2 - 1;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    return source;
  }

  function filter(
    context: OfflineAudioContext,
    type: BiquadFilterType,
    frequency: number,
    q = 0.7,
  ): BiquadFilterNode {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    return node;
  }

  /** 立ち上がって指数で減る音量。 */
  function envelope(
    context: OfflineAudioContext,
    start: number,
    attack: number,
    decay: number,
    peak = 1,
  ): GainNode {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, 0);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(
      peak * 0.001,
      start + attack + decay,
    );
    gain.gain.setValueAtTime(0, start + attack + decay);
    return gain;
  }

  function connect(...nodes: AudioNode[]): void {
    for (let index = 0; index + 1 < nodes.length; index += 1) {
      nodes[index]!.connect(nodes[index + 1]!);
    }
  }

  /** 雑音を通した擦れ。`frequencies` を通る帯にし、`start` から鳴らす。 */
  function scratch(
    context: OfflineAudioContext,
    {
      start,
      attack,
      decay,
      peak,
      highpass,
      band,
      q,
      seed,
    }: {
      start: number;
      attack: number;
      decay: number;
      peak: number;
      highpass: number;
      band: number;
      q: number;
      seed: number;
    },
  ): void {
    const source = noise(context, attack + decay + 0.01, seed);
    connect(
      source,
      filter(context, "highpass", highpass),
      filter(context, "bandpass", band, q),
      envelope(context, start, attack, decay, peak),
      context.destination,
    );
    source.start(start);
  }

  // OscillatorNode や、ずらして始める複数のバッファは、描くたびに端数が変わり同じ書き出しにならない。
  // 正弦波は音ごとに1つのバッファへここで足し合わせ、最初から1本で鳴らす。
  const toneBuffers = new Map<OfflineAudioContext, AudioBuffer>();

  function toneData(context: OfflineAudioContext): Float32Array {
    let buffer = toneBuffers.get(context);
    if (buffer === undefined) {
      buffer = context.createBuffer(1, context.length, sampleRate);
      toneBuffers.set(context, buffer);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start(0);
    }
    return buffer.getChannelData(0);
  }

  /** 減衰する正弦波。`overtones` は倍音の大きさ（2倍・3倍…）。 */
  function tone(
    context: OfflineAudioContext,
    {
      start,
      frequency,
      endFrequency = frequency,
      attack,
      decay,
      peak,
      overtones = [],
    }: {
      start: number;
      frequency: number;
      endFrequency?: number;
      attack: number;
      decay: number;
      peak: number;
      overtones?: readonly number[];
    },
  ): void {
    const data = toneData(context);
    const first = Math.round(start * sampleRate);
    const length = Math.min(
      data.length - first,
      Math.ceil((attack + decay) * sampleRate),
    );
    const glide = Math.log(endFrequency / frequency) / (attack + decay);
    for (const [index, level] of [1, ...overtones].entries()) {
      const multiple = index + 1;
      const partialDecay = decay / multiple;
      let phase = 0;
      for (let sample = 0; sample < length; sample += 1) {
        const time = sample / sampleRate;
        const amplitude =
          time < attack
            ? time / attack
            : time < attack + partialDecay
              ? 0.001 ** ((time - attack) / partialDecay)
              : 0;
        data[first + sample]! += peak * level * amplitude * Math.sin(phase);
        phase +=
          (2 * Math.PI * frequency * multiple * Math.exp(glide * time)) /
          sampleRate;
      }
    }
  }

  const recipes: Record<string, (context: OfflineAudioContext) => void> = {
    placed(context) {
      scratch(context, {
        start: 0,
        attack: 0.001,
        decay: 0.025,
        peak: 0.8,
        highpass: 600,
        band: 2600,
        q: 0.8,
        seed: 11,
      });
      tone(context, {
        start: 0,
        frequency: 230,
        endFrequency: 160,
        attack: 0.002,
        decay: 0.05,
        peak: 0.55,
        overtones: [0.25],
      });
    },
    written(context) {
      for (const [index, start] of [0, 0.026].entries()) {
        scratch(context, {
          start,
          attack: 0.004,
          decay: 0.02,
          peak: index === 0 ? 0.8 : 0.65,
          highpass: 2500,
          band: index === 0 ? 5200 : 4600,
          q: 1.1,
          seed: 21 + index,
        });
      }
    },
    erased(context) {
      scratch(context, {
        start: 0,
        attack: 0.012,
        decay: 0.04,
        peak: 0.8,
        highpass: 250,
        band: 1100,
        q: 0.6,
        seed: 31,
      });
    },
    returned(context) {
      const source = noise(context, 0.07, 41);
      const band = filter(context, "bandpass", 1600, 0.9);
      band.frequency.setValueAtTime(1600, 0);
      band.frequency.exponentialRampToValueAtTime(800, 0.05);
      connect(
        source,
        filter(context, "highpass", 300),
        band,
        envelope(context, 0, 0.008, 0.045, 0.7),
        context.destination,
      );
      source.start(0);
      tone(context, {
        start: 0.04,
        frequency: 190,
        endFrequency: 150,
        attack: 0.002,
        decay: 0.025,
        peak: 0.35,
      });
    },
    ...Object.fromEntries(
      [587.33, 659.26, 783.99].map((frequency, index) => [
        `cleared-step-${index + 1}`,
        (context: OfflineAudioContext) => {
          scratch(context, {
            start: 0,
            attack: 0.001,
            decay: 0.008,
            peak: 0.5,
            highpass: 3500,
            band: 5000,
            q: 0.9,
            seed: 51 + index,
          });
          tone(context, {
            start: 0.004,
            frequency,
            attack: 0.004,
            decay: 0.1,
            peak: 0.5,
            overtones: [0.18, 0.05],
          });
        },
      ]),
    ),
    "cleared-chord"(context) {
      for (const [index, frequency] of [
        523.25, 659.26, 783.99, 1046.5,
      ].entries()) {
        tone(context, {
          start: index * 0.012,
          frequency,
          attack: 0.006,
          decay: 0.3,
          peak: 0.28,
          overtones: [0.12],
        });
      }
    },
  };

  const rendered: Record<string, number[]> = {};
  for (const { name, seconds } of specs) {
    const context = new OfflineAudioContext(
      1,
      Math.round(seconds * sampleRate),
      sampleRate,
    );
    recipes[name]!(context);
    const buffer = await context.startRendering();
    rendered[name] = Array.from(buffer.getChannelData(0));
  }
  return rendered;
}

function maxRms50(signal: Float32Array): number {
  const window = Math.round(SAMPLE_RATE * 0.05);
  const step = Math.round(SAMPLE_RATE * 0.005);
  let max = 0;
  for (
    let start = 0;
    start === 0 || start + window <= signal.length;
    start += step
  ) {
    let sum = 0;
    const end = Math.min(signal.length, start + window);
    for (let index = start; index < end; index += 1) {
      sum += signal[index]! ** 2;
    }
    max = Math.max(max, Math.sqrt(sum / window));
    if (end === signal.length) {
      break;
    }
  }
  return max;
}

/** 終わりを 8ms で消し、50ms 窓の最大 RMS を目標にそろえる。 */
function finish(samples: readonly number[], rms50Db: number): Float32Array {
  const signal = Float32Array.from(samples);
  const fade = Math.round(SAMPLE_RATE * 0.008);
  for (let index = 0; index < fade; index += 1) {
    signal[signal.length - fade + index]! *= ((fade - index) / fade) ** 2;
  }
  const scale = 10 ** (rms50Db / 20) / maxRms50(signal);
  return signal.map((value) => value * scale);
}

async function main(): Promise<void> {
  const specs = Object.entries(finishes).map(([name, { seconds }]) => ({
    name,
    seconds,
  }));
  const rendered = await withChromiumPage((page) =>
    page.evaluate(renderInBrowser, { specs, sampleRate: SAMPLE_RATE }),
  );
  for (const [name, { rms50Db }] of Object.entries(finishes)) {
    writeFlac(
      path.join(gameSoundDirectory("fukumenzan"), `${name}.flac`),
      finish(rendered[name]!, rms50Db),
      ["-compression_level", "12"],
    );
  }
}

await main();
