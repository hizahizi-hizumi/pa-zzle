import type { GameIdentity } from "@/components/game-identity";
import svg from "@/games/rope-untangle/assets/pictogram.svg?raw";
import { ROPE_UNTANGLE_DISPLAY_NAME } from "@/games/rope-untangle/display-name";
import { ropeUntangleGroundDesign } from "@/games/rope-untangle/ui/rope-untangle-ground-design";

export const ropeUntangleGameIdentity = {
  name: ROPE_UNTANGLE_DISPLAY_NAME,
  svg,
  groundDesign: ropeUntangleGroundDesign,
} satisfies GameIdentity;
