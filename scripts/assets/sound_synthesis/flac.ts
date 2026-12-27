import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SAMPLE_RATE } from "./sample_rate";

/** 16bit にしたときに割れない余裕を残す。 */
const PEAK_LIMIT = 0.95;
const PADDING_BLOCK_TYPE = 1;
const LAST_BLOCK_FLAG = 0x80;

/** ffmpeg の FLAC は 8KB の PADDING を書くため。 */
function withoutPadding(flac: Buffer): Buffer {
  const blocks: Buffer[] = [];
  let position = 4;
  let isLast = false;
  while (!isLast) {
    const header = flac.readUInt8(position);
    const end = position + 4 + flac.readUIntBE(position + 1, 3);
    const type = header & ~LAST_BLOCK_FLAG;
    isLast = (header & LAST_BLOCK_FLAG) !== 0;
    if (type !== PADDING_BLOCK_TYPE) {
      const block = Buffer.from(flac.subarray(position, end));
      block.writeUInt8(type);
      blocks.push(block);
    }
    position = end;
  }
  const last = blocks.at(-1);
  if (last === undefined) {
    throw new Error("FLAC に STREAMINFO が無い");
  }
  last.writeUInt8(last.readUInt8() | LAST_BLOCK_FLAG);
  return Buffer.concat([
    flac.subarray(0, 4),
    ...blocks,
    flac.subarray(position),
  ]);
}

/** モノラル・16bit の FLAC に書き出し、ファイルのバイト数を返す。`encoderOptions` は ffmpeg の出力側に足す引数。 */
export function writeFlac(
  file: string,
  samples: Float32Array,
  encoderOptions: readonly string[],
): number {
  const peak = samples.reduce(
    (max, sample) => Math.max(max, Math.abs(sample)),
    0,
  );
  if (peak >= PEAK_LIMIT) {
    throw new Error(`ピークが大きすぎる: ${path.basename(file)}`);
  }
  const result = spawnSync(
    "ffmpeg",
    [
      ...["-nostdin", "-v", "error", "-y"],
      ...["-f", "f32le", "-ar", String(SAMPLE_RATE), "-ac", "1", "-i", "-"],
      ...["-c:a", "flac", "-sample_fmt", "s16", ...encoderOptions],
      // STREAMINFO に長さと MD5 を書き戻せるよう、パイプではなくファイルへ書かせる。
      file,
    ],
    {
      input: Buffer.from(
        samples.buffer,
        samples.byteOffset,
        samples.byteLength,
      ),
    },
  );
  if (result.status !== 0) {
    throw new Error(
      `ffmpeg が失敗した: ${path.basename(file)}: ${result.error ?? result.stderr}`,
    );
  }
  const flac = withoutPadding(readFileSync(file));
  writeFileSync(file, flac);
  return flac.byteLength;
}
