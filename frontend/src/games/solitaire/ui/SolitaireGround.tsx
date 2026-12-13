import { solitaireToneClassNames } from "@/games/solitaire/ui/solitaire-tone";
import { cn } from "@/lib/utils";

export function SolitaireGround() {
  return <div className={cn("size-full", solitaireToneClassNames.ground)} />;
}
