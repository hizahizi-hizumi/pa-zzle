import { MASK_WORDS } from "@/games/shikaku/problem/generation/cell-mask";
import type {
  ShikakuReadingBoard,
  ShikakuReadingState,
} from "@/games/shikaku/problem/generation/reading-board";

/**
 * 基本の読みのうち、置き方が1つに決まった四角に重なる置き方を消すほかに使うもの。
 * - `mustCover`: ある数字の残りの置き方すべてに入るマスは、その数字のもの。
 * - `soleReach`: 1つの数字からしか届かないマスは、その数字のもの。
 */
export type ShikakuBasicReadings = { mustCover: boolean; soleReach: boolean };

/** 数字ごとに「その数字のもの」と言えるマス。届かないマスがあれば `null`。 */
function findOwnedCells(
  { fullMask, placementMasks }: ShikakuReadingBoard,
  state: ShikakuReadingState,
  { mustCover, soleReach }: ShikakuBasicReadings,
): Int32Array | null {
  const owned = new Int32Array(state.length * MASK_WORDS);
  const reached = soleReach ? new Int32Array(state.length * MASK_WORDS) : null;
  for (let clueIndex = 0; clueIndex < state.length; clueIndex += 1) {
    const placementIds = state[clueIndex]!;
    if (placementIds.length === 0) {
      return null;
    }
    const isDecided = placementIds.length === 1;
    for (let word = 0; word < MASK_WORDS; word += 1) {
      let common = -1;
      let union = 0;
      for (const placementId of placementIds) {
        const cells = placementMasks[placementId * MASK_WORDS + word]!;
        common &= cells;
        union |= cells;
      }
      const offset = clueIndex * MASK_WORDS + word;
      if (isDecided || mustCover) {
        owned[offset] = common;
      }
      if (reached) {
        reached[offset] = union;
      }
    }
  }
  if (!reached) {
    return owned;
  }

  for (let word = 0; word < MASK_WORDS; word += 1) {
    let once = 0;
    let twice = 0;
    for (let offset = word; offset < reached.length; offset += MASK_WORDS) {
      twice |= once & reached[offset]!;
      once |= reached[offset]!;
    }
    if (once !== fullMask[word]) {
      return null;
    }
    const sole = once & ~twice;
    for (let offset = word; offset < reached.length; offset += MASK_WORDS) {
      owned[offset]! |= sole & reached[offset]!;
    }
  }
  return owned;
}

/**
 * 基本の読みを盤面全体へ同時に1回当てる。消えた置き方が無ければ、渡した `state` をそのまま返す。
 * 行き詰まり（置き方の無い数字、2つの数字のものになるマス、届かないマス）なら `null`。
 */
export function applyShikakuBasicReading(
  board: ShikakuReadingBoard,
  state: ShikakuReadingState,
  readings: ShikakuBasicReadings,
): ShikakuReadingState | null {
  const owned = findOwnedCells(board, state, readings);
  if (!owned) {
    return null;
  }
  const { placementMasks } = board;
  const total = new Int32Array(MASK_WORDS);
  for (let offset = 0; offset < owned.length; offset += MASK_WORDS) {
    for (let word = 0; word < MASK_WORDS; word += 1) {
      const cells = owned[offset + word]!;
      if ((total[word]! & cells) !== 0) {
        return null;
      }
      total[word]! |= cells;
    }
  }

  let hasChanged = false;
  const next: (readonly number[])[] = [];
  for (let clueIndex = 0; clueIndex < state.length; clueIndex += 1) {
    const placementIds = state[clueIndex]!;
    if (placementIds.length === 1) {
      next.push(placementIds);
      continue;
    }
    const offset = clueIndex * MASK_WORDS;
    const own0 = owned[offset]!;
    const own1 = owned[offset + 1]!;
    const own2 = owned[offset + 2]!;
    const own3 = owned[offset + 3]!;
    const other0 = total[0]! & ~own0;
    const other1 = total[1]! & ~own1;
    const other2 = total[2]! & ~own2;
    const other3 = total[3]! & ~own3;
    const kept: number[] = [];
    for (const placementId of placementIds) {
      const start = placementId * MASK_WORDS;
      const cells0 = placementMasks[start]!;
      const cells1 = placementMasks[start + 1]!;
      const cells2 = placementMasks[start + 2]!;
      const cells3 = placementMasks[start + 3]!;
      if (
        ((own0 & ~cells0) |
          (own1 & ~cells1) |
          (own2 & ~cells2) |
          (own3 & ~cells3) |
          (other0 & cells0) |
          (other1 & cells1) |
          (other2 & cells2) |
          (other3 & cells3)) ===
        0
      ) {
        kept.push(placementId);
      }
    }
    if (kept.length === 0) {
      return null;
    }
    if (kept.length === placementIds.length) {
      next.push(placementIds);
    } else {
      hasChanged = true;
      next.push(kept);
    }
  }
  return hasChanged ? next : state;
}
