/**
 * テントと木の効果音（frontend/src/games/tents/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、布のテントと木の枝葉。テントは、布がぱっと張る音に、幕を広げ終える所の低い音を続ける。張らない印は葉が擦れる音、
 * 空き地に戻す音は布をたたむこもった擦れ、押しても何も置けない木は枝葉が揺れる音にする。クリアは、テントと組の木がふくらむときの、灯るような音（1本を高さを変えて鳴らす）と、
 * 弦をつま弾くド・ミ・ソの和音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/tents_sounds.ts
 */

import {
  type NoiseOrToneLayer,
  renderNoiseAndToneInPage,
} from "./sound_synthesis/noise_and_tone";
import {
  exportRecipeSounds,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";

/** ド・ミ・ソと、上のド。 */
const chordFrequencies = [261.63, 329.63, 392, 523.25] as const;

/** 弦を1本つま弾く音。高い倍音ほど早く消える。 */
function pluckString(frequencyHz: number, atMs: number): NoiseOrToneLayer[] {
  return [
    { harmonic: 1, gain: 0.24, decayMs: 260 },
    { harmonic: 2, gain: 0.12, decayMs: 130 },
    { harmonic: 3, gain: 0.05, decayMs: 70 },
  ].map(({ harmonic, gain, decayMs }) => ({
    kind: "tone",
    frequencyHz: frequencyHz * harmonic,
    atMs,
    attackMs: 3,
    decayMs,
    gain,
  }));
}

const recipes: readonly Recipe<NoiseOrToneLayer>[] = [
  {
    name: "tent-pitched",
    durationMs: 250,
    // 幕を広げ終える所の低い音はスマートフォンのスピーカーではほとんど鳴らない。200Hz より上だけでも、空き地に戻す音より大きくする。
    loudnessDbfs: -34.2,
    layers: [
      {
        kind: "noise",
        seed: 11,
        atMs: 0,
        decayMs: 34,
        gain: 0.34,
        filters: [
          { type: "highpass", frequencyHz: 500 },
          { type: "lowpass", frequencyHz: 2400, q: 0.7 },
        ],
      },
      {
        kind: "tone",
        frequencyHz: 164.81,
        // 画面で幕を広げ終える時刻（`ui/board/animate-operation.ts` の `CLOTH_SPREAD_MS`）に合わせる。
        atMs: 165,
        attackMs: 2,
        decayMs: 18,
        gain: 0.5,
      },
      {
        kind: "noise",
        seed: 12,
        atMs: 165,
        decayMs: 3,
        gain: 0.3,
        filters: [{ type: "lowpass", frequencyHz: 900, q: 0.7 }],
      },
    ],
  },
  {
    name: "grass-grown",
    durationMs: 60,
    loudnessDbfs: -45,
    layers: [
      {
        kind: "noise",
        seed: 21,
        atMs: 0,
        decayMs: 14,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 3400, q: 0.8 }],
      },
      {
        kind: "noise",
        seed: 22,
        atMs: 14,
        decayMs: 9,
        gain: 0.35,
        filters: [{ type: "bandpass", frequencyHz: 4600, q: 1 }],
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
        decayMs: 15,
        gain: 0.6,
        filters: [
          { type: "highpass", frequencyHz: 200 },
          { type: "lowpass", frequencyHz: 950, q: 0.7 },
        ],
      },
    ],
  },
  {
    name: "tree-rustled",
    durationMs: 170,
    loudnessDbfs: -47.5,
    layers: [0, 55, 105].map((atMs, order) => ({
      kind: "noise",
      seed: 51 + order,
      atMs,
      decayMs: 20,
      gain: 0.5 - order * 0.12,
      filters: [{ type: "bandpass", frequencyHz: 2300 + order * 300, q: 0.7 }],
    })),
  },
  {
    name: "clear-step",
    durationMs: 280,
    loudnessDbfs: -35,
    layers: [
      {
        kind: "noise",
        seed: 41,
        atMs: 0,
        decayMs: 16,
        gain: 0.12,
        filters: [{ type: "bandpass", frequencyHz: 1300, q: 0.8 }],
      },
      {
        kind: "tone",
        frequencyHz: 523.25,
        atMs: 6,
        attackMs: 14,
        decayMs: 75,
        gain: 0.4,
      },
      {
        kind: "tone",
        frequencyHz: 1046.5,
        atMs: 6,
        attackMs: 14,
        decayMs: 40,
        gain: 0.1,
      },
    ],
  },
  {
    name: "clear-chord",
    durationMs: 800,
    loudnessDbfs: -29,
    layers: chordFrequencies.flatMap((frequencyHz, order) =>
      pluckString(frequencyHz, order * 32),
    ),
  },
];

await exportRecipeSounds("tents", recipes, renderNoiseAndToneInPage);
