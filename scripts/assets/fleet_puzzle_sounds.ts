/**
 * 戦艦パズルの効果音（frontend/src/games/fleet-puzzle/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、静かな水面と、そこに浮かぶ船。撃つ音や爆発の音は使わない。船を置く音は、船体が水に落ち着く低く丸い音にする。
 * 海を付ける音は水面に触れる軽い滴、空白に戻す音は遠くへ引いていくこもった水にする。
 * 数字の合っていない行・列を押した音は、船べりを軽く叩いた木の音にする。最初から見えているマスを押した音は、動かない物に触れた短く詰まった音にする。
 * クリアは、船が順にふくらむときの木琴のような音（1本を高さを変えて鳴らす）と、白い光が海を渡るときのやわらかい和音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/fleet_puzzle_sounds.ts
 */

import {
  exportRecipeSounds,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";

type Filter = {
  type: "lowpass" | "highpass" | "bandpass";
  frequencyHz: number;
  q?: number;
};

/**
 * 音に重ねる層。
 * - `noise`: 種 `seed` の白色雑音を `atMs` から鳴らし、`decayMs` で 1/e まで減らす。
 * - `tone`: `atMs` から鳴らし、`decayMs` で 1/e まで減る正弦波。`glide` で、水の泡のように高さを滑らせる。
 *
 * どちらも `attackMs` で立ち上がりをやわらげる。
 */
type Layer =
  | {
      kind: "noise";
      seed: number;
      atMs: number;
      attackMs?: number;
      decayMs: number;
      gain: number;
      filters: readonly Filter[];
    }
  | {
      kind: "tone";
      frequencyHz: number;
      glide?: { toFrequencyHz: number; durationMs: number };
      atMs: number;
      attackMs?: number;
      decayMs: number;
      gain: number;
    };

const recipes: readonly Recipe<Layer>[] = [
  {
    name: "ship-placed",
    durationMs: 105,
    loudnessDbfs: -38,
    layers: [
      {
        kind: "noise",
        seed: 11,
        atMs: 0,
        decayMs: 5,
        gain: 0.5,
        filters: [{ type: "lowpass", frequencyHz: 700, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 233.08,
        glide: { toFrequencyHz: 174.61, durationMs: 40 },
        atMs: 0,
        attackMs: 2,
        decayMs: 20,
        gain: 0.5,
      },
      {
        kind: "tone",
        frequencyHz: 466.16,
        atMs: 0,
        attackMs: 2,
        decayMs: 9,
        gain: 0.16,
      },
      {
        kind: "tone",
        frequencyHz: 420,
        glide: { toFrequencyHz: 640, durationMs: 28 },
        atMs: 34,
        attackMs: 4,
        decayMs: 10,
        gain: 0.12,
      },
    ],
  },
  {
    name: "water-placed",
    durationMs: 50,
    loudnessDbfs: -43,
    layers: [
      {
        kind: "tone",
        frequencyHz: 880,
        glide: { toFrequencyHz: 1396.91, durationMs: 20 },
        atMs: 0,
        attackMs: 2,
        decayMs: 9,
        gain: 0.4,
      },
      {
        kind: "noise",
        seed: 21,
        atMs: 0,
        decayMs: 1.6,
        gain: 0.2,
        filters: [{ type: "bandpass", frequencyHz: 2600, q: 1.1 }],
      },
    ],
  },
  {
    name: "emptied",
    durationMs: 75,
    loudnessDbfs: -41,
    layers: [
      {
        kind: "noise",
        seed: 31,
        atMs: 0,
        attackMs: 14,
        decayMs: 13,
        gain: 0.6,
        filters: [
          { type: "highpass", frequencyHz: 180 },
          { type: "lowpass", frequencyHz: 800, q: 0.7 },
        ],
      },
      {
        kind: "tone",
        frequencyHz: 329.63,
        glide: { toFrequencyHz: 220, durationMs: 45 },
        atMs: 4,
        attackMs: 8,
        decayMs: 15,
        gain: 0.22,
      },
    ],
  },
  {
    name: "clue-refused",
    durationMs: 90,
    loudnessDbfs: -40,
    layers: [
      {
        kind: "noise",
        seed: 41,
        atMs: 0,
        decayMs: 3,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 620, q: 1.2 }],
      },
      {
        kind: "tone",
        frequencyHz: 207.65,
        atMs: 0,
        attackMs: 2,
        decayMs: 13,
        gain: 0.4,
      },
      {
        kind: "tone",
        frequencyHz: 174.61,
        atMs: 40,
        attackMs: 2,
        decayMs: 13,
        gain: 0.26,
      },
    ],
  },
  {
    name: "given-pressed",
    durationMs: 45,
    loudnessDbfs: -43,
    layers: [
      {
        kind: "noise",
        seed: 61,
        atMs: 0,
        decayMs: 2.5,
        gain: 0.5,
        filters: [{ type: "lowpass", frequencyHz: 420, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 130.81,
        atMs: 0,
        attackMs: 2,
        decayMs: 9,
        gain: 0.4,
      },
    ],
  },
  {
    name: "clear-step",
    durationMs: 260,
    loudnessDbfs: -35,
    layers: [
      {
        kind: "noise",
        seed: 51,
        atMs: 0,
        decayMs: 3,
        gain: 0.2,
        filters: [{ type: "lowpass", frequencyHz: 1200, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 698.46,
        atMs: 0,
        attackMs: 4,
        decayMs: 60,
        gain: 0.4,
      },
      {
        kind: "tone",
        frequencyHz: 2793.83,
        atMs: 0,
        attackMs: 2,
        decayMs: 14,
        gain: 0.07,
      },
      {
        kind: "tone",
        frequencyHz: 349.23,
        atMs: 0,
        attackMs: 5,
        decayMs: 45,
        gain: 0.16,
      },
    ],
  },
  {
    name: "clear-chord",
    durationMs: 850,
    loudnessDbfs: -28.5,
    layers: [
      {
        kind: "tone",
        frequencyHz: 174.61,
        atMs: 0,
        attackMs: 26,
        decayMs: 280,
        gain: 0.24,
      },
      {
        kind: "tone",
        frequencyHz: 349.23,
        atMs: 0,
        attackMs: 18,
        decayMs: 310,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 440,
        atMs: 20,
        attackMs: 18,
        decayMs: 280,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 523.25,
        atMs: 40,
        attackMs: 18,
        decayMs: 250,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 698.46,
        atMs: 60,
        attackMs: 18,
        decayMs: 220,
        gain: 0.2,
      },
    ],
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
      if (layer.glide) {
        oscillator.frequency.setValueAtTime(layer.frequencyHz, at);
        oscillator.frequency.exponentialRampToValueAtTime(
          layer.glide.toFrequencyHz,
          at + layer.glide.durationMs / 1000,
        );
      }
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
    source.start(at);
  }
  const buffer = await context.startRendering();
  return Array.from(buffer.getChannelData(0));
}

await exportRecipeSounds("fleet-puzzle", recipes, renderInPage);
