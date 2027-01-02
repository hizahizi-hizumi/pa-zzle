import type { HowToPlayPressHintGesture } from "@/components/HowToPlayPressHint";
import type { PressButton } from "@/games/press-button";

export const pressButtonGestures = {
  primary: "press",
  secondary: "secondary-press",
} as const satisfies Record<PressButton, HowToPlayPressHintGesture>;

export const pressButtonLeads = {
  primary: "押すたびに",
  secondary: "右クリックでは",
} as const satisfies Record<PressButton, string>;
