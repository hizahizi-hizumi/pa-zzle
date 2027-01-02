/**
 * ペグソリティアの効果音（frontend/src/games/peg-solitaire/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、穴のあいた木の盤と木のペグ。跳んだペグの音は、深い穴に落ち着いて中が響く、低めの「ことっ」にする。消えるペグの音は、
 * 穴から抜けて高さが上がる、軽い「ぽっ」にし、入る音と反対の動きで聞き分けられるようにする。跳べないときの音は、穴の縁に当たる
 * 響きの無い「こっ」にする。クリアは、同じ木を音程のある響きにして、集まるペグの1音（1本を高さを変えて鳴らす）と、仕上げの和音にする。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/peg_solitaire_sounds.ts
 */

import {
  type NoiseOrToneLayer,
  renderNoiseAndToneInPage,
} from "./sound_synthesis/noise_and_tone";
import {
  exportRecipeSounds,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";

/** 木の棒を叩いた響き。4倍と10倍の高さの部分音は、叩いた瞬間だけ鳴る。 */
function strikeWood(
  frequencyHz: number,
  atMs: number,
  decayMs: number,
  gain: number,
): NoiseOrToneLayer[] {
  return [
    {
      kind: "tone",
      frequencyHz,
      atMs,
      attackMs: 2,
      decayMs,
      gain,
    },
    {
      kind: "tone",
      frequencyHz: frequencyHz * 4,
      atMs,
      decayMs: decayMs * 0.22,
      gain: gain * 0.28,
    },
    {
      kind: "tone",
      frequencyHz: frequencyHz * 10,
      atMs,
      decayMs: 5,
      gain: gain * 0.06,
    },
  ];
}

const recipes: readonly Recipe<NoiseOrToneLayer>[] = [
  {
    name: "landed",
    durationMs: 85,
    loudnessDbfs: -38,
    layers: [
      {
        kind: "noise",
        seed: 21,
        atMs: 0,
        decayMs: 2.5,
        gain: 0.5,
        filters: [{ type: "lowpass", frequencyHz: 1400, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 460,
        glide: { toFrequencyHz: 370, timeConstantMs: 10 },
        atMs: 2,
        attackMs: 1.5,
        decayMs: 17,
        gain: 0.42,
      },
      { kind: "tone", frequencyHz: 985, atMs: 1, decayMs: 7, gain: 0.2 },
    ],
  },
  {
    name: "removed",
    durationMs: 70,
    loudnessDbfs: -42,
    layers: [
      {
        kind: "tone",
        frequencyHz: 620,
        glide: { toFrequencyHz: 1180, timeConstantMs: 14 },
        atMs: 0,
        attackMs: 3,
        decayMs: 13,
        gain: 0.4,
      },
      {
        kind: "noise",
        seed: 22,
        atMs: 0,
        decayMs: 2,
        gain: 0.14,
        filters: [{ type: "bandpass", frequencyHz: 2400, q: 0.9 }],
      },
    ],
  },
  {
    name: "refused",
    durationMs: 100,
    loudnessDbfs: -39,
    layers: [
      {
        kind: "noise",
        seed: 23,
        atMs: 0,
        decayMs: 5,
        gain: 0.6,
        filters: [{ type: "lowpass", frequencyHz: 1000, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 285,
        atMs: 0,
        attackMs: 1.5,
        decayMs: 11,
        gain: 0.36,
      },
      { kind: "tone", frequencyHz: 455, atMs: 0, decayMs: 7, gain: 0.2 },
    ],
  },
  {
    name: "clear-step",
    durationMs: 210,
    loudnessDbfs: -36,
    layers: strikeWood(392, 0, 48, 0.3),
  },
  {
    name: "clear-chord",
    durationMs: 820,
    loudnessDbfs: -29,
    layers: [
      ...strikeWood(196, 0, 210, 0.16),
      ...strikeWood(293.66, 14, 190, 0.2),
      ...strikeWood(392, 28, 180, 0.22),
      ...strikeWood(493.88, 42, 165, 0.18),
      ...strikeWood(784, 60, 140, 0.19),
    ],
  },
];

await exportRecipeSounds("peg-solitaire", recipes, renderNoiseAndToneInPage);
