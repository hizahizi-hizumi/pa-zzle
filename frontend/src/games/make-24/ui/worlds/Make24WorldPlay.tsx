import type { ComponentProps } from "react";

import { Make24Play } from "@/games/make-24/ui/Make24Play";
import { useWorldChoice } from "@/games/make-24/ui/worlds/use-world-choice";
import { WorldStage } from "@/games/make-24/ui/worlds/WorldStage";
import { WorldSwitcher } from "@/games/make-24/ui/worlds/WorldSwitcher";

type Make24WorldPlayProps = ComponentProps<typeof Make24Play>;

/** URL の `?world=` で世界を差し替える試作。指定が無ければ本番の画面だけを描く。 */
export function Make24WorldPlay(props: Make24WorldPlayProps) {
  const { choice, choose } = useWorldChoice();
  const showsResult = props.progress === "result";
  return (
    <>
      {choice === null || choice === "now" || showsResult ? (
        <Make24Play {...props} />
      ) : (
        <WorldStage worldId={choice} play={props} />
      )}
      {choice !== null && !showsResult && (
        <WorldSwitcher choice={choice} onChoose={choose} />
      )}
    </>
  );
}
