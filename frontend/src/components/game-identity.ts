import type { GamePictogramSource } from "@/components/GamePictogram";
import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export type GameIdentity = GamePictogramSource & {
  name: string;
  groundDesign: PlayGroundDesign;
};
