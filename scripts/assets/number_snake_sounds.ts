/**
 * ナンバースネークの効果音（frontend/src/games/number-snake/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、やわらかい蛇の胴。硬い物が当たる音は使わず、高さの滑る丸い音だけで作る。置く音は胴の1切れが座る低く丸い音、
 * つながる音は胴が伸びて届く一段高い音、外す音は下へ抜ける音にする。クリアは、つながる音をしっぽから頭まで続けた後を、
 * 和音で終える。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/number_snake_sounds.ts
 */

import {
  exportRecipeSounds,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";

/**
 * 音に重ねる層。`atMs` から鳴らし、`decayMs` で 1/e まで減る正弦波。`attackMs` で立ち上がりをやわらげる。
 * `glide` を渡すと、`ms` をかけて高さを `toFrequencyHz` まで滑らせる。
 */
type Layer = {
  frequencyHz: number;
  atMs: number;
  attackMs?: number;
  glide?: { toFrequencyHz: number; ms: number };
  decayMs: number;
  gain: number;
};

const chordFrequencies = [523.25, 659.25, 783.99, 1046.5] as const;

const recipes: readonly Recipe<Layer>[] = [
  {
    name: "placed",
    durationMs: 110,
    loudnessDbfs: -39,
    layers: [
      {
        frequencyHz: 300,
        glide: { toFrequencyHz: 415, ms: 45 },
        atMs: 0,
        attackMs: 4,
        decayMs: 20,
        gain: 0.42,
      },
      {
        frequencyHz: 600,
        glide: { toFrequencyHz: 830, ms: 45 },
        atMs: 0,
        attackMs: 4,
        decayMs: 11,
        gain: 0.1,
      },
    ],
  },
  {
    name: "linked",
    durationMs: 90,
    loudnessDbfs: -42,
    layers: [
      {
        frequencyHz: 587.33,
        glide: { toFrequencyHz: 783.99, ms: 35 },
        atMs: 0,
        attackMs: 3,
        decayMs: 16,
        gain: 0.32,
      },
      {
        frequencyHz: 1174.66,
        glide: { toFrequencyHz: 1567.98, ms: 35 },
        atMs: 0,
        attackMs: 3,
        decayMs: 8,
        gain: 0.06,
      },
    ],
  },
  {
    name: "removed",
    durationMs: 100,
    loudnessDbfs: -42,
    layers: [
      {
        frequencyHz: 415,
        glide: { toFrequencyHz: 270, ms: 60 },
        atMs: 0,
        attackMs: 5,
        decayMs: 20,
        gain: 0.36,
      },
    ],
  },
  {
    name: "cleared-chord",
    durationMs: 900,
    loudnessDbfs: -29,
    layers: [
      {
        frequencyHz: 261.63,
        atMs: 0,
        attackMs: 12,
        decayMs: 280,
        gain: 0.2,
      },
      ...chordFrequencies.map(
        (frequencyHz, index): Layer => ({
          frequencyHz,
          atMs: index * 16,
          attackMs: 6,
          decayMs: 320 - index * 30,
          gain: 0.18,
        }),
      ),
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
  const length = Math.round((recipe.durationMs / 1000) * sampleRate);
  const context = new OfflineAudioContext(1, length, sampleRate);
  for (const layer of recipe.layers) {
    const envelope = context.createGain();
    envelope.connect(context.destination);
    const at = layer.atMs / 1000;
    const oscillator = context.createOscillator();
    oscillator.frequency.setValueAtTime(layer.frequencyHz, at);
    if (layer.glide) {
      oscillator.frequency.exponentialRampToValueAtTime(
        layer.glide.toFrequencyHz,
        at + layer.glide.ms / 1000,
      );
    }
    const attack = (layer.attackMs ?? 1) / 1000;
    envelope.gain.setValueAtTime(0, 0);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(layer.gain, at + attack);
    envelope.gain.setTargetAtTime(0, at + attack, layer.decayMs / 1000);
    oscillator.connect(envelope);
    oscillator.start(at);
  }
  const buffer = await context.startRendering();
  return Array.from(buffer.getChannelData(0));
}

await exportRecipeSounds("number-snake", recipes, renderInPage);
