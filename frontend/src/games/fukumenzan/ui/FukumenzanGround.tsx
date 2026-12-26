import { fukumenzanToneClassNames } from "@/games/fukumenzan/ui/fukumenzan-tone";
import { cn } from "@/lib/utils";

export function FukumenzanGround() {
  return <div className={cn("size-full", fukumenzanToneClassNames.paper)} />;
}
