/**
 * 消灯パズルの効果音（frontend/src/games/lights-off/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、部屋の壁にある押し込み式の照明スイッチと、静かな夜。印が付く音は、樹脂の面が沈んで奥で掛かる「カコッ」、
 * 印が消える音は、掛かりが外れて面が戻る、少し低く小さい「コッ」にする。1回押すと点く明かりと消える明かりの両方が
 * 出るので、明かりの点く音や消える音にはせず、電子音とガラスの響きも足さない。
 * クリアは、月明かりが差してくるときの静かなふくらみと、月明かりが盤の真ん中へ来たときに開く、穏やかな和音。
 * 明かりを消し終えた夜の音なので、段ごとに上がる音にせず、和音の後に高い音を2つ、星がまたたくように下りて置く。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/lights_off_sounds.ts
 */

import {
  type NoiseOrToneLayer,
  renderNoiseAndToneInPage,
} from "./sound_synthesis/noise_and_tone";
import {
  exportRecipeSounds,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";

const recipes: readonly Recipe<NoiseOrToneLayer>[] = [
  {
    name: "mark-placed",
    durationMs: 90,
    loudnessDbfs: -38,
    layers: [
      {
        kind: "noise",
        seed: 11,
        atMs: 0,
        decayMs: 3,
        gain: 0.35,
        filters: [{ type: "lowpass", frequencyHz: 900, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 185,
        atMs: 0,
        attackMs: 2,
        decayMs: 9,
        gain: 0.22,
      },
      {
        kind: "noise",
        seed: 12,
        atMs: 24,
        decayMs: 2.2,
        gain: 0.6,
        filters: [{ type: "bandpass", frequencyHz: 1150, q: 1.1 }],
      },
      { kind: "tone", frequencyHz: 392, atMs: 24, decayMs: 13, gain: 0.42 },
      { kind: "tone", frequencyHz: 1010, atMs: 24, decayMs: 5, gain: 0.16 },
    ],
  },
  {
    name: "mark-removed",
    durationMs: 70,
    loudnessDbfs: -40,
    layers: [
      {
        kind: "noise",
        seed: 13,
        atMs: 0,
        decayMs: 2,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 850, q: 1.2 }],
      },
      { kind: "tone", frequencyHz: 554.37, atMs: 0, decayMs: 7, gain: 0.3 },
      {
        kind: "tone",
        frequencyHz: 311.13,
        atMs: 18,
        attackMs: 3,
        decayMs: 9,
        gain: 0.2,
      },
      {
        kind: "noise",
        seed: 14,
        atMs: 18,
        decayMs: 3,
        gain: 0.14,
        filters: [{ type: "lowpass", frequencyHz: 700, q: 0.7 }],
      },
    ],
  },
  {
    name: "moonlight-rising",
    durationMs: 620,
    loudnessDbfs: -36,
    layers: [
      {
        kind: "tone",
        frequencyHz: 329.63,
        atMs: 0,
        attackMs: 420,
        decayMs: 70,
        gain: 0.3,
      },
      {
        kind: "tone",
        frequencyHz: 493.88,
        atMs: 60,
        attackMs: 380,
        decayMs: 65,
        gain: 0.16,
      },
      {
        kind: "tone",
        frequencyHz: 987.77,
        atMs: 140,
        attackMs: 300,
        decayMs: 50,
        gain: 0.05,
      },
    ],
  },
  {
    name: "clear-chord",
    durationMs: 900,
    loudnessDbfs: -29,
    layers: [
      {
        kind: "tone",
        frequencyHz: 220,
        atMs: 0,
        attackMs: 24,
        decayMs: 270,
        gain: 0.22,
      },
      {
        kind: "tone",
        frequencyHz: 329.63,
        atMs: 0,
        attackMs: 18,
        decayMs: 250,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 493.88,
        atMs: 12,
        attackMs: 18,
        decayMs: 240,
        gain: 0.18,
      },
      {
        kind: "tone",
        frequencyHz: 554.37,
        atMs: 12,
        attackMs: 18,
        decayMs: 230,
        gain: 0.16,
      },
      {
        kind: "tone",
        frequencyHz: 830.61,
        atMs: 24,
        attackMs: 16,
        decayMs: 190,
        gain: 0.1,
      },
      {
        kind: "tone",
        frequencyHz: 1661.22,
        atMs: 120,
        attackMs: 6,
        decayMs: 110,
        gain: 0.05,
      },
      {
        kind: "tone",
        frequencyHz: 1318.51,
        atMs: 270,
        attackMs: 6,
        decayMs: 120,
        gain: 0.05,
      },
    ],
  },
];

await exportRecipeSounds("lights-off", recipes, renderNoiseAndToneInPage);
