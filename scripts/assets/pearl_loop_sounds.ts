/**
 * 真珠つなぎの効果音（frontend/src/games/pearl-loop/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、真珠。どの音も、薄いガラスの小さな鈴のような、濁りの無い短い響きにする。
 * 糸を引く音は、鈴に指先で触れたほどのごく短い1音、糸が真珠を通り抜ける音は、それを1段高く、少し長く響かせた音にする。
 * × は低くこもった短い音、空白に戻す音は高さが下がりながら消える音にする。
 * クリアは、真珠が順に弾むのに合わせて上っていく旋律の1音（1本を高さを変えて鳴らす）と、最後の和音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/pearl_loop_sounds.ts [--output <書き出し先>]
 */

import { mkdirSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { withChromiumPage } from "./chromium_page";
import { writeFlac } from "./sound_synthesis/flac";
import { gameSoundDirectory } from "./sound_synthesis/game_sound_directory";
import type { Recipe } from "./sound_synthesis/recipe_sounds";
import { SAMPLE_RATE } from "./sound_synthesis/sample_rate";

/** 終わりの切れ目でぷつっと鳴らないように、0 へ下ろす長さ。 */
const TAIL_FADE_MS = 8;

/** 減衰する正弦波。`attackMs` で立ち上がり、`decayMs` で 1/e まで減る。 */
type Layer = {
  frequencyHz: number;
  /** 渡すと、鳴っている間に高さがここへ動く。 */
  glideToHz?: number;
  atMs: number;
  attackMs: number;
  decayMs: number;
  gain: number;
};

/** ガラスの鈴。倍音は薄く、もとの高さより先に消える。 */
function createGlassBell(
  atMs: number,
  frequencyHz: number,
  decayMs: number,
): Layer[] {
  return [
    { ratio: 1, decay: 1, gain: 1 },
    { ratio: 2, decay: 0.45, gain: 0.16 },
    { ratio: 4, decay: 0.15, gain: 0.05 },
  ].map(({ ratio, decay, gain }) => ({
    frequencyHz: frequencyHz * ratio,
    atMs,
    attackMs: 2,
    decayMs: decayMs * decay,
    gain,
  }));
}

/** 結果の報酬の音と同じハ長調。 */
const pitches = { g4: 392, g5: 783.99, c6: 1046.5, e6: 1318.51, g6: 1567.98 };

const recipes: readonly Recipe<Layer>[] = [
  {
    name: "line-drawn",
    durationMs: 70,
    loudnessDbfs: -40,
    layers: createGlassBell(0, pitches.g5, 16),
  },
  {
    name: "pearl-passed",
    durationMs: 160,
    loudnessDbfs: -37,
    layers: createGlassBell(0, pitches.c6, 38),
  },
  {
    name: "cross-marked",
    durationMs: 60,
    loudnessDbfs: -40,
    layers: createGlassBell(0, pitches.g4, 12),
  },
  {
    name: "emptied",
    durationMs: 90,
    loudnessDbfs: -41,
    layers: [
      {
        frequencyHz: pitches.g5,
        glideToHz: pitches.g4,
        atMs: 0,
        attackMs: 12,
        decayMs: 20,
        gain: 1,
      },
    ],
  },
  {
    name: "clear-step",
    durationMs: 420,
    loudnessDbfs: -35.5,
    layers: createGlassBell(0, pitches.g5, 90),
  },
  {
    name: "clear-chord",
    durationMs: 800,
    loudnessDbfs: -29,
    layers: [pitches.c6, pitches.e6, pitches.g6].flatMap((frequencyHz, index) =>
      createGlassBell(index * 24, frequencyHz, 220 - index * 20),
    ),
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
  function connectLayer(
    context: OfflineAudioContext,
    { frequencyHz, glideToHz, atMs, attackMs, decayMs, gain }: Layer,
  ) {
    const startSec = atMs / 1000;
    const peakSec = startSec + attackMs / 1000;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, 0);
    envelope.gain.setValueAtTime(0, startSec);
    envelope.gain.linearRampToValueAtTime(gain, peakSec);
    envelope.gain.setTargetAtTime(0, peakSec, decayMs / 1000);
    const tone = new OscillatorNode(context, { frequency: frequencyHz });
    if (glideToHz !== undefined) {
      tone.frequency.setValueAtTime(frequencyHz, startSec);
      tone.frequency.exponentialRampToValueAtTime(
        glideToHz,
        context.length / sampleRate,
      );
    }
    tone.start(startSec);
    tone.connect(envelope).connect(context.destination);
  }

  const context = new OfflineAudioContext(
    1,
    Math.round((recipe.durationMs / 1000) * sampleRate),
    sampleRate,
  );
  for (const layer of recipe.layers) {
    connectLayer(context, layer);
  }
  const buffer = await context.startRendering();
  return Array.from(buffer.getChannelData(0));
}

function fadeOutTail(samples: Float32Array): Float32Array {
  const fadeLength = Math.round((TAIL_FADE_MS / 1000) * SAMPLE_RATE);
  return samples.map(
    (sample, index) =>
      sample * Math.min(1, (samples.length - 1 - index) / fadeLength),
  );
}

/** 1標本ずつ動かした 50ms 窓の RMS の最大（dBFS）。50ms より短い音は全体の RMS。 */
function measureLoudness(samples: Float32Array): number {
  const window = Math.min(samples.length, Math.round(0.05 * SAMPLE_RATE));
  let power = 0;
  let maxPower = 0;
  samples.forEach(function slideWindow(sample, index) {
    power += sample ** 2 - (samples[index - window] ?? 0) ** 2;
    maxPower = Math.max(maxPower, power);
  });
  return 10 * Math.log10(maxPower / window);
}

function normalize(samples: Float32Array, loudnessDbfs: number): Float32Array {
  const scale = 10 ** ((loudnessDbfs - measureLoudness(samples)) / 20);
  return samples.map((sample) => sample * scale);
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      output: { type: "string", default: gameSoundDirectory("pearl-loop") },
    },
  });
  mkdirSync(values.output, { recursive: true });
  await withChromiumPage(async (page) => {
    let totalBytes = 0;
    for (const recipe of recipes) {
      const rendered = await page.evaluate(renderInPage, {
        recipe,
        sampleRate: SAMPLE_RATE,
      });
      const bytes = writeFlac(
        path.join(values.output, `${recipe.name}.flac`),
        normalize(
          fadeOutTail(Float32Array.from(rendered)),
          recipe.loudnessDbfs,
        ),
        ["-compression_level", "12", "-map_metadata", "-1", "-bitexact"],
      );
      totalBytes += bytes;
      console.log(`${recipe.name}.flac ${bytes}B`);
    }
    console.log(`合計 ${totalBytes}B`);
  });
}

await main();
