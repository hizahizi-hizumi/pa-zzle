// 和同開珎の効果音（frontend/src/games/wado-kaichin/assets/sounds/*.flac）を書き出す。
//
// 素材は、木の台に置いた銅の硬貨。漢字が穴に収まる音は台が受ける響かない当たり、熟語になった知らせは硬貨の響き、
// クリアは、4つの熟語が1つずつつながるのに合わせて硬貨の響きが4つそろう和音。録音は使わず、音の定義を Chromium の
// OfflineAudioContext で描き、50ms 窓の最大 RMS をそろえてから ffmpeg で FLAC にする。
//
//   bun scripts/assets/wado_kaichin_sounds.ts [--output <書き出し先>]
//
// playwright（scripts/playwright-load.cjs が探す所にあるもの）と ffmpeg（6.1）が要る。
import {
  exportStruckSounds,
  type SoundDefinition,
  type SoundLayer,
} from "./sound_synthesis/struck_sounds";

/** 縁を留めていない円板を叩いたときの部分音の比。整数倍でないので、ガラスの鈴や木の板と響きが分かれる。 */
const COPPER_DISC_RATIOS = [1, 1.73, 2.33, 3.91];

type CopperStrike = { startMs: number; gainDb: number; decayMs: number };

/** 硬貨の響き。上の部分音ほど薄く、先に消す。 */
function strikeCopper(
  frequency: number,
  { startMs, gainDb, decayMs }: CopperStrike,
): SoundLayer {
  return {
    kind: "partials",
    frequency,
    ratios: COPPER_DISC_RATIOS,
    gainsDb: [gainDb, gainDb - 13, gainDb - 17, gainDb - 25],
    decaysMs: [decayMs, decayMs * 0.5, decayMs * 0.35, decayMs * 0.15],
    startMs,
  };
}

const C5 = 523.25;
const C6 = 1_046.5;
const E6 = 1_318.51;
const G6 = 1_567.98;
const C7 = 2_093;

/** 4つの熟語の帯が伸び始める間隔（frontend/src/games/wado-kaichin/ui/board/coin-motion.ts の `BAND_INTERVAL_MS`）。 */
const BAND_INTERVAL_MS = 130;

/**
 * - `kanji-settled`: 漢字の札が穴に収まる音。角の当たり、札の鳴り、台が受ける低い鳴り。
 * - `word-made`: 熟語が1つできた響き。できた数だけ、再生の速さで高さを変えて重ねる。
 * - `cleared`: 4つの熟語がつながる音。低いドを下に敷き、ド・ミ・ソ・ドと重ねる。
 */
const soundDefinitions: readonly SoundDefinition[] = [
  {
    name: "kanji-settled",
    lengthMs: 110,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 2_300,
        q: 0.9,
        gainDb: 0,
        attackMs: 0.3,
        decayMs: 1.8,
        startMs: 0,
        seed: 17,
      },
      {
        kind: "partials",
        frequency: 610,
        ratios: [1, 1.62, 2.71],
        gainsDb: [-7, -13, -20],
        decaysMs: [11, 6, 3],
        startMs: 0,
      },
      {
        kind: "partials",
        frequency: 190,
        ratios: [1],
        gainsDb: [-9],
        decaysMs: [18],
        startMs: 1,
      },
    ],
    rms50Db: -39,
    floorDb: -34,
    fadeMs: 12,
  },
  {
    name: "word-made",
    lengthMs: 260,
    layers: [strikeCopper(C6, { startMs: 0, gainDb: -6, decayMs: 48 })],
    rms50Db: -38,
    floorDb: -28,
    fadeMs: 30,
  },
  {
    name: "cleared",
    lengthMs: 1_000,
    layers: [
      {
        kind: "partials",
        frequency: C5,
        ratios: [1, 2],
        gainsDb: [-13, -25],
        decaysMs: [260, 120],
        startMs: 0,
      },
      ...[C6, E6, G6, C7].map((frequency, index) =>
        strikeCopper(frequency, {
          startMs: index * BAND_INTERVAL_MS,
          gainDb: -6 - index * 1.2,
          decayMs: 190 - index * 12,
        }),
      ),
    ],
    rms50Db: -30,
    floorDb: -26,
    fadeMs: 90,
  },
];

await exportStruckSounds("wado-kaichin", soundDefinitions);
