import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/reflection/assets/pictogram.svg?raw";
import { REFLECTION_DISPLAY_NAME } from "@/games/reflection/display-name";
import { reflectionGroundDesign } from "@/games/reflection/ui/reflection-ground-design";

export const reflectionGameIdentity = {
  name: REFLECTION_DISPLAY_NAME,
  svg,
  groundDesign: reflectionGroundDesign,
} satisfies GameIdentity;
