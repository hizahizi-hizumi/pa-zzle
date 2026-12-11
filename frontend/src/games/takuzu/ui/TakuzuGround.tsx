import { terminalSceneColorClassName } from "@/games/takuzu/ui/terminal-scene-colors";
import { cn } from "@/lib/utils";

/** プレイ画面とチュートリアルの地。 */
export function TakuzuGround() {
  return (
    <div
      className={cn(
        "size-full bg-(--terminal-case)",
        terminalSceneColorClassName,
      )}
    />
  );
}
