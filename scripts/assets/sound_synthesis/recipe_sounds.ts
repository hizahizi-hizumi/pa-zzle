import path from "node:path";
import { parseArgs } from "node:util";
import { withChromiumPage } from "../chromium_page";
import { writeFlac } from "./flac";
import { gameSoundDirectory } from "./game_sound_directory";
import { SAMPLE_RATE } from "./sample_rate";

/** 書き出す音。`loudnessDbfs` は 50ms 窓の最大 RMS で、音の役割ごとの既存の音の範囲にそろえる。 */
export type Recipe<Layer> = {
  name: string;
  durationMs: number;
  loudnessDbfs: number;
  layers: readonly Layer[];
};

/** ページの中へ文字列にして渡すので、関数の外の名前を参照できない。 */
type RenderRecipeInPage<Layer> = (argument: {
  recipe: Recipe<Layer>;
  sampleRate: number;
}) => Promise<number[]>;

/** 終わりを 5ms で 0 へ下ろす。切れ目でぷつっと鳴らないようにする。 */
function fadeOutTail(samples: Float32Array): Float32Array {
  const fadeLength = Math.round(0.005 * SAMPLE_RATE);
  return samples.map((sample, index) => {
    const remaining = samples.length - index;
    return remaining < fadeLength ? (sample * remaining) / fadeLength : sample;
  });
}

/** 50ms 窓の最大 RMS（dBFS）。窓は 12.5ms ずつずらす。 */
export function measureSteppedRms50(samples: Float32Array): number {
  const window = Math.round(0.05 * SAMPLE_RATE);
  const step = Math.round(window / 4);
  let maxPower = 0;
  for (
    let start = 0;
    start < Math.max(1, samples.length - window);
    start += step
  ) {
    let power = 0;
    const end = Math.min(samples.length, start + window);
    for (let index = start; index < end; index += 1) {
      power += samples[index]! ** 2;
    }
    maxPower = Math.max(maxPower, power / window);
  }
  return 10 * Math.log10(maxPower + 1e-15);
}

/** 50ms の窓を1標本ずつ動かした RMS の最大（dBFS）。50ms 以下の音は全体の RMS にする。 */
export function measureSlidingRms50(samples: Float32Array): number {
  const window = Math.min(samples.length, Math.round(0.05 * SAMPLE_RATE));
  let power = 0;
  let maxPower = 0;
  for (const [index, sample] of samples.entries()) {
    power += sample ** 2 - (samples[index - window] ?? 0) ** 2;
    if (index >= window - 1) {
      maxPower = Math.max(maxPower, power / window);
    }
  }
  return 10 * Math.log10(maxPower + 1e-15);
}

/** 描いた音の大きさをレシピの `loudnessDbfs` にそろえて書き出す。 */
export function writeRecipeSound<Layer>(
  directory: string,
  { name, loudnessDbfs }: Recipe<Layer>,
  rendered: Float32Array,
  measureLoudness = measureSteppedRms50,
): void {
  const scale = 10 ** ((loudnessDbfs - measureLoudness(rendered)) / 20);
  const samples = rendered.map((sample) => sample * scale);
  const bytes = writeFlac(path.join(directory, `${name}.flac`), samples, [
    "-map_metadata",
    "-1",
    "-bitexact",
  ]);
  console.log(
    `${name}.flac ${bytes}B ${measureLoudness(samples).toFixed(1)}dBFS`,
  );
}

export async function exportRecipeSounds<Layer>(
  game: string,
  recipes: readonly Recipe<Layer>[],
  renderRecipeInPage: RenderRecipeInPage<Layer>,
  measureLoudness = measureSteppedRms50,
): Promise<void> {
  const { values } = parseArgs({
    options: {
      output: { type: "string", default: gameSoundDirectory(game) },
    },
  });
  await withChromiumPage(async (page) => {
    for (const recipe of recipes) {
      const rendered = await page.evaluate(renderRecipeInPage, {
        recipe,
        sampleRate: SAMPLE_RATE,
      });
      writeRecipeSound(
        values.output,
        recipe,
        fadeOutTail(Float32Array.from(rendered)),
        measureLoudness,
      );
    }
  });
}
