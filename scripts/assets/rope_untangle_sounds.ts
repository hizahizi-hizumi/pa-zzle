/**
 * ロープほどきの効果音（frontend/src/games/rope-untangle/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、端に木の栓が付いた太い麻縄と、栓を差す穴。差す音は栓が穴に収まる「こつ」に、縄が落ち着く小さな擦れを続ける。
 * ほどける音は、縄の撚り目が間を広げながら抜けて、軽く緩む音。動かせない音は、縄が張って止まる短いきしみにする。
 * クリアは、栓が弾んで縄を揺らす音（1本を高さを変えて鳴らす）と、栓をそろえて鳴らすド・ソ・ド・ミ・ソの和音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/rope_untangle_sounds.ts
 */

import {
  type NoiseOrToneLayer,
  renderNoiseAndToneInPage,
} from "./sound_synthesis/noise_and_tone";
import {
  exportRecipeSounds,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";

/** 縄の撚り目が1つ擦れる、短い雑音。 */
function rubStrand(
  seed: number,
  atMs: number,
  frequencyHz: number,
  { gain, decayMs, q = 1.2 }: { gain: number; decayMs: number; q?: number },
): NoiseOrToneLayer {
  return {
    kind: "noise",
    seed,
    atMs,
    decayMs,
    gain,
    filters: [{ type: "bandpass", frequencyHz, q }],
  };
}

/** 木の栓が鳴る音。木の棒のように、上の音は基音の整数倍から外れ、基音よりずっと早く消える。 */
function knockPeg(
  frequencyHz: number,
  atMs: number,
  decayMs: number,
  gain: number,
): NoiseOrToneLayer[] {
  return [
    { ratio: 1, gainShare: 1, decayShare: 1, attackMs: 3 },
    { ratio: 2.76, gainShare: 0.34, decayShare: 0.3, attackMs: 1.5 },
    { ratio: 5.4, gainShare: 0.14, decayShare: 0.1, attackMs: 1 },
  ].map(({ ratio, gainShare, decayShare, attackMs }) => ({
    kind: "tone",
    frequencyHz: frequencyHz * ratio,
    atMs,
    attackMs,
    decayMs: decayMs * decayShare,
    gain: gain * gainShare,
  }));
}

/** ド・ソ・ド・ミ・ソ。 */
const chordFrequencies = [261.63, 392, 523.25, 659.25, 783.99] as const;

const recipes: readonly Recipe<NoiseOrToneLayer>[] = [
  {
    name: "rope-plugged",
    durationMs: 105,
    loudnessDbfs: -37,
    layers: [
      rubStrand(11, 0, 1700, { gain: 1.6, decayMs: 3, q: 0.8 }),
      { kind: "tone", frequencyHz: 415, atMs: 0, decayMs: 13, gain: 0.3 },
      { kind: "tone", frequencyHz: 1040, atMs: 0, decayMs: 7, gain: 0.16 },
      rubStrand(12, 24, 1500, { gain: 0.7, decayMs: 7 }),
      rubStrand(13, 37, 1250, { gain: 0.5, decayMs: 8 }),
    ],
  },
  {
    name: "rope-untangled",
    durationMs: 270,
    loudnessDbfs: -35,
    layers: [
      ...[
        { atMs: 0, frequencyHz: 1000 },
        { atMs: 9, frequencyHz: 1150 },
        { atMs: 20, frequencyHz: 1300 },
        { atMs: 33, frequencyHz: 1500 },
        { atMs: 48, frequencyHz: 1750 },
        { atMs: 65, frequencyHz: 2050 },
      ].map(({ atMs, frequencyHz }, strand) =>
        rubStrand(21 + strand, atMs, frequencyHz, { gain: 2.2, decayMs: 3.6 }),
      ),
      ...knockPeg(587.33, 78, 55, 0.36),
    ],
  },
  {
    name: "rope-held",
    durationMs: 95,
    loudnessDbfs: -38,
    layers: [
      ...[0, 7, 14, 21, 28].map((atMs, strand) =>
        // スマートフォンの小さいスピーカーでも残るよう、350Hz より上の擦れを主にする。
        rubStrand(31 + strand, atMs, 760 - strand * 40, {
          gain: 1.5,
          decayMs: 4,
          q: 1.4,
        }),
      ),
      {
        kind: "tone",
        frequencyHz: 233,
        atMs: 0,
        attackMs: 2,
        decayMs: 18,
        gain: 0.14,
      },
      {
        kind: "tone",
        frequencyHz: 466,
        atMs: 0,
        attackMs: 2,
        decayMs: 14,
        gain: 0.2,
      },
    ],
  },
  {
    name: "clear-peg",
    durationMs: 200,
    loudnessDbfs: -35,
    layers: [
      ...knockPeg(392, 0, 48, 0.5),
      // 弾んだ栓から縄へ、揺れが伝わる擦れ。
      rubStrand(41, 26, 1350, { gain: 0.9, decayMs: 5 }),
      rubStrand(42, 44, 1600, { gain: 0.8, decayMs: 5 }),
      rubStrand(43, 66, 1900, { gain: 0.6, decayMs: 6 }),
    ],
  },
  {
    name: "clear-finish",
    durationMs: 720,
    loudnessDbfs: -28,
    layers: chordFrequencies.flatMap((frequencyHz, order) =>
      knockPeg(frequencyHz, order * 18, 230 - order * 22, 0.3),
    ),
  },
];

await exportRecipeSounds("rope-untangle", recipes, renderNoiseAndToneInPage);
