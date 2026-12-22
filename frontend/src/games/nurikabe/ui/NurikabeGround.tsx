import { createGrainTextureUrl } from "@/games/nurikabe/ui/grain-texture";
import { nurikabeSceneColorClassName } from "@/games/nurikabe/ui/nurikabe-scene-colors";
import { cn } from "@/lib/utils";

const mossGrainUrl = createGrainTextureUrl({
  color: [0.35, 0.45, 0.2],
  frequency: 0.4,
});

/** 石庭のまわりの苔。上下の端は、画面の帯の無地につながるよう粒を消していく。 */
export function NurikabeGround() {
  return (
    <div
      className={cn(
        "size-full bg-(--nurikabe-moss-ground)",
        nurikabeSceneColorClassName,
      )}
    >
      <div
        className="size-full opacity-50 [mask-image:linear-gradient(transparent,black_72px,black_calc(100%-72px),transparent)]"
        style={{ backgroundImage: `url("${mossGrainUrl}")` }}
      />
    </div>
  );
}
