import type {
  HowToPlayPressHintFrame,
  HowToPlayPressHintOutline,
  HowToPlayPressHintPointer,
} from "@/components/HowToPlayPressHint";

/** 縁や角に並ぶメモを隠さないよう、枠と指をマスの縁に置く。 */
export const nanpurePressHintPlacement = {
  frame: "edge",
  outline: "square",
  pointer: "bottom-edge",
} as const satisfies {
  frame: HowToPlayPressHintFrame;
  outline: HowToPlayPressHintOutline;
  pointer: HowToPlayPressHintPointer;
};
