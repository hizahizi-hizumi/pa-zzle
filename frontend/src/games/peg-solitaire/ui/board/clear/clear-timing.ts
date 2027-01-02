import { JUMP_END_MS } from "@/games/peg-solitaire/ui/board/jump-timing";

/** いちばん遠い穴のペグが顔を出してから、いちばん近い穴のペグが顔を出すまで。 */
export const GATHER_SPREAD_MS = 420;
export const GATHER_START_MS = JUMP_END_MS;
/** 1つの穴のペグが、顔を出してから消えるまで。 */
export const GATHER_PEG_MS = 240;

/** いちばん近い穴のペグが消えるのと入れ替わりに、残ったペグが跳ねる。 */
export const HOP_START_MS = GATHER_START_MS + GATHER_SPREAD_MS + 60;
export const HOP_MS = 520;
/** 跳ねたペグが、穴に着く時刻の割合。 */
export const HOP_LANDING_OFFSET = 0.78;
export const HOP_LANDING_MS = HOP_START_MS + HOP_MS * HOP_LANDING_OFFSET;
