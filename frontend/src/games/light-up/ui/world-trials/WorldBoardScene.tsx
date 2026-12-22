import { useState } from "react";
import type { LightUpOperation } from "@/games/light-up/play/use-light-up-play";
import type { LightUpCellView } from "@/games/light-up/session/session";
import { createSceneModel } from "@/games/light-up/ui/world-trials/scene-model";
import { BlueprintScene } from "@/games/light-up/ui/world-trials/scenes/BlueprintScene";
import { FieldScene } from "@/games/light-up/ui/world-trials/scenes/FieldScene";
import { LighthouseScene } from "@/games/light-up/ui/world-trials/scenes/LighthouseScene";
import { MuralScene } from "@/games/light-up/ui/world-trials/scenes/MuralScene";
import { SnowTownScene } from "@/games/light-up/ui/world-trials/scenes/SnowTownScene";
import type { LightUpWorldId } from "@/games/light-up/ui/world-trials/world-selection";

type WorldBoardSceneProps = {
  world: Exclude<LightUpWorldId, "now">;
  size: number;
  cells: readonly LightUpCellView[];
  operation: LightUpOperation | null;
  complete: boolean;
};

const scenes = {
  mural: MuralScene,
  lighthouse: LighthouseScene,
  "snow-town": SnowTownScene,
  blueprint: BlueprintScene,
  field: FieldScene,
} as const;

export function WorldBoardScene({
  world,
  size,
  cells,
  operation,
  complete,
}: WorldBoardSceneProps) {
  const [openedOperationId] = useState(operation?.id ?? null);
  const freshIndex =
    operation?.type === "bulb-lit" && operation.id !== openedOperationId
      ? operation.cellIndex
      : null;
  const model = createSceneModel(size, cells, freshIndex, complete);
  const Scene = scenes[world];
  return (
    <svg
      viewBox={`0 0 ${model.extent} ${model.extent}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <Scene model={model} />
    </svg>
  );
}
