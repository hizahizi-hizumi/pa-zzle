import type { Recipe } from "./recipe_sounds";

type Filter = {
  type: "lowpass" | "highpass" | "bandpass";
  frequencyHz: number;
  q?: number;
};

/**
 * 音に重ねる層。
 * - `noise`: 種 `seed` の白色雑音を `atMs` から鳴らし、`decayMs` で 1/e まで減らす。
 * - `tone`: `atMs` から鳴らし、`decayMs` で 1/e まで減る正弦波。`attackMs` で立ち上がりをやわらげる。
 *   `glide` を渡すと、高さが `toFrequencyHz` へ、残りの差を `timeConstantMs` ごとに 1/e にしながら近づく。
 */
export type NoiseOrToneLayer =
  | {
      kind: "noise";
      seed: number;
      atMs: number;
      decayMs: number;
      gain: number;
      filters: readonly Filter[];
    }
  | {
      kind: "tone";
      frequencyHz: number;
      glide?: { toFrequencyHz: number; timeConstantMs: number };
      atMs: number;
      attackMs?: number;
      decayMs: number;
      gain: number;
    };

export async function renderNoiseAndToneInPage({
  recipe,
  sampleRate,
}: {
  recipe: Recipe<NoiseOrToneLayer>;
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
    if (layer.kind === "tone") {
      const oscillator = context.createOscillator();
      oscillator.frequency.value = layer.frequencyHz;
      if (layer.glide) {
        oscillator.frequency.setTargetAtTime(
          layer.glide.toFrequencyHz,
          at,
          layer.glide.timeConstantMs / 1000,
        );
      }
      const attack = (layer.attackMs ?? 1) / 1000;
      envelope.gain.setValueAtTime(0, 0);
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(layer.gain, at + attack);
      envelope.gain.setTargetAtTime(0, at + attack, layer.decayMs / 1000);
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
    envelope.gain.setValueAtTime(0, 0);
    envelope.gain.setValueAtTime(layer.gain, at);
    envelope.gain.setTargetAtTime(0, at, layer.decayMs / 1000);
    source.start(at);
  }
  const buffer = await context.startRendering();
  return Array.from(buffer.getChannelData(0));
}
