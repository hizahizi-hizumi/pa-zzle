import { make24ToneClassNames } from "@/games/make-24/ui/make-24-tone";
import { cn } from "@/lib/utils";

/** プレイ画面・チュートリアル・遊び方の例に共通の地。 */
export function Make24Ground() {
  return <div className={cn("size-full", make24ToneClassNames.ground)} />;
}
