import { solitaireToneClassNames } from "@/games/solitaire/ui/solitaire-tone";
import { cn } from "@/lib/utils";

/** 札を広げる卓の地。プレイ画面の地にし、遊び方の例と図の下にも同じ色を敷く。 */
export function SolitaireGround() {
  return <div className={cn("size-full", solitaireToneClassNames.ground)} />;
}
