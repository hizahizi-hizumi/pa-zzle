/**
 * 数字ピラミッドの効果音（frontend/src/games/number-pyramid/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、互い違いに積む素焼きのれんが。盤面のマスは、上のマスが下の2マスの境目に載るれんがの積み方と同じ形をしている。
 * 数を入れる音は、焼き締まった小さなれんがを置く短く乾いた鳴りに、面に残った砂のこすれを添える。メモは、れんがの面に
 * 細い物で書く音と、指で払う音。クリアは、薄い素焼きの鉢を叩いたような響きが、段を上がって1つに集まる。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/number_pyramid_sounds.ts
 */

import {
  type NoiseOrToneLayer,
  renderNoiseAndToneInPage,
} from "./sound_synthesis/noise_and_tone";
import {
  exportRecipeSounds,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";

/** 素焼きの鉢の部分音の比。金物の鐘より上の音が低く寄り、早く消える。 */
const TERRACOTTA_PARTIALS = [
  { ratio: 1, gain: 1, decay: 1 },
  { ratio: 2.32, gain: 0.34, decay: 0.42 },
  { ratio: 3.9, gain: 0.12, decay: 0.2 },
] as const;

function strikeTerracotta(
  frequencyHz: number,
  { atMs, decayMs, gain }: { atMs: number; decayMs: number; gain: number },
): NoiseOrToneLayer[] {
  return TERRACOTTA_PARTIALS.map((partial) => ({
    kind: "tone",
    frequencyHz: frequencyHz * partial.ratio,
    atMs,
    attackMs: 1.5,
    decayMs: decayMs * partial.decay,
    gain: gain * partial.gain,
  }));
}

const E5 = 659.26;
const B4 = 493.88;
const B5 = 987.77;
const FSHARP6 = 1479.98;

const recipes: readonly Recipe<NoiseOrToneLayer>[] = [
  {
    name: "placed",
    durationMs: 85,
    loudnessDbfs: -37,
    layers: [
      {
        kind: "noise",
        seed: 31,
        atMs: 0,
        decayMs: 7,
        gain: 0.3,
        filters: [{ type: "bandpass", frequencyHz: 2_600, q: 0.8 }],
      },
      { kind: "tone", frequencyHz: 1_140, atMs: 1, decayMs: 15, gain: 0.5 },
      { kind: "tone", frequencyHz: 1_930, atMs: 1, decayMs: 7, gain: 0.18 },
      { kind: "tone", frequencyHz: 430, atMs: 1, decayMs: 11, gain: 0.2 },
    ],
  },
  {
    name: "memo-written",
    durationMs: 55,
    loudnessDbfs: -44,
    layers: [
      {
        kind: "noise",
        seed: 41,
        atMs: 0,
        decayMs: 6,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 3_400, q: 2.2 }],
      },
      {
        kind: "noise",
        seed: 42,
        atMs: 22,
        decayMs: 8,
        gain: 0.62,
        filters: [{ type: "bandpass", frequencyHz: 2_900, q: 2.2 }],
      },
    ],
  },
  {
    name: "memo-erased",
    durationMs: 60,
    loudnessDbfs: -44.5,
    layers: [
      {
        kind: "noise",
        seed: 51,
        atMs: 0,
        decayMs: 18,
        gain: 0.5,
        filters: [
          { type: "highpass", frequencyHz: 700 },
          { type: "lowpass", frequencyHz: 1_700, q: 0.6 },
        ],
      },
    ],
  },
  {
    name: "cleared-row",
    durationMs: 240,
    loudnessDbfs: -35,
    layers: [
      {
        kind: "noise",
        seed: 61,
        atMs: 0,
        decayMs: 5,
        gain: 0.1,
        filters: [{ type: "bandpass", frequencyHz: 2_400, q: 0.9 }],
      },
      ...strikeTerracotta(E5, { atMs: 0, decayMs: 62, gain: 0.5 }),
    ],
  },
  {
    name: "cleared-finish",
    durationMs: 720,
    loudnessDbfs: -29,
    layers: [
      {
        kind: "noise",
        seed: 71,
        atMs: 0,
        decayMs: 6,
        gain: 0.1,
        filters: [{ type: "bandpass", frequencyHz: 2_400, q: 0.9 }],
      },
      ...strikeTerracotta(B5, { atMs: 0, decayMs: 190, gain: 0.42 }),
      ...strikeTerracotta(B4, { atMs: 0, decayMs: 210, gain: 0.3 }),
      ...strikeTerracotta(E5, { atMs: 6, decayMs: 200, gain: 0.26 }),
      {
        kind: "tone",
        frequencyHz: FSHARP6,
        atMs: 40,
        attackMs: 8,
        decayMs: 120,
        gain: 0.06,
      },
    ],
  },
];

await exportRecipeSounds("number-pyramid", recipes, renderNoiseAndToneInPage);
