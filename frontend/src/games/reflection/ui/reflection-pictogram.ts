import type { GamePictogramSource } from "@/components/GamePictogram";
import svg from "@/games/reflection/assets/pictogram.svg?raw";
import { reflectionGroundDesign } from "@/games/reflection/ui/reflection-ground-design";

export const reflectionPictogram = {
  svg,
  groundDesign: reflectionGroundDesign,
} satisfies GamePictogramSource;
