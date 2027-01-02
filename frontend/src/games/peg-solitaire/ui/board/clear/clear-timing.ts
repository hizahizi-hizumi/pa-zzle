import { JUMP_END_MS } from "@/games/peg-solitaire/ui/board/jump-timing";

/** いちばん遠い穴のペグが顔を出してから、いちばん近い穴のペグが顔を出すまで。 */
export const GATHER_SPREAD_MS = 320;
export const GATHER_START_MS = JUMP_END_MS;
/** 1つの穴のペグが、顔を出してから消えるまで。 */
export const GATHER_PEG_MS = 200;

/** 隣の穴のペグと重なって1つの形に見えないよう、全部消えてから残ったペグが跳ねる。 */
export const HOP_START_MS = GATHER_START_MS + GATHER_SPREAD_MS + GATHER_PEG_MS;
export const HOP_MS = 480;
/** 跳ねたペグが、穴に着く時刻の割合。 */
export const HOP_LANDING_OFFSET = 0.78;
export const HOP_LANDING_MS = HOP_START_MS + HOP_MS * HOP_LANDING_OFFSET;
