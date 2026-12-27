/**
 * 詰め込みパズルの効果音（frontend/src/games/packing-puzzle/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、薄い紙を敷いた金属の缶と、堅く焼いたクッキー。はまる音は、菓子の堅い当たりに缶の底の薄い響きを添える。
 * 響きは木の箱に駒を滑らせる箱入り娘の音より高く長くして、木に聞こえないようにする。
 * 手元で回る音は擦れだけ、缶から外す音は軽い浮き、はまらない音は響きの無いこもった当たりにする。
 * クリアは、缶の澄んだ余韻。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/packing_puzzle_sounds.ts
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
    name: "piece-placed",
    durationMs: 130,
    loudnessDbfs: -36,
    layers: [
      {
        kind: "noise",
        seed: 11,
        atMs: 0,
        decayMs: 3.5,
        gain: 0.75,
        filters: [{ type: "bandpass", frequencyHz: 2100, q: 0.8 }],
      },
      { kind: "tone", frequencyHz: 430, atMs: 0, decayMs: 9, gain: 0.3 },
      { kind: "tone", frequencyHz: 1245, atMs: 1, decayMs: 30, gain: 0.2 },
      { kind: "tone", frequencyHz: 1980, atMs: 1, decayMs: 24, gain: 0.13 },
      { kind: "tone", frequencyHz: 2890, atMs: 1, decayMs: 16, gain: 0.07 },
    ],
  },
  {
    name: "piece-turned",
    durationMs: 48,
    loudnessDbfs: -44,
    layers: [
      {
        kind: "noise",
        seed: 21,
        atMs: 0,
        decayMs: 9,
        gain: 0.6,
        filters: [{ type: "bandpass", frequencyHz: 3600, q: 0.9 }],
      },
      {
        kind: "noise",
        seed: 22,
        atMs: 14,
        decayMs: 7,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 2700, q: 1.1 }],
      },
    ],
  },
  {
    name: "piece-removed",
    durationMs: 85,
    loudnessDbfs: -39,
    layers: [
      {
        kind: "noise",
        seed: 31,
        atMs: 0,
        decayMs: 5,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 2600, q: 0.9 }],
      },
      {
        kind: "noise",
        seed: 32,
        atMs: 18,
        decayMs: 8,
        gain: 0.35,
        filters: [
          { type: "highpass", frequencyHz: 1500 },
          { type: "lowpass", frequencyHz: 5200 },
        ],
      },
      {
        kind: "tone",
        frequencyHz: 1480,
        atMs: 3,
        attackMs: 3,
        decayMs: 16,
        gain: 0.12,
      },
    ],
  },
  {
    name: "placement-rejected",
    durationMs: 100,
    loudnessDbfs: -40,
    layers: [
      {
        kind: "noise",
        seed: 41,
        atMs: 0,
        decayMs: 12,
        gain: 0.7,
        filters: [{ type: "lowpass", frequencyHz: 760, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 370,
        atMs: 0,
        attackMs: 2,
        decayMs: 15,
        gain: 0.35,
      },
    ],
  },
  {
    name: "cleared-chime",
    durationMs: 620,
    loudnessDbfs: -33,
    layers: [
      {
        kind: "tone",
        frequencyHz: 1046.5,
        atMs: 0,
        attackMs: 8,
        decayMs: 210,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 1318.51,
        atMs: 45,
        attackMs: 8,
        decayMs: 190,
        gain: 0.16,
      },
      {
        kind: "tone",
        frequencyHz: 1567.98,
        atMs: 90,
        attackMs: 8,
        decayMs: 170,
        gain: 0.15,
      },
      {
        kind: "tone",
        frequencyHz: 2093,
        atMs: 135,
        attackMs: 8,
        decayMs: 130,
        gain: 0.09,
      },
    ],
  },
];

await exportRecipeSounds("packing-puzzle", recipes, renderNoiseAndToneInPage);
