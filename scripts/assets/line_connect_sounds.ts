/**
 * 線つなぎパズルの効果音（frontend/src/games/line-connect/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、布を通る糸。進む・戻す・切る音は、糸が布を通る擦れだけで作り、音程を持たせない。
 * 音程を持つのは、糸を留めて張る音（つながる）と、張った糸をはじく音（クリア）だけにし、つながったことを聞き分けられるようにする。
 * 通れない音は、布の下の硬い物に当たるこもった音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/line_connect_sounds.ts
 */

import {
  exportRecipeSounds,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";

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

const recipes: readonly Recipe<Layer>[] = [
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

/** ページの中へ文字列にして渡すので、関数の外の名前を参照できない。 */
async function renderInPage({
  recipe,
  sampleRate,
}: {
  recipe: Recipe<Layer>;
  sampleRate: number;
}): Promise<number[]> {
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
  return Array.from(buffer.getChannelData(0));
}

await exportRecipeSounds("line-connect", recipes, renderInPage);
